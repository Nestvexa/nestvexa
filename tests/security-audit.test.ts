/**
 * Security audit log (ASVS V16): `SecurityAuditLog` in @nestvexa/core and the
 * structural `securityAudit` option of Live, server actions, uploads, Inertia
 * and realtime, on real Express and Fastify servers.
 *
 * Events must never contain secrets, tokens, payloads or raw identities, must
 * not allow log injection, and a failing sink must never change a response.
 */
import 'reflect-metadata';
import {
  Controller,
  Get,
  Inject,
  Module,
  Post,
  UseGuards,
} from '@nestjs/common';
import type { INestApplication } from '@nestjs/common';
import { FastifyAdapter } from '@nestjs/platform-fastify';
import { Test } from '@nestjs/testing';
import fc from 'fast-check';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { WebSocket } from 'ws';
import {
  Action,
  LiveComponent,
  LiveRuntime,
  NestvexaModule,
  RequestContextFactory,
  SECURITY_AUDIT_SCHEMA,
  SECURITY_EVENT_TYPES,
  SecurityAuditLog,
  State,
  configureNestvexa,
} from '../packages/nestvexa/dist/index.js';
import type {
  SecurityAuditEvent,
  SecurityAuditOptions,
  SecurityAuditReport,
} from '../packages/nestvexa/dist/index.js';
import {
  UploadsModule,
  UploadsService,
  configureUploads,
} from '../packages/uploads/dist/index.js';
import {
  ActionGroup,
  ActionsModule,
  ServerAction,
} from '../packages/actions/dist/index.js';
import {
  InertiaModule,
  InertiaPage,
  InertiaSecurityGuard,
  redirect,
} from '../packages/inertia/dist/index.js';
import {
  MemoryRealtimeBroker,
  RealtimeHub,
  RealtimeModule,
  RealtimeService,
  attachRealtimeWebSocket,
  createTokenSigner,
} from '../packages/realtime/dist/index.js';
import type {
  RealtimeSink,
  SecurityAuditHookEvent,
} from '../packages/realtime/dist/index.js';
import { propertyRuns } from './support/property-runs.js';

const cleanup: (() => Promise<void> | void)[] = [];
afterEach(async () => {
  vi.useRealTimers();
  for (const step of cleanup.splice(0).reverse()) await step();
});

/** Everything an event string may contain: no quotes, backslashes, spaces or controls. */
const safeText = /^[A-Za-z0-9._:/$@%-]+$/;
const eventKeys = [
  'schema',
  'time',
  'type',
  'outcome',
  'source',
  'code',
  'status',
  'target',
  'requestId',
  'subject',
  'tenant',
  'count',
];
function assertWellFormed(event: SecurityAuditEvent): void {
  expect(Object.isFrozen(event)).toBe(true);
  for (const [key, value] of Object.entries(event)) {
    expect(eventKeys).toContain(key);
    if (typeof value === 'number')
      expect(Number.isSafeInteger(value)).toBe(true);
    else expect(value).toMatch(safeText);
  }
  expect(event.schema).toBe(SECURITY_AUDIT_SCHEMA);
  expect(SECURITY_EVENT_TYPES).toContain(event.type);
  expect(new Date(event.time).toISOString()).toBe(event.time);
  expect(event.code).toMatch(/^[A-Z][A-Z0-9_]{0,63}$/);
  expect(JSON.stringify(event).split(/\r\n|[\n\r\u2028\u2029]/)).toHaveLength(
    1,
  );
}
function log(
  options: Partial<SecurityAuditOptions> = {},
  context?: { correlationId(request: object): string },
) {
  const events: SecurityAuditEvent[] = [];
  const audit = new SecurityAuditLog(
    { sink: (event) => void events.push(event), ...options },
    context,
  );
  cleanup.push(() => audit.flush());
  return { audit, events };
}
const report = (
  overrides: Partial<SecurityAuditReport> = {},
): SecurityAuditReport => ({
  type: 'csrf',
  source: 'live',
  code: 'CSRF_REJECTED',
  ...overrides,
});

