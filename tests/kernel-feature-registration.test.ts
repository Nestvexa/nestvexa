/**
 * Round 10 kernel registration (CORE-039, CORE-023): view engines added with
 * `registerViewEngine` and the optional `@nestvexa/islands`, `forms`, `cache`
 * and `i18n` packages declare themselves in `NestvexaRegistry` through
 * structural options (none of them imports @nestvexa/core), and devtools
 * `kernel.features` lists them on real Express and Fastify servers.
 */
import 'reflect-metadata';
import { Controller, Get, Inject, Module, Render } from '@nestjs/common';
import type { INestApplication } from '@nestjs/common';
import { FastifyAdapter } from '@nestjs/platform-fastify';
import { Test } from '@nestjs/testing';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  FeatureCapabilityRegistry,
  NestvexaError,
  NestvexaRegistry,
} from '../packages/core/dist/index.js';
import {
  NestvexaModule,
  configureNestvexa,
  registerViewEngine,
} from '../packages/nestvexa/dist/index.js';
import { EjsEngine } from '../packages/engine-ejs/dist/index.js';
import { IslandRegistry } from '../packages/islands/dist/index.js';
import {
  Cache,
  MemoryCacheStore,
  isCacheStore,
} from '../packages/cache/dist/index.js';
import type { CacheStore } from '../packages/cache/dist/index.js';
import { I18n, I18nModule } from '../packages/i18n/dist/index.js';
import {
  MemoryDraftStore,
  MemorySubmissionLedger,
  registerFormsFeature,
} from '../packages/forms/dist/index.js';
import type { FormsFeatureRegistry } from '../packages/forms/dist/index.js';
import {
  DevtoolsModule,
  MemoryInstrumentation,
} from '../packages/observability/dist/index.js';
import type { DevtoolsSnapshot } from '../packages/observability/dist/index.js';

const cleanup: (() => Promise<void>)[] = [];
afterEach(async () => {
  for (const step of cleanup.splice(0).reverse()) await step();
});

function kernel(): NestvexaRegistry {
  return new NestvexaRegistry(new FeatureCapabilityRegistry());
}
function code(work: () => unknown): string | undefined {
  try {
    work();
  } catch (error) {
    return error instanceof NestvexaError ? error.code : 'OTHER';
  }
  return undefined;
}
const i18nOptions = {
  locales: ['en', 'ar'],
  defaultLocale: 'en',
  timeZone: 'UTC',
  catalogs: { en: { common: { hi: 'Hi' } }, ar: { common: { hi: 'مرحبا' } } },
};

