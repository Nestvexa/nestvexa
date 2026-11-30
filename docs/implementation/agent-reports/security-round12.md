# Security, round 12

Branch `r12-sec12`, from `main` `11ea7e6`, with local `main` `4de8c35` merged.
This is internal engineering work and an **internal self-assessment**. It is not
an independent review, and no ASVS level is claimed. `security-review.json` was
not created.

## Security audit log (ASVS V16; part of SEC-002 and SEC-031)

**Implemented.**

- `packages/core/src/security-audit.ts` adds `SecurityAuditLog`, which is off
  until the kernel registration sets `securityAudit: { sink, subjectKey?,
maxEventsPerMinute?, maxPending? }`. It emits frozen
  `nestvexa.security-audit/1` events with the time, type, outcome, source,
  closed code, status, registered target, correlation ID, and HMAC-SHA256
  pseudonyms of the identity and tenant.
- Live, server actions, uploads, Inertia and realtime take a structural
  `securityAudit` option and report only their own closed codes. Their helper
  file, `security-audit.ts`, is byte-identical in all five packages. The
  umbrella passes the log to Live; the host passes it to the other packages.
- Event types: `origin`, `csrf`, `authentication`, `authorization`,
  `rate-limit`, `identity-mismatch`, `token`, `upload` and `input`.
- A reference that belongs to another identity is reported as
  `identity-mismatch`, but the response is the same as for an unknown reference.
  Live keeps this fact in a `WeakSet`, so it never appears on the error.
  `RedisLiveStore` uses the same marker. The realtime token error has a
  `foreign` flag that is never sent to the client.
- Codes, sources and request IDs must match strict patterns. Other characters
  in a target are percent-encoded. Each type has its own budget per minute,
  dropped events are summarised, and unfinished asynchronous sink calls are
  limited. A failing sink or hook is contained after the decision is made.

**Not covered (documented in the observability guide).** Sign-ins and successful
access; host guards, pipes and handlers; requests rejected by the HTTP adapter;
malformed upload references rejected by form parsing; refusals in other
packages such as forms, AI and offline; and backend TLS failures. Shared Live
downloads cannot tell a foreign token from an unknown one. Within one event
type, a flood by one client can crowd out other events. A custom hook, unlike
`SecurityAuditLog`, receives the request and raw identity.

**Docs.** The observability guide ("Security audit log"), security guide,
telemetry policy, threat model, seven package READMEs and
`.changeset/security-audit-log.md`.

## Cryptographic inventory (ASVS V11; part of SEC-002)

**Implemented.** `docs/security/crypto-inventory.md` lists 58 source files with
their uses, algorithms, purposes, key sources and sizes, and tests. It also
lists the managed keys, what each must not be used for and how to rotate it, the
format markers and the post-quantum plan. `tests/crypto-inventory.test.ts`
scans `packages/*/src` (scanner: `tests/support/crypto-uses.ts`) and compares
the sources with the table in both directions. It also checks that every named
test exists and allows only approved algorithms. Default, namespace, renamed,
dynamic and `require` access, Web Crypto, third-party libraries and
`Math.random` are all detected.

**Limits found (documented, not fixed).**

- The AI audit subject is an unkeyed hash truncated to 64 bits.
- Algorithms are fixed in code (ASVS 11.2.2).
- Realtime tokens have no version marker.
- The Live child placeholder nonce has 96 bits.
- Nestvexa does not count AES-GCM encryptions per key.
- Key and random value sizes were reviewed by hand. The test does not check
  them.

## Ledger rows

- **SEC-002: partly done.** V11 now has a tested inventory and V16 an opt-in
  audit log. Both chapters stay Partial. **Remaining:** the requirement-level
  mapping of the 345 ASVS 5.0.0 requirements and its path-checking script. They
  were not started as deliverables, so no file on the branch contains
  unverified claims and there is no `r12-sec12-later` branch. Only the official
  CSV was downloaded, to the git-ignored `artifacts/` directory (SHA-256
  `6124dba176dc563f66363a11ae0c47f9b86b8a4a84c66a793670bd196ed86cd5`). Its text
  is CC BY-SA 4.0, so a committed mapping should hold only IDs, levels and our
  own notes. The Mermaid diagrams were not rendered. An independent review is an
  **owner action**.
- **SEC-004: not changed in this round.** Round 9 closed the slowloris and
  adapter, islands and Alpine fuzzing gaps. **Remaining:** booting the React,
  Vue and Svelte browser clients against fuzzed payloads, and load evidence
  across replicas.
- **SEC-031: partly done.** The threat model has the audit log boundary and its
  residual risks. The design review no longer lists the closed slowloris and
  fuzzing gaps, and the V11 and V16 rows in the ASVS traceability page are
  current. **Remaining:** the requirement-level mapping (SEC-002).
- **UPSTREAM-007: no change.** `docs/architecture/upstream-compatibility.md`
  already records the six cheat sheets and ASVS 5.0.0, so those audit notes are
  out of date. **Remaining:** the independent review (owner action).
- **UPSTREAM-018: no change.** **Remaining:** the claimed ASVS level and the
  independent review (owner action).
