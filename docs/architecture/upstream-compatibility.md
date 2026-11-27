# Upstream compatibility

Research performed **2026-10-24**; implementation reconciliation **2026-10-29**; registry snapshots **2026-11-05**, **2026-11-14** and **2026-11-27** (the last with a re-read of the NestJS, Livewire 4, Inertia v3, OWASP and npm documentation). Registry metadata establishes available versions, not runtime compatibility. The lockfile and executed test reports determine the tested matrix. No optional renderer is supported merely because its documentation was read. Checkpoint calendar dates follow Africa/Cairo; verification timestamps remain UTC.

## Research refresh (2026-11-27)

On **2026-11-27** the registry was queried again (`npm view <package> version`,
`npm view @nestjs/core versions time`) and the upstream pages below were
re-read with a web fetch the same day. Each note records what the page says,
then what Nestvexa does about it. Pages that could not be fetched are listed
as such; nothing here is filled in from memory. **Locked** is the version in
`pnpm-lock.yaml` at this snapshot; rounds 5–10 upgraded none of these.

### Registry snapshot

| Upstream                       | Locked           | Registry latest (2026-11-27)                 | Assessment                                                                                                     |
| ------------------------------ | ---------------- | -------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| Node.js                        | 22.x / 24.x (CI) | 22.23.5, 24.22.3, 26.13.1 (nodejs.org index) | `engines` stays `^22.13.0 \|\| ^24.0.0`; Node 26 unrun.                                                        |
| `@nestjs/core`                 | 12.2.0           | 12.6.3                                       | Kernel groups also run on 12.0.0 and the newest 12.x (`nest-matrix`); everything else on 12.2.0 only.          |
| `fastify`                      | 5.12.7           | 5.12.8                                       | Newer release untested.                                                                                        |
| `express`                      | 5.3.0            | 5.3.0                                        | Current.                                                                                                       |
| `@inertiajs/core`              | 3.10.0           | 3.11.0                                       | Newer release untested.                                                                                        |
| `@inertiajs/react`             | 3.10.0           | 3.11.0                                       | Newer release untested.                                                                                        |
| `vite`                         | 8.3.5            | 8.4.0                                        | Newer release untested.                                                                                        |
| `@vitejs/plugin-react`         | 6.1.2            | 6.3.0                                        | Newer release untested.                                                                                        |
| `@vitejs/plugin-vue`           | 6.0.10           | 6.0.11                                       | Newer release untested.                                                                                        |
| `@sveltejs/vite-plugin-svelte` | 7.3.1            | 7.3.2                                        | Newer release untested.                                                                                        |
| `react`                        | 19.3.1           | 19.3.1                                       | Current.                                                                                                       |
| `vue`                          | 3.5.44           | 3.5.46                                       | Newer release untested.                                                                                        |
| `svelte`                       | 5.57.3           | 5.59.2                                       | Newer release untested.                                                                                        |
| `@alpinejs/csp`                | 3.17.5           | 3.17.5                                       | Current.                                                                                                       |
| `handlebars`                   | 4.7.10           | 4.7.10                                       | Current.                                                                                                       |
| `ejs`                          | 7.0.2            | 7.0.2                                        | Current.                                                                                                       |
| `pug`                          | 3.0.4            | 3.0.4                                        | Current.                                                                                                       |
| `nunjucks`                     | 3.2.4            | 3.2.4                                        | Current.                                                                                                       |
| `typescript`                   | 6.0.3            | 7.0.2                                        | Still held on 6.0: `typescript-eslint@8.74.0` declares `typescript >=4.8.4 <6.1.0`.                            |
| `typescript-eslint`            | 8.72.0           | 8.74.0                                       | Newer release untested.                                                                                        |
| `eslint`                       | 10.13.0          | 10.16.0                                      | Newer release untested.                                                                                        |
| `vitest`                       | 5.0.5            | 5.1.2                                        | Newer release untested.                                                                                        |
| `@playwright/test`             | 1.64.1           | 1.65.1                                       | An upgrade changes the tested browser builds ([policy](../reference/compatibility.md#browser-support-policy)). |
| `prettier`                     | 3.9.10           | 3.10.1                                       | Newer release untested.                                                                                        |
| `tsx`                          | 4.23.15          | 4.23.15                                      | Current.                                                                                                       |
| `esbuild`                      | 0.28.2           | 0.28.2                                       | Build tooling; older copies in the lockfile come from other tools.                                             |
| `zod`                          | 4.6.7            | 4.6.7                                        | Current.                                                                                                       |
| `class-validator`              | 0.15.1           | 0.15.1                                       | Current.                                                                                                       |
| `busboy`                       | 1.6.0            | 1.6.0                                        | Current.                                                                                                       |
| `express-session`              | 1.19.0           | 1.19.0                                       | Current.                                                                                                       |
| `ws`                           | 8.22.0 / 8.22.1  | 8.23.0                                       | Both resolved in the lockfile (optional WebSocket peer).                                                       |
| `marked`                       | 18.1.3           | 18.3.0                                       | Newer release untested.                                                                                        |
| `markdownlint-cli2`            | 0.24.2           | 0.24.2                                       | Current.                                                                                                       |
| `@axe-core/playwright`         | 4.14.0           | 4.14.1                                       | Newer release untested.                                                                                        |
| `@changesets/cli`              | 3.0.3            | 3.0.3                                        | Current.                                                                                                       |

NestJS 12.x stable releases on the registry: 12.0.0–12.0.4, 12.1.0–12.1.3,
12.2.0, 12.3.0–12.3.3, 12.4.0–12.4.2, 12.5.0–12.5.1 and 12.6.0–12.6.3 (23
releases; 12.0.0 published 2026-08-27, 12.6.3 on 2026-11-26). The new
`nest-matrix` CI job runs the kernel test groups on the oldest and the newest
of them ([compatibility](../reference/compatibility.md#nestjs-matrix-job)). Its
first local run on **12.0.0** failed to build: `@nestvexa/live` imported
`SSE_OPTIONS_METADATA` from `@nestjs/common/constants`, which exists from
12.2.0 only (checked in the 12.0.0, 12.0.4, 12.1.0, 12.1.3 and 12.2.0
tarballs). The import is now read from the constants namespace; the rerun
result is recorded in the [round 10 kernel report](../implementation/agent-reports/kernel-round10.md).

### NestJS 12

Pages read: [dynamic modules](https://docs.nestjs.com/fundamentals/dynamic-modules),
[validation](https://docs.nestjs.com/techniques/validation),
[pipes](https://docs.nestjs.com/pipes),
[exception filters](https://docs.nestjs.com/exception-filters),
[CSRF](https://docs.nestjs.com/security/csrf),
[cookies](https://docs.nestjs.com/techniques/cookies),
[testing](https://docs.nestjs.com/fundamentals/testing),
[controllers](https://docs.nestjs.com/controllers) (sub-domain routing),
[global prefix](https://docs.nestjs.com/faq/global-prefix),
[versioning](https://docs.nestjs.com/techniques/versioning) and the
[release notes](https://github.com/nestjs/nest/releases). The MVC page
(`/techniques/mvc`) could not be fetched in this session.

- **Dynamic modules.** The page names `register()`, `forRoot()` and
  `forFeature()` (and their `*Async` forms) as conventions and documents
  `ConfigurableModuleBuilder`; async options take exactly one of `useFactory`,
  `useClass` or `useExisting`. Nestvexa modules follow the `forRoot`/
  `forRootAsync`/`register(Async)` names with `useFactory` + `inject`
  (`CoreModule`, `NestvexaModule`, `LiveModule`, `ActionsModule`,
  `UploadsModule`, `I18nModule`, `DevtoolsModule`); they do not use
  `ConfigurableModuleBuilder` and do not offer `useClass`/`useExisting`.
- **Validation pipes.** `ValidationPipe` (`whitelist`, `forbidNonWhitelisted`,
  `transform`, ...) and, on the same page, `StandardSchemaValidationPipe` for
  Zod/Valibot/ArkType. Pipes run immediately before the handler, and a pipe
  that throws prevents the handler from running. Live actions and server
  actions are generated controller routes, so host pipes apply
  ([ADR 0003](../adr/0003-nest-execution-pipeline.md),
  `tests/live-pipeline.test.ts`, `tests/actions-http.test.ts`);
  `@nestvexa/forms` adds its own `FormValidationPipe` and `actionSchema`
  instead of depending on `ValidationPipe`.
- **Exception filters.** Method, controller and global scope; `useGlobalFilters`
  does not cover gateways or hybrid apps; a catch-all `@Catch()` filter that
  replies through `HttpAdapterHost` works on Express and Fastify. The page also
  notes an http-errors handling change "Starting with NestJS v12.2".
  `NestvexaExceptionFilter` and `ViewErrorPageFilter` are catch-all filters
  that reply through the HTTP adapter (`tests/core-kernel.test.ts`,
  `tests/views-error-pages.test.ts`); the 12.2 http-errors change has not been
  checked against them on 12.0/12.1.
- **CSRF and cookies.** The CSRF page presents `csrf-csrf` (Express) and
  `@fastify/csrf-protection` (Fastify), and states that since Nest 12.1 a
  built-in `enableCsrfProtection()` needs no extra package. The cookies page
  says Nest supports cookies out of the box from 12.1 (`@Cookies()`,
  `@SignedCookies()`, a `cookies` app option), keeps `cookie-parser` and
  `@fastify/cookie` working, and notes that on Fastify `@SignedCookies()`
  needs `cookies.secret`. Nestvexa does not use either built-in: Live,
  actions and uploads verify their own CSRF token plus an exact `Origin`, and
  examples keep `express-session`/`@fastify/session`. Using
  `enableCsrfProtection()` together with Nestvexa is untested.
- **Testing.** `Test.createTestingModule().compile()`, `createNestApplication()`
  followed by `init()`, `overrideProvider` and friends, and Fastify's
  `app.inject()` after `getInstance().ready()`. The Nestvexa suites use exactly
  this API on both platforms; `@nestvexa/live/testing` and
  `@nestvexa/inertia/testing` build on it.
- **Sub-domain routing.** `@Controller({ host })` with `@HostParam()`. The page
  warns "Since Fastify does not support nested routers, use the default Express
  adapter or the Node adapter". Observed on Nest 12.2.0 with
  `@nestjs/platform-fastify` (`tests/proxy-host-routing.test.ts`): the host
  filter does match on Fastify, and a request for another host gets 404 (500,
  "HTTP adapter does not support filtering on host", on Nest 12.0.0) instead of
  falling through to another route on the same path, so routes that
  share a path across hosts need Express. Nestvexa's own routes are
  host-neutral ([reverse proxies](../deployment/reverse-proxy.md#host-routing)).
- **Global prefix and versioning.** `setGlobalPrefix` with `exclude` (wildcards
  via path-to-regexp; exclusions match without the URI version segment), and
  four versioning types (URI default with a `v` prefix, header, media type,
  custom; Express custom extractors must return a single version). Covered by
  the existing prefix and URI-versioning tests (`tests/live.test.ts`,
  `tests/assets.test.ts`, `tests/umbrella-live.test.ts`); header, media-type
  and custom versioning of Nestvexa routes are untested.
- **Releases 12.3–12.6.** The release page shows behaviour-change sections in
  several releases and no item labelled breaking. Read verbatim: 12.6.3 makes
  route-conflict detection match paths the way the router does; 12.6.1 states
  that "Since `@fastify/middie` 9.3.7 (`@nestjs/platform-fastify` 12.6.0), the
  Fastify adapter needs Node.js 20.19+ or 22.12+" (inside Nestvexa's
  `^22.13.0 || ^24.0.0`); 12.6.0 infers the application type from the adapter
  in `NestFactory.create()`. The 12.4/12.5 notes were only summarised by the
  fetch, so they are not recorded here.

### Livewire 4 (behaviour inspiration only)

Pages read: [components](https://livewire.laravel.com/docs/4.x/components),
[forms](https://livewire.laravel.com/docs/4.x/forms),
[islands](https://livewire.laravel.com/docs/4.x/islands),
[navigate](https://livewire.laravel.com/docs/4.x/navigate),
[morphing](https://livewire.laravel.com/docs/4.x/morphing),
[CSP](https://livewire.laravel.com/docs/4.x/csp),
[security](https://livewire.laravel.com/docs/4.x/security),
[nesting](https://livewire.laravel.com/docs/4.x/nesting),
[uploads](https://livewire.laravel.com/docs/4.x/uploads),
[synthesizers](https://livewire.laravel.com/docs/4.x/synthesizers),
[testing](https://livewire.laravel.com/docs/4.x/testing) and the
[releases](https://github.com/livewire/livewire/releases) (latest shown:
v4.4.10, dated 24 Nov, year not shown). Nestvexa is not wire- or
source-compatible with Livewire; these notes record where the behaviour
differs.

| Topic        | Livewire 4 (as documented)                                                                                                                                                              | Nestvexa                                                                                                                                                                                                                                                        |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Components   | PHP classes with public properties sent to the browser; protected properties are never sent; `mount()` runs once; props are not reactive by default; computed values cache per request. | Decorated classes; only `@State` fields exist in state, held server-side behind opaque references ([ADR 0037](../adr/0037-server-state-references-and-read-only-refresh.md)); `@Computed` caches per instance ([ADR 0014](../adr/0014-computed-evaluation.md)). |
| Security     | Snapshots carry a checksum; `#[Locked]` blocks client writes; action parameters must be authorized in the action; persistent middleware re-runs on later requests.                      | No client-held state to checksum; every action passes the registration's `authorize` policy and the host Nest pipeline (guards re-run per request); writable paths are declared ([ADR 0006](../adr/0006-security-and-trust-boundaries.md)).                     |
| Forms        | Form objects; `.live`/`.blur` real-time validation keeps the old value on failure.                                                                                                      | `@nestvexa/forms` schema adapters with per-field and submit validation in Live ([ADR 0022](../adr/0022-forms-and-validation.md)).                                                                                                                               |
| Islands      | `@island` regions of one component re-render alone.                                                                                                                                     | "Islands" means framework islands (React/Vue/Svelte) instead; partial re-render is per component and nested component ([ADR 0021](../adr/0021-nested-components-and-events.md)).                                                                                |
| Navigate     | Background fetch, swap of title and body, `@persist`, prefetch on mousedown (`.hover` after 60 ms), `data-navigate-once`/`-track` scripts.                                              | `nv:navigate` in the client ([reference](../reference/nv-navigate.md)); compare there before assuming the same script and prefetch rules.                                                                                                                       |
| Morphing     | Tree walk with look-ahead and injected morph markers; `wire:key` in loops; `wire:replace` to opt out.                                                                                   | Keyed morph in `@nestvexa/client` with ownership and focus rules ([ADR 0004](../adr/0004-renderers-and-islands.md)).                                                                                                                                            |
| CSP          | A CSP-safe build restricts complex expressions, template literals and dynamic property access, and Alpine switches to its CSP evaluator.                                                | The umbrella ships `@alpinejs/csp` (see the Alpine contract note below).                                                                                                                                                                                        |
| Nesting      | `wire:key` per child; `#[Reactive]` props; events with `#[On]` or `$parent`.                                                                                                            | Server-mounted children, `@Reactive`/`@Modelable`, browser-routed events ([ADR 0021](../adr/0021-nested-components-and-events.md)).                                                                                                                             |
| Uploads      | Temporary `livewire-tmp/` disk or S3; signed preview URLs for images only; default rule `file\|max:12288`; throttled endpoint; S3 cleanup after 24 hours.                               | `@nestvexa/uploads` purposes with type allowlists, quotas, temporary tokens and optional scanning ([ADR 0023](../adr/0023-uploads-and-storage.md)).                                                                                                             |
| Synthesizers | `match`/`dehydrate`/`hydrate` with a type key in the payload.                                                                                                                           | State synthesizers in `@nestvexa/live`; state stays server-side behind opaque references.                                                                                                                                                                       |
| Testing      | `Livewire::test()->set()->call()->assertSet()...`.                                                                                                                                      | `@nestvexa/live/testing` over the Nest testing module.                                                                                                                                                                                                          |

### Inertia v3

Pages read: [protocol](https://inertiajs.com/docs/v3/core-concepts/the-protocol),
[history encryption](https://inertiajs.com/docs/v3/security/history-encryption),
[once props](https://inertiajs.com/docs/v3/data-props/once-props),
[code splitting](https://inertiajs.com/docs/v3/advanced/code-splitting),
[upgrade guide](https://inertiajs.com/docs/v3/getting-started/upgrade-guide) and the
[releases](https://github.com/inertiajs/inertia/releases).

- **Protocol.** The page lists the page-object fields `component`, `props`,
  `url`, `version`, `encryptHistory`, `clearHistory`, `preserveBigIntegers`,
  `preserveFragment`, `mergeProps`, `prependProps`, `deepMergeProps`,
  `matchPropsOn`, `scrollProps`, `deferredProps`, `rescuedProps`,
  `sharedProps`, `onceProps`, `liveProps` and `flash`; the request headers
  `X-Inertia`, `X-Inertia-Version`, `X-Inertia-Partial-Component`,
  `X-Inertia-Partial-Data`, `X-Inertia-Partial-Except`, `X-Inertia-Reset`,
  `X-Inertia-Error-Bag`, `X-Inertia-Infinite-Scroll-Merge-Intent` and
  `X-Inertia-Except-Once-Props`; and the response headers `X-Inertia`,
  `X-Inertia-Location`, `X-Inertia-Redirect` and `X-Inertia-Version`. The
  server adapter's golden tests (`tests/inertia-golden.test.ts`) pin the
  fields it emits against inertia-laravel v3.6.0 vectors; fields in this list
  that `@nestvexa/inertia` does not produce (for example `liveProps`,
  `rescuedProps`, `preserveFragment`) are not supported, and
  `X-Inertia-Redirect` has not been compared with the adapter.
- **Upgrade guide (v2 → v3).** Initial page data must be in a
  `<script type="application/json">` element (the `data-page` attribute is no
  longer supported); head elements use `data-inertia`; `clearHistory` and
  `encryptHistory` appear only when `true`. The adapter already renders the
  script element, and its page type only carries `clearHistory: true` /
  `encryptHistory: true` (`packages/inertia/src/page.ts`,
  `tests/inertia-golden.test.ts`).
- **History encryption.** The browser encrypts history state with the Crypto
  API in secure contexts only; clearing history rotates the key so old entries
  re-fetch. The server's part is the `encryptHistory`/`clearHistory` flags.
- **Once props.** The client remembers once props and later requests exclude
  them; an explicit partial reload always resolves them; an expiry refreshes
  them on a later visit. The page does not name the header or field; the
  protocol page lists `onceProps` and `X-Inertia-Except-Once-Props`
  (`tests/inertia-share-once.test.ts` covers the adapter).
- **Code splitting.** Needs nothing from the server except, optionally,
  passing the current page component to the asset tags for preloading.
- **Releases.** Page 1 lists v3.6.1 to v3.11.0 (v3.11.0 dated 02 Nov, v3.10.0
  30 Oct; no year shown) and labels nothing breaking. Titles that touch the
  wire: v3.7.1 "Escape `<` in the initial page JSON", v3.8.0 BigInt support,
  v3.9.1 "Only send the XSRF token header to same-origin URLs" and v3.10.0
  `QUERY` method support. Browser runs still use 3.10.0; 3.11.0 is untested.

### OWASP

[ASVS](https://asvs.owasp.org/): the stable release is still **5.0.0**,
published 30 May 2025; no newer version is announced. Cheat sheets read:

| Cheat sheet                                                                                                              | What it asks for (summary of headings)                                                                                                                       | Where Nestvexa stands                                                                                                                                                                                          |
| ------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [XSS prevention](https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html)        | Framework auto-escaping and its escape hatches; output encoding per context; no variables in `<script>`, comments or CSS; sanitize user HTML with a library. | Escape by default and `SafeHtml` as the only escape hatch ([ADR 0006](../adr/0006-security-and-trust-boundaries.md)); JSON in scripts is escaped (Inertia, islands context). No HTML sanitizer is bundled.     |
| [CSRF prevention](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html) | Built-in protection first; synchronizer token or signed double-submit cookie; Fetch Metadata (`Sec-Fetch-Site`); origin checks and `SameSite` as layers.     | Session-bound token plus exact `Origin` on Live, actions and uploads (`tests/live-security.test.ts`, `tests/actions-http.test.ts`, `tests/proxy-host-routing.test.ts`). `Sec-Fetch-Site` is not checked.       |
| [File upload](https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html)                               | Extension allowlist; `Content-Type` is untrusted; server-generated names; storage off the webroot or another host; size limits; content scanning.            | Purpose allowlists checked by extension, declared MIME and magic bytes, 256-bit random names on disk, quotas and a scanner hook ([ADR 0023](../adr/0023-uploads-and-storage.md)).                              |
| [Session management](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html)                 | `Secure`, `HttpOnly`, `SameSite`; renew the ID on privilege change; idle and absolute timeouts.                                                              | Sessions are host-owned. The examples set `httpOnly`, `sameSite` and production `secure`; ID rotation and timeouts are the host's ([reverse proxies](../deployment/reverse-proxy.md) for `secure` behind TLS). |
| [Authorization](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html)                           | Least privilege; deny by default; check on every request; enforce on the server.                                                                             | Live, actions and uploads require an `authorize` policy and run it per request; realtime authorizes each channel at subscribe and on revalidation ([ADR 0009](../adr/0009-realtime-backpressure.md)).          |
| [NPM security](https://cheatsheetseries.owasp.org/cheatsheets/NPM_Security_Cheat_Sheet.html)                             | Enforce the lockfile (`npm ci`); ignore run-scripts; 2FA; keep secrets out of tarballs with `files` and `--dry-run`.                                         | `--frozen-lockfile` in CI, install scripts allowed for `esbuild` only, `minimumReleaseAge`, `files` allowlists checked by `tests/package-metadata.test.ts` and `scripts/pack.mjs`. 2FA is an owner action.     |

An independent review against ASVS remains an owner action; this table is not
one.

### npm publishing

Pages read: [package.json](https://docs.npmjs.com/cli/v11/configuring-npm/package-json),
[provenance](https://docs.npmjs.com/generating-provenance-statements) and
[trusted publishing](https://docs.npmjs.com/trusted-publishers).

- **Manifest fields.** `exports` restricts entry points to those it defines;
  `engines` is advisory unless the installer sets `engine-strict`;
  `publishConfig` overrides tag, registry or access at publish time;
  `package.json`, README, LICENSE, `main` and `bin` files are always included.
  The page says npm sets the top-level `maintainers` field from the publishing
  account, and does not mention `sideEffects` (a bundler convention).
  `tests/package-metadata.test.ts` checks the fields on every package.
- **Provenance.** Needs a cloud CI provider on a hosted runner (GitHub Actions
  or GitLab CI/CD), npm 9.5.0 or later and a public `repository` field that
  matches the publishing repository (case-sensitive).
- **Trusted publishing.** OIDC from GitHub Actions, GitLab CI/CD or CircleCI
  (cloud runners only), npm 11.5.1 or later and Node 22.14.0 or later;
  provenance is generated automatically for GitHub Actions and GitLab from a
  public repository. `release.yml` publishes from GitHub Actions on Node 24
  with `npm@11.21.2`, `id-token: write` and `--provenance`, and every manifest
  declares `git+https://github.com/Nestvexa/nestvexa.git`. Publication itself
  is an owner action.

## Registry snapshot (2026-11-14, after rounds 2–4, historical)

On **2026-11-14** each upstream below was compared with the registry `latest` tag
(`npm view <package> version`; Node lines from `https://nodejs.org/dist/index.json`).
**Locked** is the version in `pnpm-lock.yaml` at `928b2f1`, which every round 2–4 test
run used; rounds 2–4 upgraded nothing. A newer `latest` is untested.

| Upstream                                                              | Locked (tested)                            | Registry latest (2026-11-14)               | Assessment                                                                                     |
| --------------------------------------------------------------------- | ------------------------------------------ | ------------------------------------------ | ---------------------------------------------------------------------------------------------- |
| Node.js                                                               | 22.x / 24.x (CI 22/24)                     | 22.23.5, 24.22.3, 26.13.1                  | `engines` stays `^22.13.0 \|\| ^24.0.0`; Node 26 unrun.                                        |
| `@nestjs/*`                                                           | 12.2.0                                     | 12.5.0                                     | Two minors inside the `^12.0.0` peers; untested.                                               |
| `fastify` / `express`                                                 | 5.12.7 / 5.3.0                             | 5.12.8 / 5.3.0                             | Fastify patch untested.                                                                        |
| `@inertiajs/core`, `react`, `vue3`, `svelte`                          | 3.10.0                                     | 3.11.0                                     | Minor inside the adapters' `^3.10.0` peers; browser runs used 3.10.0 only.                     |
| `vite` / `@vitejs/plugin-react` / `plugin-vue` / `vite-plugin-svelte` | 8.3.5 / 6.1.2 / 6.0.10 / 7.3.1             | 8.3.8 / 6.3.0 / 6.0.11 / 7.3.1             | Untested.                                                                                      |
| `react` / `vue` / `svelte`                                            | 19.3.1 / 3.5.44 / 5.57.3                   | 19.3.1 / 3.5.45 / 5.57.3                   | Vue patch untested.                                                                            |
| `@alpinejs/csp`, `handlebars`, `ejs`, `pug`, `nunjucks`               | 3.17.5, 4.7.10, 7.0.2, 3.0.4, 3.2.4        | same                                       | Current.                                                                                       |
| `typescript` / `typescript-eslint` / `eslint`                         | 6.0.3 / 8.72.0 / 10.13.0                   | 7.0.2 / 8.72.2 / 10.15.0                   | TypeScript held on 6.0: `typescript-eslint@8.72.2` still declares `typescript >=4.8.4 <6.1.0`. |
| `vitest` / `@playwright/test` / `prettier` / `tsx` / `esbuild`        | 5.0.5 / 1.64.1 / 3.9.10 / 4.23.15 / 0.28.2 | 5.1.0 / 1.65.1 / 3.10.1 / 4.23.15 / 0.28.2 | Tooling minors untested; a Playwright upgrade also changes the downloaded browser builds.      |
| `zod` / `class-validator` / `busboy` / `express-session`              | 4.6.7 / 0.15.1 / 1.6.0 / 1.19.0            | same                                       | Current.                                                                                       |
| `ws`                                                                  | 8.22.0                                     | 8.23.0                                     | Minor untested (optional WebSocket transport peer).                                            |
| `@fastify/cookie` / `@fastify/session` (examples)                     | 11.1.5 / 11.1.6                            | same                                       | Current; not in the 2026-11-05 table.                                                          |
| `@stryker-mutator/*`, `fast-check`, `autocannon` (test tooling)       | 10.1.1, 4.10.2, 8.0.0                      | 10.1.1, 4.10.2, 9.0.0                      | `autocannon` major available; the load scripts were not run against it.                        |
| `svelte-check` / `vue-tsc` (type-check tooling)                       | 4.7.7 / 3.3.14                             | 4.7.8 / 3.3.14                             | Patch untested.                                                                                |
| `marked` (docs site) / `@axe-core/playwright` / `@changesets/cli`     | 18.1.3 / 4.14.0 / 3.0.3                    | 18.2.0 / 4.14.0 / 3.0.3                    | `marked` minor untested.                                                                       |

Rounds 2–4 added behavior on the locked versions: the Inertia Vue and Svelte
clients and the React SSR process have browser specs
(`tests/browser/inertia-vue.spec.ts`, `inertia-svelte.spec.ts`, `inertia-react.spec.ts`),
and Precognition is implemented against the official v3 clients
(`tests/inertia-precognition.test.ts`, [Inertia guide](../guides/inertia.md#precognition-live-validation)).
Live replay, identity locks, jobs and presence run against real Redis 7 in
`pnpm test:services`. No new runtime dependency entered a published package, and
`pnpm audit:licenses` checks the production closure ([ADR 0007](../adr/0007-packaging-and-release.md)).

> **Known gap:** none of the newer releases above has been run against this
> repository. Upgrading is a separate change that must pass `pnpm checkpoint:check`
> on Windows and Linux before the locked column changes.

## Registry snapshot (2026-11-05, historical)

On **2026-11-05** each version in `pnpm-lock.yaml` was compared with the registry
`latest` tag (`npm view <package> version`, publish dates from `npm view <package>
time`). Node lines come from `https://nodejs.org/dist/index.json`. **Locked** is what
every test run since the [2026-11-02 checkpoint](../implementation/release-checkpoint-2026-11-02.json)
used. A newer `latest` is untested until a checkpoint runs with it. Nothing was
upgraded in this snapshot.

| Upstream                                                                    | Locked (tested)                   | Registry latest (published)                            | Assessment                                                                                                                                                                        |
| --------------------------------------------------------------------------- | --------------------------------- | ------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Node.js                                                                     | 22.23.4, 24.x (CI 22/24)          | 22.23.4 LTS, 24.22.2 LTS, **26.13.0 LTS** (2026-10-28) | Node 26 is now LTS ("Lithium") but `engines` is `^22.13.0 \|\| ^24.0.0` and no run used it. Add Node 26 to CI and `engines` only after a full checkpoint.                         |
| `@nestjs/common`, `core`, `platform-express`, `platform-fastify`, `testing` | 12.2.0                            | 12.3.3 (2026-11-04); 12.3.0 (2026-10-27)               | Minor update inside the declared `^12.0.0` peers. Untested; consumers resolving 12.3.x are outside the tested matrix.                                                             |
| `express`                                                                   | 5.3.0                             | 5.3.0                                                  | Current.                                                                                                                                                                          |
| `fastify`                                                                   | 5.12.7                            | 5.12.8 (2026-11-02)                                    | Patch available; untested.                                                                                                                                                        |
| `@inertiajs/core`, `react`, `vue3`, `svelte`                                | 3.10.0                            | 3.11.0 (2026-11-02)                                    | Minor update inside the adapters' `^3.10.0` peers. The server adapter's [golden tests](../../tests/inertia-golden.test.ts) pin the v3 wire format; browser runs used 3.10.0 only. |
| `vite`                                                                      | 8.3.5                             | 8.3.6 (2026-11-05)                                     | Patch published today; untested. `minimumReleaseAge` blocks it for one day.                                                                                                       |
| `@vitejs/plugin-react` / `plugin-vue` / `@sveltejs/vite-plugin-svelte`      | 6.1.2 / 6.0.10 / 7.3.1            | 6.2.1 (2026-11-02) / 6.0.10 / 7.3.1                    | React plugin minor available; untested.                                                                                                                                           |
| `react`, `react-dom`                                                        | 19.3.1                            | 19.3.1                                                 | Current.                                                                                                                                                                          |
| `vue`                                                                       | 3.5.44                            | 3.5.45 (2026-11-05)                                    | Patch published today; untested.                                                                                                                                                  |
| `svelte`                                                                    | 5.57.3                            | 5.57.3                                                 | Current.                                                                                                                                                                          |
| `alpinejs`, `@alpinejs/csp`                                                 | 3.17.5                            | 3.17.5                                                 | Current. The umbrella pins the CSP build exactly.                                                                                                                                 |
| `handlebars`                                                                | 4.7.10                            | 4.7.10                                                 | Current.                                                                                                                                                                          |
| `ejs` / `pug` / `nunjucks`                                                  | 7.0.2 / 3.0.4 / 3.2.4             | 7.0.2 / 3.0.4 / 3.2.4                                  | Current.                                                                                                                                                                          |
| `typescript`                                                                | 6.0.3                             | 7.0.2 (2026-07-08)                                     | Held on 6.0: `typescript-eslint@8.72.0` (the latest release) still declares `typescript >=4.8.4 <6.1.0`.                                                                          |
| `typescript-eslint` / `eslint`                                              | 8.72.0 / 10.13.0                  | 8.72.0 / 10.14.0 (2026-10-30)                          | ESLint minor available; untested.                                                                                                                                                 |
| `vitest` / `@playwright/test` / `prettier` / `tsx`                          | 5.0.5 / 1.64.1 / 3.9.10 / 4.23.15 | same                                                   | Current.                                                                                                                                                                          |
| `esbuild`                                                                   | 0.28.2                            | 0.28.2                                                 | Current.                                                                                                                                                                          |
| `zod` / `class-validator` / `class-transformer`                             | 4.6.7 / 0.15.1 / 0.5.1            | same                                                   | Current.                                                                                                                                                                          |
| `busboy` / `multer` (override)                                              | 1.6.0 / 2.5.0                     | same                                                   | Current.                                                                                                                                                                          |
| `ws`                                                                        | 8.22.0                            | 8.22.1 (2026-10-31)                                    | Patch available; untested.                                                                                                                                                        |
| `express-session` / `reflect-metadata` / `rxjs`                             | 1.19.0 / 0.2.2 / 7.8.2            | same                                                   | Current.                                                                                                                                                                          |
| `@changesets/cli`                                                           | 3.0.3                             | 3.0.3                                                  | Current.                                                                                                                                                                          |
| `marked` (docs site, new)                                                   | 18.1.3                            | 18.1.3 (2026-11-02)                                    | Added for the [documentation site](../adr/0027-documentation-site.md); MIT, no dependencies.                                                                                      |

> **Known gap:** the newer Nest 12.3.x, Inertia 3.11.0, Vite 8.3.6, Vue 3.5.45,
> Fastify 5.12.8, ESLint 10.14.0 and `ws` 8.22.1 releases, and Node 26, have not been run
> against this repository. Upgrading is a separate change that must pass the full
> checkpoint (`pnpm checkpoint:check`) on Windows and Linux before the matrix above
> changes. Livewire 4, Inertia and OWASP ASVS documentation were not re-read for this
> snapshot; the contract notes below date from the original research.

> **Registry note:** `npm view nestvexa` and `npm view @nestvexa/core` return 404 on
> 2026-11-05, so no Nestvexa package is visible on the public registry, although
> [status](../implementation/STATUS.md) records an alpha publication. The owner must
> confirm this.

## Current sorting and text-stream verification

The [2026-11-01 checkpoint](../implementation/sort-and-stream-checkpoint-evidence-2026-11-01.json) passes 1582 aggregate / 261 three-browser checks, seven tarballs/four consumers and isolated v22.23.4/v24.22.1 strict+aggregate on Windows. Dependency versions are unchanged. Browser/pack under both isolated binaries, Linux, Node26 and the full release matrix remain unverified.

## Earlier context/directive verification

The [context and observers checkpoint](../implementation/context-and-observers-hardened-checkpoint-evidence-2026-10-31.json) at **2026-10-31T06:58:56.404Z** passed 1,387 aggregate / 246 three-browser checks and seven tarballs/four consumers. Node **v22.23.4** at **2026-10-31T11:35:12.882Z** and Node **v24.22.1** at **2026-10-31T11:38:17.716Z** each passed strict+aggregate on Windows; full browser/pack under both binaries, Linux and Node26 remain unverified. New build-only esbuild0.28.2 was registry-verified on October31 and its [official build/minification API](https://esbuild.github.io/api/#minify) checked before use. The public entry is a canonical bundle with linked original-source maps; private implementation JS is not published/served. Phase4 remains open and Phase5 Pending.

## Selected foundation

| Dependency                        | Verified version                      | Decision / evidence                                                                                                                                                                                                                                                            |
| --------------------------------- | ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Node.js                           | Host 24.13.0; isolated22.23.4/24.22.1 | Node 22 and 24 are LTS according to the [official schedule](https://nodejs.org/en/about/previous-releases). Host and both isolated native/ownership suites passed; each isolated runtime passed strict compilation and the aggregate recorded below.                           |
| pnpm                              | Host 10.26.1                          | Workspace package manager; exact host version recorded by `pnpm --version`.                                                                                                                                                                                                    |
| Nest common/core/platform-fastify | 12.2.0                                | Registry `pnpm view` verified by coordinating engineer; target one major first, no Nest 11 support claim.                                                                                                                                                                      |
| Fastify                           | 5.12.7                                | Nest Fastify adapter dependency verified from registry metadata.                                                                                                                                                                                                               |
| TypeScript                        | 6.0.3 selected; latest 7.0.2          | `typescript-eslint@8.72.0` declares TypeScript `>=4.8.4 <6.1`; select the current compatible 6.0 patch. [TS 6 release notes](https://www.typescriptlang.org/docs/handbook/release-notes/typescript-6-0.html), [registry latest](https://registry.npmjs.org/typescript/latest). |
| Handlebars                        | 4.7.10                                | Registry verified by engine specialist. [Runtime options](https://handlebarsjs.com/api-reference/runtime-options.html) prohibit prototype access by default; do not enable helperMissing calls.                                                                                |
| EJS (optional engine)             | 7.0.2                                 | `pnpm view ejs version` on 2026-11-01 (published 2026-10-18; Apache-2.0). Ships no types; the adapter declares only the used `compile`/`escapeXML`/`includer` surface. EJS's process-global cache and `renderFile` options merging are never used.                             |
| Pug (optional engine)             | 3.0.4                                 | `pnpm view pug version` on 2026-11-01 (MIT). Used through `compileClient` plus Pug's own runtime with a trusted-markup-aware `escape`; Pug's global cache and `jstransformer-*` filter loading are not used.                                                                   |
| Nunjucks (optional engine)        | 3.2.4                                 | `pnpm view nunjucks version` on 2026-11-01 (BSD-2-Clause; latest release 2023). `@types/nunjucks` 3.2.6 is a build-only dev dependency. Autoescape is always on; a root-restricted synchronous loader replaces `FileSystemLoader`.                                             |
| @fastify/view                     | 12.0.1 researched, not installed      | The implemented bridge uses Fastify's public `decorateReply('view', ...)` API directly. This metadata lookup is not a dependency or support claim.                                                                                                                             |
| Vitest                            | 5.0.5                                 | Registry verified; test runner, not an assertion that tests passed.                                                                                                                                                                                                            |
| Playwright                        | 1.64.1                                | Registry verified; downloaded browsers and run evidence remain separate gates.                                                                                                                                                                                                 |
| ESLint / typescript-eslint        | 10.13.0 / 8.72.0                      | Registry verified peers considered jointly with compiler.                                                                                                                                                                                                                      |
| Prettier                          | 3.9.10                                | Registry verified.                                                                                                                                                                                                                                                             |
| tsx                               | 4.23.15                               | Registry verified. Nest tests must not assume decorator metadata emitted by every transformer.                                                                                                                                                                                 |
| Changesets CLI                    | 3.0.3                                 | Registry verified; owner-approved release only.                                                                                                                                                                                                                                |
| @types/node                       | 24.19.2                               | Registry verified; compile target tied to Node 24 APIs.                                                                                                                                                                                                                        |
| express-session                   | 1.19.0                                | Installed in the session-backed Live examples. Its in-memory demo session is not a production authentication system or persistent store.                                                                                                                                       |
| @alpinejs/csp                     | 3.17.5                                | Pinned by the umbrella. The adapter supports the tested 3.17.x API, including explicitly delegated startup; universal Alpine compatibility is not claimed.                                                                                                                     |
| @axe-core/playwright              | 4.14.0                                | Installed for real browser accessibility checks. Corrected fixture checks passed in recorded checkpoints; historical target-size failures remain documented. This is not a general accessibility certification.                                                                |

All registry observations above came from actual `pnpm view <package> version engines peerDependencies --json` or equivalent version/dependency queries in this implementation session. Installed versions must be read from `pnpm-lock.yaml` after installation; this research table does not override it.

## Contracts checked before implementation

These notes date from the original research; the [2026-11-27 refresh](#research-refresh-2026-11-27) adds the later reading.

- **Nest MVC:** retain controller `@Render` and configure its HTTP adapter using public APIs. Express and Fastify configure views differently. [Official MVC documentation](https://docs.nestjs.com/techniques/mvc).
- **Nest scopes and execution:** request providers have request lifetime; arbitrary method invocation is not a Nest route pipeline. Metadata presence cannot establish guards, pipes, interceptors or filters execution. Generated routes or documented public integration must be exercised with real requests. [Injection scopes](https://docs.nestjs.com/fundamentals/injection-scopes), [execution context](https://docs.nestjs.com/fundamentals/execution-context).
- **Inertia v3:** initial page data belongs in an `application/json` script with `data-page` matching the root ID. The protocol requires escaping every forward slash in script JSON and prohibits HTML entity encoding there. JSON visits set `X-Inertia` and `Vary`; redirect/location conflict behavior is explicit. Official-client integration, props metadata and installed package versions are still unimplemented/unverified. [Canonical protocol](https://inertiajs.com/docs/v3/core-concepts/the-protocol).
- **Livewire 4:** documentation exists for the stated version and provides behavior inspiration only; Nestvexa is not wire-compatible and does not copy its implementation. [Quickstart](https://livewire.laravel.com/docs/4.x/quickstart).
- **Alpine:** the ordinary distribution uses expression evaluation incompatible with a policy forbidding unsafe-eval. The separate CSP distribution supports a constrained expression language. The example runs `@alpinejs/csp` 3.17.5 with explicit `installLiveAlpine` before host startup. Recorded three-browser fixture checks include Alpine interactions under a CSP without unsafe-eval; full lifecycle acceptance remains open. [Official CSP guide](https://alpinejs.dev/advanced/csp), [extension lifecycle](https://alpinejs.dev/advanced/extending).
- **Vite:** current documentation describes separate development and build paths, backend integration and SSR. Its documented Node minimum is 20.19+/22.12+; Nestvexa targets maintained LTS releases instead of treating the minimum as support policy. Exact Vite/framework plugin selection is deferred until optional adapter implementation. [Vite guide](https://vite.dev/guide/).
- **Security:** OWASP identifies ASVS **5.0.0**, published 2025-05-30, as the stable standard. A requirement-by-requirement mapping and independent security review remain release blockers. [ASVS](https://asvs.owasp.org/).

## Current Phase 3 acceptance

The latest computed checkpoint at **2026-10-30T19:54:55.677Z** passed
**1,118 aggregate/228 three-browser checks**, seven tarballs/four consumers,
and the Phase 3 regression gate. Node **v22.23.4** at **2026-10-30T20:02:51.231Z** and Node **v24.22.1** at **2026-10-30T20:05:46.729Z** each passed strict compilation and
the full aggregate on Windows. These isolated runs do not repeat the complete
three-browser/consumer matrix under both binaries. See
[saved evidence](../implementation/computed-checkpoint-evidence-2026-10-30.json).
The implementation retains legacy TypeScript/Nest decorators and uses the native
monotonic performance clock and cross-realm Promise recognition. No dependency
or browser protocol version changed; Node26, Linux/full matrix and remaining
Phase 4 features are not implied by upstream documentation links.

The earlier eager-initialization checkpoint at **2026-10-30T16:29:56.204Z** passed
**1,028 aggregate/219 three-browser checks**, seven tarballs/four external consumers
and the source-bound Phase 3 regression gate. See the
[saved evidence](../implementation/initialization-checkpoint-evidence-2026-10-30.json)
for isolated runtime results and exact scope. Initialization ordering follows the
[HTML microtask contract](https://html.spec.whatwg.org/multipage/timers-and-user-prompts.html#microtask-queuing)
after synchronous client/Alpine startup; async host readiness is not guaranteed.
No dependency/version/platform support claim changed. Lazy/deferred timing,
Linux/full release matrix and the rest of Phase 4 remain unfinished.

The earlier confirmation checkpoint at **2026-10-30T14:49:10.016Z** passed
**990 aggregate/204 three-browser checks** and seven tarballs/four external consumers.
Isolated Windows Node **22.23.4** at **14:56:36.766Z** and **24.22.1** at
**14:58:26.249Z** each passed strict compilation and the **990-test aggregate** on
October 30, without repeating the full browser/consumer matrix under both binaries.
The [saved evidence](../implementation/confirmation-checkpoint-evidence-2026-10-30.json)
records the actual scope. Native prompt behavior was checked against the
[HTML user-prompt contract](https://html.spec.whatwg.org/multipage/timers-and-user-prompts.html#dom-confirm-dev)
and custom dialog semantics against the [WAI alert-dialog pattern](https://www.w3.org/WAI/ARIA/apg/patterns/alertdialog/).
No dependency, wire version or platform claim changed; Linux/full release and the
rest of Phase 4 remain open.

The subsequent first-Phase-4 lifecycle checkpoint at
**2026-10-30T09:51:23.195Z** passed **947 aggregate/195 three-browser checks**,
seven tarballs/four consumers and all implemented-checkpoint gates. Isolated
Windows Node **22.23.4** at **09:56:39.934Z** and **24.22.1** at **09:58:39.184Z**
also passed strict compilation and all **947 tests** on October 30; no full
browser/consumer matrix under both binaries is inferred. See the
[saved lifecycle evidence](../implementation/update-hooks-checkpoint-evidence-2026-10-30.json).
Dependency versions and platform claims are unchanged. Phase 4 remains InProgress.

The full Windows/Node 24.13.0 checkpoint at **2026-10-30T09:35:07.311Z** passed
**929 aggregate and 192 Chromium/Firefox/WebKit checks**, seven tarballs in four
external full/minimal npm/pnpm consumers, build/static/docs/size checks and audit.
Fresh isolated Node **22.23.4 and 24.22.1** each also passed strict compilation and
the **929-test aggregate**; these did not repeat the whole browser/consumer matrix.
The [saved checkpoint](../implementation/phase3-checkpoint-evidence-2026-10-30.json)
and [Phase 3 review](../implementation/phase3-acceptance.md) preserve exact evidence.
Linux/full release compatibility and independent review remain open. No dependency
version or supported platform was added. The monotonic browser timing contract was
checked against [High Resolution Time](https://www.w3.org/TR/hr-time-3/) on October 30;
that specification is a Working Draft, not a performance certification.

## Historical multiple-select verification

The Windows/Node 24.13.0 full runner at **2026-10-29T08:16:22.385Z** passed **924/924 aggregate tests** and **174/174 browser checks** across Chromium/Firefox/WebKit, with no pending/skipped/flaky/unexpected cases or browser runner errors. Frozen install, format/lint, strict typecheck/all builds, selected coverage, size, seven tarballs in four external full/minimal npm/pnpm consumers, docs, ledger, benchmark and audit exited 0. Pack timestamp: **2026-10-29T08:21:07.770Z**. Release checking intentionally exited 1; no complete phase is accepted.

Fresh isolated Windows Node **22.23.4** at **2026-10-29T08:23:01.277Z** and Node **24.22.1** at **2026-10-29T08:25:06.917Z** each passed strict compilation and all **924 aggregate tests**. These include real HTTP/Chromium DOM fixtures without repeating the complete three-browser server or four-consumer matrix under both binaries. Linux remains unverified; the October 29 Docker engine probe failed its named-pipe connection. No supported-version expansion is claimed. See [saved evidence](../implementation/multiple-select-checkpoint-evidence-2026-10-29.json).

The [HTML native select/option contract](https://html.spec.whatwg.org/multipage/form-elements.html#the-select-element), rechecked October 29, defines native selectedness and selected-options order. Unique coerced catalogs, array bounds, shared model projection and server revalidation are Nestvexa policy. New real-server array scenarios use the Express starter; the complete array/HTTP-adapter/platform matrix remains open. Dependency versions and browser asset count are unchanged.

## Historical retained-editor verification

The Windows/Node 24.13.0 full runner at **2026-10-29T07:40:17.867Z** passed **870/870 aggregate tests** and **162/162 browser checks** across Chromium/Firefox/WebKit, with no pending/skipped/flaky/unexpected cases or browser runner errors. Frozen install, format/lint, strict typecheck/all builds, selected coverage, size, seven tarballs in four external full/minimal npm/pnpm consumers, docs, ledger, benchmark and audit exited 0. Pack timestamp: **2026-10-29T07:44:08.894Z**. Release checking intentionally exited 1; no complete phase is accepted.

Fresh isolated Windows Node **22.23.4** at **2026-10-29T07:45:35.754Z** and Node **24.22.1** at **2026-10-29T07:46:57.817Z** each passed strict compilation and all **870 aggregate tests**. These include real HTTP/Chromium DOM fixtures without repeating the complete three-browser server or four-consumer matrix under both binaries. The Docker Linux engine remained unavailable on October 29 (named-pipe connection failed); Linux and full release compatibility remain unverified. No dependency version or browser asset count changed. See [saved editor evidence](../implementation/editor-selection-checkpoint-evidence-2026-10-29.json).

The [Selection API Working Draft](https://www.w3.org/TR/selection-api/) (11 June 2026) and [HTML editing-host rules](https://html.spec.whatwg.org/multipage/interaction.html#contenteditable) were checked October 29. Native original-node anchor/focus preservation is bounded framework policy; the draft is not a final W3C Recommendation and no general rich-text/editor compatibility is claimed.

## Historical visibility/loading focus verification

The Windows/Node 24.13.0 full runner at **2026-10-28T18:52:07.899Z** passed **841/841 aggregate tests** and **138/138 browser checks** across Chromium/Firefox/WebKit with no pending/skipped/flaky/unexpected cases or browser runner errors. Frozen install, format/lint, strict typecheck/all builds, selected coverage, size, seven tarballs in four external full/minimal npm/pnpm consumers, docs, ledger, benchmark and audit exited 0. Pack timestamp: **2026-10-28T18:54:55.530Z**. Release checking intentionally exited 1; no phase is accepted.

Fresh isolated Windows Node **22.23.4** at **2026-10-28T18:56:41.212Z** and **24.22.1** at **2026-10-28T18:57:42.521Z** each passed strict compilation and all **841 aggregate tests**. These include real HTTP/Chromium DOM fixtures without repeating the complete three-browser server or four-consumer matrix under both binaries. Linux/full release compatibility remain unverified. No selected dependency version changed. The browser asset catalog gained focus.js. See [saved visibility evidence](../implementation/visibility-focus-checkpoint-evidence-2026-10-28.json) for exact observed scope.

## Historical focus-restoration verification

The full Windows/Node 24.13.0 checkpoint at **2026-10-28T04:50:41.595Z** passed **814/814 aggregate tests** and **126/126 browser checks** across Chromium/Firefox/WebKit, with no pending/skipped/flaky/unexpected results or browser runner errors. Frozen install, format/lint, strict typecheck/all builds, selected coverage, size, seven tarballs in four external full/minimal npm/pnpm consumers, docs, ledger, benchmark and audit exited 0. Pack timestamp: **2026-10-28T04:54:02.190Z**. Release checking intentionally exited 1; no phase is accepted.

Fresh isolated Windows Node **22.23.4** at **2026-10-28T04:56:05.131Z** and **24.22.1** at **2026-10-28T04:57:51.015Z** each passed strict compilation and all **814 aggregate tests**. They include HTTP/Chromium DOM fixtures without repeating the complete three-browser server or four-consumer matrix under both binaries. Linux remains unverified. No selected dependency version changed. See [saved focus evidence](../implementation/focus-restoration-checkpoint-evidence-2026-10-28.json). The [HTML focus model](https://html.spec.whatwg.org/multipage/interaction.html#focus), rechecked October 28, defines native focusability and focus processing. Root fallback and preservation of host-selected targets are framework policy, not a browser or accessibility certification.

## Historical default setup verification

The [saved default-setup snapshot](../implementation/default-setup-checkpoint-evidence-2026-10-28.json) records exact versions, hashes and observed scope. This is implementation evidence, not a new release-support declaration.

The Windows/Node 24.13.0 checkpoint at **2026-10-28T02:59:04.282Z** passed **801 aggregate / 117 three-browser checks**, including actual default Live/Alpine startup and shared HBS. Seven tarballs passed four full/minimal external npm/pnpm consumers at **2026-10-28T03:01:55.462Z**. No selected dependency version changed. Fresh isolated Windows Node **22.23.4** at **2026-10-28T03:03:44.099Z** and **24.22.1** at **2026-10-28T03:04:38.381Z** each passed strict compilation and all **801 aggregate tests** with no failures/pending cases. These include real HTTP/Chromium DOM fixtures, without repeating the complete three-browser server or four-consumer matrix under both binaries. Linux and full release compatibility remain unverified.

## Package ownership and untested combinations

The asset checkpoint passed fresh isolated Windows Node **22.23.4** at **2026-10-27T19:11:19.922Z** and **24.22.1** at **2026-10-27T19:12:50.709Z**: strict compilation and all **703 aggregate tests** in each, with 0 failures or pending cases. The saved asset summary includes both reports. These isolated runs include HTTP/Chromium DOM fixtures without repeating the complete three-browser server or four-consumer package matrix under both binaries. Linux and complete release compatibility remain unverified.

The explicit asset host uses public Nest controller, `VERSION_NEUTRAL`, passthrough response and `HttpAdapterHost` contracts. A public `StreamableFile` response prevents Express `res.send()` freshness handling from overriding the checked conditional status. The [controller documentation](https://docs.nestjs.com/controllers) and [HTTP adapter documentation](https://docs.nestjs.com/faq/http-adapter) were rechecked October 27. Client modules and the Alpine adapter remain separate Node-safe packages; the umbrella now declares both plus the already selected `@alpinejs/csp` 3.17.5 (registry metadata rechecked: MIT). No selected version changed.

The complete asset-hosting Windows/Node 24.13.0 checkpoint at **2026-10-27T19:05:15.493Z** passed **703 aggregate / 105 three-browser checks**, including 71 asset cases. Seven tarballs passed **four** external full/minimal npm/pnpm strict-TypeScript and real Nest consumers at **2026-10-27T19:09:09.215Z**. Minimal apps directly install only the umbrella and host peers and fetch all 15 modules. The [saved asset summary](../implementation/asset-hosting-checkpoint-evidence-2026-10-27.json) preserves reports and hashes. Initial parser and Express conditional-response regressions, guard-header fixture corrections and a formatting syntax failure are recorded separately in the [release report](../implementation/FINAL_RELEASE_REPORT.md). No new platform, SRI/CDN/Vite, complete automatic bootstrap or release support claim follows from this scoped pass.

Fresh reset compatibility runs on Windows Node **22.23.4** (**2026-10-27T17:59:50.057Z**) and **24.22.1** (**2026-10-27T18:02:06.065Z**) each passed strict compilation and all **631 aggregate tests**, with 0 failed/pending cases. The saved reset summary includes both; these isolated runs do not repeat the full three-browser server/packed-consumer matrix. Linux, other Nest majors, optional renderers and complete release compatibility remain unverified.

The [WHATWG native reset algorithm](https://html.spec.whatwg.org/multipage/form-control-infrastructure.html#resetting-a-form), rechecked **2026-10-27**, dispatches a cancelable reset event before resetting controls with that actual form owner. The reset algorithm does not itself fire input events. Nestvexa therefore reconciles owned primitive models separately after uncanceled dispatch. Default prediction, rejection of unrepresentable/shared-radio defaults, field versions and model timer cancellation are framework policy layered over the native contract, not platform authorization guarantees. A cancellable task fallback handles native button dispatch microtask timing; see the [reset guide](../guides/form-reset.md).

The reset slice changes no dependency selection or supported version range. The complete Windows/Node 24.13.0 host checkpoint at **2026-10-27T17:54:42.885Z** passed **631 aggregate / 102 three-browser checks**, including 34 controlled reset cases and 9 new real Nest reset checks. Seven tarballs passed two external npm/pnpm strict-TypeScript and real Nest consumers at **2026-10-27T17:58:29.104Z**. The [saved reset summary](../implementation/form-reset-checkpoint-evidence-2026-10-27.json) records the evidence and release failure. No complete forms, native-input/accessibility, Linux or release matrix is inferred. Earlier checkpoint results below retain their historical scope.

The `nestvexa` registry lookup returned E404 in this session. That is not proof of legal availability, account ownership, or permission to publish. Scope ownership, trademark clearance and real repository URLs need owner verification. No names were reserved and no package was published.

Windows/Node 24.13.0 has real Express/Fastify MVC/Live HTTP coverage. The completed registration checkpoint passed 249 aggregate tests and 36 Playwright cases across Chromium, Firefox and WebKit. The [model checkpoint](../implementation/model-checkpoint-evidence-2026-10-26.json), started at **2026-10-26T20:22:16.515Z**, passed 379 aggregate tests and 48 three-browser checks with 2 workers, plus pack/docs/audit/size checks. These results do not complete the master-plan release/security/matrix gates.

Isolated Windows/Node **22.23.4 and 24.22.1 each passed strict compilation and the 379-test model aggregate** through `scripts/runtime-check.mjs`. An earlier Node 24 attempt reached 378/379 passes after fetch rejected an OS-assigned reserved ephemeral port in a Fastify shutdown fixture; the unhandled rejection led to a 15-second gate wait timeout. The fixture now uses real node:http transport with fail-fast gate waits and cleanup, and fresh runs passed under the host and both isolated binaries. Repeat with `pnpm test:node22` / `pnpm test:node24`. Reports are `artifacts/reports/node22-compatibility.json` and `node24-compatibility.json`. These include Chromium DOM tests but do not claim the complete three-browser server suite or packed consumer install was repeated under both isolated runtimes. Linux, alternate Nest majors, Inertia clients, React/Vue/Svelte, alternative engines, distributed stores and SSR remain **unverified**. Workflow declarations do not replace execution evidence.

The model synchronization route uses Nest12's actual generated-controller pipeline. Component/global policies govern `_sync`; action-method metadata is deliberately absent because synchronization selects no action. Public request-scope resolution remains unchanged. The [model server tests](../../tests/live-model.test.ts) and [browser scenarios](../../tests/browser/models.spec.ts) define the tested slice rather than a universal guarantee for every custom Nest extension.

The [October 27 rendering checkpoint](../implementation/rendering-checkpoint-evidence-2026-10-27.json), started at **2026-10-27T03:24:05.203Z**, passed **447 aggregate tests and 60 browser checks** across Chromium/Firefox/WebKit with 2 workers, seven packed npm/pnpm consumers and docs/audit/size checks. It includes 18 replacement, 38 loading and 12 rendering-lifecycle cases. Windows Node **22.23.4 and 24.22.1 each passed strict compilation and all 447 aggregate tests**. Their isolated runs include Chromium DOM cases but do not repeat the complete three-browser server/consumer matrix. Historical model379/48 results remain separate. No dependency version or supported renderer range changed merely because this source was added.

The initial rendering aggregate425/433 result included eight fixture setup timeouts caused by an omitted `loading.js` asset allowlist entry. That fixture is corrected. A WebKit focus fixture now explicitly establishes keyboard focus before Enter, matching the interaction under test rather than assuming mouse activation focuses buttons. No test was disabled; the corrected complete host checkpoint passed.

The primary [WHATWG input specification](https://html.spec.whatwg.org/multipage/input.html#attr-input-readonly), observed with a 26 October 2026 update date, defines `readonly` applicability by input type; applying it to a checkbox, radio, file or other unsupported control does not make that control read-only. The loading controller accepts it only on textareas and native text/search/tel/url/email/password/date/month/week/time/datetime-local/number states. The 38-case loading suite and final host/isolated-runtime checks include this correction. `disabled` is a distinct native control behavior, and neither attribute grants server authorization.

After the readonly correction, an intermediate aggregate passed 444 tests while the browser run reached 56/57: a WebKit event fixture assumed an automation double-click fit a 100ms debounce window. Its pair now runs in one browser turn; the complete runner passed 444/57 before the native-selection regression was added. This fixture issue does not expand the supported matrix.

Internal review subsequently found that a retained focused text input changing to number/email/file could throw during caret restoration and leave the client revision stale. Three actual Chromium regressions failed before the capability guard was added; all 12 lifecycle cases and the real Nest text/number switching flow now pass. Final 447/60 and both isolated runtime results include that fix. This scoped review does not accept every native-input/renderer combination or replace independent security review.

The subsequent native-control/ownership slice changes no dependency selection or supported version range. Its complete Windows/Node 24.13.0 host checkpoint started at **2026-10-27T04:31:22.595Z** and passed **511/511 aggregate tests** with 0 pending and **75/75 browser checks** (25 scenarios across Chromium/Firefox/WebKit), with 0 skips/flaky/unexpected. This includes 39 native-control and 25 ownership-transition Chromium regressions and 15 new actual Nest browser checks. Seven packed npm/pnpm consumers passed at **2026-10-27T04:33:25.440Z**, alongside docs/audit/size checks. Release checking remains intentionally blocking. Isolated Windows Node **22.23.4 and 24.22.1 each passed strict compilation and all 511 tests**, with 0 failed/pending, at **2026-10-27T04:33:52.095Z** and **2026-10-27T04:34:41.175Z**, respectively. The isolated aggregates include Chromium DOM checks but do not repeat the full three-browser server or packed-consumer matrix. The 447/60 rendering checkpoint is historical. No Linux, other Nest major, framework renderer or complete native-input/accessibility matrix is inferred from these results.

The [native checkpoint snapshot](../implementation/native-checkpoint-evidence-2026-10-27.json) preserves this host/runtime/package evidence. Native reconciliation compares incoming defaults with retained browser state, updating reset defaults and preserving compatible newer bound drafts. Unbound values remain outside Live state/updates; multiple-select models and uploads remain unsupported. Registration consistency uses raw browser markers, not cryptographic authentication. Native radio grouping follows the platform's form-owner/name/tree rules rather than Live subtree ownership; shared cross-owner groups are not supported isolation. See the [WHATWG radio group definition](https://html.spec.whatwg.org/multipage/input.html#radio-button-group) and the [native-control guide](../guides/native-controls.md) for the boundary. The new browser fixtures retain real Nest requests, explicitly await interception cleanup and do not suppress browser errors.

The [initial native 503/72 checkpoint](../implementation/native-initial-checkpoint-evidence-2026-10-27.json) preceded a further radio-owner correction. Three Chromium regressions reproduced incorrect separation of radios with unresolved `form` targets. The final 511/75 run includes actual/projected null, internal, external and inherited form owners. The [form-owner reset contract](https://html.spec.whatwg.org/multipage/form-control-infrastructure.html#reset-the-form-owner), rechecked October 27, resolves connected explicit references through the first matching ID; a missing or non-form match does not confer ownership. This platform rule is distinct from Nestvexa's default-value merge policy.

## Wrapper-only ignore reconciliation

The [Livewire 4 ignore documentation](https://livewire.laravel.com/docs/4.x/wire-ignore), rechecked **2026-10-27**, distinguishes retaining a whole subtree from retaining only an element's attributes while children remain updateable. This is behavior inspiration for Nestvexa's original `nv:ignore.self` implementation, not protocol or source compatibility. Nestvexa independently restricts native/editable/renderer-root placements, competing same-node writers and retained directive reconfiguration; see the [guide](../guides/ignore-self.md).

The new client projects retained wrapper attributes into effective incoming markup before preview validation and native form-owner capture. Ordinary↔self ownership changes replace the wrapper; existing whole-ignore nodes remain opaque until key/ancestor replacement. Attribute ownership adds no server authorization guarantee and does not satisfy Alpine's whole-ignore `$live` isolation requirement. No dependency or supported version range changed.

Focused execution passed 41 controlled-transport Chromium cases, 5 parser cases, one 24-permutation matcher case and 9 actual Nest checks across the three browser engines. A 40/41 editable-false-under-editable-true regression result preceded its source fix. Initial strict compilation also caught array-access and fixture `className` typing issues, which were corrected. The first aggregate558 pass was followed by a **72/84 browser failure** caused by overlapping new demonstration labels and existing substring locators. Distinct labels, exact control locators and named status now correct those fixtures.

The corrected Windows/Node 24.13.0 host checkpoint started at **2026-10-27T12:39:50.278Z** and passed **558/558 aggregate tests** with 0 pending and **84/84 browser checks** (28 scenarios across Chromium/Firefox/WebKit), with 0 skipped/flaky/unexpected results. Seven tarballs passed two external npm/pnpm strict-TypeScript and real Nest consumers at **2026-10-27T12:42:56.028Z**. Docs37, audit, size, formatting, lint, build/typecheck, selected coverage, ledger and benchmark exited 0; release checking correctly exited 1 with `releaseReady:false`. The custom client measured **108,526 raw bytes and 27,720 summed per-module gzip bytes across 11 modules**, below 35,840 excluding Alpine/maps, not measured wire compression. The cached-HBS-only microbenchmark at **2026-10-27T12:43:58.116Z** recorded p50 **0.2447ms**, p95 **0.4285ms** and p99 **0.6467ms** over 1,000 iterations, without a plain-Nest/application baseline.

Fresh isolated Windows Node **22.23.4 and 24.22.1 each passed strict compilation and all 558 aggregate tests**, with 0 failed/pending, at **2026-10-27T12:44:23.866Z** and **2026-10-27T12:45:35.967Z**, respectively. The [self-ignore checkpoint summary](../implementation/ignore-self-checkpoint-evidence-2026-10-27.json) preserves these runtime results, host558/84 checks and package hashes/inventories. The isolated aggregates include HTTP/Chromium DOM cases but do not repeat the full three-browser server or packed-consumer matrix under both binaries. Historical native 511/75 and rendering 447/60 snapshots remain distinct. No Linux, additional Nest major, framework renderer, full accessibility matrix or release readiness is inferred.

## Bounded browser transport

The later transport slice changes no dependency selection or supported version range. It uses Fetch/ReadableStream body consumption, browser timers and AbortController with a dispatch-to-body deadline; queue wait is excluded. The byte accumulator starts at 16KiB, grows geometrically up to2MiB and accepts complete UTF-8/JSON only after the byte limit is respected. The [Fetch body contract](https://fetch.spec.whatwg.org/#concept-body-consume-body) and [reader cancellation contract](https://streams.spec.whatwg.org/#rs-reader-cancel) were rechecked October 27. Deadline, error classification, suspension and explicit-recovery semantics are Nestvexa policy rather than platform guarantees; see the [guide](../guides/request-lifecycle.md).

Focused verification passed 39 controlled-transport Chromium cases and 21 actual Nest checks: 9 new transport checks across three engines plus 12 existing model checks. An initial 27/34 fixture run occurred during concurrent source/fixture edits and is not valid red-before evidence. An old native-exception-message assertion was updated to the stable redacted `NETWORK` contract. First 9 new Nest checks had invalid manual non-UUID request IDs and an incorrect200-only POST assumption; corrected UUID/2xx fixtures then passed 21/21. No test presence or focused result validates the full server/consumer/platform matrix.

Further internal review confirmed a child-response continuation could apply after parent suspension when child transport completion won its race immediately beforehand. The selected regression failed before post-await/pre-commit failure guards, with 38 other cases unselected; the corrected unfiltered corpus passed 39/39 with 0 pending. An earlier 596/93 combined runner preceded the fix and overlapped source changes near packing, so it is not final-source package/checkpoint evidence.

The corrected complete Windows/Node 24.13.0 host runner started at **2026-10-27T13:12:08.251Z** and passed **597/597 aggregate tests with 0 pending** plus **93/93 browser checks** from 31 scenarios across Chromium/Firefox/WebKit, with 0 skipped/flaky/unexpected results; browser report start **2026-10-27T13:13:14.418Z**. All implemented-checkpoint commands exited 0 except `release:check`, which correctly exited 1 with `releaseReady:false`. Seven tarballs passed two npm/pnpm strict-TypeScript and real Nest consumers at **2026-10-27T13:14:37.453Z**; docs 38/audit/size and other scoped checks passed. Custom-client output is **116,453 raw bytes and 29,962 summed per-module gzip bytes across 12 modules**, below 35,840 excluding Alpine/maps, not measured wire compression.

The cached-HBS-only benchmark at **2026-10-27T13:15:35.944Z** measured p50 **2.7575ms**, p95 **35.6142ms** and p99 **63.5292ms** over 1,000 iterations on Windows/i7-1165G7/Node 24.13.0. It overlapped isolated Node 22 checks; these are contended values rather than a controlled comparison or evidence of a product regression, and earlier faster numbers are not substituted. Fresh isolated Windows Node 22.23.4 passed strict compilation and 597 tests, 0 failed/pending, at **2026-10-27T13:14:49.174Z**. Fresh isolated Node **24.22.1** passed strict compilation and all 597 tests at **2026-10-27T13:16:26.189Z**, with no failures or pending cases. The [transport checkpoint summary](../implementation/transport-checkpoint-evidence-2026-10-27.json) preserves both isolated runtimes, host results and package evidence. The isolated aggregates do not repeat the complete three-browser server or packed-consumer matrix under both binaries. Historical self-ignore 558/84, native 511/75 and rendering 447/60 evidence remains separate. No Linux, new Nest major, framework renderer, complete fault/accessibility matrix, publication or release readiness is claimed.

## Inertia v3 server adapter (Phase 8)

Research and implementation on **2026-11-01**. The [protocol specification](https://inertiajs.com/docs/v3/core-concepts/the-protocol) and the v3 pages for partial reloads, deferred, merging, once and shared props, flash data, validation/error bags, redirects, asset versioning, history encryption, infinite scroll, prefetching, big integers, CSRF and SSR were fetched as raw Markdown the same day. Registry metadata (`pnpm view`) and installed lockfile versions:

| Dependency                    | Version          | Scope / evidence                                                                                                                                                                                                                           |
| ----------------------------- | ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `@inertiajs/core`             | 3.10.0           | Published 2026-10-30. devDependency of `examples/inertia-basic` only. Source read for `getInitialPageFromDOM` (`script[data-page][type="application/json"]`), request headers, 409 location/redirect handling and `parsePage` (`$bigint`). |
| `@inertiajs/react`            | 3.10.0           | Example devDependency only; drives the Playwright spec.                                                                                                                                                                                    |
| `react` / `react-dom`         | 19.3.1           | Example devDependencies (peer of `@inertiajs/react` `^19`); `@types/react`/`@types/react-dom` 19.3.0.                                                                                                                                      |
| `inertia-laravel` (reference) | v3.6.0 (git tag) | Source and tests read, not installed: `PropsResolver`, `Middleware`, `Response`, `Support/Header.php` and `tests/{ResponseTest,MiddlewareTest,HistoryTest}.php` vectors reproduced in `tests/fixtures/inertia/`.                           |
| `express-session`             | 1.19.0           | Also a root devDependency now, for the Inertia Vitest suites (host-owned session).                                                                                                                                                         |

`@nestvexa/inertia` has no runtime dependency on any client package or framework; `scripts/boundaries.mjs` enforces this and keeps `@nestvexa/views` free of adapter imports. Supported: protocol v3 / clients 3.x on Nest 12 Express and Fastify. Not claimed: Inertia v1/v2. _As of 2026-11-01 (superseded):_ the Vue and Svelte clients, Precognition and a running SSR process were not exercised; rounds 2–4 added browser specs for all three clients, the React SSR process and Precognition (see the 2026-11-14 snapshot above). The server/client parity matrix lives in the [Inertia guide](../guides/inertia.md#parity-matrix). Read results from executed test reports, not from this table.
