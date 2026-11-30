# Security, round 12

Branch `r12-sec12`, from `main` `11ea7e6`, with local `main` `49a277d` merged.
This is internal engineering work and an **internal self-assessment**. It is not
an independent review, and no ASVS level is claimed. `security-review.json` was
not created.

## Resume here

- **`r12-sec12`**: code and docs at `862e1ad`, followed only by this report
  update. It holds the cryptographic inventory and security doc corrections. It
  has **no audit log code** and no package source changes.
- **`r12-sec12-later`** at `2ec753a`: the last commit with the whole audit log
  (commits `67fbb08`, `fd25f71`, `c79bd95`, `8febd66` and `2e4ced7`). `d3ea765`
  removed it from `r12-sec12`. **Do not merge `r12-sec12-later` as it is.**
  Both branches share those commits, so after `r12-sec12` is merged, the
  audit log changes would not come back.
- **Results at `862e1ad` (06:53 to 07:05).** Passed: the package builds,
  `crypto-inventory` (25 of 25), `realtime-hub`, `uploads-http`, `actions-http`,
  `inertia-security`, `live-security`, `live-effects`, `live-stream`,
  `kernel-transports`, `property-realtime-token`, `inertia-http`, `core-kernel`,
  `boundaries`, `api-update` (0 changed), `eslint` and the docs check. These
  regression results say **nothing** about the audit log, which is not in that
  commit.
- **Three steps failed at `862e1ad`:**
  - `test-security-audit` (exit 1): the file is not on this branch.
  - `test-live-store-contract` (exit 1, 0 tests ran):
    `examples/data-cache/dist` was not built.
  - `tsc-tests` (exit 2): 7 TS2307 errors, all for unbuilt `examples/*/dist`.
    Neither this test nor the type check has been rerun with the examples built.
- **Audit log results, before main was merged (later committed as `67fbb08`).**
  The affected packages built. `kernel-transports` and `kernel-integration`
  passed 12 of 12 each. `security-audit` passed 21 of 23. The two failures (one
  per adapter) were a wrong expected code, corrected in `fd25f71` but not rerun.
  They stopped the test before its secrecy check and its failing-sink response
  check. **Nothing yet proves over HTTP that no secret, token, cookie or payload
  reaches an event.**
- `TaskStop` at about 06:18 reported the queued script as stopped, but its child
  process kept running and the script ran at 06:52. That is why these results
  exist.
- **Next command**, after `r12-sec12` is merged, in this worktree:
  `git switch -c r12-sec12-audit main && git revert d3ea765`. Build the affected
  packages through `heavy.sh`, then run
  `pnpm exec vitest run tests/security-audit.test.ts --testTimeout=120000`,
  the regression files, `pnpm api:update` and the test type check with the
  examples built. Merge only if they all pass.

## Security audit log (not on this branch: `r12-sec12-later` only, unverified)

**Written, but not fully tested.** The rest of this section describes
`r12-sec12-later`.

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

- **SEC-002: partly done.** V11 now has a tested inventory and stays Partial.
  **Remaining:** the V16 audit log (see "Resume here"), and the requirement-level
  mapping of the 345 ASVS 5.0.0 requirements and its path-checking script. They
  were not started as deliverables, so no mapping exists on either branch. Only the official
  CSV was downloaded, to the git-ignored `artifacts/` directory (SHA-256
  `6124dba176dc563f66363a11ae0c47f9b86b8a4a84c66a793670bd196ed86cd5`). Its text
  is CC BY-SA 4.0, so a committed mapping should hold only IDs, levels and our
  own notes. The Mermaid diagrams were not rendered. An independent review is an
  **owner action**.
- **SEC-004: not changed in this round.** Round 9 closed the slowloris and
  adapter, islands and Alpine fuzzing gaps. **Remaining:** booting the React,
  Vue and Svelte browser clients against fuzzed payloads, and load evidence
  across replicas.
- **SEC-031: partly done.** The design review no longer lists the closed slowloris and
  fuzzing gaps, and the V11 row in the ASVS traceability page is
  current. **Remaining:** the audit log entries in the threat model (on
  `r12-sec12-later`) and the requirement-level mapping (SEC-002).
- **UPSTREAM-007: no change.** `docs/architecture/upstream-compatibility.md`
  already records the six cheat sheets and ASVS 5.0.0, so those audit notes are
  out of date. **Remaining:** the independent review (owner action).
- **UPSTREAM-018: no change.** **Remaining:** the claimed ASVS level and the
  independent review (owner action).
