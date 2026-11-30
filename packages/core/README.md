# @nestvexa/core

Nestvexa's small NestJS kernel: validated immutable configuration and explicit collision-safe capability registries. Experimental `0.1.0-alpha.0`; this package alone does not install rendering, browser assets, CSRF middleware or Live routes.

## Install and requirements

Registry publication is pending owner authorization; meanwhile install the local tarballs produced by `pnpm build && pnpm test:pack`. Future registry syntax: `pnpm add @nestvexa/core @nestjs/common reflect-metadata rxjs` (equivalently `npm install` or `yarn add`). Peers are `@nestjs/common` ^12, `reflect-metadata` ^0.2.2 and `rxjs` ^7.8.1; there are no runtime dependencies. Node 22+ and TypeScript legacy decorators (`experimentalDecorators` and `emitDecoratorMetadata`) are required. The package is ESM; its `default` export condition lets CommonJS hosts load it through `require(esm)`.

Architecture role: core is the dependency-free base of the stack. The `nestvexa` umbrella depends on it and re-exports its public API, and `NestvexaModule.forRoot` passes its third argument to `CoreModule` as the kernel registration, so most applications use core through `nestvexa` rather than installing it directly.

```ts
import { Module } from '@nestjs/common';
import { CoreModule } from '@nestvexa/core';

@Module({
  imports: [
    CoreModule.forRoot({ views: { engine: 'hbs', root: 'src/views' } }),
  ],
})
export class AppModule {}
```

`CoreModule.forRootAsync()` accepts exactly one of `useFactory` (with `inject`/`imports`), `useClass` (a `NestvexaOptionsFactory` instantiated in the module) or `useExisting` (an exported provider). For example, inject a host `ConfigService` into `useFactory: (config: ConfigService) => ({ views: { root: config.getOrThrow('VIEWS_ROOT') } })`. Layer sources explicitly with `mergeNestvexaOptions(fileOptions, nestvexaOptionsFromEnvironment(env), overrides)` — later layers win per key, defaults apply last. Nestvexa never reads environment variables implicitly; `nestvexaOptionsFromEnvironment` maps only the documented `NESTVEXA_*` names from the record you pass. `CoreModule.forRoot(options, { global: true })` (or `global: true` in async options) exposes the providers to feature modules. See the [configuration reference](../../docs/reference/configuration.md).

## Public API and defaults

