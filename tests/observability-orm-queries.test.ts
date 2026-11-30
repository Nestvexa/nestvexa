/**
 * EXT-009: `queryBudget()` with real Prisma and Drizzle clients. Each ORM
 * example's own database module runs against a fresh SQLite file, so this
 * tests the wiring the examples use and the README documents.
 */
import 'reflect-metadata';
import type { DynamicModule } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { DatabaseModule as DrizzleModule } from '../examples/orm-drizzle/dist/database.js';
import { NOTES_STORE as drizzleStore } from '../examples/orm-drizzle/dist/notes.js';
import type { NotesStore } from '../examples/orm-drizzle/dist/notes.js';
import { DatabaseModule as PrismaModule } from '../examples/orm-prisma/dist/database.js';
import { NOTES_STORE as prismaStore } from '../examples/orm-prisma/dist/notes.js';
import { queryBudget } from '../packages/observability/dist/index.js';
import type {
  QueryBudget,
  QueryBudgetWarning,
} from '../packages/observability/dist/index.js';

const directories: string[] = [];
afterAll(async () => {
  for (const directory of directories)
    // SQLite handles close asynchronously on Windows.
    await rm(directory, {
      recursive: true,
      force: true,
      maxRetries: 10,
      retryDelay: 200,
    });
});

interface Setup {
  readonly module: (file: string, queries: QueryBudget) => DynamicModule;
  readonly store: typeof drizzleStore;
}
const orms: readonly (readonly [string, Setup])[] = [
  [
    'Prisma',
    {
      module: (file, queries) => PrismaModule.forRoot({ file, queries }),
      store: prismaStore,
    },
  ],
  [
    'Drizzle',
    {
      module: (file, queries) => DrizzleModule.forRoot({ file, queries }),
      store: drizzleStore,
    },
  ],
];

describe.each(orms)(
  'queryBudget with %s',
  { timeout: 120_000 },
  (name, { module, store: token }) => {
    it('flags a repeated statement in one scope, and only there', async () => {
      const directory = await mkdtemp(join(tmpdir(), `nestvexa-n1-${name}-`));
      directories.push(directory);
      const warnings: QueryBudgetWarning[] = [];
      const budget = queryBudget({
        environment: 'development',
        onWarning: (warning) => warnings.push(warning),
      });
      const app = await NestFactory.createApplicationContext(
        module(join(directory, 'notes.sqlite'), budget),
        { logger: false },
      );
      try {
        const store = app.get<NotesStore>(token, { strict: false });
        await store.add({ author: 'secret-author', body: 'First' });

        // One list query per scope, however often the page is opened.
        for (let visit = 0; visit < 8; visit++)
          await budget.run('GET /notes', async () => {
            expect(await store.list(10)).toHaveLength(1);
            // Prisma reports statements through an event after the query.
            await expect
              .poll(() => budget.current()?.total ?? 0)
              .toBeGreaterThan(0);
          });
        expect(warnings).toEqual([]);

        // The same read eight times in one request.
        await budget.run('GET /loop', async () => {
          for (let row = 0; row < 8; row++) await store.list(10);
          await expect.poll(() => budget.current()?.total ?? 0).toBe(8);
        });
        expect(warnings).toHaveLength(1);
        expect(warnings[0]).toMatchObject({
          kind: 'n-plus-one',
          scope: 'GET /loop',
          count: 6,
          limit: 5,
        });
        expect(warnings[0]?.statement).toMatch(/select.+notes/i);
        expect(JSON.stringify(warnings)).not.toContain('secret-author');
      } finally {
        await app.close();
      }
    });
  },
);
