# Phase 6 acceptance review

Uploads and files. Last checked: 2026-11-29, at commit `11ea7e6` plus the changes
on `r12-phasesa12`.

This is an **internal acceptance review by the project, not an independent
one**. It is not a security review or a screen-reader test, and it does not say
that any package has been published.

## Verdicts

The first column quotes the specification. "Met" means that the cited test
assertions were read and cover the requirement. It does not mean that those
tests passed on this commit; the evidence section below covers that. For large
test files, the review read the relevant tests, not every test in the file.

| Specification text | Verdict | Implementation | Tests | Documentation | Example | What the evidence shows |
| --- | --- | --- | --- | --- | --- | --- |
| **PHASE-064** 6.1 Implement secure upload handler, temp token lifecycle, quotas, size/type/header validation, cleanup. | Met | [uploads/src/service.ts](../../packages/uploads/src/service.ts)<br>[uploads/src/inspect.ts](../../packages/uploads/src/inspect.ts)<br>[uploads/src/file-types.ts](../../packages/uploads/src/file-types.ts)<br>[uploads/src/filename.ts](../../packages/uploads/src/filename.ts)<br>[uploads/src/module.ts](../../packages/uploads/src/module.ts) | [uploads-http.test.ts](../../tests/uploads-http.test.ts)<br>[multi-tenant-isolation.test.ts](../../tests/multi-tenant-isolation.test.ts) | [guides/uploads.md](../guides/uploads.md)<br>[uploads/README.md](../../packages/uploads/README.md) | [uploads/README.md](../../examples/uploads/README.md) | On both adapters, the tests cover expiry, cleanup, quotas, names, declared types, file contents, CSRF, ownership and one-time use. Tokens are kept in one process (see the gaps below). |
| **PHASE-065** 6.2 Implement progress/cancel, multiple, chunking/resume, safe finalization, downloads, content disposition. | Met | [uploads/src/service.ts](../../packages/uploads/src/service.ts)<br>[uploads/src/download.ts](../../packages/uploads/src/download.ts)<br>[client/src/upload.ts](../../packages/client/src/upload.ts) | [uploads-http.test.ts](../../tests/uploads-http.test.ts)<br>[client-upload.test.ts](../../tests/client-upload.test.ts)<br>[browser/uploads.spec.ts](../../tests/browser/uploads.spec.ts) | [guides/uploads.md](../guides/uploads.md)<br>[reference/nv-upload.md](../reference/nv-upload.md) | [uploads/README.md](../../examples/uploads/README.md) | Tests cover progress, cancel, several files, ordered chunks, resume, one-time finalization, byte ranges and Unicode file names. |
| **PHASE-066** 6.3 Add optional S3-compatible storage adapter, tested against local integration service; direct upload signed URL flow. | Partly met | [uploads/src/s3.ts](../../packages/uploads/src/s3.ts)<br>[uploads/src/service.ts](../../packages/uploads/src/service.ts) | [uploads-s3.test.ts](../../tests/uploads-s3.test.ts)<br>[browser/upload-to-s3.spec.ts](../../tests/browser/upload-to-s3.spec.ts) | [guides/uploads.md](../guides/uploads.md)<br>[guides/production-services.md](../guides/production-services.md) | [upload-to-s3/README.md](../../examples/upload-to-s3/README.md) | Tests cover signed direct uploads, ownership and checks of the stored file, using an in-process S3-compatible test double. **Still open:** CI does not test a real local S3-compatible service. A recorded run of `pnpm test:services` with `NESTVEXA_S3_*` set is needed. |
| **PHASE-067** 6.4 Browser multipart/chunked tests; malicious file/path/mime/token/replay tests. | Met | [uploads/src/service.ts](../../packages/uploads/src/service.ts)<br>[uploads/src/filename.ts](../../packages/uploads/src/filename.ts)<br>[uploads/src/inspect.ts](../../packages/uploads/src/inspect.ts) | [browser/uploads.spec.ts](../../tests/browser/uploads.spec.ts)<br>[browser/upload-to-s3.spec.ts](../../tests/browser/upload-to-s3.spec.ts)<br>[uploads-http.test.ts](../../tests/uploads-http.test.ts)<br>[uploads-s3.test.ts](../../tests/uploads-s3.test.ts) | [guides/uploads.md](../guides/uploads.md) | [uploads/README.md](../../examples/uploads/README.md) | Browser tests cover multipart, chunked and direct uploads. Server tests cover unsafe paths, false types, tokens used by another user, and one-time finalization. |
| **PHASE-068** 6.5 Integrate Live forms, fallback HTML forms, and Inertia adapters later; write storage and deploy docs. | Met | [uploads/src/service.ts](../../packages/uploads/src/service.ts)<br>[uploads/src/module.ts](../../packages/uploads/src/module.ts)<br>[client/src/upload.ts](../../packages/client/src/upload.ts) | [browser/uploads.spec.ts](../../tests/browser/uploads.spec.ts)<br>[browser/inertia-vue.spec.ts](../../tests/browser/inertia-vue.spec.ts)<br>[browser/inertia-forms-uploads.ts](../../tests/browser/inertia-forms-uploads.ts) | [guides/uploads.md](../guides/uploads.md)<br>[deployment/multi-replica-redis.md](../deployment/multi-replica-redis.md) | [uploads/README.md](../../examples/uploads/README.md)<br>[inertia-react/README.md](../../examples/inertia-react/README.md) | Tests cover Live attachments, forms without JavaScript, and the official Inertia form flow, which sends a token rather than the file. The Vue spec runs the shared suite. |
| **PHASE-069** **Exit gate**: secure full upload/download loop tested with local/S3-compatible providers and no required cloud secrets. | Partly met | [uploads/src/service.ts](../../packages/uploads/src/service.ts)<br>[uploads/src/s3.ts](../../packages/uploads/src/s3.ts)<br>[uploads/src/download.ts](../../packages/uploads/src/download.ts) | [uploads-http.test.ts](../../tests/uploads-http.test.ts)<br>[uploads-s3.test.ts](../../tests/uploads-s3.test.ts)<br>[browser/uploads.spec.ts](../../tests/browser/uploads.spec.ts)<br>[browser/upload-to-s3.spec.ts](../../tests/browser/upload-to-s3.spec.ts) | [guides/uploads.md](../guides/uploads.md)<br>[guides/production-services.md](../guides/production-services.md) | [uploads/README.md](../../examples/uploads/README.md)<br>[upload-to-s3/README.md](../../examples/upload-to-s3/README.md) | Upload and download tests cover local storage and the S3 test double. They need no cloud credentials. **Still open:** Upload and download with a real S3-compatible service have not been recorded for this commit (PHASE-066). |

## Remaining gaps

- Pending upload tokens and chunk sessions are kept in process memory. Uploads across replicas need sticky sessions. `r12-redis12` owns the shared stores.
- CI tests S3 uploads only against an in-process test double, because `services.yml` starts Redis only. The test script can use a real S3-compatible server, but CI does not.
- AWS S3 has not been tested. No malware scanner is enabled by default.
- Content checks cannot detect every file that is valid in more than one format. Downloads are served as sandboxed attachments.

## Evidence

This phase is judged against the CI and Services runs for one commit, which the
coordinator names below. That commit must include these changes. Test results
from older checkpoints do not count. A green run does not close the open items
above.

Evidence run: pending (set by the coordinator from a green CI run)