describe('SecurityAuditLog', () => {
  it('emits the documented schema with the correlation ID of the request', () => {
    const { audit, events } = log({}, new RequestContextFactory());
    audit.report(
      report({
        status: 403,
        target: 'counter.increment',
        request: { headers: { 'x-request-id': 'request-0001' } },
        subject: 'user-1',
        tenant: 'acme',
      }),
    );
    expect(events).toEqual([
      {
        schema: 'nestvexa.security-audit/1',
        time: expect.any(String) as unknown,
        type: 'csrf',
        outcome: 'denied',
        source: 'live',
        code: 'CSRF_REJECTED',
        status: 403,
        target: 'counter.increment',
        requestId: 'request-0001',
        subject: expect.stringMatching(/^[A-Za-z0-9_-]{22}$/) as unknown,
        tenant: expect.stringMatching(/^[A-Za-z0-9_-]{22}$/) as unknown,
      },
    ]);
    for (const event of events) assertWellFormed(event);
    expect(audit.stats).toEqual({ emitted: 1, suppressed: 0, failed: 0 });
  });

  it('is off without options', () => {
    const audit = new SecurityAuditLog();
    expect(audit.enabled).toBe(false);
    audit.report(report());
    expect(audit.stats).toEqual({ emitted: 0, suppressed: 0, failed: 0 });
  });

  it('pseudonymises subjects and tenants with a key, in separate domains', () => {
    const subjectKey = 'k'.repeat(32);
    const pseudonym = (key: string | undefined, value: string) => {
      const { audit, events } = log(
        key === undefined ? {} : { subjectKey: key },
      );
      audit.report(report({ subject: value, tenant: value }));
      return events[0];
    };
    const first = pseudonym(subjectKey, 'same');
    expect(pseudonym(subjectKey, 'same')?.subject).toBe(first?.subject);
    expect(pseudonym(subjectKey, 'other')?.subject).not.toBe(first?.subject);
    expect(first?.tenant).not.toBe(first?.subject);
    expect(pseudonym('j'.repeat(32), 'same')?.subject).not.toBe(first?.subject);
    // Without a configured key every instance has its own random one.
    expect(pseudonym(undefined, 'same')?.subject).not.toBe(
      pseudonym(undefined, 'same')?.subject,
    );
  });

  it('percent-encodes hostile text and bounds it', () => {
    const { audit, events } = log();
    audit.report(
      report({
        target: 'a\r\n{"type":"forged"}\u2028\u202e\u001b[31m%0A" \\',
        source: 'Live\nforged',
        code: 'lower\ncase',
        requestId: 'id\r\nforged-line',
        status: 200,
      }),
    );
    audit.report(report({ target: '\u{1f600}'.repeat(500) }));
    audit.report(report({ target: '\ud800' }));
    expect(events[0]).toMatchObject({
      source: 'unknown',
      code: 'UNKNOWN',
      target:
        'a%0D%0A%7B%22type%22:%22forged%22%7D%E2%80%A8%E2%80%AE%1B%5B31m%250A%22%20%5C',
    });
    expect(events[0]).not.toHaveProperty('requestId');
    expect(events[0]).not.toHaveProperty('status');
    expect(events[1]?.target?.length).toBeLessThanOrEqual(256);
    expect(decodeURIComponent(events[1]?.target ?? '')).toMatch(
      /^(?:\u{1f600})+$/u,
    );
    expect(events[2]?.target).toBe('%EF%BF%BD');
    for (const event of events) assertWellFormed(event);
  });

  it('never emits unsafe text or a raw identity for arbitrary reports', () => {
    fc.assert(
      fc.property(
        fc.record(
          {
            type: fc.oneof(
              fc.constantFrom(...SECURITY_EVENT_TYPES),
              fc.anything(),
            ),
            source: fc.anything(),
            code: fc.anything(),
            status: fc.anything(),
            target: fc.oneof(fc.string({ unit: 'binary' }), fc.anything()),
            request: fc.anything(),
            requestId: fc.oneof(
              fc.string({ unit: 'binary' }),
              fc.constant(undefined),
            ),
          },
          { noNullPrototype: false },
        ),
        fc.uuid(),
        fc.uuid(),
        (fields, subject, tenant) => {
          const { audit, events } = log({}, new RequestContextFactory());
          expect(
            audit.report({
              ...fields,
              subject,
              tenant,
            } as unknown as SecurityAuditReport),
          ).toBeUndefined();
          expect(events.length + audit.stats.failed).toBe(1);
          for (const event of events) {
            assertWellFormed(event);
            expect(JSON.stringify(event)).not.toContain(subject);
            expect(JSON.stringify(event)).not.toContain(tenant);
          }
        },
      ),
      propertyRuns(200),
    );
  });

  it('never throws for hostile reports', () => {
    const { audit, events } = log(
      {},
      {
        correlationId: () => {
          throw new Error('secret correlation failure');
        },
      },
    );
    const trap = new Proxy(
      {},
      {
        get: () => {
          throw new Error('secret getter');
        },
      },
    ) as unknown as SecurityAuditReport;
    audit.report(trap);
    audit.report(null as unknown as SecurityAuditReport);
    expect(audit.stats.failed).toBe(2);
    // A failing correlation hook loses the ID, not the event.
    audit.report(report({ request: {} }));
    expect(events).toHaveLength(1);
    expect(events[0]).not.toHaveProperty('requestId');
  });

  it('contains sinks that throw, reject or return hostile thenables', async () => {
    const sinks: SecurityAuditOptions['sink'][] = [
      () => {
        throw new Error('sink down');
      },
      () => Promise.reject(new Error('sink down')),
      () =>
        ({
          then: () => {
            throw new Error('hostile thenable');
          },
        }) as unknown as PromiseLike<void>,
      () =>
        Object.defineProperty({}, 'then', {
          get: () => {
            throw new Error('hostile getter');
          },
        }) as PromiseLike<void>,
    ];
    for (const sink of sinks) {
      const { audit } = log({ sink });
      expect(() => audit.report(report())).not.toThrow();
      await new Promise((done) => setImmediate(done));
      expect(audit.stats).toEqual({ emitted: 0, suppressed: 0, failed: 1 });
    }
  });

  it('bounds each type separately and summarises what it dropped', () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] });
    const { audit, events } = log({ maxEventsPerMinute: 2 });
    for (let index = 0; index < 5; index++)
      audit.report(report({ type: 'rate-limit', code: 'RATE_LIMIT' }));
    // The flood does not use up another type's budget.
    audit.report(report({ type: 'authorization', code: 'ACTION_FORBIDDEN' }));
    expect(events.map(({ type }) => type)).toEqual([
      'rate-limit',
      'rate-limit',
      'authorization',
    ]);
    expect(audit.stats).toMatchObject({ emitted: 3, suppressed: 3 });
    // The summary does not need another event: a timer ends the window.
    vi.advanceTimersByTime(60_000);
    expect(events.at(-1)).toMatchObject({
      type: 'rate-limit',
      outcome: 'suppressed',
      source: 'audit',
      code: 'EVENTS_SUPPRESSED',
      count: 3,
    });
    for (const event of events) assertWellFormed(event);
    audit.report(report({ type: 'rate-limit', code: 'RATE_LIMIT' }));
    expect(events.at(-1)).toMatchObject({ outcome: 'denied' });
    // Shutdown reports what the current window dropped.
    for (let index = 0; index < 3; index++)
      audit.report(report({ type: 'rate-limit', code: 'RATE_LIMIT' }));
    audit.onApplicationShutdown();
    expect(events.at(-1)).toMatchObject({ outcome: 'suppressed', count: 2 });
  });

  it('bounds unfinished asynchronous sink calls', async () => {
    const release: (() => void)[] = [];
    const { audit } = log({
      maxPending: 2,
      sink: () => new Promise<void>((done) => release.push(done)),
    });
    for (let index = 0; index < 4; index++) audit.report(report());
    expect(release).toHaveLength(2);
    expect(audit.stats).toMatchObject({ emitted: 0, suppressed: 2 });
    for (const done of release.splice(0)) done();
    await new Promise((done) => setImmediate(done));
    audit.report(report());
    expect(release).toHaveLength(1);
    expect(audit.stats).toMatchObject({ emitted: 2, suppressed: 2 });
    release[0]?.();
  });

  it.each([
    [{}, /needs a sink function/],
    [{ sink: 'stdout' }, /needs a sink function/],
    [{ sink: () => undefined, subjectKey: 'short' }, /at least 32 bytes/],
    [{ sink: () => undefined, maxEventsPerMinute: 0 }, /maxEventsPerMinute/],
    [{ sink: () => undefined, maxPending: 1.5 }, /maxPending/],
    [{ sink: () => undefined, maxEvents: 1 }, /Unknown security audit option/],
  ])('refuses the configuration %j', (options, message) => {
    expect(
      () => new SecurityAuditLog(options as unknown as SecurityAuditOptions),
    ).toThrow(message);
  });
});

