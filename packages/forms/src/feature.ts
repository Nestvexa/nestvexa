import { MemoryDraftStore } from './drafts.js';
import type { DraftStore } from './drafts.js';
import { MemorySubmissionLedger } from './progressive.js';
import type { SubmissionLedger } from './progressive.js';

/** A kernel capability declaration (structural `FeatureCapability`). */
export type FormsFeatureCapability =
  | { readonly supported: true; readonly degraded?: string }
  | { readonly supported: false; readonly reason: string };
/**
 * Structural view of a kernel feature registry such as `NestvexaRegistry`
 * from @nestvexa/core (@nestvexa/forms imports no kernel code).
 */
export interface FormsFeatureRegistry {
  registerFeature(feature: {
    readonly name: string;
    readonly package: string;
    readonly views: readonly string[];
    readonly capabilities: Readonly<Record<string, FormsFeatureCapability>>;
  }): void;
}
/** Schema adapters an application validates with. */
export type FormsAdapterName = 'zod' | 'class-validator' | 'custom';
const adapterNames: readonly FormsAdapterName[] = [
  'zod',
  'class-validator',
  'custom',
];

export interface FormsFeatureOptions {
  /** Feature name in the registry; default `forms`. */
  readonly name?: string;
  /** Schema adapters in use (declared as `adapter.<name>` capabilities). */
  readonly adapters?: readonly FormsAdapterName[];
  /** Views that render forms, listed by the registry (template names). */
  readonly views?: readonly string[];
  /** Whether Live components validate through `@nestvexa/forms/live`. */
  readonly live?: boolean;
  /** The draft store given to `createDraftManager`, when drafts are enabled. */
  readonly drafts?: DraftStore;
  /** The ledger given to `submitForm`, when single-use submission tokens are enabled. */
  readonly submissions?: SubmissionLedger;
}

function processLocal(
  value: object | undefined,
  memory: boolean,
  what: string,
  missing: string,
): FormsFeatureCapability {
  if (value === undefined) return { supported: false, reason: missing };
  return memory
    ? {
        supported: true,
        degraded: `Process-local ${what}: use a shared store for multiple replicas`,
      }
    : { supported: true };
}

/**
 * Declare `@nestvexa/forms` in a kernel registry such as `NestvexaRegistry`
 * (startup only), so diagnostics and devtools list which adapters, drafts,
 * single-use submissions and Live validation the application uses. Forms is
 * a function library without a module of its own, so the host calls this once,
 * for example from a provider factory that injects `NestvexaRegistry`.
 */
export function registerFormsFeature(
  registry: FormsFeatureRegistry,
  options: FormsFeatureOptions = {},
): void {
  if (
    typeof registry !== 'object' ||
    registry === null ||
    typeof Reflect.get(registry, 'registerFeature') !== 'function'
  )
    throw new Error('registerFormsFeature requires registerFeature(feature)');
  const adapters = options.adapters ?? [];
  if (
    !Array.isArray(adapters) ||
    adapters.some((adapter) => !adapterNames.includes(adapter))
  )
    throw new Error('Forms adapters must be zod, class-validator or custom');
  const capabilities: Record<string, FormsFeatureCapability> = {
    'server-validation': { supported: true },
    'no-js-fallback': { supported: true },
    live:
      options.live === true
        ? { supported: true }
        : {
            supported: false,
            reason: 'Live validation (@nestvexa/forms/live) is not in use',
          },
    drafts: processLocal(
      options.drafts,
      options.drafts instanceof MemoryDraftStore,
      'draft store',
      'No draft store configured',
    ),
    'single-use-submissions': processLocal(
      options.submissions,
      options.submissions instanceof MemorySubmissionLedger,
      'submission ledger',
      'No submission ledger configured',
    ),
  };
  for (const adapter of adapterNames)
    capabilities[`adapter.${adapter}`] = adapters.includes(adapter)
      ? { supported: true }
      : { supported: false, reason: `The ${adapter} adapter is not in use` };
  registry.registerFeature({
    name: options.name ?? 'forms',
    package: '@nestvexa/forms',
    views: options.views ?? [],
    capabilities,
  });
}
