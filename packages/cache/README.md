# @nestvexa/cache

Privacy-scoped read-through cache for rendered fragments and data: render keys
that always include renderer, locale, tenant, permission scope, asset version
and component revision; no storage of private per-user HTML by default; tag
invalidation; per-key single-flight stampede protection; stale-while-revalidate
for non-personal entries only; telemetry events and spans; and refusal of values
that carry Live snapshots, CSRF tokens or signed island props. Optional; not part
of the default `nestvexa` install. No third-party runtime dependencies.

## Install

Not published yet: build local tarballs with `pnpm build && pnpm test:pack` and
install the packed `.tgz` file. Future registry syntax:

```sh
npm install @nestvexa/cache
pnpm add @nestvexa/cache
yarn add @nestvexa/cache
```

Node 22.13+ or 24, ESM. No peers and no Nest dependency; it works in any Node
process. It does not depend on `@nestvexa/realtime`; the `onInvalidate` hook is
where you connect a realtime publisher.

## Rendered fragments

```ts
import {
  Cache,
  MemoryCacheStore,
  RenderCache,
  tagChannel,
} from '@nestvexa/cache';

const cache = new Cache({
  store: new MemoryCacheStore(5000),
  onEvent: (event) => metrics.count(`cache.${event.type}`),
  instrumentation, // for example the @nestvexa/observability OpenTelemetry bridge
  onInvalidate: (tags) =>
    Promise.all(tags.map((tag) => realtime.publish(tagChannel(tag)))),
});
const renders = new RenderCache(cache); // { cachePrivate: false } by default

const { html, status } = await renders.render(
  {
    component: 'catalog',
    revision: 'v3', // bump when the template or its data shape changes
    renderer: 'hbs',
    locale, // negotiated server-side
    tenant: user.tenant, // resolved server-side, or null
    permissions: user.permissions, // order-insensitive
    assetVersion: manifestHash,
    vary: { page },
    audience: 'tenant', // 'public' | 'tenant' | 'private'
    ttlMs: 60_000,
    staleWhileRevalidateMs: 30_000,
    tags: [`products:${user.tenant}`],
  },
  () => engine.render('catalog', model),
);
reply.header('X-Cache', status); // hit | miss | stale | coalesced | bypass

// After a write:
await renders.invalidate([`products:${user.tenant}`]);
```

Every context field is required, so a key never silently omits one: pass
`tenant: null` or `permissions: []` when output really does not depend on them.

| Audience  | Stored                                  | Shared by                            | Stale-while-revalidate |
| --------- | --------------------------------------- | ------------------------------------ | ---------------------- |
| `public`  | yes                                     | everyone (the tenant is still keyed) | yes                    |
| `tenant`  | yes                                     | one tenant and permission scope      | yes                    |
| `private` | **no** (`bypass`) unless `cachePrivate` | one identity binding and tenant      | refused                |

Live components, forms with CSRF fields and signed islands must be rendered
outside cached fragments: values containing `data-nv-snapshot`, `data-nv-csrf`,
`data-nv-props-token`, a `_csrf`/`csrf-token` field or a Live `StateSnapshot`
object are refused with `CacheRefusedError` in every audience, for the caller
and every coalesced waiter, and are never stored.

## View fragments (HBS)

`FragmentCache` renders a partial template through the app's view engine
(`HbsEngine` or any `ViewEngineAdapter`) without a layout and caches the HTML
through `RenderCache`. Handlebars helpers are synchronous, so fragments are
rendered before the page: await them in the controller (or a view composer)
and pass the `SafeHtml` results to the page model.

```ts
import { FragmentCache, RenderCache } from '@nestvexa/cache';

const fragments = new FragmentCache({
  engine: hbs, // the HbsEngine that renders the page
  renders: new RenderCache(cache),
  assetVersion: () => assets.version('app'),
});

const { html, status } = await fragments.renderAll({
  catalog: {
    key: 'catalog', // explicit key: the cache namespace
    view: 'partials/catalog',
    revision: 'v3',
    audience: 'tenant', // explicit scope
    locale,
    tenant: user.tenant,
    permissions: user.permissions,
    vary: { page },
    ttlMs: 60_000,
    tags: [`products:${user.tenant}`],
    model: () => products.list(user.tenant, page), // runs only on a miss
  },
  account: {
    key: 'account',
    view: 'partials/account',
    revision: 1,
    audience: 'private', // personal: rendered every time, never stored
    binding: identity.binding,
    locale,
    tenant: user.tenant,
    permissions: [],
    ttlMs: 10_000,
    model: () => ({ name: user.name }),
  },
});
reply.header('X-Cache', status.catalog);
return hbs.render('page', { ...html, live: await live.mount(Cart, request) });
```

