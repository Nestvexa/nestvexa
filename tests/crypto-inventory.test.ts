/**
 * Cryptographic discovery (ASVS V11.1): `docs/security/crypto-inventory.md`
 * lists exactly the cryptographic uses of `packages/*\/src`, with algorithms,
 * and the tests it names exist. An unreviewed use fails here, the way the
 * outbound network inventory in `tests/ssrf.test.ts` does.
 */
import { access, readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { cryptoUses, packageCryptoUses } from './support/crypto-uses.js';

const workspace = resolve(import.meta.dirname, '..');

interface Row {
  readonly file: string;
  readonly uses: readonly string[];
  readonly purpose: string;
  readonly notes: string;
  readonly tests: readonly string[];
}
const code = (cell: string) =>
  [...cell.matchAll(/`([^`]+)`/g)].map(([, value = '']) => value);
async function inventory(): Promise<readonly Row[]> {
  const text = await readFile(
    join(workspace, 'docs/security/crypto-inventory.md'),
    'utf8',
  );
  return text
    .split(/\r?\n/)
    .filter((line) => line.startsWith('| `packages/'))
    .map((line) => {
      const [, file = '', uses = '', purpose = '', notes = '', tests = ''] =
        line.split('|').map((cell) => cell.trim());
      return {
        file: code(file)[0] ?? '',
        uses: [...code(uses)].sort(),
        purpose,
        notes,
        tests: code(tests),
      };
    });
}

describe('cryptographic inventory', () => {
  it('lists exactly the cryptographic uses in package sources', async () => {
    const rows = await inventory();
    const listed = new Map(rows.map((row) => [row.file, row.uses]));
    expect(listed.size).toBe(rows.length);
    expect(Object.fromEntries(listed)).toEqual(
      Object.fromEntries(await packageCryptoUses(workspace)),
    );
  }, 120_000);

  it('gives every use a purpose, notes and existing tests', async () => {
    const rows = await inventory();
    expect(rows.length).toBeGreaterThan(40);
    for (const row of rows) {
      expect(row.purpose, row.file).not.toBe('');
      expect(row.notes, row.file).not.toBe('');
      expect(row.tests, row.file).not.toEqual([]);
      for (const test of row.tests) {
        expect(test).toMatch(/^tests\/[\w./-]+\.(?:test|spec)\.ts$/);
        await access(join(workspace, test));
      }
    }
  });

  it('allows only approved algorithms and no hidden or third-party access', async () => {
    const approved = [
      'createHash(sha256)',
      'createHash(sha384)',
      // packages/vite/src/integrity.ts: a closed SHA-256/384/512 list.
      'createHash(dynamic)',
      'createHmac(sha256)',
      'createCipheriv(aes-256-gcm)',
      'createDecipheriv(aes-256-gcm)',
      'randomBytes',
      'randomUUID',
      'timingSafeEqual',
      'webcrypto',
      'webcrypto.getRandomValues',
      'webcrypto.randomUUID',
      'webcrypto.subtle',
      'Math.random',
    ];
    const uses = await packageCryptoUses(workspace);
    for (const [file, names] of uses)
      for (const name of names) expect(approved, file).toContain(name);
    const having = (name: string) =>
      [...uses].flatMap(([file, names]) => (names.includes(name) ? file : []));
    expect(having('createHash(dynamic)')).toEqual([
      'packages/vite/src/integrity.ts',
    ]);
    // Predictable randomness stays limited to browser retry jitter.
    expect(having('Math.random')).toEqual([
      'packages/client/src/index.ts',
      'packages/client/src/realtime.ts',
    ]);
  }, 120_000);
});

describe('cryptographic use scanner', () => {
  it.each([
    [
      `import { createHash } from 'node:crypto';\ncreateHash('md5').update(x);`,
      ['createHash(md5)'],
    ],
    [
      `import {\n  createHash,\n  randomInt,\n} from "crypto";\ncreateHash(\n  'sha1',\n); createHash("sha256"); createHash(name);`,
      [
        'createHash(dynamic)',
        'createHash(sha1)',
        'createHash(sha256)',
        'randomInt',
      ],
    ],
    [
      `import { createCipheriv as seal } from 'node:crypto';\nseal('des');`,
      ['module'],
    ],
    [`import crypto from 'node:crypto';`, ['module']],
    [`import * as nodeCrypto from 'node:crypto';`, ['module']],
    [
      `import crypto, { randomBytes } from 'node:crypto';`,
      ['module', 'randomBytes'],
    ],
    [`const c = await import('node:crypto');`, ['module']],
    [`const c = require("crypto");`, ['module']],
    [`const c = process.getBuiltinModule('node:crypto');`, ['module']],
    [`export { createHash } from 'node:crypto';`, ['module']],
    [`import { webcrypto } from 'node:crypto';`, ['module']],
    [`import { timingSafeEqual } from 'node:crypto';`, ['timingSafeEqual']],
    [`await crypto.subtle.digest('SHA-1', data);`, ['webcrypto.subtle']],
    [`window.crypto?.getRandomValues(bytes);`, ['webcrypto.getRandomValues']],
    [`const { subtle } = globalThis.crypto;`, ['webcrypto']],
    [`Reflect.get(globalThis, 'crypto');`, ['webcrypto']],
    [`globalThis['crypto'].subtle;`, ['webcrypto']],
    [`import { SignJWT } from 'jose';`, ['library']],
    [`import { sha1 } from '@noble/hashes/sha1';`, ['library']],
    [`const id = Math.random().toString(36);`, ['Math.random']],
    [`import type { Hash } from 'node:crypto';`, []],
    [`import { readFile } from 'node:fs/promises';`, []],
  ])('classifies %j', (text, expected) => {
    expect(cryptoUses(text)).toEqual(expected);
  });
});
