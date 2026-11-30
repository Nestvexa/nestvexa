# Observability

Tracing, metrics and redacted structured logging for Nestvexa Live, with an
OpenTelemetry bridge, a development-only devtools panel and a development error page with clickable source locations. Optional; no runtime
dependencies and no vendor lock-in.

## Install

```sh
npm install @nestvexa/observability
```

Peers for the devtools module: `@nestjs/common`/`@nestjs/core` 12. Node 22.13+ or 24.

## Live spans

Pass an `instrumentation` to the Live policy (`LiveModule.register`, `registerAsync`
or the umbrella `useFactory` result):

```ts
import { trace } from '@opentelemetry/api';
import {
  MemoryInstrumentation,
  combineInstrumentation,
  openTelemetryInstrumentation,
} from '@nestvexa/observability';

const devtools = new MemoryInstrumentation();
const instrumentation = combineInstrumentation(
  openTelemetryInstrumentation(trace.getTracer('nestvexa')),
  devtools,
);
// useFactory: () => ({ origin, resolveIdentity, authorize, instrumentation })
```

| Span                    | Attributes                                                                                                                |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `nestvexa.live.mount`   | `nestvexa.component`                                                                                                      |
| `nestvexa.live.admit`   | `nestvexa.component`, `nestvexa.action` (request admission: origin, CSRF, rate limit and authorization)                   |
| `nestvexa.live.hydrate` | `nestvexa.component`, `nestvexa.revision`, `nestvexa.state_fields`                                                        |
| `nestvexa.live.hook`    | `nestvexa.component`, `nestvexa.hook` (only hooks the component defines)                                                  |
| `nestvexa.live.action`  | `nestvexa.component`, `nestvexa.action`, `nestvexa.revision`, `nestvexa.response_html_bytes` (the HTML the client morphs) |
| `nestvexa.live.render`  | `nestvexa.component`, `nestvexa.depth`, `nestvexa.html_bytes`, `nestvexa.state_bytes`                                     |

Failed spans carry `status` and, for protocol rejections, the closed
`nestvexa.error_code` (`ORIGIN_REJECTED`, `CSRF_REJECTED`, `RATE_LIMIT`,
`ACTION_FORBIDDEN`, ...).

Public state, identity bindings, CSRF/snapshot tokens, HTML and exception messages
are never attached. Outcomes are `ok`/`error` (OpenTelemetry status OK/ERROR).
A throwing instrumentation hook never breaks a request. Browser timings remain
available through the client `onDiagnostic` option.

## API

| Export                                                                                     | Purpose                                                                                                                 |
| ------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------- |
| `openTelemetryInstrumentation(tracer)`                                                     | Bridge to any OpenTelemetry-shaped `Tracer` (structural; no dependency)                                                 |
| `MemoryInstrumentation(capacity?, now?)`                                                   | Bounded recorder with `records` and `summary()` (count, errors, p50, p95, max)                                          |
| `combineInstrumentation(...targets)`                                                       | Fan out spans                                                                                                           |
| `redact(value)` / `createLogger(sink?)`                                                    | Redacted JSON-lines logging (passwords, tokens, cookies, sessions, CSRF, snapshots, bindings, API keys)                 |
| `DevtoolsModule.register({ instrumentation, inspector?, authorize, path?, environment? })` | Development panel, `data.json` and `spans.json` at `/_nestvexa/devtools`                                                |
| `DevtoolsInspector(options?)`                                                              | Live `inspector` hook (component catalog, redacted state); `cacheEvent` (Cache `onEvent`), `page` (Inertia `inspector`) |
| `devtoolsReporter(options?)` (`@nestvexa/observability/devtools-client`)                   | Browser half: Live client `onDiagnostic` sink that sends morph timing and network sizes to the panel                    |
| `devtoolsSnapshot(instrumentation, inspector?)` / `DEVTOOLS_SCHEMA`                        | The versioned `data.json` contract (`nestvexa-devtools/1`, [ADR 0034](../adr/0034-devtools-browser-extension-scope.md)) |
| `requestTracingMiddleware(instrumentation?, { trustRequestId?, responseHeader? })`         | Request ids (`X-Request-Id`, `currentRequestId()`) and `nestvexa.request` spans                                         |
| `traceGuard(guard, instrumentation, name?)`                                                | Wrap a host guard as `nestvexa.guard` spans                                                                             |

## Render budgets, trace context and other packages

- Wrap your instrumentation with `renderBudgetInstrumentation({ inner })` to
  get development-only warnings for slow renders and actions, large HTML,
  public state or Inertia pages, and root render loops. It is a no-op in
  production. `examples/admin-i18n` enables it.
