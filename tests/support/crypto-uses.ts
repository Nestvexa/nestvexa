import { readdir, readFile } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';

/** Calls whose first argument is the algorithm: listed as `name(algorithm)`. */
const algorithmCalls = [
  'createHash',
  'createHmac',
  'createCipheriv',
  'createDecipheriv',
  'createSign',
  'createVerify',
  'hash',
  'hkdf',
  'hkdfSync',
  'pbkdf2',
  'pbkdf2Sync',
];

/**
 * Cryptographic uses in one source text, as `crypto-inventory.md` lists them:
 * - every name imported from `node:crypto` (with its algorithm where the call
 *   takes one, `dynamic` when the algorithm is not a literal);
 * - `module` for default, namespace, dynamic and `require` access, which would
 *   hide the names used;
 * - `webcrypto.<member>` and `webcrypto` for Web Crypto;
 * - `library` for a third-party cryptography or identifier package;
 * - `Math.random`, so that predictable randomness is reviewed too.
 */
export function cryptoUses(text: string): readonly string[] {
  const uses = new Set<string>();
  const imports =
    /import\s+(type\s+)?([^;'"]*?)\s*from\s*['"](?:node:)?crypto['"]/g;
  for (const [, typeOnly, clause = ''] of text.matchAll(imports)) {
    if (typeOnly !== undefined) continue;
    const [whole = '', named = ''] = clause.split(/[{}]/);
    // A default or namespace import gives access to every name.
    if (whole.trim()) uses.add('module');
    for (const specifier of named.split(',')) {
      const [name = '', , alias] = specifier.trim().split(/\s+/);
      if (!name || name === 'type') continue;
      // A renamed import would hide its calls from the algorithm check.
      if (alias !== undefined || name === 'default' || name === 'webcrypto') {
        uses.add('module');
        continue;
      }
      if (!algorithmCalls.includes(name)) {
        uses.add(name);
        continue;
      }
      const calls = text.matchAll(
        new RegExp(`\\b${name}\\(\\s*(?:'([^']*)'|"([^"]*)")?`, 'g'),
      );
      let called = false;
      for (const [, single, double] of calls) {
        called = true;
        uses.add(`${name}(${single ?? double ?? 'dynamic'})`);
      }
      if (!called) uses.add(name);
    }
  }
  if (
    /(?:\bimport|\brequire|\bgetBuiltinModule)\(\s*['"](?:node:)?crypto['"]/.test(
      text,
    ) ||
    /export\s+[^;'"]*from\s*['"](?:node:)?crypto['"]/.test(text)
  )
    uses.add('module');
  for (const [, member = ''] of text.matchAll(
    /\bcrypto\s*\??\.\s*(subtle|getRandomValues|randomUUID)\b/g,
  ))
    uses.add(`webcrypto.${member}`);
  if (
    /Reflect\.get\(\s*\w+,\s*['"]crypto['"]/.test(text) ||
    /\b(?:globalThis|window|self|view|win)\.crypto\b(?!\s*\??\.)/.test(text) ||
    /\[\s*['"]crypto['"]\s*\]/.test(text)
  )
    uses.add('webcrypto');
  if (
    /from\s*['"](?:argon2|bcrypt(?:js)?|jose|jsonwebtoken|crypto-js|tweetnacl|node-forge|libsodium[\w-]*|uuid|nanoid|@noble\/[\w-]+)['"/]/.test(
      text,
    )
  )
    uses.add('library');
  if (/\bMath\.random\b/.test(text)) uses.add('Math.random');
  return [...uses].sort();
}

async function sources(directory: string): Promise<string[]> {
  const files: string[] = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) files.push(...(await sources(path)));
    else if (/\.(?:[cm]?[jt]sx?|vue|svelte)$/.test(entry.name))
      files.push(path);
  }
  return files;
}

/** `packages/<name>/src/<file>` → its cryptographic uses, for files with any. */
export async function packageCryptoUses(
  workspace: string,
): Promise<ReadonlyMap<string, readonly string[]>> {
  const found = new Map<string, readonly string[]>();
  for (const entry of await readdir(join(workspace, 'packages'), {
    withFileTypes: true,
  })) {
    if (!entry.isDirectory()) continue;
    const root = join(workspace, 'packages', entry.name);
    const children = await readdir(root);
    if (!children.includes('src')) continue;
    for (const file of await sources(join(root, 'src'))) {
      const uses = cryptoUses(await readFile(file, 'utf8'));
      if (uses.length)
        found.set(relative(workspace, file).split(sep).join('/'), uses);
    }
  }
  return new Map([...found].sort(([a], [b]) => (a < b ? -1 : 1)));
}