describe('the structural hook', () => {
  it('is byte-identical in every feature package', async () => {
    const read = (name: string) =>
      readFile(
        resolve(
          import.meta.dirname,
          `../packages/${name}/src/security-audit.ts`,
        ),
        'utf8',
      );
    const expected = await read('live');
    for (const name of ['actions', 'uploads', 'inertia', 'realtime'])
      expect(await read(name)).toBe(expected);
    for (const type of SECURITY_EVENT_TYPES)
      expect(expected).toContain(`'${type}'`);
  });
});

describe('realtime connections', () => {
  const alice = 'tenant-a/alice-session-0123456789';
  const bob = 'tenant-a/bob-session-0123456789abc';
  function hub(securityAudit: { report(event: unknown): unknown }) {
    const state = { identity: alice as string | undefined, allowed: true };
    const signer = createTokenSigner({ secrets: ['h'.repeat(32)] });
    const instance = new RealtimeHub(
      new MemoryRealtimeBroker(),
      signer,
      { authorizeChannel: () => state.allowed },
      {
        maxConnections: 10,
        maxConnectionsPerIdentity: 1,
        queueLimit: 8,
        heartbeatMs: 60_000,
        revalidateMs: 20,
      },
      undefined,
      { securityAudit },
    );
    cleanup.push(() => instance.shutdown());
    const closed: string[] = [];
    const sink: RealtimeSink = {
      send: () => true,
      heartbeat: () => undefined,
      close: (reason) => closed.push(reason),
    };
    const connect = (token = signer.sign(alice, ['orders'])) =>
      instance.connect(
        () => {
          if (state.identity === undefined) throw new Error('signed out');
          return { binding: state.identity };
        },
        [token],
        sink,
        new Map(),
        'sse',
        {},
      );
    return { state, signer, closed, connect };
  }

  it('reports an open connection that loses its channel, identity or session', async () => {
    const cases: [
      (state: { identity: string | undefined; allowed: boolean }) => void,
      string,
      Partial<SecurityAuditHookEvent>,
    ][] = [
      [
        (state) => (state.allowed = false),
        'forbidden',
        { type: 'authorization', code: 'CHANNEL_FORBIDDEN', status: 403 },
      ],
      [
        (state) => (state.identity = bob),
        'revoked',
        { type: 'identity-mismatch', code: 'IDENTITY_CHANGED', status: 403 },
      ],
      [
        (state) => (state.identity = undefined),
        'revoked',
        { type: 'authentication', code: 'IDENTITY_REQUIRED', status: 401 },
      ],
    ];
    for (const [change, reason, expected] of cases) {
      const events: unknown[] = [];
      const f = hub({ report: (event) => events.push(event) });
      await f.connect();
      change(f.state);
      await expect.poll(() => f.closed).toEqual([reason]);
      expect(events).toEqual([
        expect.objectContaining({
          ...expected,
          source: 'realtime',
          target: 'sse',
          subject: alice,
        }),
      ]);
    }
  });

  it('tells tampered, foreign and repeated subscriptions apart, and a throwing hook changes nothing', async () => {
    const events: SecurityAuditHookEvent[] = [];
    const f = hub({
      report: (event) => {
        events.push(event as SecurityAuditHookEvent);
        throw new Error('hook down');
      },
    });
    const refused = (token?: string) =>
      f.connect(token).then(
        () => 'connected',
        (error: unknown) =>
          `${String(Reflect.get(Object(error), 'status'))} ${String(Reflect.get(Object(error), 'code'))}`,
      );
    expect(await refused('not-a-token')).toBe('403 INVALID_SUBSCRIPTION');
    expect(await refused(f.signer.sign(bob, ['orders']))).toBe(
      '403 INVALID_SUBSCRIPTION',
    );
    expect(await refused()).toBe('connected');
    expect(await refused()).toBe('429 TOO_MANY_CONNECTIONS');
    expect(events.map(({ type, code }) => `${type} ${code}`)).toEqual([
      'token INVALID_SUBSCRIPTION',
      'identity-mismatch INVALID_SUBSCRIPTION',
      'rate-limit TOO_MANY_CONNECTIONS',
    ]);
  });
});

