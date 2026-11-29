/**
 * CORE-031: Nest host routing (`@Controller({ host })`, `@HostParam`) and a
 * TLS-terminating reverse proxy (`X-Forwarded-Proto`/`X-Forwarded-Host` with
 * Express `trust proxy` / Fastify `trustProxy`) in front of Live, safe server
 * actions and the browser asset routes, on real Express and Fastify servers.
 *
 * Contract under test: Nestvexa endpoints are host-neutral, origin checks
 * compare the browser's `Origin` with the configured public origin only (no
 * `Host` or `X-Forwarded-*` header can widen them, trusted or not), generated
 * asset and endpoint URLs are path-only, and Nest's own host filter follows
 * the platform's proxy trust (forwarded host only when trust is configured).
 */
import 'reflect-metadata';
import {
  Controller,
  Get,
  HostParam,
  Module,
  Render,
  Req,
} from '@nestjs/common';
import type { INestApplication } from '@nestjs/common';
import { Inject } from '@nestjs/common';
import { FastifyAdapter } from '@nestjs/platform-fastify';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { request } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  Action,
  LiveComponent,
  LiveRuntime,
  NestvexaModule,
  State,
  configureNestvexa,
} from '../packages/nestvexa/dist/index.js';
import {
  ActionGroup,
  ActionsModule,
  ServerAction,
} from '../packages/actions/dist/index.js';

/** The public origin browsers see; the app itself listens on 127.0.0.1. */
const origin = 'https://app.example.test';
const csrf = 'proxy-host-fixture-csrf-0123456789abcdef0123';
const cleanup: (() => Promise<void>)[] = [];
afterEach(async () => {
  for (const step of cleanup.splice(0).reverse()) await step();
});

@LiveComponent({ name: 'proxy-counter', view: 'counter' })
class Counter {
  @State() count = 0;
  @Action() increment(): void {
    this.count++;
  }
}

@ActionGroup('proxy')
class ProxyActions {
  @ServerAction({ id: 'ping' })
  ping() {
    return { pong: true };
  }
}

/** Only answers for the admin host (host-constrained controller). */
@Controller({ host: 'admin.example.test' })
class AdminPages {
  constructor(@Inject(LiveRuntime) private readonly live: LiveRuntime) {}
  @Get('dashboard')
  @Render('home')
  async dashboard(@Req() req: object) {
    return { component: await this.live.mount(Counter, req) };
  }
}
/** Tenant subdomains: `@HostParam` reads the matched host segment. */
@Controller({ host: ':tenant.tenants.example.test' })
class TenantPages {
  @Get('whoami')
  whoami(@HostParam('tenant') tenant: string) {
    return { tenant };
  }
}
/** What the platform derived from the request (scheme, host) after proxy trust. */
@Controller()
class Probe {
  @Get('probe')
  probe(@Req() req: object) {
    return {
      protocol: Reflect.get(req, 'protocol'),
      hostname: Reflect.get(req, 'hostname'),
    };
  }
}

interface Reply {
  readonly status: number;
  readonly body: string;
}
async function send(
  app: INestApplication,
  path: string,
  headers: Record<string, string>,
  body?: unknown,
): Promise<Reply> {
  const base = new URL(await app.getUrl());
  const text = body === undefined ? undefined : JSON.stringify(body);
  return new Promise((done, reject) => {
    const outgoing = request(
      {
        hostname: base.hostname,
        port: base.port,
        path,
        method: text === undefined ? 'GET' : 'POST',
        headers: {
          ...(text === undefined
            ? {}
            : {
                'content-type': 'application/json',
                'content-length': String(Buffer.byteLength(text)),
              }),
          ...headers,
        },
      },
      (incoming) => {
        const chunks: Buffer[] = [];
        incoming.on('data', (chunk: unknown) => {
          if (Buffer.isBuffer(chunk)) chunks.push(chunk);
        });
        incoming.on('error', reject);
        incoming.on('end', () =>
          done({
            status: incoming.statusCode ?? 0,
            body: Buffer.concat(chunks).toString('utf8'),
          }),
        );
      },
    );
    outgoing.on('error', reject);
    outgoing.setTimeout(5000, () =>
      outgoing.destroy(new Error('Proxy fixture HTTP timeout')),
    );
    outgoing.end(text);
  });
}
/**
 * A request for another host never reaches a host-constrained controller.
 * Express passes it on (404). Nest's Fastify host filter cannot pass a
 * request on: 12.2.0 answers 404, 12.0.0 answers 500 ("HTTP adapter does
 * not support filtering on host"), so the oldest-Nest CI leg accepts both.
 */
