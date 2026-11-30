# Test matrix

Every gate is a root `package.json` script. These workflows run them. A push to
a branch other than `main`, or of a tag, starts no workflow: open a pull request,
or run CI on the branch with `workflow_dispatch`.

- [ci.yml](../../.github/workflows/ci.yml) (pushes to `main`, pull requests and on demand): the
  `foundation` job on **ubuntu-latest and windows-latest × Node 22 and 24** with
  `fail-fast: false`, then uploads `artifacts/` as evidence; a `nest-matrix` job
  that runs the kernel test groups against the oldest and the newest supported
  NestJS 12.x release ([compatibility](../reference/compatibility.md#nestjs-matrix-job));
  a `supply-chain` job (secret scan, licence audit); a `docker` job that builds
  the documented showcase image (see [Docker](../deployment/docker.md#ci)); a
  `ledger` job (the ledger checker's self-test, then the check); and, on pull
  requests only, a `pr-policy` job (title and changeset rules).
- [services.yml](../../.github/workflows/services.yml) (pushes to `main`, pull
  requests and on demand): `pnpm test:services` against a Redis 7 service container.
- [nightly.yml](../../.github/workflows/nightly.yml) (daily and on demand): the e2e
  suite per browser, `pnpm test:property` at 10x runs with browser fuzzing in all
  three engines, `pnpm test:security`, `pnpm test:mutation`, a 10-minute
  `pnpm load` soak and an upstream dependency audit.
- [security.yml](../../.github/workflows/security.yml) (weekly) and
  [release.yml](../../.github/workflows/release.yml) (manual).

## Commands

| Command                         | What it proves                                                                                                                                                                                                                                                  | CI (`ci.yml`)                                |
| ------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------- |
| `pnpm format:check`             | Prettier formatting of the whole repository                                                                                                                                                                                                                     | yes                                          |
| `pnpm lint`                     | ESLint (no `any`, no non-null assertions, no ts-comments), [boundary rules](../../scripts/boundaries.mjs) and markdownlint (`pnpm lint:md`)                                                                                                                     | yes                                          |
| `pnpm typecheck`                | Builds every package, then compiles tests and configs strictly (`tsconfig.tests.json`)                                                                                                                                                                          | yes                                          |
| `pnpm test`                     | All Vitest files: unit, real Nest integration over HTTP, security corpora, Chromium-driven DOM suites                                                                                                                                                           | 3 of 4 legs                                  |
| `pnpm test:unit`                | Pure logic: protocol parsing, client bindings, adapters, codegen                                                                                                                                                                                                | via `test`                                   |
| `pnpm test:integration`         | Real Nest apps (Express and Fastify) over HTTP, lifecycle, CLI end to end                                                                                                                                                                                       | via `test`                                   |
| `pnpm test:security`            | Negative and attack-corpus cases (origin, CSRF, ownership, replay, injection, size limits)                                                                                                                                                                      | via `test`; nightly                          |
| `pnpm test:contracts`           | Package entry points and non-browser core import                                                                                                                                                                                                                | via `test`                                   |
| `pnpm test:coverage`            | All Vitest files against `packages/*/src` with the project-wide V8 gate ([coverage policy](../testing/coverage.md))                                                                                                                                             | ubuntu, Node 24                              |
| `pnpm api:check`                | Built typings match the committed public API reports ([API reports](api-reports.md))                                                                                                                                                                            | yes                                          |
| `pnpm flaky:check`              | No Playwright test passed only on a retry ([flaky tests](../testing/flaky-tests.md)); CI runs it in report mode                                                                                                                                                 | report only                                  |
| `pnpm size:check`               | The gzip limits in `scripts/size.mjs`: 44 KiB for the Live entry, a limit for each on-demand chunk, 60 KiB in total, and the island budgets ([ADR 0036](../adr/0036-client-feature-chunks.md))                                                                  | yes                                          |
| `pnpm test:e2e`                 | Playwright against the example servers in Chromium, Firefox and WebKit, including axe accessibility checks                                                                                                                                                      | yes; nightly per browser                     |
| `pnpm test:accessibility`       | Playwright tests tagged `accessibility`                                                                                                                                                                                                                         | via `test:e2e`                               |
| `pnpm test:pack`                | Packs every publishable package, inspects contents, installs the tarballs into external npm/pnpm consumers and boots them                                                                                                                                       | yes                                          |
| `pnpm docs:build`               | Docs structure, links, anchors, snippet provenance, CLI, graph and README example-list drift; builds the site and API reference                                                                                                                                 | yes                                          |
| `pnpm ledger:check`             | The feature ledger covers every requirement unit of the spec, and every Done row cites existing evidence without stubs, skipped tests or unfinished-work markers                                                                                                | `ledger` job                                 |
| `pnpm bench`                    | Server benchmarks, each target in its own process, plus browser DOM-patch times, written to `artifacts/reports/benchmark.json` ([benchmarks](../testing/benchmarks.md)). It measures and has no pass threshold                                                  | no                                           |
| `pnpm test:services`            | Real Redis (two processes, restart, Live store, job queue, presence), S3-compatible storage and clamd, when env vars are set; with Redis, four Nest replicas (Express and Fastify, SSE and WebSocket) behind one proxy plus two showcase instances, in Chromium | `services.yml` (Redis)                       |
| `pnpm test:property`            | fast-check property and fuzz suites, including browser runtime fuzzing ([details](../testing/property-load-mutation.md))                                                                                                                                        | via `test`; nightly at 10x in three browsers |
| `pnpm test:mutation`            | StrykerJS over the highest-risk server modules; score reported, not gating                                                                                                                                                                                      | nightly                                      |
| `pnpm load`                     | autocannon load and memory soak (starter, Live actions, realtime hub); error and heap-growth gates                                                                                                                                                              | nightly (10 min soak)                        |
| `pnpm test:node22` / `:node24`  | Strict compile and the aggregate suite under pinned Node 22.23.4 / 24.22.1 binaries                                                                                                                                                                             | no                                           |
| `pnpm test:compat`              | `pnpm build`, then `test:integration`, then `test:pack`, stopping at the first failure. It uses the locked NestJS version; the `nest-matrix` job covers the others                                                                                              | no (its parts run separately)                |
| `pnpm audit --audit-level high` | No high or critical advisories ([security.yml](../../.github/workflows/security.yml) runs it weekly)                                                                                                                                                            | weekly; nightly                              |
| `pnpm release:check`            | Release gate: every phase Done and every evidence report green. **Fails by design** while work remains                                                                                                                                                          | no                                           |
| `pnpm checkpoint:check`         | Runs install, format, lint, typecheck, test, coverage, size, e2e, pack, docs, ledger, bench, audit, release                                                                                                                                                     | no                                           |
| `pnpm test:all`                 | The full sequence used by the owner release review ([release.yml](../../.github/workflows/release.yml))                                                                                                                                                         | manual                                       |

## Scripts named in the specification

Spec 0.6 names fourteen root scripts. Each one runs the tool below, and a failing
tool makes the script fail:

| Script                                           | Runs                                                                                                                                                                                                                                                              |
| ------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `build`                                          | Every workspace package and example `build` script in dependency order (`pnpm -r --sort build`)                                                                                                                                                                   |
| `typecheck`                                      | `build`, then `tsc -p tsconfig.tests.json --noEmit`                                                                                                                                                                                                               |
| `test`                                           | Every `tests/**/*.test.ts` file with Vitest, against the built `dist` output                                                                                                                                                                                      |
| `test:unit`, `test:integration`, `test:security` | The Vitest files listed in that script. A file can be in more than one list, and the lists overlap `test`                                                                                                                                                         |
| `test:e2e`                                       | Playwright in Chromium, Firefox and WebKit, against example servers it starts itself                                                                                                                                                                              |
| `test:compat`                                    | `build`, `test:integration` and `test:pack` in order                                                                                                                                                                                                              |
| `test:pack`                                      | Packs every published package, checks each tarball, and installs them into four npm/pnpm consumers plus an `npx nestvexa init` consumer and a third-party adapter consumer. Choosing fewer consumers with `NESTVEXA_PACK_PROFILES` marks the report as not passed |
| `lint`                                           | ESLint, then the package boundary check, then markdownlint                                                                                                                                                                                                        |
| `format:check`                                   | Prettier in check mode; it changes nothing                                                                                                                                                                                                                        |
| `docs:build`                                     | The documentation checks, then the site in `artifacts/docs`                                                                                                                                                                                                       |
| `bench`                                          | The benchmark scenarios; `BENCH_SCENARIOS` selects some of them                                                                                                                                                                                                   |
| `release:check`                                  | The release gate. It fails while any phase or ledger row is unfinished or an evidence report is missing or failed, and it never publishes                                                                                                                         |

Vitest and Playwright import built packages, so run `pnpm build` before any test
script except `test:compat`, which builds first.

## Where tests live

| Path                      | Kind                                                                 |
| ------------------------- | -------------------------------------------------------------------- |
| `tests/*.test.ts`         | Vitest: unit, integration (real Nest + HTTP) and security suites     |
| `tests/browser/*.spec.ts` | Playwright specs against example servers                             |
| `tests/pack-consumers/`   | External consumer apps installed from tarballs by `pnpm test:pack`   |
| `tests/fixtures/`         | Shared fixtures ([browser fixtures](../testing/browser-fixtures.md)) |

Every test file must belong to a group script so it runs in a named gate. A file that
starts a browser belongs to `test:integration` or `test:security`, not `test:unit`.

## Not covered yet

> **Known gap:** mutation scores are reported, not gating (`thresholds.break` is
> null), and nightly load latency budgets are advisory on hosted runners (error
> and heap gates are enforced). The multi-replica suite runs the replicas behind
> the example's development proxy, not a production load balancer. The Docker
> job builds the image but does not boot the Compose stack. No manual assistive
> technology review has been done, external links in the docs are not checked,
> and Node 26 and macOS are untested ([status](../implementation/STATUS.md)).
> NestJS releases between the oldest and the newest 12.x are untested, and only
> the kernel groups run on non-locked Nest versions.

For how to test your own application, see the [testing guide](../testing/guide.md).
