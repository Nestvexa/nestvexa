export {
  CoreModule,
  type CoreModuleRegistration,
  type NestvexaAsyncOptions,
  type NestvexaOptionsFactory,
} from './core.module.js';
export {
  NestvexaConfigService,
  NESTVEXA_ENVIRONMENT_VARIABLES,
  NESTVEXA_OPTIONS,
  mergeNestvexaOptions,
  nestvexaOptionsFromEnvironment,
  normalizeOptions,
  type NestvexaLiveClient,
  type NestvexaOptions,
  type NormalizedNestvexaOptions,
} from './config.js';
export {
  CollisionSafeRegistry,
  FeatureCapabilityRegistry,
  type FeatureCapability,
} from './registry.js';
export {
  NestvexaRegistry,
  type NestvexaFeature,
  type NestvexaFeatureReport,
  type NestvexaPluginReport,
  type NestvexaRegistryReport,
} from './features.js';
export {
  NESTVEXA_ERROR_CODES,
  NestvexaConfigError,
  NestvexaError,
  type NestvexaConfigIssue,
  type NestvexaErrorCode,
} from './errors.js';
export {
  RequestContextFactory,
  NESTVEXA_REQUEST_CONTEXT_OPTIONS,
  type ContextValue,
  type NestvexaRequestContext,
  type PublicRequestContext,
  type RequestContextContributor,
  type RequestContextOptions,
  type RequestIdentity,
  type RequestPrincipal,
} from './context.js';
export {
  SecurityPolicyRegistry,
  SECURITY_POLICY_KINDS,
  exactOriginPolicy,
  type SecurityPolicies,
  type SecurityPolicyKind,
  type SecurityPolicyReport,
} from './security.js';
export {
  NESTVEXA_SECURITY_AUDIT_OPTIONS,
  SECURITY_AUDIT_SCHEMA,
  SECURITY_EVENT_TYPES,
  SecurityAuditLog,
  type SecurityAuditEvent,
  type SecurityAuditOptions,
  type SecurityAuditReport,
  type SecurityAuditSink,
  type SecurityAuditStats,
  type SecurityEventType,
} from './security-audit.js';
export {
  DiagnosticsRegistry,
  NESTVEXA_DIAGNOSTICS_OPTIONS,
  type DiagnosticAttributes,
  type DiagnosticDefinition,
  type DiagnosticKind,
  type DiagnosticListener,
  type DiagnosticOutcome,
  type DiagnosticRecord,
  type DiagnosticSpan,
  type DiagnosticsOptions,
} from './diagnostics.js';
export {
  DEFAULT_SENSITIVE_KEYS,
  REDACTED,
  createRedactingLogger,
  createRedactor,
  redact,
  type RedactionOptions,
  type Redactor,
} from './redaction.js';
export {
  NestvexaExceptionFilter,
  NESTVEXA_ERROR_LOGGER,
  NESTVEXA_ERROR_REDACTION,
  type NestvexaErrorBody,
} from './exceptions.js';
export {
  NestvexaExtensionHost,
  NESTVEXA_EXTENSIONS,
  defineExtension,
  type NestvexaExtension,
  type NestvexaExtensionContext,
} from './extensions.js';
export {
  RouteName,
  buildPath,
  collectRoutes,
  generateRouteModule,
  moduleControllers,
  routeParams,
  type CollectRoutesOptions,
  type RouteDefinition,
  type RouteParam,
} from './routes.js';
export { NESTVEXA_VERSION, isSemanticVersion } from './version.js';
export {
  NESTVEXA_DEPRECATIONS,
  emitDeprecation,
  type NestvexaDeprecationCode,
} from './deprecation.js';
export {
  PLUGIN_CAPABILITIES,
  PluginRegistry,
  definePlugin,
  parsePluginManifest,
  pluginExtension,
  satisfiesVersion,
  type NestvexaPlugin,
  type NestvexaPluginManifest,
  type PluginCapability,
  type PluginSetupContext,
} from './plugins.js';
export {
  formatEarlyHint,
  sendEarlyHints,
  type EarlyHint,
} from './early-hints.js';
export {
  boundHttpServer,
  normalizeHttpServerBounds,
  type HttpServerBounds,
  type NormalizedHttpServerBounds,
} from './http-bounds.js';
