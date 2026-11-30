# Extensions round 12 (branch `r12-ext12`)

Only the SMTP TLS and AUTH tests are in the mergeable branch. Everything else
from this round is on the local branch `r12-ext12-later` (`0d3b155`). It is
**not verified**: the build and test run never got a limiter slot.

## In `r12-ext12`

### EXT-029: TLS and SMTP AUTH (partly done)

- `tests/mail-smtp-tls.test.ts` runs a real nodemailer transporter against
  in-process `smtp-server` instances, on ports the OS assigns. It covers:
  - implicit TLS and STARTTLS, each with a valid login;
  - an untrusted certificate over both, refused before any login or message;
  - a server without STARTTLS when TLS is required;
  - a wrong password (`EAUTH`, 535).
- `tests/support/self-signed.ts` creates a one-hour certificate with
  `node:crypto`, so the tests need neither `openssl` nor a new dependency.
- The file is in `test:integration` and `test:security`.
- Result: 6 of 6 passed at `0d3b155`.
- Remaining: `nestMailerTransport` has no passing test with the real
  `MailerService`. That test is written, with `@nestjs-modules/mailer` 4.0.0
  pinned, but it is on the later branch and has not been run.

## On `r12-ext12-later` (not verified)

- **PHASE-066 / PHASE-069:** separate `s3` and `clamav` jobs in `services.yml`.
  **Neither job has ever run.**
  - SeaweedFS 4.55 and ClamAV 1.5.5 are pinned by version and by the digest
    that the registry reports.
  - The service `command` key is official: the
    [GitHub changelog of 2026-04-02](https://github.blog/changelog/2026-04-02-github-actions-early-april-2026-updates/)
    announces it, and the
    [workflow syntax reference](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax#jobsjob_idservicesservice_idcommand)
    (checked 2026-11-29 22:05 GMT) has a section for it. The changelog gives no
    runner version. The docs source limits the section to GitHub.com and
    Enterprise Cloud.
  - Each job lists its section in `NESTVEXA_SERVICES_REQUIRED`, using the same
    code as `r11-showcase11`. The S3 job sets `NESTVEXA_SERVICES_BROWSER: '0'`
    because showcase11's `showcase-s3` section needs a browser.
  - Both jobs build `@nestvexa/realtime-redis` because the script imports it at
    startup, whichever sections run.
  - `tests/services-required.test.ts` **failed twice** here. In the first run,
    the four cases that start the script each timed out at 120 s, and only the
    case that reads the workflow passed. The second run, alone, also exited 1.
    A direct run of the script with no service configured was stopped after
    90 s before it wrote a report. Slow imports are the likely cause, but this
    is not confirmed. The check is unproven until this test passes.
- **EXT-007:** `conflict` state, `onConflict` and a `[data-nv-conflict]` form
  notice, with tests and docs. The actions package built and
  `tests/actions-client-reorder.test.ts` passed with it. The new tests have not
  been run, and `pnpm api:update` is still needed because public types changed.
- **EXT-002:**
  - The offline queue is wired into `examples/offline-progressive`. Its first
    build failed with a type error. The fix has not been built, and the browser
    tests have not been run.
  - `examples/extension-app` uses `examples/extension-release-info`. The real
    `nestvexa add plugin` wrote the wiring. The app has not been built, and its
    test has not been run.
- **EXT-009:** `queryBudget()` is wired into the three ORM examples, with tests
  for the real Prisma and Drizzle clients. Not built or run. It is not known
  whether Prisma's query events keep the request scope. `pnpm size:check`
  already runs the island budgets in CI (round 9).

## Not started

- **REAL-009:** no example page uses `RealtimeNotifications`.
- **EXT-004:** no example connects `LiveTags.listener` to a `Cache`. Round 10
  already added a `@DependsOn` example and its browser test.