- `queryBudget()` warns in development when one SQL statement shape repeats
  more than `maxIdenticalQueries` (5) times in a request (N+1) or a request
  runs more than `maxQueries` (100) statements. Register
  `app.use(queries.middleware())` and forward statements from the ORM with
  `queries.record(sql)` (TypeORM `Logger#logQuery`, Prisma `$on('query')`,
  Drizzle `logger`); it is disabled in production. See the
  [package README](../../packages/observability/README.md#n1-query-detection-development-only).
- `app.use(traceContextMiddleware())` accepts a validated W3C `traceparent`
  (for example from a browser OpenTelemetry SDK) and
  `openTelemetryInstrumentation(tracer, { api: { trace, context } })` parents
  Nestvexa spans on it. `createLiveClient({ tracing: true })` sends one with
  every Live request (or `tracing: () => header` from a browser
  OpenTelemetry SDK), so server spans join the browser trace. The header is
  correlation data only: it never authorizes a request or replaces the CSRF
  token, and malformed values start a new trace.
- Pass the same instrumentation object to `ActionsModule.register`,
  `UploadsModule.register`, `InertiaModule.forRoot`, `RealtimeModule.forRoot`,
  `viteStaticMiddleware` and `new JobRunner` (`instrumentation` option) for
  `nestvexa.action`, `nestvexa.upload.*`, `nestvexa.inertia.render`,
  `nestvexa.ssr.render`, `nestvexa.realtime.*`, `nestvexa.asset.serve` and
  `nestvexa.job.run` spans.
- `app.use(requestTracingMiddleware(instrumentation))` (register it first)
  assigns a request id per request, echoed as `X-Request-Id` and recorded on
  every span, and emits `nestvexa.request` (method, status, response size;
  never paths, queries or headers). An inbound `x-request-id` is used only
  when `trustRequestId(request)` returns true.
- `app.useGlobalGuards(traceGuard(new SessionGuard(), instrumentation))` traces
  a host guard as `nestvexa.guard` with its class name and decision.
- Client DOM morphing runs in the browser: its timing is reported by the
  client `onDiagnostic` option (with the component name, request and response
  bytes and trace id), `devtoolsReporter` from
  `@nestvexa/observability/devtools-client` sends it to the panel, and the
  server records the size of the HTML each morph applies
  (`nestvexa.response_html_bytes`).

The package README lists every attribute and option.

## Security audit log

`SecurityAuditLog` in `@nestvexa/core` records refused requests as structured
events. It is off until the host supplies a sink, in the third argument of
`NestvexaModule.forRoot` or the second of `CoreModule.forRoot` (for
`forRootAsync`, put `securityAudit` in the options):

```ts
NestvexaModule.forRoot(options, live, {
  global: true,
  securityAudit: {
    // One JSON object per line. Events contain no quotes or line breaks.
    sink: (event) => auditFile.write(`${JSON.stringify(event)}\n`),
    subjectKey: config.auditSubjectKey, // at least 32 bytes
  },
});

// Every other package takes the log as a structural option:
ActionsModule.registerAsync({
  groups: [OrderActions],
  inject: [SecurityAuditLog],
  useFactory: (securityAudit: SecurityAuditLog) => ({
    ...actionPolicies,
    securityAudit,
  }),
});
```

The `nestvexa` umbrella passes the log to Live itself. Pass it as
`securityAudit` to `ActionsModule`, `UploadsModule`, `InertiaModule` and
`RealtimeModule`, and to `LiveModule` when you use it without the umbrella.

| Field       | Value                                                                                                                                                              |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `schema`    | `nestvexa.security-audit/1`                                                                                                                                        |
| `time`      | ISO 8601 in UTC                                                                                                                                                    |
| `type`      | `origin`, `csrf`, `authentication`, `authorization`, `rate-limit`, `identity-mismatch`, `token`, `upload` or `input`                                               |
| `outcome`   | `denied`, or `suppressed` for a summary of dropped events (with `count`)                                                                                           |
| `source`    | `live`, `actions`, `uploads`, `inertia` or `realtime` (`audit` for summaries)                                                                                      |
| `code`      | The package's closed code, such as `CSRF_REJECTED` or `UPLOAD_INFECTED`; server actions use their reason, such as `POLICY`                                         |
| `status`    | HTTP status of the refusal                                                                                                                                         |
| `target`    | The component and action, action group and ID, upload operation, page component or realtime transport                                                              |
| `requestId` | The kernel correlation ID, or the request ID in a server action response. By default, the kernel accepts a well-formed `x-request-id` (`trustIncomingCorrelation`) |
| `subject`   | Keyed pseudonym of the identity binding (Live, uploads, realtime), action subject or Inertia principal, when known                                                 |
| `tenant`    | Keyed pseudonym of the tenant, when known                                                                                                                          |

What is reported:

- **Live:** refused mounts, actions, `$sync`, text streams and downloads.
- **Server actions:** refused calls and job requests, and reused idempotency
  keys.
- **Uploads:** refused requests, quotas, tokens and files, including infected
  files and failed scans.
- **Inertia:** origin, CSRF, identity and page refusals, malformed protocol
  headers and unsafe redirect targets. Origin and CSRF refusals have no
  subject, because they are decided before the identity is resolved.
- **Realtime:** refused upgrades, subscriptions, publishes and presence reads,
  and connections closed because they lost their identity or channel.

`identity-mismatch` means that the reference or token exists but belongs to
someone else. The response still looks the same as for an unknown reference.
Shared Live downloads (`RedisLiveStore`) cannot tell the two apart and report
`token`.

**Not reported:** successful requests, sign-ins and other authentication
operations (host-owned), refusals by host guards, pipes and handlers, bodies the
HTTP adapter rejects before Nestvexa sees them, malformed upload references
rejected by form parsing, refusals in other packages (such as `@nestvexa/forms`,
`@nestvexa/ai` and `@nestvexa/offline`), and unexpected server errors, which go to the exception filter's logger.

Guarantees:

- **No sensitive data.** Events never contain payloads, headers, cookies,
  tokens, file names, URLs or raw identities. Subjects and tenants are
  HMAC-SHA256 pseudonyms. Set `subjectKey` to correlate events across restarts
  and replicas; by default each process uses its own random key. A pseudonym is
  still personal data if your key can link it to a person.
- **No log injection.** Codes and IDs must match strict patterns. Other
  characters in `target` are percent-encoded, so an event cannot add a field,
  quote or line.
- **No effect on requests.** Events are sent after the decision. A throwing,
  rejecting or never-settling sink cannot change a decision or a response. Slow
  synchronous work in the sink still delays the response, so buffer or hand off
  writes. `SecurityAuditLog.stats` counts `emitted`, `suppressed` and `failed`
  events: alert when the last two grow.
- **Bounded.** Each type has its own budget of 600 events per minute
  (`maxEventsPerMinute`), so a flood of one type cannot hide another, and at
  most 1000 asynchronous sink calls may be unfinished (`maxPending`). When
  events were dropped, a `suppressed` summary with their `count` follows at the
  end of the minute and at shutdown. Within one type, a flood by one client can
  still crowd out events from others.

A custom object with a `report(event)` method also works as `securityAudit`.
It receives the request object and the **raw** identity and tenant, and nothing
is bounded or encoded, so it must hash and filter them itself. Use
`SecurityAuditLog` unless you need that.

Log storage, access control, retention and alerting are host-owned. Tests:
`tests/security-audit.test.ts` (Express and Fastify).

## Development panel

```ts
import {
  DevtoolsInspector,
  DevtoolsModule,
  MemoryInstrumentation,
  requestTracingMiddleware,
} from '@nestvexa/observability';

const development = process.env['NODE_ENV'] !== 'production';
export const devtools = new MemoryInstrumentation();
export const inspector = development ? new DevtoolsInspector() : undefined;
// Live policy: useFactory: () => ({ ..., instrumentation: devtools, inspector })
// Root module imports, development only:
//   DevtoolsModule.register({ instrumentation: devtools, inspector, authorize: isDeveloper })
// main.ts: app.use(requestTracingMiddleware(devtools));
```

`/_nestvexa/devtools` then shows:

- **Registered components**: name, view, actions, state fields (writable
  marked), lazy loading and realtime refresh.
- **Components on recent pages**: each top-level mount, action and model sync
  with its re-render cause (`mount`, `action save`, `model sync of email`),
  revision, state and HTML sizes, request id, form validation errors (a
  non-empty `errors` state field) and the public state with sensitive keys
  redacted (`redact()` rules; at most 8 KiB per render).
- **Actions** (Live and server actions) with timings, outcome and the size of
  the HTML the client morphs; **errors** with status and closed error code, so
  CSRF, origin, rate-limit and authorization rejections are visible;
  **requests** with their ids; **lifecycle hooks**; **realtime**
  subscriptions, connections, publishes and deliveries; **background jobs**;
  **renderer** counts (Live, Inertia document/JSON, SSR); span timings and
  recent spans.

The same data is served as `data.json` with `schema: "nestvexa-devtools/1"`,
the stable contract recorded in [ADR 0034](../adr/0034-devtools-browser-extension-scope.md) (which also records the
browser extension as out of scope for v1). With the optional hooks the panel
also shows:

- **Browser morph timing** and **network batches** (Live requests per
  component with sizes, failures and durations, and recent browser timings
  with trace ids), from `devtoolsReporter().onDiagnostic` passed to
  `createLiveClient`;
- **Cache** hit/miss per namespace and recent cache events, from
  `new Cache({ onEvent: (event) => inspector.cacheEvent(event) })`;
- **Inertia pages** with their props redacted, partial reload, deferred and
  shared prop names, from `InertiaModule.forRoot({ inspector })`.

[examples/devtools-tracing](../../examples/devtools-tracing) mounts
`DevtoolsModule` with all three and the OpenTelemetry SDK bridge. Not shown:
nested child re-renders, a live subscription gauge and MVC-only renderer
counts.

With `DevtoolsModule.registerAsync` and the `kernel` option (the `@nestvexa/core`
`DiagnosticsRegistry`, `SecurityPolicyRegistry` and `FeatureCapabilityRegistry`), the
panel and `data.json` also list the registered security policies (configuration only,
such as Live's snapshot TTL and the upload quotas), declared capabilities and recent
kernel diagnostics; with `features: NestvexaRegistry` it also lists the installed
features and plugins (`kernel.features`, `kernel.plugins`). See the [observability README](../../packages/observability/README.md#development-panel).

## Devtools safety

`DevtoolsModule.register` and `new DevtoolsInspector()` throw when the
environment is `production`; without an explicit `environment`, requests answer
404 once `NODE_ENV` is `production`. Every resource (page, stylesheet,
`data.json`, `spans.json`) requires the host `authorize(request)` check. The
page is server-rendered, runs no script, escapes every value and is served
`no-store` with `Content-Security-Policy: default-src 'none'; style-src 'self'; img-src data:;
base-uri 'none'; form-action 'none'; frame-ancestors 'none'`. Live never passes
identities, tokens, snapshots or HTML to the inspector, and sensitive state
and Inertia prop keys are redacted. The browser report endpoint
(`POST <path>/client`) also requires the host check, answers 404 without an
inspector or in production, and accepts only same-origin JSON with the
`x-nestvexa-devtools: 1` header (a cross-site page cannot send it without a
CORS preflight) and at most 50 timings, each reduced to its closed fields.

## Development error page

```ts
import { DevErrorFilter } from '@nestvexa/observability';

if (process.env['NODE_ENV'] !== 'production')
  app.useGlobalFilters(
    new DevErrorFilter(app.getHttpAdapter(), {
      viewsRoot: resolve('views'), // the Nestvexa views.root
      projectRoot: process.cwd(),
      editor: 'vscode', // 'cursor' | 'idea' | 'file'
    }),
  );
```

`nestvexa add devtools` generates exactly this guard. Server errors on requests
that accept `text/html` render a page with the message, the cause chain, the
failing **template location** (`views/pages/home.hbs:3`) with a five-line excerpt
and **clickable links** (`vscode://file/<path>:<line>:<column>`) for the template
and for application stack frames (frames in `node_modules` and Node internals stay
plain text). Locations come from the engines' own reports: Handlebars parse
errors, and EJS/Pug/Nunjucks errors in debug mode (`debug` defaults to
`!cache`); Handlebars runtime errors such as a missing helper link the file
without a line.

| Export                                 | Purpose                                                                              |
| -------------------------------------- | ------------------------------------------------------------------------------------ |
| `DevErrorFilter(httpAdapter, options)` | Catch-all filter; HTTP exceptions and non-HTML requests keep Nest's default response |
| `describeError(error, options)`        | Structured report (`template`, `frames`, `causes`)                                   |
| `renderDevErrorPage(report)`           | Escaped HTML page                                                                    |
| `templateFailure(error)`               | `{ view, line?, column? }` extracted from an engine error                            |

Safety: construction throws when the environment is `production`; only files that
resolve inside `viewsRoot` (real paths, symlink escapes refused, at most 1 MiB)
are read for excerpts; every value is HTML-escaped; responses are `no-store` with
`default-src 'none'`. `nestvexa doctor --production` fails when `DevErrorFilter`
or `DevtoolsModule` is registered in a file without a `NODE_ENV` guard.

## Testing

```sh
pnpm build && pnpm vitest run tests/observability.test.ts tests/observability-tracing.test.ts tests/observability-spans.test.ts tests/devtools-inspector.test.ts tests/devtools-browser.test.ts tests/dev-errors.test.ts tests/security-audit.test.ts
```

Package: [@nestvexa/observability](../../packages/observability/README.md). Design: [ADR 0010](../adr/0010-observability-and-performance.md).
