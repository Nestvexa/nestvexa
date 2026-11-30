/**
 * Structural security audit hook, satisfied by `SecurityAuditLog` from
 * @nestvexa/core. Feature packages import no kernel code, so this file is
 * byte-identical in @nestvexa/live, actions, uploads, inertia and realtime
 * (tests/security-audit.test.ts checks the copies).
 */
export interface SecurityAuditHookEvent {
  readonly type:
    | 'origin'
    | 'csrf'
    | 'authentication'
    | 'authorization'
    | 'rate-limit'
    | 'identity-mismatch'
    | 'token'
    | 'upload'
    | 'input';
  readonly source: string;
  /** A closed code of the reporting package, never a message or a value. */
  readonly code: string;
  readonly status?: number;
  /** Registered names only (component, action, purpose, page), never request values. */
  readonly target?: string;
  /** Only read for its correlation ID. */
  readonly request?: object;
  readonly requestId?: string;
  /** The raw identity binding: the hook must hash it before storing it. */
  readonly subject?: string;
  /** The raw tenant: the hook must hash it before storing it. */
  readonly tenant?: string;
}
export interface SecurityAuditHook {
  report(event: SecurityAuditHookEvent): unknown;
}

export function isSecurityAuditHook(
  value: unknown,
): value is SecurityAuditHook {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof Reflect.get(value, 'report') === 'function'
  );
}

/**
 * Report a refusal that was already decided. A throwing or rejecting hook is
 * ignored, and nothing is awaited, so the decision and response never change.
 */
export function reportSecurityEvent(
  hook: SecurityAuditHook | undefined,
  event: SecurityAuditHookEvent,
): void {
  if (!hook) return;
  try {
    Promise.resolve(hook.report(event)).then(undefined, () => undefined);
  } catch {
    // Auditing is best effort for the request; the hook counts its failures.
  }
}
