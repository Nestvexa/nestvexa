---
'@nestvexa/core': minor
'nestvexa': minor
'@nestvexa/live': minor
'@nestvexa/actions': minor
'@nestvexa/uploads': minor
'@nestvexa/inertia': minor
'@nestvexa/realtime': minor
'@nestvexa/realtime-redis': patch
---

Add an opt-in security audit log. `SecurityAuditLog` (kernel registration option
`securityAudit`) turns refused origins, CSRF tokens, identities, permissions,
rate limits, references and uploads into bounded `nestvexa.security-audit/1`
events with keyed pseudonyms and no payloads, tokens or raw identities. Live,
server actions, uploads, Inertia and realtime report through a structural
`securityAudit` option. Responses do not change, and a failing sink never affects
a request. `RedisLiveStore` marks snapshots that belong to another identity for
the audit log only.