```hbs
<main>{{catalog}}</main>
<aside>{{account}}</aside>
```

- The key is built only from the explicit fields (`key`, `revision`, the
  engine name, `locale`, `tenant`, `permissions`, the asset version and
  `vary`); the template sees only the `model()` result, never the page model,
  so a fragment cannot pick up a value its key does not name.
- `private` fragments are never stored unless the `RenderCache` was created
  with `{ cachePrivate: true }` (then per identity binding, no
  stale-while-revalidate).
- Fragments containing a Live snapshot, a CSRF field or signed island props
  are refused (`CacheRefusedError`); mount Live components in the page.
- `invalidate(tags)` drops tagged fragments; concurrent misses for one key
  render once.

## Data

```ts
const orders = await cache.get(
  {
    namespace: 'data:orders',
    scope: { kind: 'private', binding: identity.binding, tenant: 'tenant-a' },
    vary: { locale, page },
  },
  { ttlMs: 30_000, tags: ['orders:tenant-a'] },
  () => repository.listOrders(tenantId, page),
);
```

Scopes: `{ kind: 'public' }`, `{ kind: 'tenant', tenant }` (shared within a
tenant, never personal) and `{ kind: 'private', binding, tenant? }`.
`cache.lookup(...)` also returns the status. A Live component that declares `@RealtimeChannels() channels() { return [tagChannel('orders:tenant-a')]; }`
refreshes when that tag is invalidated (see `@nestvexa/realtime`). With
`@nestvexa/live`, declare `@DependsOn('orders:tenant-a')` instead and pass
`LiveTags.listener` as the `onInvalidate` hook; the shape is structural, so neither
package imports the other (`tests/live-dependencies.test.ts`).

## API

| Export                                                                   | Purpose                                                                             |
| ------------------------------------------------------------------------ | ----------------------------------------------------------------------------------- |
| `new RenderCache(cache?, { cachePrivate? })`                             | Rendered-HTML cache with required key context                                       |
| `RenderCache#render(request, render)`                                    | `{ html, status }`; private HTML bypasses the cache by default                      |
| `renderCacheKey(request)` / `renderCacheParts(request)`                  | The key / key parts a render request maps to                                        |
| `new FragmentCache({ engine, assetVersion, renders?, renderer? })`       | View-fragment cache (HBS partials) on `RenderCache`                                 |
| `FragmentCache#render(request)` / `#renderAll(requests)`                 | `{ html: SafeHtml, status }`; the `model()` loader runs only when rendering         |
| `new Cache({ store?, now?, onInvalidate?, onEvent?, instrumentation? })` | Options form; `new Cache(store?, now?, onInvalidate?)` still works                  |
| `Cache#get(parts, { ttlMs, staleWhileRevalidateMs?, tags? }, compute)`   | Read-through with single flight; values must be JSON                                |
| `Cache#lookup(...)`                                                      | Same, returning `{ value, status }`                                                 |
| `Cache#invalidate(tags)`                                                 | Delete tagged entries and call the `onInvalidate` hook                              |
| `Cache#metrics`                                                          | Hits, misses, stale, coalesced, bypassed, refused, discarded, errors, invalidations |
| `cacheKey({ scope, namespace, vary })`                                   | Deterministic key; tenant/private scopes hash tenant and binding                    |
| `cacheableJson(value)`, `CacheRefusedError`                              | JSON serialization with the signed-material refusal                                 |
| `MemoryCacheStore(maxEntries = 1000, now?)`                              | Bounded LRU store with a tag index (single process)                                 |
| `CacheConfig.lock`, `CacheLockOptions`, `CacheLock`                      | Cross-process single flight with stores that implement `lock`                       |
| `CacheStore`, `isCacheStore`                                             | Store interface; methods may be synchronous or asynchronous                         |
| `tagChannel(tag)`                                                        | Realtime channel name for a data tag                                                |

## Telemetry

`onEvent` receives `hit`, `miss` (with `durationMs`), `stale`, `coalesced`,
`bypass`, `refused`, `discarded`, `compute-error`, `refresh-error`,
`store-error` and `invalidate` (with `tags` and `removed`). Events carry the
namespace and scope kind only: never keys, bindings, tenants or values.
`instrumentation` (structurally `LiveInstrumentation` from
`@nestvexa/observability`) gets one `nestvexa.cache.compute` span per
computation with namespace, scope, reason (`miss`/`refresh`) and duration.
Exceptions thrown by either hook are ignored.