function expectRefused(reply: Reply, platform: 'express' | 'fastify'): void {
  expect(reply.body).not.toContain('<output>');
  expect(
    reply.status === 404 || (platform === 'fastify' && reply.status === 500),
    `status ${reply.status}`,
  ).toBe(true);
}
function livePayload(html: string) {
  const snapshot = /data-nv-snapshot="([^"]+)"/.exec(html)?.[1];
  if (!snapshot) throw new Error('Missing fixture snapshot');
  return {
    protocol: 'nestvexa-live/1',
    requestId: randomUUID(),
    snapshot,
    revision: 0,
    updates: {},
    input: null,
  };
}

describe.each(['express', 'fastify'] as const)(
  'host routing and TLS termination on %s',
  { timeout: 60_000 },
  (platform) => {
    async function start(trustProxy: boolean) {
      const root = await mkdtemp(join(tmpdir(), 'nestvexa-proxy-host-'));
      cleanup.push(async () => {
        if (dirname(resolve(root)) !== resolve(tmpdir()))
          throw new Error('Unsafe cleanup');
        await rm(root, { recursive: true, force: true });
      });
      await writeFile(join(root, 'counter.hbs'), '<output>{{count}}</output>');
      await writeFile(join(root, 'home.hbs'), '<main>{{component}}</main>');
      await writeFile(
        join(root, 'layout.hbs'),
        '<!doctype html><html><body>{{{body}}}{{nvScripts}}</body></html>',
      );
      const identity = () => ({
        binding: 'proxy/session/0001',
        csrfToken: csrf,
      });
      @Module({
        imports: [
          NestvexaModule.forRoot(
            { views: { root, layout: 'layout' }, live: { enabled: true } },
            {
              components: [Counter],
              useFactory: () => ({
                origin,
                resolveIdentity: identity,
                authorize: () => true,
              }),
            },
          ),
          ActionsModule.register({
            groups: [ProxyActions],
            origin,
            resolveIdentity: () => ({ subject: 'proxy-user', csrfToken: csrf }),
            authorize: () => true,
          }),
        ],
        controllers: [AdminPages, TenantPages, Probe],
      })
      class AppModule {}
      const module = await Test.createTestingModule({
        imports: [AppModule],
      }).compile();
      const app: INestApplication =
        platform === 'fastify'
          ? module.createNestApplication(
              // Fastify 5 trusts forwarded headers only from a listed proxy
              // address (a hop count alone fails closed).
              new FastifyAdapter(trustProxy ? { trustProxy: '127.0.0.1' } : {}),
              { logger: false },
            )
          : module.createNestApplication({ logger: false });
      cleanup.push(() => app.close());
      if (platform === 'express' && trustProxy) {
        const express: unknown = app.getHttpAdapter().getInstance();
        const set: unknown =
          typeof express === 'function' ? Reflect.get(express, 'set') : null;
        if (typeof set !== 'function') throw new Error('Missing Express set');
        // The proxy connects from loopback in this fixture.
        Reflect.apply(set, express, ['trust proxy', 'loopback']);
      }
      await configureNestvexa(app);
      await app.listen(0, '127.0.0.1');
      const internalHost = new URL(await app.getUrl()).host;
      /** Headers a TLS-terminating proxy adds for `https://<host>`. */
      const proxied = (host = 'app.example.test') => ({
        host: internalHost,
        'x-forwarded-proto': 'https',
        'x-forwarded-host': host,
        'x-forwarded-for': '203.0.113.7',
      });
      return { app, internalHost, proxied };
    }
    const mutation = (originHeader: string) => ({
      origin: originHeader,
      'x-nestvexa-csrf': csrf,
    });

    it('routes host-constrained controllers by Host and keeps Nestvexa routes host-neutral', async () => {
      const { app } = await start(false);
      const admin = await send(app, '/dashboard', {
        host: 'admin.example.test',
      });
      expect(admin.status).toBe(200);
      expect(admin.body).toContain('<output>0</output>');
      // The Live endpoint and assets are path-only, so they work on any host.
      expect(admin.body).toContain(
        'data-nv-endpoint="/_nestvexa/live/proxy-counter"',
      );
      expect(admin.body).toMatch(/<script type="module" src="\/_nestvexa\//);
      expect(admin.body).not.toMatch(/(?:src|href)="(?:https?:)?\/\//);
      // Another host does not reach the admin controller.
      expectRefused(
        await send(app, '/dashboard', { host: 'other.example.test' }),
        platform,
      );
      expect(
        JSON.parse(
          (
            await send(app, '/whoami', {
              host: 'acme.tenants.example.test',
            })
          ).body,
        ),
      ).toEqual({ tenant: 'acme' });
      // Live actions, server actions and assets answer on the admin host too.
      for (const host of ['admin.example.test', 'other.example.test']) {
        // A fresh mount per call: each snapshot reference is single-use.
        const page = await send(app, '/dashboard', {
          host: 'admin.example.test',
        });
        const live = await send(
          app,
          '/_nestvexa/live/proxy-counter/increment',
          { host, ...mutation(origin) },
          livePayload(page.body),
        );
        expect(live.status).toBe(201);
        expect(live.body).toContain('<output>1</output>');
        const action = await send(
          app,
          '/_nestvexa/actions/proxy/ping',
          { host, ...mutation(origin) },
          {},
        );
        expect(JSON.parse(action.body)).toMatchObject({
          ok: true,
          data: { pong: true },
        });
        expect((await send(app, '/_nestvexa/boot.js', { host })).status).toBe(
          200,
        );
      }
    });

    it('without proxy trust, forwarded headers are ignored by Nest routing and by origin checks', async () => {
      const { app, internalHost, proxied } = await start(false);
      const probe = JSON.parse((await send(app, '/probe', proxied())).body);
      expect(probe).toMatchObject({ protocol: 'http' });
      expect(probe.hostname).toBe(internalHost.split(':')[0]);
      // A forged X-Forwarded-Host cannot select the admin controller.
      expectRefused(
        await send(app, '/dashboard', proxied('admin.example.test')),
        platform,
      );
      // The browser's public Origin still matches: no trust setting needed.
      const page = await send(app, '/dashboard', {
        host: 'admin.example.test',
      });
      const live = await send(
        app,
        '/_nestvexa/live/proxy-counter/increment',
        { ...proxied(), ...mutation(origin) },
        livePayload(page.body),
      );
      expect(live.status).toBe(201);
      // An origin equal to the forged forwarded host is still refused.
      for (const forged of ['https://evil.example', `http://${internalHost}`]) {
        const headers = {
          ...proxied(new URL(forged).host),
          ...mutation(forged),
        };
        expect(
          (
            await send(
              app,
              '/_nestvexa/live/proxy-counter/increment',
              headers,
              livePayload(page.body),
            )
          ).status,
        ).toBe(403);
        expect(
          (await send(app, '/_nestvexa/actions/proxy/ping', headers, {}))
            .status,
        ).toBe(403);
      }
    });

    it('behind a trusted TLS-terminating proxy, the forwarded scheme and host apply and origin checks stay exact', async () => {
      const { app, proxied } = await start(true);
      expect(JSON.parse((await send(app, '/probe', proxied())).body)).toEqual({
        protocol: 'https',
        hostname: 'app.example.test',
      });
      // Nest's host filter now reads the trusted forwarded host.
      const page = await send(app, '/dashboard', proxied('admin.example.test'));
      expect(page.status).toBe(200);
      expect(page.body).toContain('<output>0</output>');
      // Generated URLs stay path-only, so https pages never load http assets.
      expect(page.body).not.toMatch(/(?:src|href)="(?:https?:)?\/\//);
      expectRefused(
        await send(app, '/dashboard', proxied('other.example.test')),
        platform,
      );
      const live = await send(
        app,
        '/_nestvexa/live/proxy-counter/increment',
        { ...proxied(), ...mutation(origin) },
        livePayload(page.body),
      );
      expect(live.status).toBe(201);
      expect(live.body).toContain('<output>1</output>');
      const action = await send(
        app,
        '/_nestvexa/actions/proxy/ping',
        { ...proxied(), ...mutation(origin) },
        {},
      );
      expect(JSON.parse(action.body)).toMatchObject({ ok: true });
      expect((await send(app, '/_nestvexa/boot.js', proxied())).status).toBe(
        200,
      );
      // Trusting the proxy never widens the origin check: a forwarded host
      // the attacker controls, or the internal origin, is still refused.
      for (const forged of [
        'https://evil.example',
        'http://app.example.test',
      ]) {
        const headers = {
          ...proxied(new URL(forged).host),
          ...mutation(forged),
        };
        expect(
          (
            await send(
              app,
              '/_nestvexa/live/proxy-counter/increment',
              headers,
              livePayload(page.body),
            )
          ).status,
        ).toBe(403);
        expect(
          (await send(app, '/_nestvexa/actions/proxy/ping', headers, {}))
            .status,
        ).toBe(403);
      }
    });
  },
);
