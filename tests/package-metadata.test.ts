/**
 * ARCH-020: every published package carries the mandatory manifest metadata
 * of master plan section 3 ("Each publishable package: unique name, version,
 * description, license, authors/maintainers, repository/bugs/homepage,
 * exports, types, files, engines, peerDependencies, peerDependenciesMeta,
 * side effects declaration, build/test/lint scripts, published README ...
 * license inclusion"). Reads the manifests only; `pnpm test:pack` checks the
 * packed tarballs themselves.
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

type Manifest = Record<string, unknown>;
const root = process.cwd();
const repository = 'git+https://github.com/Nestvexa/nestvexa.git';
const site = 'https://github.com/Nestvexa/nestvexa';
const rootManifest = JSON.parse(
  readFileSync(join(root, 'package.json'), 'utf8'),
) as Manifest;
const supportedNode = (rootManifest['engines'] as { node: string }).node;
/**
 * Packages whose `engines.node` still differs from the root range. Each
 * entry is a known gap, not a policy: remove it once the manifest is aligned.
 */
const enginesPending: Readonly<Record<string, string>> = {
  '@nestvexa/client': '>=22',
};

const packages = readdirSync(join(root, 'packages'), { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => {
    const directory = entry.name;
    const manifest = JSON.parse(
      readFileSync(join(root, 'packages', directory, 'package.json'), 'utf8'),
    ) as Manifest;
    return { directory, manifest };
  });

function record(value: unknown): Record<string, unknown> {
  expect(
    typeof value === 'object' && value !== null && !Array.isArray(value),
  ).toBe(true);
  return value as Record<string, unknown>;
}
function text(value: unknown): string {
  expect(typeof value).toBe('string');
  expect(String(value).trim().length).toBeGreaterThan(0);
  return String(value);
}

describe('published package metadata (ARCH-020)', () => {
  it('finds every workspace package and keeps names unique and scoped', () => {
    expect(packages.length).toBeGreaterThanOrEqual(30);
    const names = packages.map(({ manifest }) => manifest['name']);
    expect(new Set(names).size).toBe(names.length);
    for (const name of names)
      expect(String(name)).toMatch(/^(?:nestvexa|@nestvexa\/[a-z0-9-]+)$/);
  });

  describe.each(packages)('packages/$directory', ({ directory, manifest }) => {
    it('declares identity, license, authorship and owner URLs', () => {
      expect(manifest['private']).toBeUndefined();
      expect(text(manifest['version'])).toMatch(
        /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/,
      );
      expect(text(manifest['description']).length).toBeGreaterThan(10);
      expect(manifest['license']).toBe('MIT');
      text(manifest['author']);
      const maintainers = manifest['maintainers'];
      expect(Array.isArray(maintainers)).toBe(true);
      expect((maintainers as unknown[]).length).toBeGreaterThan(0);
      for (const maintainer of maintainers as unknown[])
        text(record(maintainer)['name']);
      expect(record(manifest['repository'])).toEqual({
        type: 'git',
        url: repository,
        directory: `packages/${directory}`,
      });
      expect(manifest['homepage']).toBe(
        `${site}/tree/main/packages/${directory}#readme`,
      );
      expect(record(manifest['bugs'])).toEqual({ url: `${site}/issues` });
      expect(record(manifest['publishConfig'])).toMatchObject({
        access: 'public',
      });
    });

    it('declares ESM entry points, types, side effects and shipped files', () => {
      expect(manifest['type']).toBe('module');
      const files = manifest['files'];
      expect(Array.isArray(files)).toBe(true);
      const list = (files as unknown[]).map(String);
      /** Every export target lies inside a shipped `files` entry. */
      const shipped = (target: unknown) =>
        list.some((entry) => {
          const prefix = entry.replace(/\/?\*.*$/, '');
          return (
            String(target) === `./${entry}` ||
            String(target).startsWith(`./${prefix}/`)
          );
        });
      const exports = record(manifest['exports']);
      const main = record(exports['.']);
      expect(main['types']).toBe('./dist/index.d.ts');
      expect(manifest['types']).toBe(main['types']);
      for (const [subpath, target] of Object.entries(exports)) {
        expect(subpath === '.' || subpath.startsWith('./')).toBe(true);
        if (typeof target === 'string') {
          // Plain file exports (stylesheets) are shipped files too.
          expect(shipped(target), `${subpath} is shipped`).toBe(true);
          continue;
        }
        const conditions = record(target);
        // `types` comes first so TypeScript resolves declarations, not JS.
        expect(Object.keys(conditions)[0]).toBe('types');
        expect(String(conditions['types'])).toMatch(/\.d\.ts$/);
        expect(String(conditions['import'] ?? conditions['default'])).toMatch(
          /\.js$/,
        );
        for (const file of Object.values(conditions))
          expect(shipped(file), `${subpath}: ${String(file)} is shipped`).toBe(
            true,
          );
      }
      const sideEffects = manifest['sideEffects'];
      expect(
        typeof sideEffects === 'boolean' ||
          (Array.isArray(sideEffects) &&
            sideEffects.every((entry) => typeof entry === 'string')),
      ).toBe(true);
      expect(
        list.some((entry) => entry === 'dist' || entry.startsWith('dist/')),
      ).toBe(true);
      expect(list).toContain('README.md');
      expect(list).toContain('LICENSE');
      // Sources, tests and env files never ship.
      for (const entry of list)
        expect(entry).not.toMatch(/^(?:src|tests?)(?:\/|$)|\.env/);
      expect(existsSync(join(root, 'packages', directory, 'README.md'))).toBe(
        true,
      );
      expect(existsSync(join(root, 'packages', directory, 'LICENSE'))).toBe(
        true,
      );
    });

    it('declares engines, peers with their metadata and build/test/lint scripts', () => {
      const engines = record(manifest['engines']);
      expect(engines['node']).toBe(
        enginesPending[String(manifest['name'])] ?? supportedNode,
      );
      const peers = record(manifest['peerDependencies'] ?? {});
      const meta = record(manifest['peerDependenciesMeta'] ?? {});
      for (const [peer, entry] of Object.entries(meta)) {
        // Metadata only describes declared peers, and only `optional` is used.
        expect(Object.keys(peers)).toContain(peer);
        expect(record(entry)).toEqual({ optional: true });
      }
      for (const [peer, range] of Object.entries(peers))
        expect(
          typeof range === 'string' && range.length > 0,
          `${peer} peer range`,
        ).toBe(true);
      const scripts = record(manifest['scripts']);
      for (const script of ['build', 'test', 'lint']) text(scripts[script]);
    });
  });

  it('keeps the root engines range and the pending exceptions honest', () => {
    expect(supportedNode).toBe('^22.13.0 || ^24.0.0');
    for (const [name, range] of Object.entries(enginesPending)) {
      const entry = packages.find(({ manifest }) => manifest['name'] === name);
      // An exception that no longer applies must be removed.
      expect(entry?.manifest['engines']).toEqual({ node: range });
    }
  });
});
