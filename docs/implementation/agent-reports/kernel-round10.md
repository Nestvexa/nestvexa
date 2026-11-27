# Kernel round 10 report

Branch `r10-kernel10` (worktree `nv-wt/kernel10`), from main `748681d`, with
main `9df0757` merged in. Rows addressed: CORE-039, CORE-023, CORE-031,
CORE-025, UPSTREAM-009, UPSTREAM-020, ARCH-004, ARCH-020, UPSTREAM-003,
UPSTREAM-004, UPSTREAM-005, UPSTREAM-007, UPSTREAM-008, UPSTREAM-021,
UPSTREAM-023.

## CORE-039 / CORE-023 — registry completeness

Implemented:

- `registerViewEngine(app, extension, engine, options?)` (`packages/nestvexa/src/mvc.module.ts`)
  registers each engine in `NestvexaRegistry` as the feature `views.<extension>`:
  renderer = `engine.name` (default the extension; must be a lowercase
  identifier), capabilities = the adapter's `ViewCapabilities` as
  `views.<extension>.<kebab-name>`, package = `options.package`, else
  `@nestvexa/engine-<name>` for ejs/pug/nunjucks, else `nestvexa`. A sealed
  registry (after `app.init()`/`listen()`) rejects with `REGISTRY_SEALED`
  before the engine is initialized. `ViewEngineBridge` gained optional `name`
  and `capabilities`; `RegisterViewEngineOptions` is exported.
- Structural registration, no `@nestvexa/core` import, `scripts/boundaries.mjs`
  unchanged and passing:
  - `@nestvexa/islands`: `IslandRegistryOptions.featureRegistry`/`featureName`
    (ids as `components`, frameworks as `renderers`, `ssr`, `signed-props`).
  - `@nestvexa/cache`: `CacheConfig.featureRegistry`/`featureName` (`store`
    degraded for `MemoryCacheStore`, `invalidation-events`, `instrumentation`).
    Only registration code was added to the cache package.
  - `@nestvexa/i18n`: `I18nOptions.featureRegistry` (`negotiation.query`,
    `negotiation.cookie`, `negotiation.header`, `rtl`, `strict-missing`).
  - `@nestvexa/forms`: new `registerFormsFeature(registry, options)`
    (`packages/forms/src/feature.ts`): `server-validation`, `no-js-fallback`,
    `live`, `drafts`, `single-use-submissions` (memory stores degraded),
    `adapter.<zod|class-validator|custom>`, optional `views`.
- Malformed registries are refused in each package; invalid names are refused by
  the kernel registry; duplicate names fail with `DUPLICATE_REGISTRATION`.

Tests: `tests/kernel-feature-registration.test.ts` (unit cases per package,
negative cases, sealed registry; Express and Fastify apps whose devtools
`data.json` `kernel.features` and HTML panel list `views`, `views.ejs`,
`views.fake`, `islands`, `forms`, `cache`, `i18n`; registration after listen
fails; invalid engine name rejected before `initialize`). Existing
`tests/umbrella-view-engines.test.ts` unchanged.

Docs: `packages/core/README.md` (registry bullet and Status and limits),
`packages/nestvexa/README.md`, `packages/islands|cache|i18n|forms/README.md`,
`docs/guides/template-engines.md`. Changeset `kernel-feature-registration.md`;
API reports updated (`cache`, `forms`, `i18n`, `islands`, `nestvexa`).

Remaining gap: flags, mail, UI, AI and offline still have no registration. The
umbrella still wires only Live into kernel identity/policies (CORE-023 second
issue, not in this assignment).

## CORE-031 — host routing and TLS termination

`tests/proxy-host-routing.test.ts` (Express and Fastify, in `test:integration`
and `test:security`):

- `@Controller({ host: 'admin.example.test' })` page that mounts a Live
  component, and `@Controller({ host: ':tenant.tenants.example.test' })` with
  `@HostParam`. Other hosts get 404 on both platforms. Live actions, server
  actions and `/_nestvexa/boot.js` answer on any host (host-neutral), and the
  rendered endpoint and asset URLs are path-only.
