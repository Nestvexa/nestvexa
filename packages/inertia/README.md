# @nestvexa/inertia

Inertia.js **v3** server adapter for NestJS. It speaks the official
[Inertia protocol](https://inertiajs.com/docs/v3/core-concepts/the-protocol) so
the official clients (`@inertiajs/react`, `@inertiajs/vue3`,
`@inertiajs/svelte`) can drive ordinary Nest controllers on Express or Fastify.
It does not ship or reimplement a client, and it has no runtime dependency on
React, Vue, Svelte or any `@inertiajs/*` package.

Status: `0.1.0-alpha.0`, experimental. Verified against Inertia docs v3 (fetched
2026-11-01), `@inertiajs/core`/`@inertiajs/react` **3.10.0** and the reference
`inertia-laravel` **v3.6.0** source. See the [protocol guide and parity
matrix](../../docs/guides/inertia.md) and [ADR 0018](../../docs/adr/0018-inertia-server-adapter.md).
Browser boot and SSR entry helpers live in `@nestvexa/react`, `@nestvexa/vue`
and `@nestvexa/svelte`; Vite manifests and in-process SSR renderers live in
`@nestvexa/vite`. This package is optional: the `nestvexa` umbrella does not
include it, and `nestvexa add inertia` (or `add react|vue|svelte`) adds and
wires it.

## Install

The package is not published yet: build local tarballs with
`pnpm build && pnpm test:pack` and install the packed `.tgz` file. Future
registry syntax:

```sh
pnpm add @nestvexa/inertia   # or: npm install / yarn add
```

Peer dependencies: `@nestjs/common` and `@nestjs/core` `^12`, `reflect-metadata`
`^0.2.2`, `rxjs` `^7.8.2`. The only dependency is `@nestvexa/views` (for
`SafeHtml` and `viewRootView`). Node `^22.13 || ^24`. ESM (the `default` export condition lets
CommonJS hosts load it through `require(esm)`). Session-backed
features (validation errors, flash data across redirects, `clearHistory` and
`preserveFragment` across redirects) need a **host-owned** session such as
`express-session` or `@fastify/session`; the adapter never creates one.

## Minimal usage

```ts
import { Controller, Get, Module, Post, Body } from '@nestjs/common';
import {
  InertiaModule,
  InertiaPage,
  InertiaValidationException,
  defer,
  redirect,
} from '@nestvexa/inertia';

@Controller('users')
class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get()
  @InertiaPage('Users/Index', { app: 'react' })
  async index() {
    return {
      users: await this.users.list(), // regular prop
      stats: defer(() => this.users.stats()), // loaded after first paint
    };
  }

  @Post()
  async store(@Body() body: { name?: string }) {
    if (!body.name)
      throw new InertiaValidationException({ name: 'Name is required.' });
    await this.users.create(body.name);
    return redirect('/users'); // 302, or 303 after PUT/PATCH/DELETE
  }
}

@Module({
  imports: [
    InertiaModule.forRoot({
      version: process.env.ASSET_VERSION ?? '1',
      entry: { scripts: ['/build/app.js'] },
      share: (request) => ({ appName: 'Acme' }), // resolved per request
    }),
  ],
  controllers: [UsersController],
})
export class AppModule {}
```

The initial visit returns a full HTML document containing
`<script data-page="app" type="application/json">…</script><div id="app"></div>`
(the element `@inertiajs/core` 3.x reads); `X-Inertia: true` visits return the
JSON page object with `X-Inertia: true`. Documents carry `Vary: X-Inertia`;
JSON page responses list every header that selects their content (`X-Inertia`,
`X-Inertia-Version` and the partial-reload, reset, error-bag, merge-intent and
except-once headers), so a shared cache never replays one visitor's partial
reload to a full visit. A version mismatch `409` varies on `X-Inertia` and
`X-Inertia-Version`.

## Public API

### Module

- `InertiaModule.forRoot(options)` / `InertiaModule.forRootAsync({ imports, inject, useFactory, ...behaviour })`.
  Behaviour flags (static, also for async): `isGlobal` (default `true`),
  `interceptor: 'global' | 'decorated'` (default `global`: registers
  `InertiaInterceptor` as `APP_INTERCEPTOR` so version checks and redirect
  results work on every route), `validationFilter` (default `true`: registers
  `InertiaValidationFilter` as `APP_FILTER`), `errorPageFilter` (registers
  `InertiaErrorPageFilter` as `APP_FILTER`; `forRoot` defaults it to whether
  `errorPage` is set, `forRootAsync` needs `errorPageFilter: true`).

| Option                     | Default                                                    | Meaning                                                                                                                                                                                                                                                                                                                            |
| -------------------------- | ---------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `version`                  | `''`                                                       | Asset version: string, number or `(request) => value \| Promise`.                                                                                                                                                                                                                                                                  |
| `rootView`                 | `defaultRootView`                                          | `(context) => html`. Use `viewRootView(engine, view)` for HBS or another `ViewEngineAdapter`.                                                                                                                                                                                                                                      |
| `title`                    | `''`                                                       | Document title (string or `(page) => string`), HTML-escaped by the default views.                                                                                                                                                                                                                                                  |
| `entry`                    | none                                                       | `{ scripts, styles }` asset URLs; scripts are `type="module"`.                                                                                                                                                                                                                                                                     |
| `id`                       | `app`                                                      | DOM id for `data-page` and the mount element.                                                                                                                                                                                                                                                                                      |
| `nonce`                    | none                                                       | `(request) => string` CSP nonce added to entry scripts.                                                                                                                                                                                                                                                                            |
| `ssr`                      | none                                                       | `{ renderer, mode: 'fallback' \| 'strict', onError }` (see SSR).                                                                                                                                                                                                                                                                   |
| `apps` / `defaultApp`      | single `default` app                                       | Named roots, each with the options above plus `paths` prefixes.                                                                                                                                                                                                                                                                    |
| `share`                    | none                                                       | `(request) => props`; called for every page response, never cached.                                                                                                                                                                                                                                                                |
| `shareOnce`                | none                                                       | `(request) => ({ key: () => value \| once(...) })`: once props shared with every page (the reference middleware's `shareOnce()`), merged after `share`. Values must be callbacks or `once()` props.                                                                                                                                |
| `errorPage`                | none                                                       | `{ component, statuses?, debug?, app?, props? }`: render `component` with `{ status, message }` for 403/404/500/503 (see [Error pages](#error-pages)).                                                                                                                                                                             |
| `session`                  | `request.session` adapter                                  | `InertiaSessionAdapter` or `false`.                                                                                                                                                                                                                                                                                                |
| `redirects`                | `{ allowedOrigins: [], fallback: '/' }`                    | Absolute redirect allowlist and `back()` fallback.                                                                                                                                                                                                                                                                                 |
| `encryptHistory`           | `false`                                                    | Global `encryptHistory: true`.                                                                                                                                                                                                                                                                                                     |
| `preserveBigIntegers`      | `false`                                                    | Encode `bigint` as `{"$bigint":"…"}` (otherwise `bigint` is rejected).                                                                                                                                                                                                                                                             |
| `allErrors`                | `false`                                                    | Send every message per field instead of the first.                                                                                                                                                                                                                                                                                 |
| `exposeSharedPropKeys`     | `true`                                                     | Emit `sharedProps`.                                                                                                                                                                                                                                                                                                                |
| `limits`                   | `4096` chars, `128` entries, `256` chars/entry, depth `64` | Request header and prop nesting bounds.                                                                                                                                                                                                                                                                                            |
| `url` / `now` / `onRescue` | request path / `Date.now` / Nest logger                    | Page URL resolver, once-prop clock, rescued deferred prop observer.                                                                                                                                                                                                                                                                |
| `instrumentation`          | none                                                       | Structural tracing hook: `nestvexa.inertia.render` spans (component, response kind, page bytes, status; never props) and `nestvexa.ssr.render` per SSR render (sizes, or the closed SSR error type and fallback flag). Same shape as `@nestvexa/observability`.                                                                    |
| `inspector`                | none                                                       | Development-only structural hook (for example `DevtoolsInspector` from `@nestvexa/observability`): `page({ component, kind, status, props, partial?, deferred?, shared? })` per page response, for the devtools panel, which redacts sensitive keys. A failing inspector never changes the response. Do not pass it in production. |
| `emptyResponse`            | `'back'`                                                   | An Inertia request whose handler returned `undefined` is redirected back (as `inertia-laravel`); `'passthrough'` keeps the empty reply.                                                                                                                                                                                            |
| `previousUrl`              | `true`                                                     | Store each `200`, non-prefetch GET page URL in the session; `back()` uses it when the `Referer` is missing or unusable.                                                                                                                                                                                                            |

### Routes and results

- `@InertiaPage(component, { app?, status?, encryptHistory?, clearHistory?, preserveBigIntegers? })`:
  the handler returns a plain props object (or any result below).
- `@UseInertia()`: applies the interceptor in `decorated` mode.
- Results (plain functions, also on `InertiaService`): `inertia(component, props, options)`,
  `redirect(url, { status?, preserveFragment? })`, `back({ fallback?, status? })`,
  `location(url)` (409 + `X-Inertia-Location` for Inertia requests, 302 otherwise).
- `InertiaService`: `render(request, response, component, props, options)` and
  `respond(request, response, result)` write through Nest's HTTP adapter (for
  `@Res()` handlers and exception filters); `share`, `shareOnce`, `flash`,
  `clearHistory`, `encryptHistory`, `storeErrors`, `version`, `appFor`,
  `buildPage`, `build`.
- `shareOnce(request, key, callback | once(...), { as?, until?, fresh? }?)`
  shares a request-scoped once prop (for guards, interceptors and
  middleware), like the reference adapter's `Inertia::shareOnce(key, fn)`. The
  options replace its chained `->as()`/`->until()`/`->fresh()`, because props
  here are immutable. Request-scoped `share()`/`shareOnce()` values win over the
  module options.
- Render options: `app`, `status`, `flash`, `errors`, `encryptHistory`,
  `clearHistory`, `preserveBigIntegers`, `viewData` (root template only).

### Props (lazy, immutable)

| Helper                      | Full visit                      | Partial reload           | Page metadata                                                |
| --------------------------- | ------------------------------- | ------------------------ | ------------------------------------------------------------ |
| value / `() => value`       | resolved (function lazily)      | only when selected       | none                                                         |
| `always(v)`                 | resolved                        | always, even if excluded | none                                                         |
| `optional(fn)`              | never resolved                  | only when selected       | none                                                         |
| `defer(fn, group?)`         | never resolved                  | only when selected       | `deferredProps[group]`; `.rescue()` → `rescuedProps`         |
| `merge(v)` / `deepMerge(v)` | resolved                        | when selected            | `mergeProps`/`prependProps`/`deepMergeProps`, `matchPropsOn` |
| `once(fn)`                  | resolved unless client holds it | always when selected     | `onceProps` (`.as()`, `.until()`, `.fresh()`)                |
| `scroll(v, { metadata })`   | resolved (or `.defer()`)        | when selected            | `scrollProps[path]` + `mergeProps`/`prependProps`            |

Modifiers return new instances, so module-level prop definitions are safe to
share between requests. `X-Inertia-Reset` removes merge labels and sets
`scrollProps[path].reset`; `X-Inertia-Infinite-Scroll-Merge-Intent: prepend`
switches scroll props to `prependProps`. Top-level dotted keys
(`'auth.user'`) are unpacked without evaluating lazy values.

### Validation, flash and errors

- `InertiaValidationException(errors, { bag?, fallback? })`; `inertiaValidationExceptionFactory`
  for `new ValidationPipe({ exceptionFactory })`; `flattenValidationErrors`.
- `InertiaValidationFilter` stores errors in the session and redirects back
  (302, 303 after PUT/PATCH/DELETE). The next page shows them once under
  `props.errors`, scoped by `X-Inertia-Error-Bag` exactly like the Laravel
  adapter. Without a session it answers 500 instead of dropping errors.
- `flash()` data is consumed by the next rendered page and survives redirects
  and version-mismatch reloads.
- `inertiaValidate(schema, input, { bag? })` validates with any
  `{ validate(input) }` schema returning `{ ok, value | errors }` (all
  `@nestvexa/forms` adapters) and throws `InertiaValidationException`; use the
  same schema with `@Precognitive`.
- `@Precognitive(validator, { input?, interceptors? })`: guard rejections
  (CSRF, auth, throttling) of precognitive routes keep `Precognition: true`
  and `Vary: Precognition` (`InertiaModule` registers `PrecognitionMiddleware`
  and a never-rejecting global `PrecognitionGuard`), so the official client
  reaches `onUnauthorized`/`onForbidden`. For `validateFiles()` multipart
  requests, list the route's body parser in `interceptors` (for example
  `FileInterceptor('avatar')`); the default input merges multer's
  `request.file`/`request.files` under their field names. See the
  [guide](../../docs/guides/inertia.md#files-validatefiles).
- `back()` resolves the same-host `Referer`, then the session's previous URL
  (`InertiaService.previousUrl(request)`), then the fallback.

### Error pages

The reference adapter's guide renders an `ErrorPage` component with the
original status for 403, 404, 500 and 503 outside local development.
`errorPage` does that through `InertiaErrorPageFilter`:

```ts
InertiaModule.forRoot({
  errorPage: {
    component: 'ErrorPage', // receives { status, message }
    // statuses: [403, 404, 500, 503], // default
    // debug: process.env.NODE_ENV === 'development', // default
  },
});
```

- Full visits get an HTML document and Inertia visits a JSON page, both with
  the original status, so the official client swaps in the component instead of
  showing its error modal. Shared props and the root template apply as usual.
- Production (`debug: false`): `message` is the fixed status text
  (`Not Found`, `Server Error`, ...). No exception message or stack leaves the
  server. `debug: true` uses the exception's own message and adds
  `exception: { name, message, stack }`; never enable it in production.
- Left to Nest's default handling: other statuses, clients whose `Accept` has
  no `text/html` (JSON APIs), Precognition requests and responses already sent.
  `InertiaValidationException` is passed to `InertiaValidationFilter`.
- Non-`HttpException` errors are logged. If rendering the page itself fails
  (for example a throwing `share` resolver), the status is answered with a
  plain-text status line. `props(context)` adds props; `errorPageStatus(error)`
  maps an exception to its status. HTTP only.

### Kernel security, identity and features (opt-in)

- `security: { origin, csrfToken(request), authorize?(identity, component, request) }`
  builds origin, CSRF and page-authorization policies. With `policies`
  (structural; `SecurityPolicyRegistry`) they are registered under `policyOwner`
  (default `inertia`) and every decision is the registry's. `InertiaSecurityGuard`
  (apply with `@UseGuards` or as `APP_GUARD` when no other transport shares the
  routes) requires an allowed `Origin` and an `X-XSRF-TOKEN` equal (constant time,
  URL-decoded) to `csrfToken(request)` on unsafe methods: `403 ORIGIN_REJECTED` /
  `403 CSRF_REJECTED`. Every page render asks the authorization policy (resource:
  the component, action `render`): `403 PAGE_FORBIDDEN`. Without `security` CSRF
  stays host-owned, as before.
- `kernelIdentity` (structural; `RequestContextFactory`) shares `nvIdentity`
  (`{ authenticated, tenant? }`, never the principal id or roles) on every page,
  replacing a shared prop of the same name, and passes the kernel identity to
  `security.authorize`. A failing kernel identity is `403 IDENTITY_REQUIRED`.
- `featureRegistry` (`NestvexaRegistry`) receives feature `policyOwner` with the
  `ssr`, `session`, `security` and `kernel-identity` capabilities.

### Examples and compatibility

[`examples/inertia-basic`](../../examples/inertia-basic/README.md) (official
React client),
[`examples/inertia-react`](../../examples/inertia-react/README.md) (client-owned
features, forms and uploads with `useForm`), the Vue and Svelte equivalents, and
[`examples/inertia-mixed`](../../examples/inertia-mixed/README.md) (HBS, React,
Vue and Svelte roots in one host). Inertia protocol v3 only (clients 3.x;
verified with 3.10.0). Nest 12 on Express and Fastify. No Inertia v1/v2
compatibility mode.

## SSR contract

`InertiaSsrRenderer.render(page, pageJson, { request, app })` returns
`{ head: string[], body: string }`. `HttpSsrGateway({ url, timeoutMs, maxResponseBytes })`
implements the documented SSR HTTP server contract (`POST /render`,
`GET /health`). The URL comes from host configuration only: it must be
`http(s)` without credentials, query or fragment; redirects are never followed;
response bodies are read with a hard limit (default 5 MiB, 4 KiB for `/health`)
and the stream is cancelled beyond it. In `fallback` mode (default) failures are reported to `onError`
and the client-rendered document is served; `strict` mode propagates them.
SSR is never invoked for `X-Inertia` visits.

## Security and performance notes

- Page JSON in the initial document escapes `/` (as the protocol requires), `<`,
  `>`, `&`, U+2028 and U+2029; HTML entities are never used inside the script.
- Serialization is strict: functions, symbols, non-finite numbers, invalid
  dates, Maps/Sets, Promises, cycles, own `__proto__` keys, excessive depth and
  (unless enabled) `bigint` fail with `InertiaSerializationError` (500) instead
  of degrading silently. Error messages name the path, never the value.
- Malformed `X-Inertia-*` headers (repeated/non-string, oversized, too many
  entries, prototype segments, control characters, unknown merge intent) are
  rejected with 400 before the handler runs. Only `X-Inertia: true` marks an
  Inertia request; partial headers are ignored on full page loads.
- Redirect targets must be a single-slash relative path or an allowlisted
  absolute http(s) origin. `back()` only follows a same-host `Referer` (and
  returns it as a relative path) or an allowlisted origin; otherwise it uses
  the fallback. Version-mismatch `X-Inertia-Location` is the request path,
  never derived from the `Host` header.
- `errors` is adapter-owned: shared or page props named `errors` are rejected.
- Per-request data lives in a request-keyed `WeakMap` or the host session.
  Shared props are resolved for every page response.
- CSRF is host-owned. The official client sends the `XSRF-TOKEN` cookie value
  in `X-XSRF-TOKEN`; verify it with a guard (see the guide and
  `examples/inertia-basic`).
- History encryption is performed by the official client with `crypto.subtle`
  (secure contexts: HTTPS or localhost); the server only emits
  `encryptHistory`/`clearHistory`. The React browser tour verifies the client
  stores an encrypted `ArrayBuffer` in `history.state` and refetches old
  entries after `clearHistory`. Nothing stops a user with access to the
  browser profile while the tab's session key exists.
- Precognition requests never reach the handler on `@Precognitive` routes;
  malformed `Precognition-Validate-Only` headers are a 400 and validator
  failures are a 500 without details.
- Partial reloads evaluate only requested props; deferred and optional props
  are never evaluated on a full visit (tested with call counters).

## Security audit

`securityAudit` (for example `SecurityAuditLog` from `@nestvexa/core`) receives
origin, CSRF, identity and page
refusals, malformed protocol headers and unsafe redirect targets. The default is none. A throwing or rejecting hook never changes a
response, and responses never say whose reference was presented. A custom hook
gets the request and the raw identity, so it must hash and filter them itself.
See the [security audit log](../../docs/guides/observability.md#security-audit-log).

## Status and limits

Status: **Partial**. The protocol, props, validation, flash, redirects,
Precognition, SSR contract, empty-response `back()`, previous URL, testing
helpers, `shareOnce` and error pages are implemented and tested over Express
and Fastify and with the official React, Vue and Svelte clients (`shareOnce`
and error pages in a browser with the React client in `inertia-basic`).

- `shareOnce` takes options instead of the reference adapter's chained
  `as()`/`until()`/`fresh()` (props are immutable here).
- `InertiaErrorPageFilter` handles HTTP only; register your own filter for
  WebSocket or microservice contexts.
- Empty-response handling only treats a handler result of `undefined` as
  empty; handlers that inject `@Res()`/`@Next()` or declare `@HttpCode`,
  `@Redirect`, `@Render` or `@Sse` are never redirected.
- URLs in redirects and `X-Inertia-Location` are relative (upstream emits
  absolute URLs); the official client resolves both.
- Flash data is consumed by the next rendered page rather than aged by request
  count.
- Multiple roots get namespaced versions (`react:<version>`) so an XHR visit
  across roots always forces a full page load.

## Testing

```sh
pnpm --filter @nestvexa/inertia test
```

Runs `tests/inertia-*.test.ts` (protocol, golden vectors, HTTP on Express and
Fastify, security, Precognition, testing helpers) and
`tests/property-inertia.test.ts`; build first with
`pnpm --filter @nestvexa/inertia... build` because the tests import `dist`.
Golden vectors in `tests/fixtures/inertia/` cite the upstream document or test
they come from. Through the root Playwright config,
`tests/browser/inertia.spec.ts` drives the official `@inertiajs/react` client
against `examples/inertia-basic`, and client-owned features are verified in
`tests/browser/inertia-react-features.spec.ts`, `inertia-vue.spec.ts` and
`inertia-svelte.spec.ts`.

## Maintainers

Maintained by the Nestvexa project (GitHub organization `Nestvexa`). Review ownership per path is in [CODEOWNERS](../../.github/CODEOWNERS) and roles and the decision process are in [GOVERNANCE.md](../../GOVERNANCE.md). No individual maintainers are named until the owner appoints them. Changes are recorded in the [changelog](../../CHANGELOG.md).
