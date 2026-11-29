# ADR 0002: Versioned Live requests with opaque server-state references

Date: 2026-10-25; model synchronization amendment 2026-10-26; status updates 2026-11-07 and 2026-11-14. Status: **accepted and implemented in `@nestvexa/live` (experimental); distributed state, protocol negotiation and idempotent replay ship (see the status updates below); signed browser snapshots are not implemented; full release acceptance pending**. The implementation uses opaque server-state references.

## Decision and boundary

The initial Live transport uses a versioned JSON envelope and opaque, cryptographically random server-state reference. A registered generated route identifies the component/action; its body carries the reference, expected revision, request ID and bounded public updates/input. Responses include the stable component instance ID and next revision. The browser may not choose a class, provider token, template filename, module import or method outside the registration table. Initial rendering is performed through an ordinary authorized Nest route.

The server stores the component definition reference, allowlisted public state, expiry, revision and host-derived owner binding. Binding includes session, principal and tenant; none is taken from request JSON. An anonymous flow needs an explicit host-generated anonymous session identity, rather than an empty owner shared by visitors. The reference is a capability secret in addition to these checks: do not log it, put it in URLs or share rendered private component markup between users. Store references do not make state rendered into HTML confidential.

The protocol's first implementation must reject unsupported protocol majors, unknown fields, unsafe keys, nonfinite numbers, excessive nesting/bytes and invalid action/state paths. Every mutation requires host-verified identity, CSRF, origin policy, content type, payload limits and authorization. Missing policy configuration fails closed. Read/refresh operations still require ownership and authorization; a refresh is not a way to bypass action restrictions.

Dispatch uses explicitly generated Nest controller methods and public decorators, with component/action metadata copied deliberately. Nest runs guards, pipes, interceptors and filters; the framework does not construct guards manually. The scope and ordering proof described in [ADR 0003](0003-nest-execution-pipeline.md) is a blocking prerequisite. Generated handler identity is distinct from the original component method; metadata-sensitive extensions must be tested and documented rather than assumed compatible.

Model synchronization has one fixed generated `POST <endpoint>/<component>/_sync` route, separate from registered action methods. The authorization policy must explicitly allow `$sync` for this component and current identity. Synchronization follows the same trust checks and revision transaction as actions. It executes component/global Nest policies, interceptors and filters, without borrowing any action method's metadata or calling an action. Component/global guards or `authorize` must enforce every-write policies. `input` must be absent or null. Its lifecycle is `hydrate → apply writable updates → dehydrate → render`, without action hooks.

Client model modes are deferred by default; live, blur/change, decimal/boolean casts and bounded debounce/leading throttle configure when a synchronization request is queued. No directive is executable code. IME intermediate input is held locally, and invalid conversion blocks requests rather than sending an earlier valid value. Timers are canceled on configuration/ownership changes and disposal. These client rules improve predictable transport behavior but never grant server write authority.

Writable-state kind/allowlist checks and optional pure `State({writable:true, validate})` callbacks run before the transaction and before component hooks. Validators receive detached immutable JSON and must return `true`. Rejected updates return422 with the snapshot/revision still usable. An atomic transaction revision check after validation prevents a successful validator from admitting stale state. Failures after component execution begins still invalidate the token because external effects may be uncertain.

## Alternatives, cost and failures

Signed browser snapshots were rejected for the initial slice: they increase canonicalization/key-rotation surface and still require replay and owner controls. They may become a separately tested capability. A stateless reference without revision storage was rejected because it cannot safely coordinate mutations. Arbitrary RPC dispatch was rejected because it broadens the exposure boundary.

The cost is server storage, expiry cleanup and an explicit scale-out store contract. Memory-store deployments are single-process and lose components on restart. Unknown, expired, revoked or conflicting references return stable public errors with no state disclosure. Actions with uncertain effects must not be transparently retried; see [ADR 0005](0005-state-and-concurrency.md).

Requiring an ordinary action for every live field edit was rejected: it couples synchronization to application method names and action hooks. Reusing an arbitrary action's method guard was also rejected because no unambiguous method applies. The fixed synchronization route adds an explicit policy surface and rate-limit cost. Applications may deny `$sync` and use deferred fields submitted through authorized actions. Pure validation before reservation adds a race window, resolved by the transaction's revision check rather than by treating validation as a lock.

## Compatibility consequences

- The wire contract is `nestvexa-live/1`. A server answers any other protocol
  major with `426 UNSUPPORTED_PROTOCOL`, and the browser client reports it as
  `PROTOCOL` and suspends the component until the page reloads.
- Additive response fields, error codes and capability tokens ship within the
  major. Removing or renaming a field, changing a status or making an optional
  request field required is a new protocol major, shipped with a migration note
  and a reload path ([ADR 0031](0031-live-protocol-evolution-and-action-replay.md),
  [protocol reference](../reference/live-protocol.md#capability-negotiation-and-versioning)).
- The browser half is `@nestvexa/client` from the same release. With
  `assetVersion` configured, a page from an older deploy gets
  `409 ASSET_VERSION_MISMATCH` and a reload instead of a misread reply.
- Server-state references are opaque capability secrets: applications must not
  parse them, log them or put them in URLs. Stored state is not migrated across
  component state changes; state that no longer hydrates fails with
  `409 STATE_SCHEMA_CHANGED`. Memory-store references do not survive a restart.
- Signed browser snapshots are not implemented and not promised.

## Acceptance evidence

The [protocol tests](../../tests/live-protocol.test.ts), [Live integration tests](../../tests/live.test.ts), [security regressions](../../tests/live-security.test.ts), [registration/scope tests](../../tests/live-registration.test.ts) and [browser interaction fixtures](../../tests/browser/live.spec.ts) cover the initial slice. [Model reader tests](../../tests/client-models.test.ts), [scheduler tests](../../tests/client-model-scheduler.test.ts), [synchronization tests](../../tests/live-model.test.ts) and [browser model scenarios](../../tests/browser/models.spec.ts) cover the amendment's defined boundaries. The [current status](../implementation/STATUS.md) records executed results. Full protocol evolution, distributed state, complete decorators/directives and the master-plan compatibility/security acceptance gates remain incomplete; this ADR is not a release-readiness claim.

## Status update (2026-11-07)

The decision is unchanged. Opaque server-state references remain the model.
Since the status line was written:

- Distributed state exists. `LiveStore` is pluggable, and `RedisLiveStore` in
  `@nestvexa/realtime-redis` passes the shared store contract suite
  (`tests/live-store-contract.test.ts`) and a real Redis 7 two-replica browser
  run ([ADR 0032](0032-distributed-state-and-redis.md)).
- Protocol evolution, capability negotiation and opt-in idempotent replay are
  recorded in [ADR 0031](0031-live-protocol-evolution-and-action-replay.md)
  (`tests/live-protocol-contract.test.ts`, `tests/live-client-negotiation.test.ts`,
  `tests/live-action-options.test.ts`).
- Signed browser snapshots are still not implemented. The browser never holds
  authoritative state.

Still open: full release acceptance.

## Status update (2026-11-14)

Replay and identity locks across replicas now run against real Redis, not only
the in-process RESP test double: `tests/services/distributed.spec.ts` ("an
idempotent retry replays on another replica (Express → Fastify) without
repeating the side effect" and "an identity-scoped action holds one lock across
replicas and releases it") and the `LiveActionCoordination` step of
`scripts/services-check.mjs`, both run by `pnpm test:services`. Redis Cluster
and Sentinel failover remain unsupported ([ADR 0032](0032-distributed-state-and-redis.md)).
