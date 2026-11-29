# 0039 — Package layout: folded packages and no `apps/playground`

Status: accepted (2026-11-27). Records layout decisions in force since rounds 1–4
that had not been written down (spec 3 "Proposed layout (adjust carefully with
ADR)", ARCH-004).

## Context

Spec 3 proposes a repository tree with 32 packages, `apps/playground`,
`apps/docs`, an optional `.devcontainer` and a `tests/` tree split into
`contracts/`, `compatibility/`, `security/`, `browser/`, `e2e/`, `performance/`,
`fixtures/` and `pack-consumers/`. The same section says: "Do not create dozens of
empty packages just to mirror a diagram. Every publicly published package has a
stable purpose, tests, docs, independent package entry points and meaningful
source." The workspace today has 30 packages under `packages/`, `apps/docs`, 37
examples and a flat `tests/` directory. This ADR lists every deviation and why.

## Decision

### Packages folded into other packages

| Proposed package | Where it lives                                                                                                                                                                  | Rationale                                                                                                                                                                                                                                                                                                                                                                                                                            |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `morph`          | `packages/client/src/morph.ts`, inside `@nestvexa/client`                                                                                                                       | The morph is only correct together with the client's ownership, focus, `nv:ignore`, native-control and model reconciliation rules; every one of those modules reads morph internals. A separate package would need a public internal API, and would add a second budgeted chunk for code every Live page loads ([ADR 0015](0015-production-client-bundle.md), [ADR 0036](0036-client-feature-chunks.md)). No other renderer uses it. |
| `navigation`     | `packages/client/src/navigation.ts` (`nv:navigate`) and the Inertia clients for Inertia roots                                                                                   | Live navigation is a client directive over the same transport and morph. Inertia roots use the official Inertia router; a third router package would compete with both ([ADR 0004](0004-renderers-and-islands.md)).                                                                                                                                                                                                                  |
| `queue`          | `@nestvexa/realtime` (`JobRunner`, `JobQueue`, `MemoryJobQueue`), `@nestvexa/realtime-redis/realtime` (`RedisJobQueue`) and `@nestvexa/actions` (`acceptJob`, `jobRunnerQueue`) | Jobs exist to report long-running work and its progress to authorized browsers, so the queue contract lives next to realtime delivery and actions only accept jobs into it. A queue package without an owner of its own would be a thin re-export. Applications that need a general job system keep their own; `JobQueue` is a structural interface, so one can back it.                                                             |
| `storage-s3`     | `packages/uploads/src/s3.ts` and `sigv4.ts`, inside `@nestvexa/uploads`                                                                                                         | The S3 adapter signs requests with SigV4 on `node:crypto` and has no dependency, so a separate package buys no install-size win. Storage adapters share the uploads token, quota and scanning pipeline, which `scripts/boundaries.mjs` keeps free of any cloud SDK ([ADR 0023](0023-uploads-and-storage.md)).                                                                                                                        |
| `testing`        | Subpath entry points next to what they test: `@nestvexa/live/testing` and `@nestvexa/inertia/testing`                                                                           | Test helpers must match the runtime version exactly. A subpath ships in the same tarball as that runtime, so the two can never drift, and it needs no extra peer range. Each subpath has its own suite (`tests/live-store-contract.test.ts`, `tests/inertia-testing.test.ts`).                                                                                                                                                       |
| `devtools`       | `@nestvexa/observability` (`DevtoolsModule`, `/_nestvexa/devtools`)                                                                                                             | The panel is a view over the observability data (spans, metrics, the Live inspector and kernel registries). It needs nothing else, and splitting it would move the redaction rules away from the data they protect. The browser extension is out of scope for v1 ([ADR 0034](0034-devtools-browser-extension-scope.md)).                                                                                                             |
| `schematics`     | `@nestvexa/cli` generators (`nestvexa make:*`, `nestvexa add`)                                                                                                                  | Spec 3 itself says "only if maintained; avoid redundant tools". The CLI already generates components, resources, engines, Inertia roots and plugins with formatting and dry runs. Angular-style schematics would be a second, competing generator.                                                                                                                                                                                   |

Each folded feature keeps a documented, tested public entry point, so promoting
one to its own package later is a packaging change, not an API redesign.

### No `apps/playground`

`examples/integration-matrix` is the playground: one Nest server that serves every
rendering mode together (HBS, Live, Inertia React/Vue/Svelte with SSR, islands,
actions, realtime and plain REST). `examples/showcase` is the larger reference
application. Examples, unlike `apps/`, are built, type-checked and exercised by the
browser suite on fixed ports, and are installed only with what they use ([ADR
0028](0028-workspace-and-build-tooling.md)). A playground in `apps/` would be a
second copy with no test owner. `apps/` therefore holds only the documentation site
([ADR 0027](0027-documentation-site.md)).

### Flat `tests/` directory

Suites live in `tests/*.test.ts` with prefixes (`kernel-`, `live-`, `client-`,
`inertia-`, `security-` ...) and run in named groups (`test:unit`,
`test:integration`, `test:security`, `test:services`) declared in the root
`package.json`. The subfolders the spec names as layout already exist where they
carry different tooling: `tests/browser/` (Playwright), `tests/fixtures/`,
`tests/pack-consumers/` (packed tarball consumers), `tests/bench/` (performance)
and `tests/services/` (real Redis). Grouping by script rather than by folder keeps
one file in several groups (for example `live.test.ts` is in both the integration
and the security group) without duplicating it.

### No `.devcontainer`

The spec marks it optional ("optional tested DX"). No devcontainer is run by CI,
so adding one would ship an untested setup. Contributors use the documented local
setup in `CONTRIBUTING.md`.

## Alternatives rejected

- **Mirror the proposed tree with thin packages.** Seven packages that re-export
  code living elsewhere would each need a version, changelog, README, peer ranges
  and API report, and would multiply the install-order and singleton failure modes
  of [ADR 0029](0029-peer-dependencies-and-singletons.md) for no new capability.
- **Split `morph` out of the client now.** It would freeze the morph's internal
  hooks as public API before any second consumer exists.
- **Folder-per-category tests.** Moving 254 files would break every ledger and
  report reference to them and the group scripts already provide the categories.

## Consequences and failure modes

- Package count, names and entry points are those in `packages/*/package.json`;
  `tests/package-metadata.test.ts` checks every one carries the spec 3.2 metadata.
- An application that wants only the morph or only S3 storage installs the
  enclosing package. That costs install size (the client is budgeted; uploads has
  no dependencies) but no runtime code: unused modules are not loaded.
- If a folded feature needs an independent release cadence later, it becomes a
  new package with a new ADR; the existing subpaths would then re-export it for one
  major version.

## Compatibility consequences

Public import paths are the ones listed above (`@nestvexa/live/testing`,
`@nestvexa/inertia/testing`, `@nestvexa/uploads` S3 storage, `@nestvexa/observability`
devtools, `@nestvexa/cli` generators). Moving any of them to a new package is a
breaking change for consumers and needs a deprecation period under
[ADR 0008](0008-compatibility-and-upgrades.md). No package name from the spec's
proposed tree is reserved or published.

## Evidence

- `scripts/boundaries.mjs` (dependency rules between the packages that exist).
- `tests/package-metadata.test.ts` (manifest metadata of every package).
- `tests/docs-site.test.ts` (the documentation site in `apps/docs`).
- `examples/integration-matrix/README.md` and its browser specs listed there.
