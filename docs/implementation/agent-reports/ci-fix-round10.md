# CI fix round 10

Branch `r10-ci`, started from `748681d`, with local main `11ea7e6` merged in
`e8d12a6`. The branch was never pushed: the one `git push` attempt was denied
by the permission system and was not retried. **None of these fixes has run on
Linux CI.** Local runs were on Windows, so a local pass does not prove that a
Linux-only failure is fixed.

CI logs read: runs for `748681d` (43609271879), `dc86835` (46019200449),
`9df0757` (46030885943) and `11ea7e6` (46301230018).

## Cause shown by a test that fails without the fix

| Commit               | Failure                                      | Cause                                                                                                                                   | Evidence                                                                                                                                                                          |
| -------------------- | -------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `44263e6`            | Windows `observability-source` describeError | Product bug: `path.relative()` returns an absolute path across Windows drives, so a frame on another drive was linked as project source | New test fails without the fix; 30/30 with it                                                                                                                                     |
| `b5ac906`, `03886d3` | Windows `property-client-runtime`            | Test oracle bug: it compared the DOM with the generated html, not the html sent. The client was correct                                 | Reproduced with seed -1575300196; 150 runs pass on that seed. Both CI counterexamples are fixed examples                                                                          |
| `1b14b6f`            | WebKit UI kit reflow at 320 px               | Product bug: the upload grid could not shrink below its file input's width                                                              | The 320 px failure passes on Windows WebKit without the fix. A new 200 px test fails without it in WebKit; with it, 9/9 in each of WebKit, Chromium and Firefox                   |
| `21c8f9f`            | Vue and React client-only smoke              | Bug in four examples: the 300 ms deferred request saved a stale session over validation errors and flash messages                       | Request script and new test (3/3 failing in Chromium) reproduce the lost errors; Vue WebKit client-only 10/10 after. The lost React flash message is inferred from the same cause |
| `43ab402`            | `live-crud.spec.ts:116`                      | Product bug: the morph re-created the form, which has no `id`, and the client searched the detached one for invalid fields              | New Chromium regression test fails without the fix; 8/8 with it. See below for the browser runs                                                                                   |

For `43ab402`, the unmodified spec never failed locally on the focus check. A
temporary WebKit spec, since deleted, made clicked buttons take focus and
logged focus changes. Before the fix it failed in some runs and passed in
others. In the one failing run that recorded it, focus was on the component
root and the submitted form was detached. After the fix it passed 5/5, and 4
of those runs recorded the same sequence. The real spec then passed 5/5 in
WebKit and 4/5 in Firefox. The Firefox failure was the 30 s test timeout while
closing the browser context, not the focus check. Host load is possible but
not shown.

## Cause inferred, not reproduced

- `425a157` Inertia scroll helper. Known from the Inertia source: one 100 ms
  debounce serves every scroll event, and the regions are saved only when the
  last event came from a region. CI saw the region stay at 0. That WebKit
  dispatches the document's event last is a hypothesis. The helper now scrolls
  the window and the region in separate steps. WebKit: 15/15 each for Vue,
  Svelte and React. The old helper never completed a local run, so there is no
  before-and-after comparison.
- `5b1c4d2` realtime refresh body. Known: `response.json()` sometimes failed in
  Chromium with "No data found for resource". That Chromium had dropped the
  body is a hypothesis. The test now reads the body through `route.fetch()`;
  its assertions are the same. The whole spec passed 70/70 in Chromium, but the
  original error was never reproduced.

The messages of both commits state these causes as fact. The code comments were
corrected in `e22f4cb`; the messages were not rewritten.

## Showcase specs

`9e45f26` added waits for the locale switch to finish, because `toHaveURL`
already matched before the new document loaded. CI showed the resulting
interrupted navigation. The old version was not rerun locally.

The same commit also applied a filter for WebKit's "due to access control
checks" page error to every sign-in in three specs. That loosened assertions
and was not a root-cause fix. `e22f4cb` removed it: compared with main, only
the waits and their comments remain. The locale 12/12 and islands 6/6 WebKit
passes were recorded with the filter in place, so they say nothing about the
strict specs.

**Open:** the cause of that error is not known. An attempt to reproduce it with
a small standalone page recorded no errors, and later variants of that script
did not finish. No EventSource code was changed. Closing the stream on
`pagehide` and reopening it on a persisted `pageshow` has not been tried.
Expect `showcase.spec.ts` (241, 346, 448, 689), `showcase-islands.spec.ts:76`
and `showcase-locale.spec.ts:241` to keep flaking in WebKit.

## New blocker on main `11ea7e6`

Three foundation jobs (windows-22, ubuntu-22 and ubuntu-24) failed the outbound
call inventory in `tests/ssrf.test.ts`; windows-24 was still running when
checked. The Ubuntu jobs stopped there, so e2e did not run. `fa9d770` adds the
two missing entries after reading each call against the test's rule:

- `packages/core/src/http-bounds.ts` imports the TLS `Server` class only for an
  `instanceof` check on the host's own server. It opens no connection.
- `packages/observability/src/devtools-client.ts` is browser code. It accepts
  only a same-origin path, rejects redirects and never reads the response body.

The exact-match check and its patterns are unchanged. This was a code reading
by the author of the change, not an independent security review.

## Open items

1. The WebKit stream error in the showcase specs (above).
2. Firefox `offline-progressive.spec.ts:76`, seen on `9df0757`: not
   investigated beyond reading code. Untested lead: the draft script and the
   Live client start independently of each other.
3. For the client owner: the morph still re-creates a form that has no `id`.
   `43ab402` fixes only where focus goes, so other state in the old elements can
   still be lost. To reproduce, go from `<form>` to
   `<p id="summary">…</p> <form>`, with whitespace between the two elements. The
   whitespace text node takes the form's position. Without that whitespace the
   form is kept. `/keyless` in `tests/client-nested-forms.test.ts` covers this.
   In `live-crud`, the original form was also found detached.
4. Dependabot commit `99e6861`, not on main when checked, fails the build in
   `examples/distributed-live`: `thread-stream` types need `TransferListItem`.
   Not investigated.

## Checks after merging main

Every result above predates the merge. `pnpm install --frozen-lockfile` exited
0 after it. At the time of writing, these were queued in the machine's limiter
and had **not run**:

- the rebuild of `client`, `observability`, `ui` and the changed examples;
- `ssrf`, `observability-source`, `client-nested-forms`, `client-form-focus`
  and `property-client-runtime`;
- the client-only suites: React (Chromium), Svelte and Vue (WebKit);
- `live-crud` in Firefox and WebKit, and the UI kit tests in WebKit;
- all of `showcase.spec.ts` in WebKit.

`tsc -p tsconfig.tests.json` last passed before `21c8f9f`, `43ab402` and the
merge, and was not rerun. `pnpm size:check` passed its budgets with the
`43ab402` client change, also before the merge.

## Merge notes

- Changesets: patches for `@nestvexa/observability`, `@nestvexa/ui` and
  `@nestvexa/client`.
- This branch changes no `package.json` test groups, root Playwright entries or
  dependencies. The merge from main changed the lockfile.
- The shared `.git/info/exclude` gained a `playwright.local.config.ts` line,
  which applies to every worktree.
- `git stash` was used in this worktree before the overnight rules were read.
  The stash list is shared by all worktrees. Each pop restored this worktree's
  own changes, and the list was empty when last checked.
