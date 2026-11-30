/**
 * EXT-002: `examples/extension-app` uses a real NestvexaExtension package,
 * `examples/extension-release-info`, wired in by `nestvexa add plugin`. The
 * test runs the CLI on the committed app, which must already be up to date,
 * then boots the built app.
 */
import { spawn } from 'node:child_process';
import type { ChildProcess } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:net';
import type { AddressInfo } from 'node:net';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { run } from '../packages/cli/dist/index.js';

const app = resolve(import.meta.dirname, '../examples/extension-app');
const children: ChildProcess[] = [];
afterEach(async () => {
  for (const child of children.splice(0)) {
    if (child.exitCode !== null || child.signalCode !== null) continue;
    const closed = new Promise((done) => child.once('close', done));
    child.kill();
    await closed;
  }
});

async function freePort(): Promise<number> {
  const server = createServer();
  await new Promise<void>((done) =>
    server.listen(0, '127.0.0.1', () => done()),
  );
  const { port } = server.address() as AddressInfo;
  await new Promise<void>((done) => server.close(() => done()));
  return port;
}
/** Starts the built app; `output` collects what it prints to stderr. */
function start(port: number, release: string) {
  const child = spawn(process.execPath, ['dist/main.js'], {
    cwd: app,
    env: { ...process.env, PORT: String(port), RELEASE: release },
    stdio: ['ignore', 'ignore', 'pipe'],
  });
  children.push(child);
  const output = { text: '' };
  child.stderr.on('data', (chunk: Buffer) => {
    output.text += chunk.toString('utf8');
  });
  return { child, output };
}

describe('extension example (EXT-002)', { timeout: 120_000 }, () => {
  it('is wired exactly as nestvexa add plugin does it', async () => {
    const files = ['src/app.module.ts', 'src/nestvexa/extensions.ts'];
    const read = () =>
      Promise.all(files.map((file) => readFile(resolve(app, file), 'utf8')));
    const before = await read();
    expect(before[1]).toContain("from '@nestvexa/example-release-info'");
    const result = run(
      ['add', 'plugin', '@nestvexa/example-release-info', '--dry-run'],
      app,
    );
    expect(result.exitCode, result.stderr.join('\n')).toBe(0);
    expect(result.stdout.join('\n')).toContain('is already installed');
    expect(await read()).toEqual(before);
  });

  it("shows the extension's value in a page", async () => {
    const port = await freePort();
    const { output } = start(port, '2026.11.30');
    const base = `http://127.0.0.1:${port}`;
    await expect
      .poll(
        () =>
          fetch(`${base}/api/health`).then(
            (response) => response.status,
            () => output.text || 'starting',
          ),
        { timeout: 90_000, interval: 250 },
      )
      .toBe(200);
    const page = await fetch(base);
    expect(page.status).toBe(200);
    expect(await page.text()).toContain(
      '<strong id="release">2026.11.30</strong>',
    );
  });

  it('stops startup when the extension refuses its configuration', async () => {
    const { child, output } = start(await freePort(), '<script>');
    const code = await new Promise<number | null>((done) =>
      child.once('close', done),
    );
    expect(code).not.toBe(0);
    expect(output.text).toContain('RELEASE must be 1-64 letters');
  });
});
