# ADR 0008: Evidence-based compatibility and explicit upgrade boundaries

Date: 2026-10-25, amended 2026-11-27. Status: **accepted**. The tested matrix is
defined by CI and listed in the [compatibility reference](../reference/compatibility.md).

## Decision

Pin implementation dependencies and package-manager version through manifests and lockfile. Select a mutually compatible toolchain, not the largest independent version of each package. The initial selection uses Nest 12.2.0 and TypeScript 6.0.3: TypeScript 7 is newer, but the selected typescript-eslint range excludes it. See the [upstream research record](../architecture/upstream-compatibility.md). Dependency range declarations describe an intended consumer range; only stored run evidence establishes tested combinations.

Node 22 and 24 are intended maintained-LTS targets. Windows/Node24 execution does not establish Linux or Node22 support. Run pairwise smoke checks during development and the full critical Node/OS/adapter/browser matrix before release. Express and Fastify share public behavior where proven; platform-specific capabilities and errors remain visible.

Keep the Live protocol major explicit and reject unsupported majors with a stable reload/upgrade path. Client/server asset versions must be negotiated before interpreting changed payloads. Do not silently reinterpret an old snapshot/reference after state-schema changes. Component schema migrations need deliberate versioning or invalidation. Public API changes require a changeset, updated examples and migration notes; pre-1.0 status is not permission to silently break users.

Use ESM-only package roots initially to avoid duplicate singleton identities. Packed external consumers must verify exports, declarations and peer resolution without monorepo aliases. Optional frontend packages must not make the HBS consumer install all renderers. Official Inertia/client compatibility is selected and tested when that implementation begins; v3 docs are research, not a support badge.

## Amendment (2026-11-27): the tested matrix

The original status read "initial toolchain policy accepted; full compatibility matrix
pending". The matrix CI runs is now the support statement; anything outside it is
untested and listed as such in the [compatibility reference](../reference/compatibility.md):

- **Node.js and OS:** the `foundation` job runs the full gate set on ubuntu-latest and
  windows-latest × Node 22 and 24. `engines` is `^22.13.0 || ^24.0.0` in the root and
  in every package except `@nestvexa/client` (still `>=22`), checked by
  `tests/package-metadata.test.ts`. Node 26 and macOS are not run.
- **NestJS:** the lockfile pins 12.2.0 for every suite. The `nest-matrix` job runs the
  kernel test groups (`scripts/nest-matrix.mjs`, 21 files over Express and Fastify)
  against the **oldest** release of the published `^12.0.0` peer range (12.0.0) and
  the **newest** 12.x release older than the workspace `minimumReleaseAge`. Releases
  between the two, and every other suite on a non-locked version, are untested.
- **Browsers:** the Playwright 1.64.1 builds of Chromium, Firefox and WebKit, as
  listed in the browser support policy of the compatibility reference.
- **Linux:** besides CI, a Docker Ubuntu 24.04 / Node 24.22.1 checkpoint passed every
  gate except the intentional `release:check` on 2026-11-02
  ([evidence](../implementation/linux-checkpoint-2026-11-02.json)). The original
  2026-10-25 note that the local Docker Linux engine was unavailable is historical
  and no longer describes the evidence.

## Alternatives and consequences

Broad untested peers were rejected because a successful compile cannot establish runtime semantics. Automatic latest-version adoption was rejected because security/tool/compiler changes can break contracts. Pinning forever was rejected because advisories and end-of-life schedules require active maintenance. Narrow initial support costs upgrade/matrix work but makes failures attributable.

Runtime-critical dependency updates require scoped regression tests plus integration/pack verification. A workspace override is not a downstream security guarantee: inspect the effective dependency in each clean consumer. The Multer 2.5.0 fix illustrates why audit, lockfile and published-consumer policy must agree.

Testing the two ends of the Nest peer range was chosen over every release (23 stable
12.x releases on 2026-11-27): each matrix leg installs and builds a copy of the
workspace, so cost grows with every leg. Narrowing the peer range to the locked
12.2.0 was rejected because it would force consumers onto one patch release.

## Cost

- Two extra CI jobs per run (one install, one package build and 21 test files each),
  on Linux and Node 24 only.
- Every upgrade of a locked upstream is a separate change that must pass
  `pnpm checkpoint:check`; the registry snapshot in
  [upstream compatibility](../architecture/upstream-compatibility.md) lists what is
  newer and untested.
- Browser upgrades come with Playwright upgrades and change the tested engine builds.

## Failure modes

- **A Nest release between the oldest and the newest breaks the kernel.** The matrix
  does not detect it; it surfaces when that release becomes the newest, or in a
  consumer.
- **The newest leg fails because Nest changed behaviour.** CI turns red on a commit
  that did not change Nestvexa. Treat it as an upstream compatibility bug: fix it, or
  narrow the peer range with a changeset.
- **`minimumReleaseAge` hides a just-published fix.** The newest leg tests the
  previous release for up to a day. Accepted: the same delay protects installs from
  compromised releases.
- **Upstreams outside `@nestjs/*` move.** Fastify, Express and other transitive
  versions in the matrix copy follow the chosen Nest release's own ranges, so a leg
  may run a different Fastify than the lockfile. The matrix report
  (`artifacts/reports/nest-matrix-<version>.json`) records the Nest versions only.

## Compatibility consequences

Supported means "in the CI matrix above". A consumer on Nest 12.3–12.5, Node 26,
macOS, a mobile browser or an older browser engine is outside it; problems are
treated as bugs when they reproduce on a tested combination. Narrowing a peer or
`engines` range is a breaking change and needs a changeset and migration note;
widening one needs a CI leg that runs it first.

## Evidence

[Integration tests](../../tests/integration.test.ts), [package contract tests](../../tests/contracts.test.ts) and [pack verification](../../scripts/pack.mjs) cover the packaged surface. `tests/nest-matrix.test.ts` checks the version selection and the CI job; `tests/package-metadata.test.ts` checks `engines` and the other manifest fields. Public API snapshots are committed under `api-reports/` and checked in CI by `pnpm api:check` ([public API reports](../contributing/api-reports.md)). Multi-compiler tests and the optional-renderer matrix remain open.