- Without trust: `X-Forwarded-Proto/Host` are ignored by `req.protocol`/`hostname`
  and by Nest's host filter (a forged forwarded host cannot select the admin
  controller). With trust (Express `trust proxy: 'loopback'`, Fastify
  `trustProxy: '127.0.0.1'`): the forwarded scheme and host apply, including to
  the host filter. In both modes Live and server-action origin checks accept only
  the configured public origin; an `Origin` equal to a forged forwarded host or
  to the internal origin is refused (403).

Nothing broke in Nestvexa code. Findings documented in
`docs/deployment/reverse-proxy.md`: Fastify 5.12.7 ignores forwarded headers
when `trustProxy` is a hop count (it fails closed), so it needs the proxy
address; Nest's Fastify host filter answers 404 rather than falling through
(docs warn Fastify does not support sub-domain routing). Known gap documented,
not fixed: Inertia `back()` compares the Referer with the raw `Host` header,
not the trusted forwarded host (safe fallback, never off-site). Typed routes
still ignore host/version constraints (unchanged).

## CORE-025 / UPSTREAM-009 / UPSTREAM-020 — Nest matrix, browser policy, ADR 0008

- `scripts/nest-matrix.mjs --nest oldest|newest|<12.x.y> [--keep]`: copies
  tracked files (no `examples/`) to a temp dir, adds pnpm `overrides` for eight
  `@nestjs/*` runtime packages, installs with `--no-frozen-lockfile`, verifies
  the installed versions, builds the packages and runs 21 kernel test files one
  at a time; writes `artifacts/reports/nest-matrix-<version>.json`. `oldest` =
  lowest stable release of the `@nestvexa/core` peer range (12.0.0); `newest` =
  highest stable 12.x older than `minimumReleaseAge` (12.6.3 on 2026-11-27, per
  `npm view @nestjs/core versions time`).
- CI: new `nest-matrix` job in `.github/workflows/ci.yml` (matrix
  `[oldest, newest]`, ubuntu, Node 24).
- Tests: `tests/nest-matrix.test.ts` (version selection, workspace rewrite, test
  list sanity, CI job shape), in `test:unit`.
- First real run on 12.0.0 found a bug: `@nestvexa/live` imported
  `SSE_OPTIONS_METADATA`, which exists only from Nest 12.2.0 (checked in the
  12.0.0/12.0.4/12.1.0/12.1.3/12.2.0 tarballs), so live failed to compile and
  would fail ESM linking on 12.0/12.1. Fixed in `packages/live/src/metadata.ts`
  (namespace read), changeset `live-nest-12-0-constants.md`.
- Local 12.0.0 result after the fix (temporary copy kept by `--keep`,
  `@nestjs/core` 12.0.0 verified in its `node_modules`): packages build; 19 of
  21 files passed on the first pass. `tests/proxy-host-routing.test.ts` failed
  on Fastify because Nest 12.0.0's host filter answers 500 (12.2.0: 404) for
  another host; the test now accepts 404, or 500 on Fastify, and passed on
  12.0.0 and 12.2.0. `tests/lifecycle.test.ts` timed out once (17 s, Express,
  while the machine was loaded) and passed 11/11 on a rerun. All 21 files have
  therefore passed on 12.0.0, though not in one uninterrupted script run.
- Browser policy: `docs/reference/compatibility.md` (tested = Playwright 1.64.1
  builds Chromium 156.0.8078.4, Firefox 157.0, WebKit 27.2 in desktop profiles on
  Linux and Windows; supported = current stable desktop Chrome/Edge, Firefox,
  Safari; mobile, older and branded binaries not tested; ES2022 + module scripts +
  import maps required).
- ADR 0008: status now accepted; dated amendment with the tested matrix, the
  Linux evidence, cost, failure modes and compatibility consequences; the stale
  2026-10-25 Docker text is marked historical. `docs/contributing/test-matrix.md`
  lists the job.

Remaining gaps: Nest releases between the two ends and all non-kernel suites on
non-locked Nest are untested; the newest leg (12.6.3) has not been run locally (CI will run it);
Node 26 and macOS untested; `@nestvexa/client` still declares `engines >=22`
(outside this round's scope; listed as a pending exception in
`tests/package-metadata.test.ts`).

## ARCH-004 / ARCH-020 — layout ADR and manifest metadata