const origin = 'http://127.0.0.1:4062';
const evil = 'http://evil.example';
const xsrf = 'audit-xsrf-secret-0123456789abcdef';
const realtimeSecret = 'audit-realtime-secret-0123456789abcdef';
const injected = 'forged"}\\n{"type":"authorization","code":"FORGED';

function headerOf(request: object, name: string): string | undefined {
  const headers: unknown = Reflect.get(request, 'headers');
  if (typeof headers !== 'object' || headers === null) return undefined;
  const value: unknown = Reflect.get(headers, name);
  return typeof value === 'string' ? value : undefined;
}
const sid = (request: object) =>
  /(?:^|;\s*)sid=([\w-]+)/.exec(headerOf(request, 'cookie') ?? '')?.[1] ?? '';
const binding = (id: string) => `audit-session/${id}`;
const csrf = (id: string) => `csrf-${id}-0123456789abcdefghijklmnop`;
const users = new Map([
  ['sess-alice', 'user-alice'],
  ['sess-bob', 'user-bob'],
  ['sess-carol', 'user-carol'],
]);
const tenant = 'tenant-acme-corp';

@LiveComponent({ name: 'audit-probe', view: 'audit-probe' })
class AuditProbe {
  @State() count = 0;
  @Action() increment(): void {
    this.count++;
  }
  @Action() forbidden(): void {
    this.count = -1;
  }
}
@ActionGroup('audit')
class AuditActions {
  @ServerAction({ id: 'ping' })
  ping() {
    return { pong: true };
  }
  @ServerAction({ id: 'forbidden' })
  forbidden() {
    return { pong: false };
  }
}
@Controller('inertia')
@UseGuards(InertiaSecurityGuard)
class AuditPages {
  constructor(
    @Inject(SecurityAuditLog) private readonly audit: SecurityAuditLog,
  ) {}
  @Get('secret')
  @InertiaPage('Secret')
  secret() {
    return { enabled: this.audit.enabled };
  }
  @Get('away')
  away() {
    return redirect('//evil.example/phish');
  }
  @Post('save')
  save() {
    return { saved: true };
  }
}

type Mode = 'record' | 'throw' | 'reject' | 'never';
interface Reply {
  readonly name: string;
  readonly status: number;
  readonly body: unknown;
}

