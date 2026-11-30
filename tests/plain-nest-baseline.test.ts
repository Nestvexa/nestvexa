import 'reflect-metadata';
import { Controller, Get, Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { FastifyAdapter } from '@nestjs/platform-fastify';
import { afterEach, describe, expect, it } from 'vitest';

// Phase 0 exit gate: "starter Nest app boots without Nestvexa". This file
// imports no Nestvexa package, so a pass shows the pinned NestJS toolchain
// boots and answers on its own, on both supported HTTP platforms.

@Controller()
class HelloController {
  @Get()
  hello(): string {
    return 'Hello World!';
  }
  @Get('health')
  health(): { readonly status: string } {
    return { status: 'ok' };
  }
}
@Module({ controllers: [HelloController] })
class PlainModule {}

const closers: (() => Promise<void>)[] = [];
afterEach(async () => {
  for (const close of closers.splice(0)) await close();
});

describe.each(['express', 'fastify'] as const)(
  'plain NestJS application without Nestvexa: %s',
  (platform) => {
    it('boots, serves text and JSON routes and answers 404 for unknown paths', async () => {
      const app =
        platform === 'fastify'
          ? await NestFactory.create(PlainModule, new FastifyAdapter(), {
              logger: false,
            })
          : await NestFactory.create(PlainModule, { logger: false });
      closers.push(() => app.close());
      await app.listen(0, '127.0.0.1');
      const base = await app.getUrl();

      const page = await fetch(`${base}/`);
      expect(page.status).toBe(200);
      expect(await page.text()).toBe('Hello World!');
      const health = await fetch(`${base}/health`);
      expect(health.status).toBe(200);
      expect(await health.json()).toEqual({ status: 'ok' });
      expect((await fetch(`${base}/missing`)).status).toBe(404);
    });
  },
);
