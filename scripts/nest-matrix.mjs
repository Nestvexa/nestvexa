// Runs the kernel test groups against one NestJS 12.x release (CORE-025,
// UPSTREAM-009). The repository's tracked files are copied to a temporary
// directory, pnpm `overrides` pin every @nestjs/* runtime package to the
// chosen version there, and the copy is installed, built and tested. The
// checkout itself, its lockfile and its node_modules are never modified.
//
//   node scripts/nest-matrix.mjs --nest oldest|newest|<12.x.y> [--keep]
//
// `oldest` is the lowest stable release in the published peer range
// (`@nestjs/common` in packages/core/package.json). `newest` is the highest
// stable 12.x release older than the workspace `minimumReleaseAge`, so the
// install is not refused for being too new. Exits non-zero when the installed
// version differs from the chosen one or any test file fails. Writes
// artifacts/reports/nest-matrix-<version>.json.
import { execFileSync, spawnSync } from 'node:child_process';
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

/** Nest runtime packages the workspace packages and tests resolve. */
export const NEST_PACKAGES = [
  '@nestjs/common',
  '@nestjs/core',
  '@nestjs/platform-express',
  '@nestjs/platform-fastify',
  '@nestjs/platform-ws',
  '@nestjs/testing',
  '@nestjs/websockets',
  '@nestjs/microservices',
];
/**
 * The kernel test groups: core, kernel registries and transports, the
 * umbrella's MVC/Live/view-engine/asset wiring, the Live pipeline, safe
 * actions, uploads and Inertia over real Express and Fastify servers, and
 * host routing behind a proxy. None of them imports an example.
 */
export const CORE_TEST_FILES = [
  'tests/core.test.ts',
  'tests/core-config.test.ts',
  'tests/core-kernel.test.ts',
  'tests/core-extensions.test.ts',
  'tests/core-routes.test.ts',
  'tests/kernel-registry.test.ts',
  'tests/kernel-transports.test.ts',
  'tests/kernel-integration.test.ts',
  'tests/kernel-feature-registration.test.ts',
  'tests/proxy-host-routing.test.ts',
  'tests/integration.test.ts',
  'tests/lifecycle.test.ts',
  'tests/live.test.ts',
  'tests/live-pipeline.test.ts',
  'tests/umbrella-live.test.ts',
  'tests/umbrella-views.test.ts',
  'tests/umbrella-view-engines.test.ts',
  'tests/assets.test.ts',
  'tests/actions-http.test.ts',
  'tests/uploads-http.test.ts',
  'tests/inertia-http.test.ts',
];

const stable = /^(\d+)\.(\d+)\.(\d+)$/;
/** Numeric comparison of stable `x.y.z` versions. */
export function compareVersions(left, right) {
  const a = stable.exec(left);
  const b = stable.exec(right);
  if (!a || !b) throw new Error(`Not a stable version: ${left} / ${right}`);
  for (let index = 1; index <= 3; index++) {
    const difference = Number(a[index]) - Number(b[index]);
    if (difference !== 0) return difference;
  }
  return 0;
}
/** The lowest version a caret range `^M.m.p` admits (the only form the peers use). */
export function caretFloor(range) {
  const match = /^\^(\d+\.\d+\.\d+)$/.exec(range.trim());
  if (!match) throw new Error(`Unsupported peer range ${range}`);
  return match[1];
}
/**
 * Pick the version for `request` (`oldest`, `newest` or an explicit
 * version) from registry data: `versions` (all published versions) and
 * `times` (version → ISO publish time).
 */
export function pickVersion({
  request,
  versions,
  times,
  peerRange,
  now,
  minimumReleaseAgeMinutes,
}) {
  const floor = caretFloor(peerRange);
  const major = Number(floor.split('.')[0]);
  const candidates = versions
    .filter((version) => stable.test(version))
    .filter((version) => Number(version.split('.')[0]) === major)
    .filter((version) => compareVersions(version, floor) >= 0)
    .sort(compareVersions);
  if (candidates.length === 0)
    throw new Error(`No release satisfies ${peerRange}`);
  if (request === 'oldest') return candidates[0];
  if (request === 'newest') {
    const cutoff = now - minimumReleaseAgeMinutes * 60_000;
    const old = candidates.filter((version) => {
      const published = Date.parse(times[version] ?? '');
      return Number.isFinite(published) && published <= cutoff;
    });
    const newest = old.at(-1);
    if (!newest) throw new Error('No release is older than minimumReleaseAge');
    return newest;
  }
  if (!candidates.includes(request))
    throw new Error(
      `${request} is not a published stable release in ${peerRange}`,
    );
  return request;
}
/** The temporary copy's workspace file: packages only, Nest pinned by overrides. */
export function matrixWorkspace(source, version) {
  const lines = source.split(/\r?\n/);
  const packagesStart = lines.findIndex((line) => line.startsWith('packages:'));
  if (packagesStart < 0)
    throw new Error('pnpm-workspace.yaml has no packages list');
  let packagesEnd = packagesStart + 1;
  while (packagesEnd < lines.length && /^\s+-/.test(lines[packagesEnd]))
    packagesEnd++;
  // Examples are left out: the kernel groups never import them, and their
  // own dependencies (TypeORM, GraphQL, Prisma ...) pin Nest companions.
  const kept = [
    ...lines.slice(0, packagesStart),
    'packages:',
    '  - packages/*',
    ...lines.slice(packagesEnd),
  ];
  const overridesAt = kept.findIndex((line) => line.startsWith('overrides:'));
  const pins = NEST_PACKAGES.map((name) => `  '${name}': ${version}`);
  if (overridesAt < 0) return [...kept, 'overrides:', ...pins, ''].join('\n');
  kept.splice(overridesAt + 1, 0, ...pins);
  return kept.join('\n');
}