describe.each(['express', 'fastify'] as const)(
  'security audit on %s',
  (platform) => {
    async function start() {
      const sinkState: { mode: Mode; events: SecurityAuditEvent[] } = {
        mode: 'record',
        events: [],
      };
      const root = await mkdtemp(join(tmpdir(), 'nestvexa-audit-'));
      cleanup.push(async () => {
        if (dirname(resolve(root)) !== resolve(tmpdir()))
          throw new Error('Unsafe cleanup');
        await rm(root, { recursive: true, force: true });
      });
      await writeFile(join(root, 'audit-probe.hbs'), '<p>{{count}}</p>');
      const identity = (request: object) => ({
        binding: binding(sid(request)),
        csrfToken: csrf(sid(request)),
      });
      @Module({
        imports: [
          NestvexaModule.forRoot(
            { views: { root }, live: { enabled: true } },
            {
              components: [AuditProbe],
              kernelIdentity: true,
              useFactory: () => ({
                origin,
                maxRequestsPerMinute: 12,
                resolveIdentity: identity,
                authorize: (_identity, _component, action) =>
                  action !== 'forbidden',
              }),
            },
            {
              global: true,
              requestContext: {
                resolvePrincipal: (request) => {
                  const id = users.get(sid(request));
                  return id === undefined ? undefined : { id };
                },
                resolveTenant: () => tenant,
              },
              securityAudit: {
                subjectKey: 's'.repeat(32),
                maxEventsPerMinute: 1_000,
                sink: (event) => {
                  sinkState.events.push(event);
                  if (sinkState.mode === 'throw') throw new Error('sink down');
                  if (sinkState.mode === 'reject')
                    return Promise.reject(new Error('sink down'));
                  if (sinkState.mode === 'never')
                    return new Promise<void>(() => undefined);
                  return undefined;
                },
              },
            },
          ),
          ActionsModule.registerAsync({
            groups: [AuditActions],
            inject: [SecurityAuditLog, RequestContextFactory],
            useFactory: (
              securityAudit: SecurityAuditLog,
              kernelIdentity: RequestContextFactory,
            ) => ({
              origin,
              resolveIdentity: (request: object) => {
                const subject = users.get(sid(request));
                if (subject === undefined) return null;
                return {
                  subject: headerOf(request, 'x-impersonate') ?? subject,
                  csrfToken: csrf(sid(request)),
                };
              },
              authorize: (_identity, action) => action.action !== 'forbidden',
              rateLimit: ({ request }) =>
                headerOf(request, 'x-flood') === undefined,
              kernelIdentity,
              securityAudit,
            }),
          }),
          UploadsModule.registerAsync({
            inject: [SecurityAuditLog, RequestContextFactory],
            useFactory: (
              securityAudit: SecurityAuditLog,
              kernelIdentity: RequestContextFactory,
            ) => ({
              origin,
              directory: join(root, 'uploads'),
              resolveIdentity: (request: object) => {
                const claimed = headerOf(request, 'x-host-tenant');
                return {
                  ...identity(request),
                  ...(claimed === undefined ? {} : { tenant: claimed }),
                };
              },
              authorize: (_identity, purpose) => purpose !== 'closed',
              purposes: {
                avatar: { types: ['png'], maxFileSize: 4096 },
                closed: { types: ['png'], maxFileSize: 4096 },
              },
              quotas: { identityFiles: 1 },
              kernelIdentity,
              securityAudit,
            }),
          }),
          InertiaModule.forRootAsync({
            inject: [SecurityAuditLog, RequestContextFactory],
            useFactory: (
              securityAudit: SecurityAuditLog,
              kernelIdentity: RequestContextFactory,
            ) => ({
              security: {
                origin,
                csrfToken: () => xsrf,
                authorize: (_identity, component) => component !== 'Secret',
              },
              kernelIdentity,
              securityAudit,
            }),
          }),
          RealtimeModule.forRootAsync({
            inject: [SecurityAuditLog, RequestContextFactory],
            useFactory: (
              securityAudit: SecurityAuditLog,
              kernelIdentity: RequestContextFactory,
            ) => ({
              secrets: [realtimeSecret],
              origin,
              resolveIdentity: identity,
              resolveUpgradeIdentity: identity,
              authorizeChannel: (_identity, channel) =>
                !channel.startsWith('closed:'),
              limits: { publishesPerMinute: 1 },
              kernelIdentity,
              securityAudit,
            }),
          }),
        ],
        controllers: [AuditPages],
      })
      class AppModule {}
      const module = await Test.createTestingModule({
        imports: [AppModule],
      }).compile();
      const app: INestApplication =
        platform === 'fastify'
          ? module.createNestApplication(new FastifyAdapter(), {
              logger: false,
            })
          : module.createNestApplication({ logger: false });
      await configureUploads(app);
      await configureNestvexa(app);
      await app.listen(0, '127.0.0.1');
      cleanup.push(() => app.close());
      const detach = await attachRealtimeWebSocket(app);
      cleanup.push(detach);
      return { app, base: await app.getUrl(), sinkState };
    }

    /** One refusal per security event the packages report, with hostile values. */
    async function attack(
      app: INestApplication,
      base: string,
      secrets: Set<string>,
    ): Promise<Reply[]> {
      const replies: Reply[] = [];
      const send = async (
        name: string,
        id: string,
        path: string,
        headers: Record<string, string>,
        body?: unknown,
        method = 'POST',
      ) => {
        secrets.add(id).add(csrf(id));
        const response = await fetch(base + path, {
          method,
          headers: {
            origin,
            cookie: `sid=${id}; theme=${encodeURIComponent(injected)}`,
            'x-nestvexa-csrf': csrf(id),
            'user-agent': injected,
            ...headers,
          },
          ...(body === undefined
            ? {}
            : {
                body:
                  body instanceof Uint8Array
                    ? new Uint8Array(body)
                    : JSON.stringify(body),
              }),
        });
        const text = await response.text();
        const parsed: unknown = text.startsWith('{') ? JSON.parse(text) : text;
        if (parsed && typeof parsed === 'object')
          Reflect.deleteProperty(parsed, 'requestId');
        replies.push({ name, status: response.status, body: parsed });
        return parsed;
      };
      const json = { 'content-type': 'application/json' };

      // Live
      const mount = async (id: string) =>
        /data-nv-snapshot="([^"]+)"/.exec(
          (
            await app
              .get(LiveRuntime)
              .mount(AuditProbe, { headers: { cookie: `sid=${id}` } })
          ).value,
        )?.[1] ?? '';
      const snapshot = await mount('sess-alice');
      secrets.add(snapshot);
      const envelope = (overrides: Record<string, unknown> = {}) => ({
        protocol: 'nestvexa-live/1',
        requestId: randomUUID(),
        snapshot,
        revision: 0,
        updates: {},
        input: null,
        ...overrides,
      });
      const live = (
        name: string,
        id: string,
        headers: Record<string, string> = {},
        body: unknown = envelope(),
        action = 'increment',
      ) =>
        send(
          name,
          id,
          `/_nestvexa/live/audit-probe/${action}`,
          { ...json, ...headers },
          body,
        );
      const unknown = randomBytes(32).toString('base64url');
      secrets.add(unknown);
      await live('live origin', 'sess-alice', { origin: evil });
      await live('live csrf', 'sess-alice', {
        'x-nestvexa-csrf': 'stolen-csrf-token-0123456789abcdef',
      });
      await live('live foreign', 'sess-bob');
      await live(
        'live unknown',
        'sess-bob',
        {},
        envelope({ snapshot: unknown }),
      );
      await live(
        'live forbidden',
        'sess-alice',
        {},
        envelope({ input: null }),
        'forbidden',
      );
      await live(
        'live locked',
        'sess-alice',
        {},
        envelope({ updates: { count: 4242424242 } }),
      );
      await live(
        'live malformed',
        'sess-alice',
        {},
        { ...envelope(), password: 'hunter2-secret-password' },
      );
      secrets.add('hunter2-secret-password').add('4242424242');
      let limited = 0;
      for (let attempt = 0; attempt < 20 && limited !== 429; attempt++) {
        const before = replies.length;
        await live('live limited', 'sess-carol');
        limited = replies[before]?.status ?? 0;
        replies.length = before;
      }
      replies.push({ name: 'live limited', status: limited, body: null });
      await send(
        'live download',
        'sess-alice',
        `/_nestvexa/live/audit-probe/_download/${unknown}`,
        {},
        undefined,
        'GET',
      );

      // Server actions
      const action = (
        name: string,
        id: string,
        headers: Record<string, string> = {},
        body: unknown = {},
        path = 'audit/ping',
      ) =>
        send(
          name,
          id,
          `/_nestvexa/actions/${path}`,
          { ...json, ...headers },
          body,
        );
      await action('actions origin', 'sess-alice', { origin: evil });
      await action('actions csrf', 'sess-alice', {
        'x-nestvexa-csrf': 'stolen-csrf-token-0123456789abcdef',
      });
      await action('actions anonymous', 'sess-nobody');
      await action('actions impersonation', 'sess-alice', {
        'x-impersonate': 'user-root-admin',
      });
      secrets.add('user-root-admin');
      await action(
        'actions forbidden',
        'sess-alice',
        {},
        {},
        'audit/forbidden',
      );
      await action('actions limited', 'sess-alice', { 'x-flood': injected });
      await action(
        'actions input',
        'sess-alice',
        {},
        { input: { token: 'payload-api-token-123' } },
      );
      secrets.add('payload-api-token-123');

      // Uploads
      const png = Buffer.concat([
        Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
        Buffer.from('audit-png'),
      ]);
      const upload = (
        name: string,
        id: string,
        headers: Record<string, string> = {},
        content: Buffer = png,
      ) =>
        send(
          name,
          id,
          '/_nestvexa/uploads/files',
          {
            'content-type': 'application/octet-stream',
            'x-nestvexa-upload-purpose': 'avatar',
            'x-nestvexa-upload-name': 'private-passport-scan.png',
            ...headers,
          },
          content,
        );
      secrets.add('private-passport-scan').add('tenant-of-the-attacker');
      await upload('uploads origin', 'sess-bob', { origin: evil });
      await upload('uploads csrf', 'sess-bob', {
        'x-nestvexa-csrf': 'stolen-csrf-token-0123456789abcdef',
      });
      await upload('uploads tenant', 'sess-bob', {
        'x-host-tenant': 'tenant-of-the-attacker',
      });
      await upload('uploads forbidden', 'sess-bob', {
        'x-nestvexa-upload-purpose': 'closed',
      });
      await upload('uploads executable', 'sess-bob', {
        'x-nestvexa-upload-name': 'private-passport-scan.exe',
      });
      await upload(
        'uploads content',
        'sess-bob',
        {},
        Buffer.from('<script>alert(1)</script>'),
      );
      await upload('uploads purpose', 'sess-bob', {
        'x-nestvexa-upload-purpose': 'forged.purpose',
      });
      const before = replies.length;
      const pending = await upload('uploads first', 'sess-alice');
      const token: unknown = Reflect.get(Object(pending), 'token');
      replies.length = before;
      const uploaded = typeof token === 'string' ? token : kept;
      kept = uploaded;
      secrets.add(uploaded);
      await upload('uploads quota', 'sess-alice');
      await send(
        'uploads foreign',
        'sess-bob',
        `/_nestvexa/uploads/files/${uploaded}`,
        {},
        undefined,
        'DELETE',
      );
      await send(
        'uploads unknown',
        'sess-bob',
        `/_nestvexa/uploads/files/nvu_${unknown}`,
        {},
        undefined,
        'DELETE',
      );
      const finalize = await app
        .get(UploadsService)
        .finalize({ headers: { cookie: 'sid=sess-bob' } }, uploaded, {
          purpose: 'avatar',
        })
        .catch((error: unknown) => Reflect.get(Object(error), 'code'));
      replies.push({ name: 'uploads finalize', status: 0, body: finalize });

      // Inertia
      const save = (name: string, headers: Record<string, string>) =>
        send(name, 'sess-alice', '/inertia/save', headers);
      await save('inertia origin', { origin: evil, 'x-xsrf-token': xsrf });
      await save('inertia csrf', {
        'x-xsrf-token': 'stolen-xsrf-token-0123456789',
      });
      const page = (
        name: string,
        path: string,
        headers: Record<string, string> = {},
      ) =>
        send(
          name,
          'sess-alice',
          `/inertia/${path}`,
          { 'x-inertia': 'true', ...headers },
          undefined,
          'GET',
        );
      await page('inertia page', 'secret');
      await page('inertia header', 'secret', {
        'x-inertia-infinite-scroll-merge-intent': injected,
      });
      await page('inertia redirect', 'away');

      // Realtime
      const service = app.get(RealtimeService);
      const identityOf = (id: string) =>
        service.identity(
          { headers: { cookie: `sid=${id}` } },
          service.options.resolveIdentity,
        );
      const bobToken = await service.sign(await identityOf('sess-bob'), [
        'orders:eu',
      ]);
      const closedToken = service.signer.sign(
        (await identityOf('sess-alice')).binding,
        ['closed:eu'],
      );
      const sse = (name: string, value: string) => {
        secrets.add(value);
        return send(
          name,
          'sess-alice',
          `/_nestvexa/realtime/poll?t=${encodeURIComponent(value)}`,
          {},
          undefined,
          'GET',
        );
      };
      await sse('realtime tampered', `${bobToken ?? ''}AAAA`);
      await sse('realtime foreign', bobToken ?? '');
      await sse('realtime channel', closedToken);
      const socket = new WebSocket(
        `${base.replace('http', 'ws')}/_nestvexa/realtime/ws`,
        { origin: evil, headers: { cookie: 'sid=sess-alice' } },
      );
      replies.push({
        name: 'realtime upgrade',
        body: null,
        status: await new Promise<number>((settle) => {
          socket.on('unexpected-response', (_request, response) => {
            response.resume();
            settle(response.statusCode ?? 0);
          });
          socket.on('open', () => settle(101));
          socket.on('error', () => undefined);
        }),
      });
      socket.terminate();
      const alice = await identityOf('sess-alice');
      await service
        .publish('orders:eu', null, { identity: alice })
        .catch(() => undefined);
      const published = await service
        .publish(
          'orders:eu',
          { secret: 'published-secret-value' },
          {
            identity: alice,
          },
        )
        .catch((error: unknown) =>
          String(Reflect.get(Object(error), 'status')),
        );
      secrets.add('published-secret-value');
      replies.push({ name: 'realtime publish', status: 0, body: published });
      const presence = await service
        .presence(alice, 'closed:eu')
        .catch((error: unknown) =>
          String(Reflect.get(Object(error), 'status')),
        );
      replies.push({ name: 'realtime presence', status: 0, body: presence });
      return replies;
    }
    let kept = '';

    it('reports every refusal without secrets, and a failing sink never changes a response', async () => {
      kept = '';
      const { app, base, sinkState } = await start();
      const secrets = new Set<string>([
        xsrf,
        realtimeSecret,
        tenant,
        's'.repeat(32),
        'stolen-csrf-token-0123456789abcdef',
        'stolen-xsrf-token-0123456789',
        'evil.example',
        'forged.purpose',
        // Cookie names, upload contents and response bodies.
        'theme=',
        'audit-png',
        'alert(1)',
        'FORGED',
        ...users.keys(),
        ...users.values(),
        ...[...users.keys()].map(binding),
        ...[...users.keys()].map(csrf),
      ]);
      const expected = await attack(app, base, secrets);
      const status = (name: string) =>
        expected.find((reply) => reply.name === name)?.status;
      const events = [...sinkState.events];
      const summary = (source: string) => [
        ...new Set(
          events
            .filter((event) => event.source === source)
            .map(({ type, code, target }) => `${type} ${code} ${target ?? ''}`),
        ),
      ];
      expect(summary('live')).toEqual([
        'origin ORIGIN_REJECTED audit-probe.increment',
        'csrf CSRF_REJECTED audit-probe.increment',
        'identity-mismatch INVALID_SNAPSHOT audit-probe.increment',
        'token INVALID_SNAPSHOT audit-probe.increment',
        'authorization ACTION_FORBIDDEN audit-probe.forbidden',
        'input STATE_LOCKED audit-probe.increment',
        'input INVALID_REQUEST audit-probe.increment',
        'rate-limit RATE_LIMIT audit-probe.increment',
        'token DOWNLOAD_UNAVAILABLE audit-probe.$download',
      ]);
      expect(summary('actions')).toEqual([
        'origin ORIGIN audit/ping',
        'csrf CSRF audit/ping',
        'authentication IDENTITY_REQUIRED audit/ping',
        'identity-mismatch IDENTITY_MISMATCH audit/ping',
        'authorization POLICY audit/forbidden',
        'rate-limit RATE_LIMIT audit/ping',
        'input UNEXPECTED_INPUT audit/ping',
      ]);
      expect(summary('uploads')).toEqual([
        'origin ORIGIN_REJECTED receive',
        'csrf CSRF_REJECTED receive',
        'identity-mismatch IDENTITY_REQUIRED receive',
        'authorization UPLOAD_FORBIDDEN receive',
        'upload DANGEROUS_EXTENSION receive',
        'upload DANGEROUS_CONTENT receive',
        'input UNKNOWN_PURPOSE receive',
        'rate-limit QUOTA_EXCEEDED receive',
        'identity-mismatch UPLOAD_NOT_FOUND discard',
        'token UPLOAD_NOT_FOUND discard',
        'identity-mismatch UPLOAD_NOT_FOUND finalize',
      ]);
      expect(summary('inertia')).toEqual([
        'origin ORIGIN_REJECTED ',
        'csrf CSRF_REJECTED ',
        'authorization PAGE_FORBIDDEN Secret',
        'input MALFORMED_HEADER ',
        'input UNSAFE_REDIRECT ',
      ]);
      expect(summary('realtime')).toEqual([
        'token INVALID_SUBSCRIPTION poll',
        'identity-mismatch INVALID_SUBSCRIPTION poll',
        'authorization CHANNEL_FORBIDDEN poll',
        'origin ORIGIN_REJECTED websocket',
        'rate-limit RATE_LIMITED publish',
        'authorization CHANNEL_FORBIDDEN presence',
      ]);
      // The responses themselves still hide whose reference it was.
      for (const [foreign, missing] of [
        ['live foreign', 'live unknown'],
        ['uploads foreign', 'uploads unknown'],
        ['realtime foreign', 'realtime tampered'],
      ] as const) {
        const body = (name: string) =>
          expected.find((reply) => reply.name === name)?.body;
        expect(body(foreign)).toEqual(body(missing));
        expect(status(foreign)).toBe(status(missing));
      }

      // Percent-encoding must not hide a value, so search the decoded text too.
      const published = [
        JSON.stringify(events),
        ...events.map(({ target }) => decodeURIComponent(target ?? '')),
      ].join('\n');
      expect(secrets.size).toBeGreaterThan(30);
      for (const value of secrets) {
        expect(value.length).toBeGreaterThan(5);
        expect(published).not.toContain(value);
      }
      // Nor an unkeyed hash, which would reveal a guessable identity.
      for (const value of [
        tenant,
        ...users.keys(),
        ...users.values(),
        ...[...users.keys()].map(binding),
      ])
        for (const encoding of ['hex', 'base64url'] as const)
          expect(published).not.toContain(
            createHash('sha256').update(value).digest(encoding).slice(0, 16),
          );
      for (const event of events) assertWellFormed(event);
      // Alice has one Live pseudonym (a session binding, never her user ID).
      const pseudonyms = new Set(
        events
          .filter(
            ({ source, code }) => source === 'live' && code === 'STATE_LOCKED',
          )
          .map(({ subject }) => subject),
      );
      expect(pseudonyms.size).toBe(1);
      expect(events.some(({ requestId }) => requestId !== undefined)).toBe(
        true,
      );

      const audit = app.get(SecurityAuditLog);
      for (const mode of ['throw', 'reject', 'never'] as const) {
        sinkState.mode = mode;
        sinkState.events.length = 0;
        const failedBefore = audit.stats.failed;
        // Live's per-identity budget is used up; wait for nothing, use a fresh window.
        vi.useFakeTimers({
          toFake: ['Date'],
          now: Date.now() + 61_000,
        });
        expect(await attack(app, base, secrets)).toEqual(expected);
        expect(sinkState.events.length).toBeGreaterThan(0);
        if (mode !== 'never')
          expect(audit.stats.failed).toBeGreaterThan(failedBefore);
      }
      sinkState.mode = 'record';
    }, 120_000);

    it('carries the correlation ID the action response reports', async () => {
      const { base, sinkState } = await start();
      const response = await fetch(`${base}/_nestvexa/actions/audit/ping`, {
        method: 'POST',
        headers: {
          origin: evil,
          cookie: 'sid=sess-alice',
          'content-type': 'application/json',
        },
        body: '{}',
      });
      const body = (await response.json()) as { requestId?: string };
      expect(response.status).toBe(403);
      expect(body.requestId).toMatch(/^[A-Za-z0-9._:-]{8,128}$/);
      expect(sinkState.events.map(({ requestId }) => requestId)).toEqual([
        body.requestId,
      ]);
    }, 120_000);
  },
);

describe('configuration', () => {
  it('refuses a securityAudit option without report()', () => {
    const securityAudit = {} as { report(event: unknown): unknown };
    expect(() =>
      ActionsModule.register({
        groups: [AuditActions],
        origin,
        resolveIdentity: () => null,
        authorize: () => false,
        securityAudit,
      }),
    ).toThrow(/securityAudit/);
    expect(() =>
      UploadsModule.register({
        origin,
        directory: join(tmpdir(), 'nestvexa-audit-never-created'),
        resolveIdentity: () => ({ binding: '', csrfToken: '' }),
        authorize: () => false,
        purposes: { avatar: { types: ['png'], maxFileSize: 1 } },
        securityAudit,
      }),
    ).toThrow(/securityAudit/);
    expect(() => InertiaModule.forRoot({ securityAudit })).toThrow(
      /securityAudit/,
    );
    expect(() =>
      RealtimeModule.forRoot({
        secrets: [realtimeSecret],
        origin,
        resolveIdentity: () => ({ binding: '' }),
        authorizeChannel: () => false,
        securityAudit,
      }),
    ).toThrow(/securityAudit/);
  });
});
