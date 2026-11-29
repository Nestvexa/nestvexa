/**
 * CORE-025 / UPSTREAM-009: version selection and workspace rewriting of
 * `scripts/nest-matrix.mjs`, which CI runs against the oldest and the newest
 * supported NestJS 12.x release (`.github/workflows/ci.yml`, job `nest-matrix`).
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

interface MatrixModule {
  readonly CORE_TEST_FILES: readonly string[];
  readonly NEST_PACKAGES: readonly string[];
  compareVersions(left: string, right: string): number;
  caretFloor(range: string): string;
  pickVersion(input: {
    request: string;
    versions: readonly string[];
    times: Readonly<Record<string, string>>;
    peerRange: string;
    now: number;
    minimumReleaseAgeMinutes: number;
  }): string;
  matrixWorkspace(source: string, version: string): string;
}
const {
  CORE_TEST_FILES,
  NEST_PACKAGES,
  caretFloor,
  compareVersions,
  matrixWorkspace,
  pickVersion,
} = (await import(
  new URL('../scripts/nest-matrix.mjs', import.meta.url).href
)) as MatrixModule;

const versions = [
  '11.1.6',
  '12.0.0-alpha.7',
  '12.0.0',
  '12.0.4',
  '12.2.0',
  '12.10.0',
  '12.6.3',
  '13.0.0',
];
const times: Record<string, string> = {
  '12.0.0': '2026-08-27T07:03:15.139Z',
  '12.0.4': '2026-09-21T08:05:39.676Z',
  '12.2.0': '2026-10-19T10:48:04.433Z',
  '12.6.3': '2026-11-26T11:07:06.954Z',
  '12.10.0': '2026-11-27T10:00:00.000Z',
  '13.0.0': '2026-11-01T00:00:00.000Z',
};
const base = {
  versions,
  times,
  peerRange: '^12.0.0',
  now: Date.parse('2026-11-27T12:00:00.000Z'),
  minimumReleaseAgeMinutes: 1440,
};

describe('nest-matrix version selection', () => {
  it('compares stable versions numerically and reads caret floors', () => {
    expect(compareVersions('12.10.0', '12.9.9')).toBeGreaterThan(0);
    expect(compareVersions('12.2.0', '12.2.0')).toBe(0);
    expect(() => compareVersions('12.0.0-alpha.1', '12.0.0')).toThrow(
      'Not a stable version',
    );
    expect(caretFloor('^12.0.0')).toBe('12.0.0');
    expect(() => caretFloor('>=12')).toThrow('Unsupported peer range');
  });

  it('picks the lowest stable release of the peer range as oldest', () => {
    expect(pickVersion({ ...base, request: 'oldest' })).toBe('12.0.0');
    expect(
      pickVersion({ ...base, peerRange: '^12.2.0', request: 'oldest' }),
    ).toBe('12.2.0');
  });

  it('picks the newest 12.x release older than minimumReleaseAge', () => {
    // 12.10.0 is two hours old and 13.0.0 is outside the peer range.
    expect(pickVersion({ ...base, request: 'newest' })).toBe('12.6.3');
    expect(
      pickVersion({ ...base, minimumReleaseAgeMinutes: 60, request: 'newest' }),
    ).toBe('12.10.0');
    expect(() =>
      pickVersion({
        ...base,
        now: Date.parse('2026-08-27T08:00:00.000Z'),
        request: 'newest',
      }),
    ).toThrow('minimumReleaseAge');
  });

  it('accepts an explicit published version and refuses others', () => {
    expect(pickVersion({ ...base, request: '12.2.0' })).toBe('12.2.0');
    for (const request of ['12.1.0', '13.0.0', '12.0.0-alpha.7', 'latest'])
      expect(() => pickVersion({ ...base, request })).toThrow(
        'is not a published stable release',
      );
  });
});

describe('nest-matrix temporary workspace', () => {
  it('keeps packages only and pins every Nest runtime package by override', () => {
    const source = readFileSync('pnpm-workspace.yaml', 'utf8');
    const rewritten = matrixWorkspace(source, '12.0.0');
    expect(rewritten).toContain('packages:\n  - packages/*\n');
    expect(rewritten).not.toContain('examples/*');
    for (const name of NEST_PACKAGES)
      expect(rewritten).toContain(`  '${name}': 12.0.0`);
    // The repository's own overrides and settings survive.
    expect(rewritten).toContain('multer: 2.5.0');
    expect(rewritten).toContain('minimumReleaseAge: 1440');
    expect(matrixWorkspace('packages:\n  - packages/*\n', '12.6.3')).toContain(
      "overrides:\n  '@nestjs/common': 12.6.3",
    );
  });

  it('runs kernel test files that exist and never import an example', () => {
    expect(new Set(CORE_TEST_FILES).size).toBe(CORE_TEST_FILES.length);
    for (const file of CORE_TEST_FILES) {
      const text = readFileSync(file, 'utf8');
      expect(text, file).not.toMatch(/from\s+['"][^'"]*examples\//);
    }
  });
});

describe('ci.yml nest-matrix job', () => {
  it('runs the oldest and the newest Nest release on every CI run', () => {
    const workflow = readFileSync('.github/workflows/ci.yml', 'utf8');
    const job = /\n {2}nest-matrix:\n([\s\S]*?)(?=\n {2}[a-z-]+:\n|$)/.exec(
      workflow,
    )?.[1];
    expect(job).toBeDefined();
    expect(job).toContain('nest: [oldest, newest]');
    expect(job).toContain(
      'run: node scripts/nest-matrix.mjs --nest ${{ matrix.nest }}',
    );
    expect(job).not.toMatch(/\n {4}if:/);
  });
});