function run(command, args, cwd) {
  console.log(`$ ${command} ${args.join(' ')}`);
  const result = spawnSync(command, args, {
    cwd,
    stdio: 'inherit',
    shell: process.platform === 'win32',
  });
  return result.status ?? 1;
}
function npmJson(args) {
  return JSON.parse(
    execFileSync('npm', ['view', ...args, '--json'], {
      encoding: 'utf8',
      shell: process.platform === 'win32',
    }),
  );
}

async function main() {
  const args = process.argv.slice(2);
  const request = args[args.indexOf('--nest') + 1];
  if (!args.includes('--nest') || !request)
    throw new Error(
      'Usage: node scripts/nest-matrix.mjs --nest oldest|newest|<version> [--keep]',
    );
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const core = JSON.parse(
    readFileSync(join(root, 'packages/core/package.json'), 'utf8'),
  );
  const workspace = readFileSync(join(root, 'pnpm-workspace.yaml'), 'utf8');
  const age = Number(/^minimumReleaseAge:\s*(\d+)/m.exec(workspace)?.[1] ?? 0);
  const version = pickVersion({
    request,
    versions: npmJson(['@nestjs/core', 'versions']),
    times: npmJson(['@nestjs/core', 'time']),
    peerRange: core.peerDependencies['@nestjs/common'],
    now: Date.now(),
    minimumReleaseAgeMinutes: age,
  });
  console.log(`NestJS matrix: ${request} -> ${version}`);
  const copy = mkdtempSync(join(tmpdir(), `nestvexa-nest-${version}-`));
  const report = {
    request,
    version,
    startedAt: new Date().toISOString(),
    files: [],
    installed: {},
  };
  let failed = false;
  try {
    const tracked = execFileSync('git', ['ls-files', '-z'], {
      cwd: root,
      encoding: 'utf8',
    })
      .split('\0')
      .filter((file) => file && !file.startsWith('examples/'));
    for (const file of tracked) {
      mkdirSync(dirname(join(copy, file)), { recursive: true });
      cpSync(join(root, file), join(copy, file));
    }
    writeFileSync(
      join(copy, 'pnpm-workspace.yaml'),
      matrixWorkspace(workspace, version),
    );
    if (
      run(
        'pnpm',
        ['install', '--no-frozen-lockfile', '--prefer-offline'],
        copy,
      ) !== 0
    )
      throw new Error('pnpm install failed');
    for (const name of NEST_PACKAGES) {
      const manifest = join(
        copy,
        'node_modules',
        ...name.split('/'),
        'package.json',
      );
      try {
        report.installed[name] = JSON.parse(
          readFileSync(manifest, 'utf8'),
        ).version;
      } catch {
        continue;
      }
      if (report.installed[name] !== version)
        throw new Error(
          `${name} resolved to ${report.installed[name]}, expected ${version}`,
        );
    }
    if (
      run(
        'pnpm',
        ['-r', '--sort', '--filter', './packages/**', 'build'],
        copy,
      ) !== 0
    )
      throw new Error('build failed');
    // One file at a time keeps memory bounded and names each failure.
    for (const file of CORE_TEST_FILES) {
      const status = run('pnpm', ['exec', 'vitest', 'run', file], copy);
      report.files.push({ file, passed: status === 0 });
      if (status !== 0) failed = true;
    }
  } catch (error) {
    failed = true;
    report.error = error instanceof Error ? error.message : String(error);
    console.error(report.error);
  } finally {
    report.finishedAt = new Date().toISOString();
    report.passed = !failed;
    mkdirSync(join(root, 'artifacts/reports'), { recursive: true });
    writeFileSync(
      join(root, `artifacts/reports/nest-matrix-${version}.json`),
      `${JSON.stringify(report, null, 2)}\n`,
    );
    if (args.includes('--keep')) console.log(`Kept ${copy}`);
    else rmSync(copy, { recursive: true, force: true });
  }
  console.log(
    `NestJS ${version}: ${failed ? 'FAILED' : 'passed'} (${report.files.filter((entry) => entry.passed).length}/${CORE_TEST_FILES.length} files)`,
  );
  process.exitCode = failed ? 1 : 0;
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
)
  await main();
