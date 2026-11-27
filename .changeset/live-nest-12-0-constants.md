---
'@nestvexa/live': patch
---

`@nestvexa/live` no longer imports `SSE_OPTIONS_METADATA` by name. The
constant exists from NestJS 12.2.0 only, so the package failed to compile and
to link on 12.0.x and 12.1.x although its `^12.0.0` peer range admits them.
Found by the new oldest-Nest CI leg.
