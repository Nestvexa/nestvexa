# Compatibility and browser support

What Nestvexa supports is what CI runs. This page lists that matrix and the
browser support policy derived from it. The decision behind it is
[ADR 0008](../adr/0008-compatibility-and-upgrades.md); versions newer than the
lockfile and their status are in
[upstream compatibility](../architecture/upstream-compatibility.md).

## Runtime matrix

| Dimension        | Tested in CI                                                                                   | Declared range                     | Not tested                         |
| ---------------- | ---------------------------------------------------------------------------------------------- | ---------------------------------- | ---------------------------------- |
| Node.js          | 22 and 24 (`foundation` job)                                                                   | `engines`: `^22.13.0 \|\| ^24.0.0` | Node 26, Node below 22.13          |
| Operating system | ubuntu-latest, windows-latest                                                                  | none                               | macOS                              |
| NestJS           | 12.2.0 (lockfile, all suites); oldest and newest 12.x (`nest-matrix` job, kernel groups)       | peers `^12.0.0`                    | 12.x releases between the two ends |
| HTTP platform    | `@nestjs/platform-express` (Express 5) and `@nestjs/platform-fastify` (Fastify 5), same suites | either                             | other Nest HTTP adapters           |
| Package manager  | pnpm 10.26.1 (workspace); packed tarballs installed with npm and pnpm (`pnpm test:pack`)       | any npm-compatible installer       | Yarn                               |

### NestJS matrix job

`node scripts/nest-matrix.mjs --nest oldest|newest|<12.x.y>` copies the tracked
files (without `examples/`) to a temporary directory, adds pnpm `overrides`
for `@nestjs/common`, `core`, `platform-express`, `platform-fastify`,
`platform-ws`, `testing`, `websockets` and `microservices`, installs, checks
that the chosen version was installed, builds the packages and runs each
kernel test file separately: core, kernel registries and transports, umbrella
MVC/Live/view engines/assets, the Live pipeline, server actions, uploads,
Inertia and host routing behind a proxy (`CORE_TEST_FILES` in the script).

- `oldest` is the lowest stable release of the `@nestjs/common` peer range of
  `@nestvexa/core` (`^12.0.0`, so 12.0.0).
- `newest` is the highest stable 12.x release published longer ago than the
  workspace `minimumReleaseAge` (1440 minutes), because a younger release
  cannot be installed under that policy.

The script never changes the checkout, its lockfile or its `node_modules`, and
writes `artifacts/reports/nest-matrix-<version>.json`. Browser suites, examples
and packed consumers run on the locked 12.2.0 only.

## Browser support policy

Nestvexa's browser code (the Live client, the Alpine adapter, island loaders,
the actions and uploads clients) is tested in exactly three engines: the
builds bundled with **Playwright 1.64.1**, which CI installs with
`playwright install --with-deps chromium firefox webkit`.

| Engine   | Build tested (Playwright 1.64.1) | Supported browsers                                    |
| -------- | -------------------------------- | ----------------------------------------------------- |
| Chromium | 156.0.8078.4                     | Current stable Chrome and Edge, desktop               |
| Firefox  | 157.0                            | Current stable Firefox, desktop                       |
| WebKit   | 27.2                             | Current stable Safari on macOS (see the caveat below) |

Policy:

1. **Supported** means the current stable desktop release of the browsers in the
   table. A defect that reproduces in one of the tested engine builds is a bug
   that blocks release.
2. **Tested** means the engine builds above, on Linux and Windows CI runners,
   in the desktop device profiles `Desktop Chrome`, `Desktop Firefox` and
   `Desktop Safari` (`playwright.config.ts`). Specs named `*.chromium.spec.ts`
   use the DevTools protocol and run in Chromium only.
3. **Not tested, so not claimed:** branded Chrome, Edge and Safari binaries
   themselves, older browser versions, mobile browsers (no mobile device profile
   runs), and Safari on iOS. Playwright's WebKit is the open-source engine, not
   Apple's Safari build; behaviour that depends on Safari-only features is not
   covered. Reports for these are welcome and fixed when they reproduce in a
   tested engine.
4. **Language level:** browser bundles are compiled to ES2022 (`target: 'es2022'`
   in `scripts/build-client.mjs`) and loaded as ES modules with an import map
   ([ADR 0036](../adr/0036-client-feature-chunks.md)). Browsers without module
   scripts or import maps are unsupported; there is no legacy bundle.
5. **Progressive enhancement:** Live pages render on the server and plain
   links and forms keep working without JavaScript where the guides say so (for
   example the forms no-JavaScript fallback). That is a design rule, not a
   claim about any untested browser.
6. **Changing the policy:** upgrading Playwright changes the tested builds and
   this table in the same change. Adding a browser or a mobile profile needs a
   CI project that runs the browser suites in it first.

## Accessibility tooling

The browser suites run axe checks (`@axe-core/playwright` 4.14.0) in the same
three engines. Manual screen-reader testing is not part of CI; see the
[accessibility checklist](../testing/accessibility-checklist.md) for the manual checks.
