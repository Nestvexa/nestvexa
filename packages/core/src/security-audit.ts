import { Inject, Injectable, Optional } from '@nestjs/common';
import type { OnApplicationShutdown } from '@nestjs/common';
import { createHmac, randomBytes } from 'node:crypto';
import { RequestContextFactory } from './context.js';
import { NestvexaError } from './errors.js';

/**
 * What a security event is about. The list is closed within a schema version:
 * - `origin`, `csrf`: a cross-site check refused the request;
 * - `authentication`: no valid identity;
 * - `authorization`: a host policy refused the action, page, channel or upload;
 * - `rate-limit`: a request budget, quota or concurrency limit was exhausted;
 * - `identity-mismatch`: a valid reference or token of another identity;
 * - `token`: an unknown, expired, consumed or tampered reference or token;
 * - `upload`: a file was refused (type, content, size, scan, tampering);
 * - `input`: a request only a tampered client sends (locked state, forbidden
 *   keys, unknown actions, oversized or malformed envelopes).
 */
export const SECURITY_EVENT_TYPES = Object.freeze([
  'origin',
  'csrf',
  'authentication',
  'authorization',
  'rate-limit',
  'identity-mismatch',
  'token',
  'upload',
  'input',
] as const);
export type SecurityEventType = (typeof SECURITY_EVENT_TYPES)[number];

export const SECURITY_AUDIT_SCHEMA = 'nestvexa.security-audit/1';

/**
 * One event as the sink receives it. Every string is printable ASCII without
 * quotes, backslashes or line breaks, so an event cannot forge a log line. It
 * never holds payloads, headers, tokens, cookies, file names or raw identities.
 */
export interface SecurityAuditEvent {
  readonly schema: typeof SECURITY_AUDIT_SCHEMA;
  /** ISO 8601, UTC. */
  readonly time: string;
  readonly type: SecurityEventType;
  /** `suppressed` summarises `count` events that were dropped. */
  readonly outcome: 'denied' | 'suppressed';
  /** The reporting feature (`live`, `actions`, `uploads`, `inertia`, `realtime`). */
  readonly source: string;
  /** The feature's closed code (`CSRF_REJECTED`), or `EVENTS_SUPPRESSED`. */
  readonly code: string;
  /** HTTP status of the refusal. */
  readonly status?: number;
  /** A registered name such as `counter.increment`; other characters are percent-encoded. */
  readonly target?: string;
  /** The request's correlation ID (the one error bodies and spans carry). */
  readonly requestId?: string;
  /** Keyed pseudonym (HMAC-SHA256) of the identity; never the identity itself. */
  readonly subject?: string;
  /** Keyed pseudonym (HMAC-SHA256) of the tenant. */
  readonly tenant?: string;
  /** Number of dropped events, on `suppressed` summaries only. */
  readonly count?: number;
}

/**
 * What feature packages report through their structural `securityAudit`
 * option. `request`, `subject` and `tenant` stay inside the kernel: the
 * request only supplies the correlation ID, and the other two are replaced by
 * keyed pseudonyms.
 */
export interface SecurityAuditReport {
  readonly type: SecurityEventType;
  readonly source: string;
  readonly code: string;
  readonly status?: number;
  readonly target?: string;
  readonly request?: object;
  /** Correlation ID chosen by the feature; preferred over the request's. */
  readonly requestId?: string;
  readonly subject?: string;
  readonly tenant?: string;
}

/** Host callback that stores an event, for example as one JSON line. */
export type SecurityAuditSink = (
  event: SecurityAuditEvent,
) => void | PromiseLike<void>;

export interface SecurityAuditOptions {
  /** Receives every event. A throwing or rejecting sink never affects a request. */
  readonly sink: SecurityAuditSink;
  /**
   * Secret (at least 32 bytes) for subject and tenant pseudonyms. Share it
   * between replicas to correlate them. Default: a random key per process,
   * so pseudonyms change with every restart and differ between replicas.
   */
  readonly subjectKey?: string;
  /**
   * Events per type and minute handed to the sink (default 600, 1–100000).
   * Each type has its own budget, so a flood of one type cannot hide another.
   * Dropped events are summarised when the minute ends.
   */
  readonly maxEventsPerMinute?: number;
  /** Unfinished asynchronous sink calls allowed at once (default 1000, 1–100000). */
  readonly maxPending?: number;
}
/** Counters for health checks: alert when `failed` or `suppressed` grows. */
export interface SecurityAuditStats {
  readonly emitted: number;
  /** Dropped by the rate bound or because too many sink calls were unfinished. */
  readonly suppressed: number;
  /** Sink calls that threw or rejected, and malformed reports. */
  readonly failed: number;
}
export const NESTVEXA_SECURITY_AUDIT_OPTIONS = Symbol(
  'NESTVEXA_SECURITY_AUDIT_OPTIONS',
);

