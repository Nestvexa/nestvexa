import { defineExtension } from 'nestvexa';
import type { NestvexaExtension } from 'nestvexa';

/*
 * A complete Nestvexa extension package. It uses only the public `nestvexa`
 * API, and its package.json has the `nestvexa` manifest that
 * `nestvexa add plugin` checks before it wires the package in.
 */

const releasePattern = /^[A-Za-z0-9._-]{1,64}$/;

/** `RELEASE` from the deployment, or `development` when it is unset. */
function currentRelease(): string {
  const release = process.env['RELEASE'] ?? 'development';
  if (!releasePattern.test(release))
    throw new TypeError(
      'RELEASE must be 1-64 letters, digits, dots, underscores or hyphens',
    );
  return release;
}

/**
 * Adds `release` to each request context, under
 * `context.extensions['release-info']`. An invalid `RELEASE` stops startup.
 */
export const extension: NestvexaExtension = defineExtension({
  name: 'release-info',
  version: '1.0.0',
  nestvexa: '^0.1.0-alpha.0',
  capabilities: { 'release-info': { supported: true } },
  register(context) {
    context.diagnostics.event('release-info.registered', {
      release: currentRelease(),
    });
  },
  contributeContext: () => ({ release: currentRelease() }),
});
