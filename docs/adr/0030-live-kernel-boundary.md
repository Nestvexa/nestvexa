# 0030 — Live depends on the view contracts, not on the core kernel

Status: accepted, 2026-11-06. Resolves ARCH-010.

## Context

The master specification (section 3.1, ledger row ARCH-010) describes `@nestvexa/live`
as "server runtime … depends on core/views". The implementation has always declared
`@nestvexa/live → @nestvexa/views` only, and the
[dependency graph](../architecture/package-dependency-graph.md) noted the deviation
without a dedicated decision. This ADR evaluates aligning the code with the wording.

What Live would gain from a `core` dependency today:

- `NestvexaConfigService`: Live already receives its configuration through
  `LiveModule.register()` / `registerAsync()`; the normalized core options carry no Live
  policy (origin, identity, authorization, store) and could not without making core
  aware of Live.
- `NestvexaError` / `FeatureCapabilityRegistry`: Live reports protocol failures as HTTP
  envelopes (`LIVE_ERROR_CODES`) and negotiates per-request client capabilities
  (`LIVE_CAPABILITIES`), which are different concerns from start-up configuration errors
  and adapter capability declarations.

## Decision

Keep `@nestvexa/live` independent of `@nestvexa/core`. Live depends on
`@nestvexa/views` (the renderer adapter and `SafeHtml` contracts) plus the NestJS peers.
The integration between the kernel configuration and Live lives in the `nestvexa`
umbrella, which:

- requires `live.enabled: true` for an explicit Live registration and rejects
  `security.csrf` / `security.requireAuthorizedActions` set to `false`;
- verifies `live.client` (when configured) equals the Live browser mode;
- shares one HBS renderer between MVC and Live;
- passes the kernel `SecurityPolicyRegistry` as Live's structural `policies` option and
  `RequestContextFactory` as `requestContext` (amendment below).

## Rejected alternatives

- **Add `live → core` now.** It would add an edge that no Live code uses, force every
  standalone Live user to install and register the kernel, and invite core to grow Live
  policy fields, coupling two packages that release independently.
- **Move Live policy into core options.** Identity resolvers, authorization callbacks and
  stores are functions/objects resolved through Nest DI, not serializable configuration;
  putting them in `NestvexaOptions` would break its plain-data validation contract.

## Consequences

- Live keeps working without the kernel (`LiveModule.register` with any views adapter),
  as the `live-counter` example and the Live test suites show.
- The specification wording remains "core/views"; this ADR is the recorded deviation.
  If Live later needs a kernel service (for example a shared diagnostics registry), add
  the edge then, together with the code that uses it, and amend this ADR.
- `scripts/boundaries.mjs` and the docs graph check keep the declared graph honest.

## Amendment (2026-11-06): one source of truth for security policies

Live used to enforce its own copy of origin, CSRF and authorization while the umbrella
registered look-alike entries in `SecurityPolicyRegistry`. Live now declares structural
interfaces (`LivePolicyRegistry`, `LiveHostOptions.requestContext`) that the core
classes satisfy, still without importing core. With `policies`, Live registers the
objects built by `liveSecurityPolicies(options)` once (owner `live`) and asks the
registry for every origin, CSRF and authorization decision; without it the same objects
are enforced directly. `@nestvexa/uploads` follows the same pattern (owner `uploads`,
including `upload-quota`). The package graph is unchanged; `scripts/boundaries.mjs`
still forbids `live → core`.

## Amendment (2026-11-14): kernel identity, feature registry, every transport's policies

Round 5 keeps the package graph unchanged and extends the same structural pattern to
every transport:

- **Policies.** `@nestvexa/actions` (owner `actions`) and `@nestvexa/inertia` (owner
  `inertia`, with the opt-in `security` option and `InertiaSecurityGuard`) register
  their origin, CSRF and authorization policies through a structural `policies` option,
  as Live and uploads do. The uploads multipart `_csrf` field is decided by the
  registered CSRF policy: the kernel contract became `verify(request, subject?, token?)`
  and `authorize(subject, resource, action, request?)` (both additive).
- **Identity.** `RequestContextFactory.identity(request)` returns the frozen principal
  and tenant of the request. Live, actions, uploads, realtime and Inertia accept it as a
  structural, opt-in `kernelIdentity` source (`{ identity(request) }`), attach the
  principal and tenant to the identity every host policy receives, scope their bindings
  to them and fail closed on errors or host mismatches. The umbrella passes it to Live
  only with `kernelIdentity: true`, so existing applications keep their bindings.
- **Features.** `NestvexaRegistry` lists installed features. Each package registers
  itself through a structural `featureRegistry` option (`{ registerFeature(feature) }`)
  with names and capability declarations only.

Live still does not import `@nestvexa/core`; `scripts/boundaries.mjs` still forbids it and
also keeps `@nestvexa/actions` free of other Nestvexa packages. The small structural
helpers (`kernel.ts` in each package) are duplicated on purpose instead of adding a
shared dependency; Live, uploads and realtime use the same binding-scoping function so a
Live-signed realtime token verifies when both enable `kernelIdentity`.

## Compatibility consequences

- `@nestvexa/live` works without `@nestvexa/core`: it depends on
  `@nestvexa/views` and the Nest peers, and `LiveModule.register` accepts any
  views adapter. Adding a `live → core` edge would change what standalone Live
  users install, so it needs an amendment to this ADR and a changeset.
- The kernel integration is structural. `policies`, `requestContext`,
  `kernelIdentity` and `featureRegistry` accept any object with the documented
  methods, so the kernel and the transports agree on method shapes, not on
  shared classes. The 2026-11-14 contract changes
  (`verify(request, subject?, token?)` and
  `authorize(subject, resource, action, request?)`) were additive.
- `kernelIdentity` is opt-in, and the umbrella passes it to Live only with
  `kernelIdentity: true`, so existing applications keep their bindings until
  they enable it.
- Not promised: kernel features for standalone Live. Without the structural
  options a Live-only host gets no shared policy registry, kernel identity or
  `NestvexaRegistry` entry.

## Evidence

- [Kernel integration tests](../../tests/kernel-integration.test.ts): Live and uploads
  decisions come from the registry on Express and Fastify.
- [Kernel transport tests](../../tests/kernel-transports.test.ts): actions, Inertia and
  the uploads form path decide through the registry; one user and tenant across MVC,
  Live, Inertia, actions, uploads and realtime; every feature in `NestvexaRegistry`.
- [Kernel registry tests](../../tests/kernel-registry.test.ts): `NestvexaRegistry`,
  `RequestContextFactory.identity` and the extended policy contracts.

- [Package dependency graph](../architecture/package-dependency-graph.md) (checked by
  `pnpm docs:build`).
- [Architecture runtime test](../../tests/architecture-runtime.test.ts): core loads only
  core modules in a plain Node process; Live loads no DOM or frontend modules.
- [Umbrella tests](../../tests/umbrella-live.test.ts): kernel/Live consistency checks.