const windowMs = 60_000;
const sourcePattern = /^[a-z][a-z0-9._-]{0,63}$/;
const codePattern = /^[A-Z][A-Z0-9_]{0,63}$/;
const requestIdPattern = /^[A-Za-z0-9._:-]{8,128}$/;
const maxTarget = 256;
const optionNames = ['sink', 'subjectKey', 'maxEventsPerMinute', 'maxPending'];

function invalid(message: string): never {
  throw new NestvexaError('INVALID_CONFIGURATION', message);
}
function bounded(value: unknown, fallback: number, name: string): number {
  if (value === undefined) return fallback;
  if (
    typeof value !== 'number' ||
    !Number.isSafeInteger(value) ||
    value < 1 ||
    value > 100_000
  )
    invalid(`Security audit ${name} must be an integer from 1 to 100000`);
  return value;
}
/**
 * Percent-encode (UTF-8) everything except `A-Z a-z 0-9 . _ : / $ @ -`, so
 * control characters, quotes, markup and bidirectional text cannot reach a
 * log. `%` is encoded too, which keeps the result unambiguous.
 */
function encodeTarget(value: string): string {
  let encoded = '';
  for (const character of value.slice(0, maxTarget)) {
    const part = /^[A-Za-z0-9._:/$@-]$/.test(character)
      ? character
      : [...Buffer.from(character, 'utf8')]
          .map((byte) => `%${byte.toString(16).toUpperCase().padStart(2, '0')}`)
          .join('');
    if (encoded.length + part.length > maxTarget) break;
    encoded += part;
  }
  return encoded;
}
function isPromiseLike(value: unknown): value is PromiseLike<unknown> {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof Reflect.get(value, 'then') === 'function'
  );
}

/**
 * Opt-in security event log. Feature packages report refusals through their
 * structural `securityAudit` option (the `nestvexa` umbrella wires Live); this
 * service turns each report into a `SecurityAuditEvent` and hands it to the
 * host's sink. Without `securityAudit` options every report is a no-op.
 *
 * `report()` runs after the security decision, returns nothing and never
 * throws, so neither it nor the sink can change a decision or a response.
 * Synchronous sink work still delays the response: buffer slow writes.
 */