## Kernel registry

`new Cache({ featureRegistry, featureName? })` declares the feature `cache` (or
`featureName`, one per `Cache` instance) once in a kernel registry such as
`NestvexaRegistry` from `@nestvexa/core`, with the capabilities `store`
(degraded for the process-local `MemoryCacheStore`), `invalidation-events`
(`onInvalidate`) and `instrumentation`. Devtools `kernel.features` lists it. The
package imports no kernel code; build the cache in a provider factory that
injects the registry. A registry that is not an object with
`registerFeature(feature)` is refused.

## Security and correctness

- Private values require an identity binding; keys contain only SHA-256 hashes
  of binding and tenant. Bindings with unpaired surrogates are refused (UTF-8
  hashing would merge them). Vary values must be strings, finite numbers,
  booleans or null (NaN would collide with null).
- Single-flight coalescing is per key, so concurrent misses for different
  identities, tenants or permission scopes never share a computation, a value
  or a failure; each caller receives its own JSON copy.
- A computation that overlaps an invalidation of one of its tags returns its
  value but does not store it (no stale write after invalidation).
- Failures are never cached. During stale-while-revalidate a failing refresh
  keeps serving the stale value until `staleUntil` (`refresh-error` event).
- Store failures degrade: a failing `get` computes, a failing `set` returns the
  value without storing (`store-error`); `invalidate` failures propagate.
- `ttlMs` and `staleWhileRevalidateMs` are bounded to 24 hours; SWR is refused
  for private scopes.
- `MemoryCacheStore` is per process, and so is its stampede protection: N
  replicas compute a key at most N times concurrently. `RedisCacheStore`
  (`@nestvexa/realtime-redis/cache`) shares entries, tags and invalidation
  across replicas and implements the optional `tagMarker` (a computation that
  overlaps another replica's invalidation is discarded) and `lock` (one
  computation per key across processes; the others wait up to
  `lock.waitMs`, default 3000 ms, then compute) store methods.
  `new Cache({ lock: false })` keeps single flight per process.

See the [caching and stores guide](../../docs/guides/caching.md) and the
runnable [data-cache example](../../examples/data-cache/README.md). MIT licensed.

## Performance

A hit skips the computation entirely, concurrent misses for the same key share
one computation (single flight, per process), and stale-while-revalidate serves
non-personal entries while one refresh runs. `MemoryCacheStore` is a bounded LRU
(default 1,000 entries) with a tag index. Hit and miss timings are reported
through `onEvent` and `instrumentation`; no cache benchmark is recorded.

## Compatibility

Node `^22.13.0 || ^24.0.0`, ESM only. No peers and no Nest dependency; its only
dependency is `@nestvexa/views` (for `SafeHtml`). `CacheStore` accepts
synchronous or asynchronous stores; only the memory store ships.

## Status and limits

Status: **Implemented** for the library API above (tests:
`tests/cache.test.ts`, `tests/cache-render.test.ts`,
`tests/cache-example.test.ts`, `tests/cache-poisoning.test.ts`,
`tests/cache-fragments.test.ts`).

- Render caching is explicit: hosts call `FragmentCache#render` or
  `RenderCache#render` around a view; the HBS, Live and Inertia pipelines do
  not cache automatically, there is no `{{#cache}}` block helper (Handlebars
  helpers are synchronous), and Live component HTML can never be cached (by
  design).
- The shared Redis store ships in `@nestvexa/realtime-redis/cache`
  (`tests/cache-redis-store.test.ts`); the interface accepts any asynchronous
  store.
- Dependency tracking is explicit tags only.

## Testing

```sh
pnpm --filter @nestvexa/cache test
```

Build first with `pnpm --filter @nestvexa/cache... build` and
`pnpm --filter @nestvexa/example-data-cache... build` (the tests import `dist`).

## Maintainers

Maintained by the Nestvexa project (GitHub organization `Nestvexa`). Review ownership per path is in [CODEOWNERS](../../.github/CODEOWNERS) and roles and the decision process are in [GOVERNANCE.md](../../GOVERNANCE.md). No individual maintainers are named until the owner appoints them. Changes are recorded in the [changelog](../../CHANGELOG.md).
