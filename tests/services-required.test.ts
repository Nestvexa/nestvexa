/**
 * PHASE-066/069: a Services CI job must fail unless its own target was
 * tested. `NESTVEXA_SERVICES_REQUIRED` lists the sections (comma list) that
 * must run. The real script
 * runs here against closed ports and a small in-process clamd double.
 */
import { spawn } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { createServer } from 'node:net';
import type { AddressInfo, Server } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const script = resolve(
  import.meta.dirname,
  '..',
  'scripts',
  'services-check.mjs',
);
let directory = '';
let clamd: Server;
let clamdPort = 0;
let closedPort = 0;

async function listen(server: Server): Promise<number> {
  await new Promise<void>((done) =>
    server.listen(0, '127.0.0.1', () => done()),
  );
  return (server.address() as AddressInfo).port;
}

beforeAll(async () => {
  directory = await mkdtemp(join(tmpdir(), 'nestvexa-services-'));
  // Answers INSTREAM like clamd: the EICAR string is infected, the rest OK.
  clamd = createServer((socket) => {
    let data = Buffer.alloc(0);
    socket.on('error', () => undefined);
    socket.on('data', (chunk) => {
      data = Buffer.concat([data, chunk]);
      if (!data.subarray(-4).equals(Buffer.alloc(4))) return;
      socket.end(
        data.includes('EICAR-STANDARD-ANTIVIRUS-TEST-FILE')
          ? 'stream: Eicar-Test-Signature FOUND\0'
          : 'stream: OK\0',
      );
    });
  });
  clamdPort = await listen(clamd);
  const unused = createServer();
  closedPort = await listen(unused);
  await new Promise<void>((done) => unused.close(() => done()));
});
afterAll(async () => {
  await new Promise<void>((done) => clamd.close(() => done()));
  await rm(directory, { recursive: true, force: true });
});

/** Runs the script with only these service variables set. */
async function check(variables: Record<string, string>) {
  const env = Object.fromEntries(
    Object.entries(process.env).filter(
      ([name]) => !name.startsWith('NESTVEXA_'),
    ),
  );
  // The report is written below the working directory.
  const child = spawn(process.execPath, [script], {
    cwd: directory,
    env: { ...env, ...variables },
    stdio: ['ignore', 'ignore', 'pipe'],
  });
  let stderr = '';
  child.stderr.on('data', (chunk: Buffer) => {
    stderr += chunk.toString('utf8');
  });
  const code = await new Promise<number | null>((done, fail) => {
    child.on('error', fail);
    child.on('close', done);
  });
  const report = JSON.parse(
    await readFile(join(directory, 'artifacts/reports/services.json'), 'utf8'),
  ) as { passed: boolean; services: { name: string; passed: boolean }[] };
  return { code, stderr, report };
}
const s3 = () => ({
  NESTVEXA_S3_ENDPOINT: `http://127.0.0.1:${closedPort}`,
  NESTVEXA_S3_ACCESS_KEY: 'nestvexa',
  NESTVEXA_S3_SECRET_KEY: 'nestvexa-secret',
});

describe('services check required section', { timeout: 120_000 }, () => {
  it('fails when no service is configured', async () => {
    const result = await check({});
    expect(result.code).toBe(1);
    expect(result.report).toMatchObject({ passed: false, services: [] });
    expect(result.stderr).toContain('No service configured');
  });

  it.each([
    ['s3', s3],
    ['clamd', () => ({ NESTVEXA_CLAMD_PORT: String(closedPort) })],
  ] as const)(
    'fails when the required %s target is down',
    async (name, variables) => {
      const result = await check({
        NESTVEXA_SERVICES_REQUIRED: name,
        ...variables(),
      });
      expect(result.code).toBe(1);
      expect(result.report).toMatchObject({
        passed: false,
        services: [{ name, passed: false }],
      });
    },
  );

  it('fails when only another section ran, even though it passed', async () => {
    const variables = { NESTVEXA_CLAMD_PORT: String(clamdPort) };
    const other = await check({
      NESTVEXA_SERVICES_REQUIRED: 's3',
      ...variables,
    });
    expect(other.code).toBe(1);
    expect(other.report).toMatchObject({
      passed: false,
      services: [{ name: 'clamd', passed: true }],
    });
    expect(other.stderr).toContain('Required sections did not run: s3');
    // Every listed section must run, not just one of them.
    const both = await check({
      NESTVEXA_SERVICES_REQUIRED: 'clamd, s3',
      ...variables,
    });
    expect(both.code).toBe(1);
    expect(both.stderr).toContain('Required sections did not run: s3');
    // The same run passes when its own section is the required one.
    const own = await check({
      NESTVEXA_SERVICES_REQUIRED: 'clamd',
      ...variables,
    });
    expect(own.code, own.stderr).toBe(0);
    expect(own.report.passed).toBe(true);
  });

  it('is set for the section each workflow job exists for', async () => {
    const workflow = await readFile(
      resolve(import.meta.dirname, '../.github/workflows/services.yml'),
      'utf8',
    );
    const job = (name: string) =>
      workflow.split(new RegExp(`^  ${name}:$`, 'm'))[1]?.split(/^ {2}\S/m)[0];
    expect(job('s3')).toContain('NESTVEXA_SERVICES_REQUIRED: s3');
    expect(job('clamav')).toContain('NESTVEXA_SERVICES_REQUIRED: clamd');
  });
});