- `NestvexaConfigService.value`: deeply frozen normalized config. Views default to engine `hbs`, root `src/views`, cache `false`, layout `false` (or a named layout string); `views.namespaces` and `views.themes` (lowercase name -> directory maps, frozen null-prototype copies) are present only when configured; Live defaults disabled, `live.client` (`'alpine'`/`'manual'`) is present only when configured; CSRF and authorized-action policy flags default true. Flags are contracts for integrations, not claims that core enforces HTTP security.
- `normalizeOptions(unknown)`: runtime validation, rejects unknown keys, accessor properties and invalid types. It reports every invalid path at once as a `NestvexaConfigError` with `issues: { path, expected }[]`; supplied values never appear in messages.
- `mergeNestvexaOptions(...layers)`, `nestvexaOptionsFromEnvironment(record)`, `NESTVEXA_ENVIRONMENT_VARIABLES`: explicit layering and environment mapping.
- `CollisionSafeRegistry<T>`: `register`, `get`, `has`, `names`, `seal`, `sealed`. Duplicate identifiers fail; explicit sealing prevents later registration. Values are trusted adapter objects and are not cloned or frozen.
- `FeatureCapabilityRegistry`: `register`, `get`, `has`, `names`, `require`, `seal`, `report`. Declarations are supported, supported-but-`degraded` (with a description) or unsupported (with a reason); only unsupported ones fail `require`. Declarations are frozen copies of the known fields.
- `NestvexaError`, `NestvexaConfigError`: typed `code` plus diagnostic message; these are not HTTP error envelopes. `NESTVEXA_ERROR_CODES` documents each code.
- `sendEarlyHints(response, hints)`, `formatEarlyHint(hint)`, `EarlyHint`: opt-in `103 Early Hints` on an Express response, Fastify reply or Node `ServerResponse` for public, content-hashed assets (`modulepreload`, `preload`, `preconnect`). Links are validated (same-origin paths or `https:` URLs, no Link-grammar characters, at most 32); nothing is written for HTTP/1.0, non-GET/HEAD requests or after the final headers. See the [Vite guide](../../docs/guides/vite.md#103-early-hints-opt-in) and `tests/early-hints.test.ts`.
- `NESTVEXA_OPTIONS`, `NestvexaOptions`, `NormalizedNestvexaOptions`, `NestvexaAsyncOptions`, `NestvexaOptionsFactory`, `CoreModuleRegistration`, `FeatureCapability`, `NestvexaErrorCode`, `NestvexaConfigIssue`: integration tokens and contracts.

Providers are scoped to the importing module unless `global: true` is set. Separate applications receive separate registries. Do not put per-user state in a registry. No dependency on template engines, Live, Inertia, frontend frameworks or DOM globals. HTTP adapter support belongs to higher-level integration packages; no HTTP hooks run on import. Request admission and the action pipeline are enforced by higher-level packages (Live, actions); the kernel services below describe and evaluate policies and build request contexts.

## Typed routes

Generate a typed URL builder from your controllers at build or dev time, without starting the application:

```ts
// scripts/routes.ts (run with tsx before building the client)
import { writeFile } from 'node:fs/promises';
import {
  collectRoutes,
  generateRouteModule,
  moduleControllers,
} from '@nestvexa/core';
import { AppModule } from '../src/app.module.js';

const routes = collectRoutes(moduleControllers(AppModule), {
  globalPrefix: 'api',
});
await writeFile('src/generated/routes.ts', generateRouteModule(routes));
```

```ts
import { route } from './generated/routes.js';
route('users.show', { id: 42 }); // '/api/admin/users/42'
route('users.index', {}, { page: 2 }); // '/api/admin/users?page=2'
// route('users.show') and route('users.missing') are compile errors.
```

- Names default to `<controller>.<method>` (`UsersController.show` becomes `users.show`); override one with `@RouteName('users.profile')`. Duplicate names fail with `DUPLICATE_REGISTRATION`.
- Paths use Nest 12 (path-to-regexp v8) syntax: `:id`, `*splat` (string or array of segments) and optional `{/:id}` groups. A handler with several paths uses the first.
- The generated module is standalone (no imports), so it can ship in browser bundles. Every parameter is percent-encoded, so values cannot add segments, queries or hosts; missing parameters throw.
- `buildPath(template, params, query?)` is the runtime equivalent; it also rejects unknown and non-primitive parameters.
- Limits: `moduleControllers` walks static `@Module` imports and dynamic modules returned by `forRoot`; controllers added only inside `forRootAsync` factories, Nest versioning and host constraints are not reflected. Permission-aware links are not generated: check authorization where you render the link.

## Extensions and legacy plugins

`NestvexaExtension` is the one public extension model (see "Kernel services" below):
capability flags, `register`, `contributeContext`, `shutdown`, plus an optional `version`
and a supported `nestvexa` range that is checked against `NESTVEXA_VERSION` when the
application starts (an excluded version fails startup with `UNSUPPORTED_CAPABILITY`).

```ts
const charts = defineExtension({
  name: 'acme.charts',
  version: '1.2.0',
  nestvexa: '^0.1.0-alpha.0',
  capabilities: { 'island-renderer:acme.charts': { supported: true } },
  register: ({ capabilities, security, diagnostics }) => {
    /* startup only */
  },
});
CoreModule.forRoot(options, { extensions: [charts] });
```

The older plugin contract is a **deprecated adapter** over extensions. A plugin is
`{ manifest: { name, version, nestvexa, capabilities, description? }, setup?(context) }`;
`parsePluginManifest` validates manifests (own data properties only, unknown keys
rejected, npm-style names, semver versions, a supported Nestvexa range and capabilities
from `PLUGIN_CAPABILITIES`: `view-engine`, `state-synthesizer`, `action-policy`,
`storage`, `cache`, `realtime-transport`, `island-renderer`, `cli-generator`,
`instrumentation`, `ui-kit`). Nothing resolves, downloads or evaluates code; strings are
rejected so names and URLs never become imports.

Migration (no behavior is lost):

```ts
// Before (deprecated): a standalone registry the kernel never saw.
const registry = new PluginRegistry({ frameworkVersion: '0.1.0-alpha.0' });
registry.install(chartsPlugin);
registry.seal();

// After: install the plugin as an extension.
CoreModule.forRoot(options, { extensions: [pluginExtension(chartsPlugin)] });
// Or keep the registry for now and hand its plugins to the kernel.
CoreModule.forRoot(options, { extensions: registry.extensions() });
```

`pluginExtension(plugin, { name? })` keeps the plugin's `version` and `nestvexa` range,
declares each manifest capability as the flag `<capability>:<name>` (for example
`ui-kit:acme.nestvexa-charts`), and runs `setup` once from the extension's `register`
hook with `frameworkVersion` and the capabilities other extensions declared. The
extension name is the package name with `@scope/name` written as `scope.name`; pass
`{ name }` when that is not a valid extension name. `registry.extensions()` converts the
installed plugins without running `setup` again. `PluginRegistry` still rejects
duplicates, incompatible ranges and installs after `seal()`, and defaults
`frameworkVersion` to `NESTVEXA_VERSION`. `satisfiesVersion` implements the range subset
(`=`, `>`, `>=`, `<`, `<=`, `^`, `~`, spaces, `||`, prerelease precedence) and is not
deprecated.

`definePlugin` and `new PluginRegistry()` emit a Node `DeprecationWarning` once per
process (codes `NVDEP001` and `NVDEP002`); `pluginExtension` and `registry.extensions()`
do not warn. Run Node with `--no-deprecation` to silence them or `--throw-deprecation`
to find the callers.

### Deprecation warnings

`emitDeprecation(code, message)` emits `process.emitWarning(message, { type:
'DeprecationWarning', code })` the first time a code is used in a process and returns
`true`; later calls, and calls under `--no-deprecation`, return `false`. Codes are
an uppercase prefix, `DEP` and three digits: `NVDEP` is reserved for the framework
(`NESTVEXA_DEPRECATIONS` holds its messages), and an extension uses its own prefix:

```ts
import { emitDeprecation } from '@nestvexa/core';

export function oldHelper(): void {
  emitDeprecation('ACMEDEP001', 'oldHelper() is deprecated; use newHelper().');
}
```

The codes table is in the
[deprecation policy](../../docs/release/versioning-and-deprecation.md#runtime-deprecation-warnings).

## Kernel services

`CoreModule.forRoot(options, registration)` (and `forRootAsync`, and the third
argument of `NestvexaModule.forRoot`) also provides these injectable services:

```ts
CoreModule.forRoot(options, {
  requestContext: {
    resolveTenant: (request) => tenantOf(request),
    resolvePrincipal: (request) => principalOf(request),
  },
  diagnostics: { bufferSize: 512 },
  extensions: [auditExtension],
  errorLogger: appLogger,
  redaction: { keys: ['ssn'] },
});
app.useGlobalFilters(app.get(NestvexaExceptionFilter));
```

- **`RequestContextFactory`**: `create(request)` returns one frozen context per request
  with `correlationId`, a 128-bit `cspNonce`, `tenant`, `session`, `principal` and
  extension contributions; `context.public` holds only `correlationId`, `cspNonce`,
  `tenant` and `authenticated`. A well-formed incoming `x-request-id` (8–128 of
  `A-Za-z0-9._:-`) is reused unless `trustIncomingCorrelation: false`; anything else gets
  a random UUID. Resolver errors and malformed resolver output reject (fail closed).
  `correlationId(request)` is synchronous and stable for the request.
  `identity(request)` returns the request's **kernel identity**: one frozen
  `{ authenticated, principal?, tenant? }` shared by every caller for that request, taken
  only from `resolvePrincipal` and `resolveTenant` (the kernel never reads a tenant or
  user from the body, query or a header of its own). It is the opt-in `kernelIdentity`
  source of Live, server actions, uploads, realtime and Inertia: pass the factory as
  `kernelIdentity` and each transport attaches the kernel `principal` and `tenant` to the
  identity its policies receive (see "One user and tenant across transports" below).
- **`NestvexaRegistry`** (CORE-039): the inspectable list of installed features.
  `registerFeature({ name, package, version?, components?, actions?, views?,
renderers?, capabilities? })` takes names only (never classes or functions), rejects
  unknown fields, malformed names and duplicates, and declares each capability in
  `FeatureCapabilityRegistry` as `<feature>.<capability>`. `features()`, `components()`,
  `actions()`, `views()`, `renderers()`, `plugins()` (installed extensions with their
  versions) and `report()` return frozen data; `require(name)` fails startup for a
  missing feature. Feature packages register through a structural `featureRegistry`
  option while they are instantiated; the registry seals itself when the application
  has bootstrapped. Live, server actions, uploads, realtime, Inertia, islands
  (`IslandRegistry` option), cache (`Cache` config), i18n (`I18nOptions`) and forms
  (`registerFormsFeature(registry)`) register themselves when given the registry. The
  umbrella registers Live and its HBS renderer (`views`, with
  `views.hbs.<capability>` flags) automatically, and every engine added with
  `registerViewEngine` as `views.<extension>`. `DevtoolsModule` lists the report
  (`kernel.features`). Tests: `tests/kernel-registry.test.ts`,
  `tests/kernel-feature-registration.test.ts`.
- **`NestvexaExceptionFilter`**: HTTP exceptions keep their body (Live
  `{ statusCode, code }`, validation messages) plus `correlationId`; other errors become
  `500 { statusCode, code: 'INTERNAL_ERROR', message: 'Internal server error',
correlationId }`. Every error response carries `x-request-id`. Server errors are logged
  once, redacted, with the correlation ID, and emitted as a `nestvexa.error` diagnostic.
  Works on Express and Fastify without `@nestjs/core`.
- **Redaction**: `redact(value)`, `createRedactor(options)` and
  `createRedactingLogger(logger)` replace values under sensitive keys (`password`,
  `secret`, `token`, `authorization`, `cookie`, `csrf`, `session`, `apiKey`,
  `snapshot`, `signature`, … plus `keys`) with `[REDACTED]`, scrub `Bearer`/`Basic`
  credentials in strings, bound depth and size, mark cycles and never evaluate getters.
  Error messages are scrubbed of credentials but otherwise logged as written; do not put
  secrets in exception messages.
- **`SecurityPolicyRegistry`**: per-owner `csrf`, `origin`, `snapshot`,
  `action-authorization` and `upload-quota` policies, validated and frozen at
  registration (a snapshot policy must bind state to the identity). `verifyCsrf`,
  `originAllowed`, `authorize` and `uploadAllowed` fail closed (missing policy, thrown
  error or non-`true` result denies); `require(owner, kinds)` asserts registration at
  startup; `report()` lists configuration without functions. A CSRF policy receives
  `verify(request, subject?, token?)`, where `subject` is the identity the feature
  already resolved and `token` a proof read from somewhere other than the policy's
  header (the uploads multipart `_csrf` field). An authorization policy receives
  `authorize(subject, resource, action, request?)`; server actions need the request
  (their host `authorize` reads it) and deny without one. Live (owner `live`),
  `@nestvexa/uploads` (owner `uploads`, including its `upload-quota` and the multipart
  form field), `@nestvexa/actions` (owner `actions`; `action` is `id` or
  `id/v<version>`) and `@nestvexa/inertia` (owner `inertia`, with its opt-in
  `security`; `action` is `render`) register their policies here through a structural
  `policies` option and ask the registry for every origin, CSRF and authorization
  decision, so the registry is the single source of truth; the `nestvexa` umbrella wires
  Live automatically.
- **`DiagnosticsRegistry`**: typed `event`, `metric` and `span` records with bounded,
  primitive, key-redacted attributes; `define()` builds a catalog (`strict` rejects
  undefined names); `subscribe()` listeners are isolated; `recent()` reads a bounded
  buffer for tests and devtools; `instrumentation()` adapts it to the Live
  `instrumentation` hook (the umbrella does this by default).
- **Extensions** (`NestvexaExtension`, `defineExtension`): `{ name, version?,
nestvexa?, capabilities?, register?(context), contributeContext?(request), shutdown?() }`.
  The `nestvexa` range is checked when the host is created. At module init,
  capabilities are declared, `register` runs with the capability, security and
  diagnostics registries, and context contributors are attached, in installation order;
  then the capability and security registries are sealed. `shutdown` runs in reverse
  order and one failure does not block the others. Duplicate names fail at startup.

### One user and tenant across transports

Configure the resolvers once and pass the factory to every transport as
`kernelIdentity` (Live through the umbrella's `kernelIdentity: true`):

```ts
NestvexaModule.forRoot(
  options,
  { components, kernelIdentity: true, useFactory },
  {
    global: true,
    requestContext: {
      resolvePrincipal: (request) => userFromSession(request),
      resolveTenant: (request) => tenantFromSession(request),
    },
  },
);
ActionsModule.registerAsync({
  groups,
  inject: [SecurityPolicyRegistry, RequestContextFactory, NestvexaRegistry],
  useFactory: (policies, kernelIdentity, featureRegistry) => ({
    origin,
    resolveIdentity,
    authorize,
    policies,
    kernelIdentity,
    featureRegistry,
  }),
});
// Likewise UploadsModule.registerAsync, RealtimeModule.forRootAsync and
// InertiaModule.forRootAsync.
```

Each transport still calls its own `resolveIdentity` for its session binding and CSRF
secret, then:

- attaches the kernel `principal` (`{ id, roles? }`) and `tenant` to the identity every
  host policy receives (`authorize`, `authorizeChannel`, Inertia `security.authorize`);
  host-returned values for those fields are ignored or must match: a server-action
  subject that differs from the principal id, or an action or upload tenant that differs
  from the kernel tenant, is rejected (`401`);
- scopes the Live, uploads and realtime bindings to the principal and tenant, so a
  snapshot, upload token or realtime subscription minted for one user or tenant never
  verifies for another, even on the same session;
- re-runs every policy on every request (and realtime on every revalidation), so a
  role revoked server-side denies the next Live action, server action, upload, realtime
  connection and Inertia page;
- fails closed: a throwing or malformed kernel identity is `401` (Inertia `403`).

MVC views read the same request through `nvRequest` (`tenant`, `authenticated`) and
Inertia pages share `nvIdentity` (`{ authenticated, tenant? }`). Neither exposes the
principal id or roles. [tests/kernel-transports.test.ts](../../tests/kernel-transports.test.ts)
proves one user and tenant across MVC, Live, Inertia, server actions, uploads and
realtime on Express and Fastify.

## Security audit log

`SecurityAuditLog` turns refused requests into structured
`nestvexa.security-audit/1` events. It is off until `securityAudit` is set in the
kernel registration (`CoreModule.forRoot(options, { securityAudit })`):

| Option               | Default                | Meaning                                                                                                     |
| -------------------- | ---------------------- | ----------------------------------------------------------------------------------------------------------- |
| `sink`               | required               | Receives every event. A throwing or rejecting sink never changes a request; slow synchronous work delays it |
| `subjectKey`         | random key per process | At least 32 bytes, for HMAC-SHA256 subject and tenant pseudonyms                                            |
| `maxEventsPerMinute` | 600                    | Budget per event type. Dropped events are counted in a `suppressed` summary                                 |
| `maxPending`         | 1000                   | Unfinished asynchronous sink calls allowed at once                                                          |

Pass the log as `securityAudit` to the feature packages. `stats` counts emitted,
suppressed and failed events, and `flush()` emits pending summaries (also at
shutdown). Event fields, coverage and limits are in the
[observability guide](../../docs/guides/observability.md#security-audit-log); tests are in
`tests/security-audit.test.ts`.

## Slow-client bounds

`boundHttpServer(server, { headersTimeoutMs?, requestTimeoutMs? })` enforces
per-connection time bounds on a Node HTTP/1.1 server: the request head within
`headersTimeoutMs` (default 30000, 1000-600000), and the body within
`requestTimeoutMs` (default 300000, 1000-3600000). A late client gets `408`
and is disconnected. Upgraded connections and responses that are already
streaming are not affected. `configureNestvexa` applies it by default; call it
yourself before `listen()` in apps without the umbrella. See
[slow clients](../../docs/security/guide.md#slow-clients).

## Security

Core describes and evaluates policies; it does not install HTTP security on its
own. `SecurityPolicyRegistry` decisions fail closed (missing policy, thrown
error or non-`true` result denies), the kernel identity comes only from the
host's `resolvePrincipal` / `resolveTenant` resolvers, never from request
bodies or headers, and `normalizeOptions` never echoes supplied values in
errors. Redaction scrubs known secret keys and credentials but logs exception
messages as written. Live, actions, uploads, realtime and Inertia enforce the
policies on their routes ([tests/core-kernel.test.ts](../../tests/core-kernel.test.ts),
[tests/kernel-transports.test.ts](../../tests/kernel-transports.test.ts)).

## Performance

Configuration is validated and frozen once at startup. Request contexts are
built once per request and cached; the diagnostics buffer is bounded
(`bufferSize`, default 256), and redaction bounds depth and size. Core has no
benchmark of its own; the end-to-end numbers are in
[benchmarks](../../docs/testing/benchmarks.md).

## Compatibility

- Node `>=22` (package `engines`; CI runs Node 22 and 24 on Linux and Windows).
- Peers `@nestjs/common` ^12, `reflect-metadata` ^0.2.2, `rxjs` ^7.8.1; Nest
  12.2.0 is the tested version, not every 12.x patch.
- Express and Fastify (`tests/core-kernel.test.ts`). Legacy decorators
  (`experimentalDecorators`) are required; TC39 standard decorators are untested.
- ESM only; CommonJS hosts load it through `require(esm)`.

Packed consumption and the full release matrix must pass before release. APIs
may change during alpha with migration notes. See the [root README](../../README.md)
and the [configuration reference](../../docs/reference/configuration.md).

## Examples

Applications use core through the `nestvexa` umbrella; every example does, for
example [multi-tenant](../../examples/multi-tenant/README.md) and
[showcase](../../examples/showcase/README.md).

## Status and limits

Status: **Shipped (alpha)**. Configuration, registries, typed routes, the plugin registry and the kernel services (request context, exception filter, redaction, security policy and diagnostics registries, extensions) are implemented and tested on Express and Fastify.

- `NestvexaExceptionFilter` is opt-in (`app.useGlobalFilters(...)`); exception messages are logged as written apart from credential scrubbing.
- The kernel identity is opt-in per transport (`kernelIdentity`); hosts wire actions, uploads, realtime and Inertia themselves because the umbrella does not own those modules. Islands have no server transport of their own; they use server actions or Inertia props.
- Optional packages register in `NestvexaRegistry` only when the host passes the registry (`featureRegistry` options, `registerFormsFeature`); nothing is discovered from `node_modules`. Flags, mail, UI, AI and offline have no registration yet. View engines added with `registerViewEngine` are listed automatically, but only before the application bootstraps (the registry is sealed afterwards).
- `DiagnosticsRegistry` has no exporter (OpenTelemetry stays in `@nestvexa/observability`).
- `PluginRegistry` is a deprecated adapter over the extension model (`pluginExtension`, `registry.extensions()`) and warns once per process (`NVDEP002`). An out-of-tree extension package built against the packed `@nestvexa/core` is installed from its own tarball and booted by `pnpm test:pack` (`tests/pack-consumers/third-party`).
- Typed routes do not reflect controllers added inside `forRootAsync` factories, Nest versioning or host constraints, and do not generate permission-aware links.

## Testing

```sh
pnpm --filter @nestvexa/core test
```

Runs `tests/core.test.ts` and `tests/core-*.test.ts` (config, kernel services, plugins, typed routes); the tests boot real Nest testing modules and cover factory rejection, isolation, malformed input and registries. Build first with `pnpm --filter @nestvexa/core build` because the tests import `dist`. The import-side-effect check in `tests/architecture-runtime.test.ts` runs in the root suite.

## Maintainers

Maintained by the Nestvexa project (GitHub organization `Nestvexa`). Review ownership per path is in [CODEOWNERS](../../.github/CODEOWNERS) and roles and the decision process are in [GOVERNANCE.md](../../GOVERNANCE.md). No individual maintainers are named until the owner appoints them. Changes are recorded in the [changelog](../../CHANGELOG.md).