describe('optional packages register in NestvexaRegistry', () => {
  it('islands declares its ids, frameworks and ssr/signed-props capabilities', () => {
    const registry = kernel();
    new IslandRegistry(
      [
        { id: 'chart', framework: 'react', signed: true },
        { id: 'map', framework: 'vue' },
        { id: 'clock', framework: 'react' },
      ],
      {
        signingKeys: ['k'.repeat(32)],
        renderers: { chart: () => '<p>chart</p>' },
        featureRegistry: registry,
      },
    );
    const feature = registry.get('islands');
    expect(feature).toMatchObject({
      package: '@nestvexa/islands',
      components: ['chart', 'clock', 'map'],
      renderers: ['react', 'vue'],
    });
    expect(feature.capabilities).toEqual({
      'islands.ssr': { supported: true },
      'islands.signed-props': { supported: true },
    });
    expect(registry.components()).toContain('islands:chart');
    expect(registry.renderers()).toEqual(['react', 'vue']);

    // Without renderers or signed islands both capabilities are declared unsupported.
    const plain = kernel();
    IslandRegistry.fromManifest(
      {
        version: 1,
        islands: {
          counter: {
            framework: 'svelte',
            strategy: 'idle',
            bundle: '/islands/counter.js',
            maxPropsBytes: 1024,
          },
        },
      },
      { featureRegistry: plain, featureName: 'widgets' },
    );
    expect(plain.has('islands')).toBe(false);
    expect(plain.get('widgets').capabilities).toEqual({
      'widgets.ssr': {
        supported: false,
        reason: 'No server renderers configured',
      },
      'widgets.signed-props': {
        supported: false,
        reason: 'No island signs its props',
      },
    });
  });

  it('cache declares its store, invalidation and instrumentation capabilities', () => {
    const registry = kernel();
    new Cache({ featureRegistry: registry });
    expect(registry.get('cache').capabilities).toEqual({
      'cache.store': {
        supported: true,
        degraded:
          'Process-local memory store: use a shared store for multiple replicas',
      },
      'cache.invalidation-events': {
        supported: false,
        reason: 'No onInvalidate hook configured',
      },
      'cache.instrumentation': {
        supported: false,
        reason: 'No instrumentation configured',
      },
    });
    const memory = new MemoryCacheStore();
    const shared: CacheStore = {
      get: (key) => memory.get(key),
      set: (key, entry) => memory.set(key, entry),
      delete: (key) => memory.delete(key),
      invalidateTags: (tags) => memory.invalidateTags(tags),
      clear: () => memory.clear(),
    };
    expect(isCacheStore(shared)).toBe(true);
    new Cache({
      store: shared,
      onInvalidate: () => undefined,
      instrumentation: { start: () => ({ end: () => undefined }) },
      featureRegistry: registry,
      featureName: 'fragments',
    });
    expect(registry.get('fragments').capabilities).toEqual({
      'fragments.store': { supported: true },
      'fragments.invalidation-events': { supported: true },
      'fragments.instrumentation': { supported: true },
    });
    // A second cache under the same feature name fails startup.
    expect(code(() => new Cache({ featureRegistry: registry }))).toBe(
      'DUPLICATE_REGISTRATION',
    );
  });

  it('i18n declares negotiation, right-to-left and missing-key capabilities', () => {
    const registry = kernel();
    new I18n({ ...i18nOptions, featureRegistry: registry });
    expect(registry.get('i18n')).toMatchObject({
      package: '@nestvexa/i18n',
      capabilities: {
        'i18n.negotiation.query': { supported: true },
        'i18n.negotiation.cookie': { supported: true },
        'i18n.negotiation.header': { supported: true },
        'i18n.rtl': { supported: true },
        'i18n.strict-missing': {
          supported: false,
          reason: 'Missing keys render the key (missing: key)',
        },
      },
    });
    const strict = kernel();
    new I18n({
      ...i18nOptions,
      locales: ['en'],
      catalogs: { en: { common: { hi: 'Hi' } } },
      negotiation: { query: false, cookie: false },
      missing: 'throw',
      featureRegistry: strict,
    });
    expect(strict.get('i18n').capabilities).toEqual({
      'i18n.negotiation.query': {
        supported: false,
        reason: 'negotiation.query is disabled',
      },
      'i18n.negotiation.cookie': {
        supported: false,
        reason: 'negotiation.cookie is disabled',
      },
      'i18n.negotiation.header': { supported: true },
      'i18n.rtl': { supported: false, reason: 'No right-to-left locale' },
      'i18n.strict-missing': { supported: true },
    });
  });

  it('forms declares its adapters, drafts, submissions and Live validation', () => {
    const registry = kernel();
    registerFormsFeature(registry, {
      adapters: ['zod'],
      views: ['profile/edit'],
      live: true,
      drafts: new MemoryDraftStore(),
      submissions: new MemorySubmissionLedger(),
    });
    const feature = registry.get('forms');
    expect(feature.views).toEqual(['profile/edit']);
    expect(feature.capabilities).toMatchObject({
      'forms.server-validation': { supported: true },
      'forms.no-js-fallback': { supported: true },
      'forms.live': { supported: true },
      'forms.adapter.zod': { supported: true },
      'forms.adapter.class-validator': {
        supported: false,
        reason: 'The class-validator adapter is not in use',
      },
      'forms.drafts': {
        supported: true,
        degraded:
          'Process-local draft store: use a shared store for multiple replicas',
      },
      'forms.single-use-submissions': { supported: true },
    });
    registerFormsFeature(registry, {
      name: 'admin-forms',
      drafts: {
        get: () => undefined,
        compareAndSet: () => true,
        delete: () => undefined,
      },
    });
    expect(registry.get('admin-forms').capabilities).toMatchObject({
      'admin-forms.live': { supported: false },
      'admin-forms.drafts': { supported: true },
      'admin-forms.single-use-submissions': {
        supported: false,
        reason: 'No submission ledger configured',
      },
    });
  });

  it('rejects malformed registries and options, and sealed registries', () => {
    const notARegistry = { registerFeature: 'yes' };
    expect(
      () =>
        new IslandRegistry([{ id: 'chart', framework: 'react' }], {
          featureRegistry: notARegistry as never,
        }),
    ).toThrow('featureRegistry must implement registerFeature');
    expect(() => new Cache({ featureRegistry: notARegistry as never })).toThrow(
      'featureRegistry must implement registerFeature',
    );
    expect(
      () =>
        new I18n({ ...i18nOptions, featureRegistry: notARegistry as never }),
    ).toThrow('featureRegistry must implement registerFeature');
    expect(() =>
      registerFormsFeature(notARegistry as unknown as FormsFeatureRegistry),
    ).toThrow('registerFeature');
    expect(() =>
      registerFormsFeature(kernel(), { adapters: ['yup' as never] }),
    ).toThrow('zod, class-validator or custom');
    // Invalid names are refused by the kernel registry itself.
    expect(
      code(
        () =>
          new IslandRegistry([], {
            featureRegistry: kernel(),
            featureName: 'Bad Name',
          }),
      ),
    ).toBe('INVALID_CONFIGURATION');
    // Registration after bootstrap fails closed.
    const sealed = kernel();
    sealed.seal();
    expect(code(() => new Cache({ featureRegistry: sealed }))).toBe(
      'REGISTRY_SEALED',
    );
    expect(code(() => registerFormsFeature(sealed))).toBe('REGISTRY_SEALED');
    // Without a registry nothing is declared and nothing fails.
    expect(() => new Cache()).not.toThrow();
    expect(() => new I18n(i18nOptions)).not.toThrow();
  });
});