@Injectable()
export class SecurityAuditLog implements OnApplicationShutdown {
  readonly #sink: SecurityAuditSink | undefined;
  readonly #key: Buffer;
  readonly #maxEvents: number;
  readonly #maxPending: number;
  readonly #counts = new Map<SecurityEventType, number>();
  readonly #dropped = new Map<SecurityEventType, number>();
  #timer: ReturnType<typeof setTimeout> | undefined;
  #windowEnd = 0;
  #pending = 0;
  #emitted = 0;
  #suppressed = 0;
  #failed = 0;
  constructor(
    @Optional()
    @Inject(NESTVEXA_SECURITY_AUDIT_OPTIONS)
    options: SecurityAuditOptions | null = null,
    @Optional()
    @Inject(RequestContextFactory)
    private readonly context: Pick<
      RequestContextFactory,
      'correlationId'
    > | null = null,
  ) {
    if (options !== null) {
      if (typeof options !== 'object' || typeof options.sink !== 'function')
        invalid('Security audit needs a sink function');
      for (const key of Reflect.ownKeys(options))
        if (typeof key !== 'string' || !optionNames.includes(key))
          invalid(`Unknown security audit option ${String(key)}`);
      if (
        options.subjectKey !== undefined &&
        (typeof options.subjectKey !== 'string' ||
          Buffer.byteLength(options.subjectKey) < 32)
      )
        invalid('Security audit subjectKey must have at least 32 bytes');
    }
    this.#sink = options?.sink;
    this.#key =
      options?.subjectKey === undefined
        ? randomBytes(32)
        : Buffer.from(options.subjectKey, 'utf8');
    this.#maxEvents = bounded(
      options?.maxEventsPerMinute,
      600,
      'maxEventsPerMinute',
    );
    this.#maxPending = bounded(options?.maxPending, 1000, 'maxPending');
  }

  /** Whether the host configured a sink. */
  get enabled(): boolean {
    return this.#sink !== undefined;
  }
  get stats(): SecurityAuditStats {
    return Object.freeze({
      emitted: this.#emitted,
      suppressed: this.#suppressed,
      failed: this.#failed,
    });
  }

  /** Record one refusal. Never throws and never returns a promise. */
  report(report: SecurityAuditReport): void {
    if (!this.#sink) return;
    try {
      const type = SECURITY_EVENT_TYPES.find((entry) => entry === report.type);
      if (type === undefined) {
        this.#failed++;
        return;
      }
      if (this.#admit(type)) this.#emit(this.#event(type, report));
    } catch {
      this.#failed++;
    }
  }

  /** Emit pending suppression summaries now and start a new window. */
  flush(): void {
    clearTimeout(this.#timer);
    this.#timer = undefined;
    this.#windowEnd = 0;
    this.#counts.clear();
    const dropped = [...this.#dropped];
    this.#dropped.clear();
    for (const [type, count] of dropped)
      this.#emit(
        Object.freeze({
          schema: SECURITY_AUDIT_SCHEMA,
          time: new Date().toISOString(),
          type,
          outcome: 'suppressed',
          source: 'audit',
          code: 'EVENTS_SUPPRESSED',
          count,
        }),
      );
  }
  onApplicationShutdown(): void {
    this.flush();
  }

  /** Per-type budget for the current minute; a dropped event is only counted. */
  #admit(type: SecurityEventType): boolean {
    const now = performance.now();
    if (now >= this.#windowEnd) {
      this.flush();
      this.#windowEnd = now + windowMs;
      this.#timer = setTimeout(() => this.flush(), windowMs);
      this.#timer.unref();
    }
    const count = this.#counts.get(type) ?? 0;
    if (count >= this.#maxEvents || this.#pending >= this.#maxPending) {
      this.#suppressed++;
      this.#dropped.set(type, (this.#dropped.get(type) ?? 0) + 1);
      return false;
    }
    this.#counts.set(type, count + 1);
    return true;
  }

  #event(
    type: SecurityEventType,
    report: SecurityAuditReport,
  ): SecurityAuditEvent {
    const { source, code, status, target, subject, tenant } = report;
    const requestId = this.#requestId(report);
    return Object.freeze({
      schema: SECURITY_AUDIT_SCHEMA,
      time: new Date().toISOString(),
      type,
      outcome: 'denied',
      source:
        typeof source === 'string' && sourcePattern.test(source)
          ? source
          : 'unknown',
      code:
        typeof code === 'string' && codePattern.test(code) ? code : 'UNKNOWN',
      ...(typeof status === 'number' &&
      Number.isSafeInteger(status) &&
      status >= 400 &&
      status <= 599
        ? { status }
        : {}),
      ...(typeof target === 'string' && target
        ? { target: encodeTarget(target) }
        : {}),
      ...(requestId === undefined ? {} : { requestId }),
      ...(typeof subject === 'string' && subject
        ? { subject: this.#pseudonym('subject', subject) }
        : {}),
      ...(typeof tenant === 'string' && tenant
        ? { tenant: this.#pseudonym('tenant', tenant) }
        : {}),
    });
  }
  #requestId(report: SecurityAuditReport): string | undefined {
    const { request } = report;
    let id: unknown = report.requestId;
    if (id === undefined && typeof request === 'object' && request !== null)
      try {
        id = this.context?.correlationId(request);
      } catch {
        // A failing correlation hook must not lose the security event.
        id = undefined;
      }
    return typeof id === 'string' && requestIdPattern.test(id) ? id : undefined;
  }
  /** Keyed, so low-entropy identifiers cannot be recovered by hashing guesses. */
  #pseudonym(kind: 'subject' | 'tenant', value: string): string {
    return createHmac('sha256', this.#key)
      .update(JSON.stringify(['nestvexa-security-audit/1', kind, value]))
      .digest('base64url')
      .slice(0, 22);
  }

  #emit(event: SecurityAuditEvent): void {
    try {
      const result: unknown = this.#sink?.(event);
      if (!isPromiseLike(result)) {
        this.#emitted++;
        return;
      }
      this.#pending++;
      // Promise.resolve adopts any thenable and settles at most once.
      Promise.resolve(result).then(
        () => {
          this.#pending--;
          this.#emitted++;
        },
        () => {
          this.#pending--;
          this.#failed++;
        },
      );
    } catch {
      this.#failed++;
    }
  }
}
