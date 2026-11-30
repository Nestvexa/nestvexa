import type { CoreModuleRegistration, NestvexaExtension } from 'nestvexa';
import { extension as nestvexaExampleReleaseInfoExtension } from '@nestvexa/example-release-info';

/**
 * Plugins installed explicitly with `nestvexa add plugin <package>`: reviewed
 * packages imported statically. Nestvexa never loads plugins by name, path or
 * URL at runtime. Each must export a `NestvexaExtension` (`defineExtension`).
 */
export const nestvexaExtensions: NestvexaExtension[] = [
  nestvexaExampleReleaseInfoExtension,
  // nestvexa:extensions
];

/** Kernel registration: the third argument of NestvexaModule.forRoot. */
export const nestvexaKernel: CoreModuleRegistration = {
  extensions: nestvexaExtensions,
};