const ISLANDS = Symbol('islands');
const CACHE = Symbol('cache');

@Controller()
class Pages {
  constructor(@Inject(I18n) private readonly i18n: I18n) {}
  @Get('home')
  @Render('home')
  home() {
    return { title: 'Home' };
  }
  @Get('report')
  @Render('report.ejs')
  report() {
    return { title: this.i18n.locales.join(',') };
  }
}

describe.each(['express', 'fastify'] as const)(
  'registered features in devtools on %s',
  (platform) => {
    async function start() {
      const root = await mkdtemp(join(tmpdir(), 'nestvexa-kernel-features-'));
      cleanup.push(async () => {
        if (dirname(resolve(root)) !== resolve(tmpdir()))
          throw new Error('Unsafe cleanup');
        await rm(root, { recursive: true, force: true });
      });
      await writeFile(join(root, 'home.hbs'), '<h1>{{title}}</h1>');
      await writeFile(join(root, 'report.ejs'), '<h2><%= title %></h2>');
      @Module({
        imports: [
          NestvexaModule.forRoot({ views: { root } }, undefined, {
            global: true,
          }),
          I18nModule.forRootAsync({
            inject: [NestvexaRegistry],
            useFactory: (registry: NestvexaRegistry) => ({
              ...i18nOptions,
              featureRegistry: registry,
            }),
          }),
          DevtoolsModule.registerAsync({
            environment: 'development',
            inject: [NestvexaRegistry, FeatureCapabilityRegistry],
            useFactory: (
              features: NestvexaRegistry,
              capabilities: FeatureCapabilityRegistry,
            ) => ({
              instrumentation: new MemoryInstrumentation(),
              authorize: () => true,
              kernel: { features, capabilities },
            }),
          }),
        ],
        controllers: [Pages],
        providers: [
          {
            provide: ISLANDS,
            inject: [NestvexaRegistry],
            useFactory: (registry: NestvexaRegistry) =>
              new IslandRegistry([{ id: 'chart', framework: 'react' }], {
                featureRegistry: registry,
              }),
          },
          {
            provide: CACHE,
            inject: [NestvexaRegistry],
            useFactory: (registry: NestvexaRegistry) => {
              registerFormsFeature(registry, { adapters: ['custom'] });
              return new Cache({ featureRegistry: registry });
            },
          },
        ],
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
      cleanup.push(() => app.close());
      await configureNestvexa(app);
      const ejs = new EjsEngine({ root });
      cleanup.push(() => ejs.dispose());
      await registerViewEngine(app, 'ejs', ejs);
      await registerViewEngine(app, 'fake', {
        render: (view) => Promise.resolve(`<p>${view}</p>`),
        renderFile: (_file, _options, done) => done(null, '<p>fake</p>'),
      });
      return app;
    }

    it('lists view engines, islands, forms, cache and i18n in kernel.features', async () => {
      const app = await start();
      const registry = app.get(NestvexaRegistry);
      expect(registry.get('views.ejs')).toMatchObject({
        package: '@nestvexa/engine-ejs',
        renderers: ['ejs'],
      });
      expect(registry.get('views.ejs').capabilities).toMatchObject({
        'views.ejs.partials': { supported: true },
        'views.ejs.streaming': { supported: false },
      });
      // An adapter without a name or capabilities is listed by extension.
      expect(registry.get('views.fake')).toMatchObject({
        package: 'nestvexa',
        renderers: ['fake'],
        capabilities: {},
      });
      expect(registry.renderers()).toEqual(
        expect.arrayContaining(['ejs', 'fake', 'hbs', 'react']),
      );
      await app.listen(0, '127.0.0.1');
      const base = await app.getUrl();
      // The registered engine still renders its extension.
      expect(await (await fetch(`${base}/report`)).text()).toBe(
        '<h2>en,ar</h2>',
      );
      const data = (await (
        await fetch(`${base}/_nestvexa/devtools/data.json`)
      ).json()) as DevtoolsSnapshot;
      const names = data.kernel.features.map((feature) => feature.name);
      expect(names).toEqual(
        expect.arrayContaining([
          'views',
          'views.ejs',
          'views.fake',
          'islands',
          'forms',
          'cache',
          'i18n',
        ]),
      );
      const islands = data.kernel.features.find(
        (feature) => feature.name === 'islands',
      );
      expect(islands).toMatchObject({
        package: '@nestvexa/islands',
        components: ['chart'],
        renderers: ['react'],
        capabilities: ['islands.ssr', 'islands.signed-props'],
      });
      expect(
        data.kernel.features.find((feature) => feature.name === 'i18n')
          ?.capabilities,
      ).toContain('i18n.rtl');
      const page = await (await fetch(`${base}/_nestvexa/devtools`)).text();
      expect(page).toContain('<code>views.ejs</code>');
      expect(page).toContain('<code>@nestvexa/islands</code>');
      // The registry is sealed once the application has bootstrapped.
      await expect(
        registerViewEngine(app, 'njk', {
          render: () => Promise.resolve(''),
          renderFile: (_file, _options, done) => done(null, ''),
        }),
      ).rejects.toMatchObject({ code: 'REGISTRY_SEALED' });
      expect(registry.has('views.njk')).toBe(false);
    });

    it('rejects an invalid engine name before initializing it', async () => {
      const app = await start();
      let initialized = 0;
      await expect(
        registerViewEngine(app, 'tpl', {
          name: 'Bad Name',
          initialize: () => {
            initialized++;
            return Promise.resolve();
          },
          render: () => Promise.resolve(''),
          renderFile: (_file, _options, done) => done(null, ''),
        }),
      ).rejects.toThrow('lowercase identifier');
      expect(initialized).toBe(0);
      expect(app.get(NestvexaRegistry).has('views.tpl')).toBe(false);
      // An explicit package is listed as given.
      await registerViewEngine(
        app,
        'tpl',
        {
          name: 'liquid',
          render: () => Promise.resolve(''),
          renderFile: (_file, _options, done) => done(null, ''),
        },
        { package: 'acme-liquid' },
      );
      expect(app.get(NestvexaRegistry).get('views.tpl')).toMatchObject({
        package: 'acme-liquid',
        renderers: ['liquid'],
      });
    });
  },
);