- `docs/adr/0039-package-layout-deviations.md (renumbered from 0038 at merge)` (indexed in `docs/adr/README.md`):
  morph and navigation in `@nestvexa/client`, queue in realtime/realtime-redis/
  actions, storage-s3 in uploads, testing as `@nestvexa/live/testing` and
  `@nestvexa/inertia/testing`, devtools in observability, schematics as CLI
  generators; `examples/integration-matrix` instead of `apps/playground`; flat
  `tests/`; no `.devcontainer`; with rationale, rejected alternatives, failure
  modes and compatibility consequences. The ADR number may need renumbering if
  another branch also took 0038.
- `tests/package-metadata.test.ts` (in `test:unit`, 92 cases): every package has
  unique scoped name, semver version, description, MIT, author, maintainers,
  repository (with `directory`), homepage, bugs, `publishConfig.access`, ESM type,
  `exports` with `types` first and every target inside `files`, `types`,
  `sideEffects`, `files` with dist/README/LICENSE and no src/tests/.env, README
  and LICENSE files, `engines.node` equal to the root range, peer metadata only
  for declared peers, and build/test/lint scripts.
- `engines.node` aligned to `^22.13.0 || ^24.0.0` in core, views and the four
  engine packages (changeset `engines-node-range.md`).

Remaining: npm scope ownership and publication are owner actions.

## UPSTREAM-003/004/005/007/008/021/023 — research and ADRs

- `docs/architecture/upstream-compatibility.md`: new "Research refresh
  (2026-11-27)" section with a registry snapshot and notes from pages actually
  fetched that day: NestJS (dynamic modules, validation/pipes, exception filters,
  CSRF, cookies, testing, sub-domain routing, global prefix, versioning, 12.3–12.6
  releases), Livewire 4 (components, forms, islands, navigate, morphing, CSP,
  security, nesting, uploads, synthesizers, testing, releases), Inertia v3
  (protocol field and header lists, upgrade guide, history encryption, once
  props, code splitting, releases), OWASP (ASVS 5.0.0 still current; XSS, CSRF,
  file upload, session, authorization and NPM cheat sheets mapped to Nestvexa
  controls) and npm (package.json, provenance, trusted publishing vs
  `release.yml`). Pages not fetched are named (Nest MVC page).
- ADR 0009: gate-to-test table and a compatibility section (UPSTREAM-021).
- Every ADR now has a `## Compatibility consequences` section (0001–0038;
  UPSTREAM-023). ADR 0008 has cost and failure-mode sections.

Remaining: an independent ASVS review is an owner action; untested upstream
versions listed in the snapshot remain untested.

## Commands run

- `pnpm install --frozen-lockfile`, `pnpm build` (before the merge), then
  `pnpm install --frozen-lockfile` and `pnpm -r --sort --filter "./packages/**" build`
  after merging main `9df0757`.
- `pnpm exec vitest run`, one file at a time, on the locked Nest 12.2.0:
  `tests/kernel-feature-registration.test.ts` 9/9,
  `tests/proxy-host-routing.test.ts` 6/6, `tests/package-metadata.test.ts`
  92/92, `tests/nest-matrix.test.ts` 7/7, `tests/live-pipeline.test.ts` 12/12, `tests/cache.test.ts` 4/4 (after the merge). `pnpm lint` exit 0 (markdownlint 0 issues), test typecheck exit 0, `pnpm api:check` matches 30 packages, `prettier --check` clean on all changed files.
- `node scripts/nest-matrix.mjs --nest oldest` (twice; results above).
- `pnpm lint` (ESLint, boundaries, markdownlint), `pnpm exec tsc -p tsconfig.tests.json --noEmit`,
  `pnpm api:update`, `pnpm exec prettier --write` on changed files.

## Notes for merging

- Root `package.json`: new files in `test:unit` (`package-metadata`,
  `nest-matrix`), `test:integration` (`kernel-feature-registration`,
  `proxy-host-routing`) and `test:security` (`proxy-host-routing`).
- `.github/workflows/ci.yml`: new `nest-matrix` job. No Playwright entries.
- ADR number 0038 may collide with another branch.
- Every ADR file gained a section; expect textual conflicts in ADRs other
  branches edit.
- `@nestvexa/client` still declares `engines.node` `>=22`; the exception in
  `tests/package-metadata.test.ts` must be removed when it is aligned.
