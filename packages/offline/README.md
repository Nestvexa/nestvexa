# @nestvexa/offline

Optional progressive/offline helpers for Nestvexa Live and plain HTML forms:

- **Opt-in local drafts** for forms, namespaced per identity hash, with a TTL,
  no PII by default and explicit clearing on logout.
- **Read-only HTML snapshots** of the last rendered region, shown as an inert,
  labelled copy when a refresh fails because the network is unavailable.
- **A safe reconnect flow**: an interrupted submit keeps the draft and tells
  the user. When the connection returns, only the message changes. Drafts are
  never replayed, re-submitted or retried automatically.
- **An opt-in offline action queue** for operations the server declares
  idempotent: bounded, expiring, identity-scoped entries replayed in order with
  the same request ID, deduplicated server-side. Purchases, payments and
  deletes are never queueable.

Alpha software. The package is **not** part of the `nestvexa` default install
and adds nothing to the 48 KiB core client budget; it is a separate browser
module you serve yourself.

## Installation

Not published yet: install the tarballs produced by
`pnpm build && pnpm test:pack`, or use the workspace package. After
owner-authorized publication: `npm install @nestvexa/offline`,
`pnpm add @nestvexa/offline` or `yarn add @nestvexa/offline`.

- Node `^22.13.0 || ^24.0.0`, ESM only.
- No runtime dependencies and no peer dependencies.
- Entry points:
  - `@nestvexa/offline` — browser module (`dist/index.js`, one self-contained
    file with no imports, safe to import in Node because it touches no browser
    global at evaluation time).
  - `@nestvexa/offline/server` — Node helpers (`draftScope`,
    `clearSiteDataHeader`, the offline allowlist and replay guard).

## Minimal usage

Server (Nest controller rendering an HBS page):

```ts
import { draftScope } from '@nestvexa/offline/server';

// DRAFT_SECRET: ≥32 bytes from your secret store; identity: your session/user binding.
return {
  draftScope: draftScope(process.env['DRAFT_SECRET'] ?? '', identity),
};
```

```hbs
<meta name='nv-draft-scope' content='{{draftScope}}' />
<form
  data-nv-draft='product'
  data-nv-draft-message-restored='{{t "drafts.restored"}}'
  data-nv-draft-message-interrupted='{{t "drafts.interrupted"}}'
  data-nv-draft-message-reconnected='{{t "drafts.reconnected"}}'
  nv:submit='save'
>
  <p data-nv-draft-status role='status'></p>
  <label>Name <input name='name' nv:model='name' data-nv-draft-field /></label>
  <label>Email <input name='email' type='email' /></label>
  <button type='submit'>Save</button>
</form>
<form method='post' action='/logout' data-nv-logout>
  <button>Log out</button>
</form>
<script type='module' src='/assets/offline.js'></script>
```

Serve `node_modules/@nestvexa/offline/dist/index.js` from an explicit route
(for example `/assets/offline.js`) under `script-src 'self'`, then attach it
from your own module:

```ts
import {
  attachOfflineDrafts,
  createDraftStore,
  listenForLogout,
} from '/assets/offline.js';

const scope = document
  .querySelector('meta[name="nv-draft-scope"]')
  ?.getAttribute('content');
if (scope) {
  attachOfflineDrafts(document, { store: createDraftStore({ scope }) });
  listenForLogout();
}
```

Only `name` is stored above: the email field is not marked
`data-nv-draft-field`.

## Markup contract

| Attribute                                | Meaning                                                                                                                                                             |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `data-nv-draft="<id>"` on `<form>`       | Opt the form in. `id` matches `/^[A-Za-z][A-Za-z0-9_-]{0,63}$/`.                                                                                                    |
| `data-nv-draft-field` on a field         | Save this field. Unmarked fields are never stored.                                                                                                                  |
| `data-nv-draft-never`                    | Never store this field, even when marked.                                                                                                                           |
| `data-nv-draft-status` (inside the form) | Receives status text via `textContent`. Give it `role="status"`.                                                                                                    |
| `data-nv-draft-message-<kind>`           | Server-translated text for `restored`, `interrupted`, `reconnected`.                                                                                                |
| `data-nv-draft-state` (set by module)    | `restored`, `interrupted` or `reconnected`; removed on reset.                                                                                                       |
| `data-nv-draft-committed="<token>"`      | Rendered by the server after it accepted the form. A new token clears the draft. Use an epoch-millisecond timestamp so a reload only clears drafts saved before it. |
| `data-nv-logout` on a form or control    | Clears all drafts and snapshots synchronously on submit/click, then lets navigation proceed.                                                                        |

Fields that are **never** stored, even when marked: `password`, `file` and
`hidden` inputs, buttons, disabled fields, and fields whose `autocomplete`
contains `cc-*`, `current-password`, `new-password` or `one-time-code`.

## Public API (browser, `@nestvexa/offline`)

### `createDraftStore(options): DraftStore`

| Option     | Default               | Notes                                                                       |
| ---------- | --------------------- | --------------------------------------------------------------------------- |
| `scope`    | required              | Opaque identity hash, `/^[A-Za-z0-9_-]{16,128}$/` (use `draftScope`).       |
| `storage`  | `window.localStorage` | Any `Storage`. Unavailable or throwing storage degrades to a no-op.         |
| `ttlMs`    | 24 hours              | 1 second to 7 days.                                                         |
| `prefix`   | `nv-draft`            | `/^[a-z][a-z0-9-]{0,31}$/`. Keys are `<prefix>:v1:<scope>:<form>`.          |
| `maxBytes` | 32 KiB                | Per serialized draft; larger drafts are not stored (reported to `onError`). |
| `now`      | `Date.now`            | Clock injection for tests.                                                  |
| `onError`  | none                  | Receives storage failures (`QuotaExceededError`, `SecurityError`, …).       |

`DraftStore` methods: `save(form, fields)`, `load(form)` (returns a frozen
`DraftRecord` or `null`; expired, corrupt, foreign-scope, oversize or
prototype-key records are removed), `clear(form)`, `purge()` (removes expired
drafts and every draft of any other scope under the prefix; returns the
count), `clearAll()` (every draft under the prefix, all scopes). Field values
are `string`, `string[]` (≤256) or `boolean`; at most 128 fields.

### `attachOfflineDrafts(root, options): OfflineController`

`root` is a `Document` or `Element`. Options: `store` (required), `window`,
`debounceMs` (400, 0–10000), `messages` (`restored`, `interrupted`,
`reconnected` fallbacks; the form's `data-nv-draft-message-*` attributes take
precedence). Behaviour:

- Purges expired and foreign-scope drafts on attach.
- Saves marked fields on `input`/`change` (debounced), immediately on submit
  and on `pagehide`. When every marked field is back at its default value the
  draft is removed.
- Restores a draft into a form whose marked fields are all at their defaults
  (initially, on `refresh()`, and for forms inserted later via a
  `MutationObserver`, for example after a Live morph). Restoration writes
  values and dispatches bubbling `input` then `change` events per changed
  field, so a deferred `nv:model` marks them dirty. It never submits, clicks
  or calls a Live action. A non-deferred `nv:model.live` field will
  synchronize its state as for any typing, which is a model update rather
  than an action.
- Reconnect: when a `nestvexa:error` event with code `NETWORK` or `TIMEOUT`
  bubbles from a component containing a draft form whose submit was attempted
  in the last two minutes, the draft is kept and the form becomes
  `interrupted`. The `online` event only switches the message to
  `reconnected`; focus is not moved and nothing is resent. A later
  `nestvexa:updated` from that component resets the state.
- Commit: a new `data-nv-draft-committed` token clears the draft.
- Logout: `data-nv-logout` controls call `announceLogout()`; after any
  `nestvexa:logout` event the controller stops saving for the rest of its
  life.

`refresh()` re-inspects forms; `dispose()` flushes pending saves, then removes
every listener and the observer.

### `markCommitted(form)`

Sets `data-nv-draft-committed` to the current time for forms that do not
receive server markup (for example after a successful `fetch`).

### `clearAllDrafts(storage?, prefix?): number`

Removes every draft under the prefix (default `nv-draft`) for all scopes.

### `announceLogout(options?): number` and `listenForLogout(options?): () => void`

`announceLogout` clears all drafts (local storage, `nv-draft`) and snapshots
(session storage, `nv-snapshot`) in this tab, posts to the
`nestvexa-logout` `BroadcastChannel`, writes and removes a storage signal key
as a fallback for other tabs, and dispatches `nestvexa:logout` on the window.
`listenForLogout` performs the same clearing when another tab announces, at
most once per announcement, and returns an unsubscribe function. Options:
`window`, `storage`, `prefix`, `snapshotStorage`, `snapshotPrefix`,
`queuePrefix` (`nv-queue`, cleared in `storage` for all scopes), `channel`.

### `createSnapshotCache(options): SnapshotCache`

Options: `scope` (required), `storage` (`window.sessionStorage`), `ttlMs`
(1 hour, max 24 hours), `prefix` (`nv-snapshot`), `maxBytes` (256 KiB),
`now`, `onError`.

- `remember(key, element)` stores a sanitized copy of the element's children.
- `restore(key, target, { label? })` replaces `target`'s children with a
  `role="region"` wrapper carrying `data-nv-offline-copy` and `aria-label`, a
  visible banner (`label` plus a `<time datetime>` of the save time) and an
  `inert`, `aria-readonly` body whose controls are disabled. Returns `false`
  for missing, expired, foreign or corrupt records.
- `clear(key?)` removes one snapshot or every snapshot of this scope.

Sanitization (on store **and** again on restore, because storage is not a
trusted channel) removes `script`, `iframe`, `object`, `embed`, `template`,
`link`, `meta`, `style`, `base`, `noscript`; every `on*`, `style` and `srcdoc`
attribute; `javascript:`, `vbscript:` and `data:` URLs; every `data-nv-*`,
`nv:*`, `x-*` and `@*` attribute (so the Live client and Alpine never adopt a
stale snapshot or token); hidden inputs and CSRF-named fields; form `action`,
`formaction` and `autofocus`.

### `loadRegion(target, url, options): Promise<'network' | 'cache' | 'unavailable'>`

Fetches a same-origin absolute path (`/…`, not `//…`, no backslashes or
control characters) with `credentials: 'same-origin'` and `Accept: text/html`.
On success the fragment is inserted after removing scripts, inline handlers
and unsafe URLs (Live markers are kept so a mounted client can adopt them),
then remembered. A rejected fetch (offline, DNS, reset) restores the cached
read-only copy. HTTP errors, non-HTML responses, cross-origin final URLs and
bodies over 1 MiB return `unavailable` and never fall back to a cached copy,
so a 401 after logout cannot reveal stale content. Options: `cache`, `key`,
`fetch`, `label`, `signal` (an aborted signal rethrows).

### `createOfflineQueue(options): OfflineQueue`

An identity-scoped queue of server-allowlisted idempotent operations
(ADR 0026, amendment EXT-014). Nothing is queued unless you create one.

| Option                              | Default                                    | Notes                                                                                                        |
| ----------------------------------- | ------------------------------------------ | ------------------------------------------------------------------------------------------------------------ |
| `scope`                             | required                                   | The same `draftScope` value as drafts.                                                                       |
| `actions`                           | `<meta name="nv-offline-actions">` content | The server allowlist (JSON string or parsed list). Entries without a literal `idempotent: true` are ignored. |
| `storage`                           | `window.localStorage`                      | Keys are `<prefix>:v1:<scope>:<requestId>`.                                                                  |
| `prefix`                            | `nv-queue`                                 | `/^[a-z][a-z0-9-]{0,31}$/`.                                                                                  |
| `ttlMs`                             | 1 hour                                     | 1 second to 24 hours. Expired entries are removed unsent and announced.                                      |
| `maxEntries`                        | 20                                         | 1 to 100 per identity; more throws `QUEUE_FULL`.                                                             |
| `maxBytes`                          | 16 KiB                                     | 256 B to 256 KiB per serialized entry; larger throws `TOO_LARGE`.                                            |
| `csrf`                              | `<meta name="nestvexa-csrf">` content      | Read at every send; the token is never stored.                                                               |
| `csrfHeader`                        | `x-nestvexa-csrf`                          |                                                                                                              |
| `retry`                             | `{ baseMs: 1000, maxMs: 60000 }`           | Exponential backoff for network errors, timeouts and transient statuses.                                     |
| `timeoutMs`                         | 30 seconds                                 | Per attempt; a timeout is retried.                                                                           |
| `autoReplay`                        | `true`                                     | Send pending entries on creation (the `online` event always replays).                                        |
| `fetch`, `now`, `window`, `onError` | platform                                   | Injection points.                                                                                            |

Methods: `canQueue(action)`, `enqueue(action, fields)` (returns the frozen
`QueueEntry`; throws `OfflineQueueError` with code `NOT_ALLOWLISTED`,
`SENSITIVE_FIELD`, `INVALID_FIELDS`, `TOO_LARGE`, `QUEUE_FULL`, `STORAGE` or
`CLOSED`), `list()`, `discard(id)`, `retry(id)`, `replay()`, `clear()`,
`subscribe(listener)` (`change`, `queued`, `sent`, `failed`, `expired`,
`discarded`) and `dispose()`. Field values are strings, string arrays, finite
numbers, booleans or `null`.

Replay sends entries in order, one tab at a time (Web Locks when available),
with `Idempotency-Key: <requestId>`, `X-Nestvexa-Offline-Scope: <scope>`, the
current CSRF header, `credentials: 'same-origin'` and `redirect: 'manual'`.
Network errors, timeouts and 408, 425, 429, 502, 503, 504 or in-progress
conflicts retry with backoff and the same request ID. Any other failure,
including a redirect (for example to a login page), marks the entry `failed`
and halts the queue until the user discards it or tries again.

### `attachOfflineQueue(root, { queue, messages?, labels? }): OfflineController`

- `form[data-nv-queue="<action id>"]` submits are queued instead of sent and
  replayed at once (or when back online). A form is refused, and submits
  natively, when its action is not allowlisted, its `action` attribute is not
  the allowlisted path, a field name is invalid, or a password, file,
  `data-nv-sensitive`, secret-named or `cc-*`/password/one-time-code
  `autocomplete` field has a value. CSRF fields and `data-nv-queue-never`
  fields are dropped. The form gets `data-nv-queue-state="queued"` or
  `"refused"`.
- `[data-nv-queue-status]` receives status text via `textContent` (it gets
  `role="status"` unless it already has a role or `aria-live`) plus
  `data-nv-queue-state` (`idle`, `pending`, `sending`, `failed`) and
  `data-nv-queue-count`. Messages: `pending`, `sending`, `failed`, `sent`,
  `expired`, `refused`, `discarded`, overridable with
  `data-nv-queue-message-<kind>` and `data-nv-queue-message-<kind>-one`;
  `{count}` is replaced.
- `[data-nv-queue-list]` receives one `<li data-nv-queue-entry>` per entry
  with its label, state, a `<time>`, a Discard button and, when failed, a Try
  again button. Labels:
  `data-nv-queue-label-<pending|sending|retrying|failed|discard|retry>`.
  Keyboard focus stays in the list across re-renders.

## Public API (server, `@nestvexa/offline/server`)

- `draftScope(secret, identity): string` — HMAC-SHA256 of
  `nestvexa-draft-scope:v1:<identity>` with a ≥32-byte secret, base64url,
  32 characters. Not reversible and not an authenticator. Rotating the secret
  orphans existing drafts; they expire or are purged on the next attach.
- `clearSiteDataHeader` — `{ name: 'Clear-Site-Data', value: '"storage"' }`
  for logout responses. Defense in depth only: WebKit support is partial, so
  `announceLogout()` / `data-nv-logout` remain the primary mechanism.
- `offlineActionAllowlist(definitions)` — validates `{ id, path, method?,
encoding?, label?, idempotent: true }` definitions (at most 64). Refuses a
  missing or non-literal `idempotent: true`, `DELETE` and safe methods, paths
  with a query, fragment or `//`, duplicates, and ids or paths naming payments,
  purchases, checkout, refunds, transfers or deletion. Returns `actions`,
  `get(id)`, `match(method, path)`, `metaContent` and `metaTag()` (the escaped
  `<meta name="nv-offline-actions">` element).
- `offlineServerAction(descriptor, { prefix?, label? })` — a definition for an
  `@nestvexa/actions` descriptor; throws unless it is declared idempotent.
- `createOfflineReplayGuard({ allowlist, store?, ttlMs? })` — `run(request,
execute)` executes at most once per (identity scope, action, request ID) and
  returns `{ status, body, headers, outcome }` (`executed`, `replayed`,
  `passthrough`, `rejected`); `check(request)` is admission only. Pass
  `scope: draftScope(secret, identity)` of the authenticated identity and the
  parsed body. Codes: `OFFLINE_NOT_ALLOWED` (403, offline header on a route
  that is not allowlisted), `OFFLINE_KEY_REQUIRED` / `OFFLINE_KEY_INVALID`
  (400), `OFFLINE_SCOPE_MISMATCH` (403), `OFFLINE_IN_PROGRESS` (409),
  `OFFLINE_KEY_REUSED` (422, same key with another body), `OFFLINE_CAPACITY`
  (503). Only 2xx outcomes are stored; failures release the key. TTL defaults
  to (and is capped at) 7 days.
- `MemoryOfflineReplayStore({ maxEntries?, now? })` — the default bounded,
  process-local store. Implement `OfflineReplayStore` (`begin` must be atomic)
  to share request IDs across replicas; it only ever sees SHA-256 digests.
- Header names: `offlineKeyHeader`, `offlineScopeHeader`,
  `offlineReplayedHeader`.

## Privacy and security

- Drafts are opt-in per field; nothing is stored by default and sensitive
  inputs are excluded even when marked. Keep PII out of drafts unless your
  privacy policy covers device storage.
- `localStorage` is readable by any script on the origin. A successful XSS can
  read drafts; never mark secrets, tokens or payment data. Keep a strict CSP.
- The namespace is an identity hash, not the identity. A shared device still
  holds drafts until TTL, logout or purge; logout clears all scopes.
- Drafts are never replayed. The **offline action queue** is opt-in and
  limited to what the server allowlists with `idempotent: true` (section 16.2
  of the master plan). Purchases, payments and deletes cannot be allowlisted.
  The browser refuses everything else, and the replay guard refuses an offline
  replay to a route that is not allowlisted and executes each request ID at
  most once per identity.
- Queue entries never contain passwords, tokens, CSRF values, payment data or
  files; the CSRF token is read at send time. Entries are identity-scoped,
  expire (1 hour by default), are bounded in count and size, and are purged
  for other identities and on logout.
- Restored snapshots are inert and carry no Live snapshot, CSRF token or form
  target.

## Accessibility

Status text is written with `textContent` into your `role="status"` element,
so screen readers announce restoration, interruption and reconnection without
moving focus. The snapshot region is labelled and shows its save time as
visible text. Translate every message through the `data-nv-draft-message-*`
attributes. The queue status region works the same way
(`data-nv-queue-message-*`), and every queued entry has labelled Discard and
Try again buttons; focus stays in the list when an entry disappears.

## Performance

Draft saves are debounced (`debounceMs`, default 400) and bounded (32 KiB per
draft); snapshots are capped at 256 KiB and queue entries at 16 KiB, 20 per
identity by default. Drafts and the queue use `localStorage` and snapshots `sessionStorage` by
default; Web Storage writes are synchronous on the main thread, so keep marked
fields small. Nothing here is
benchmarked.

## Compatibility

Evergreen Chromium, Firefox and WebKit (uses `inert`, `MutationObserver`,
`BroadcastChannel` when available, `TextEncoder`, `crypto.getRandomValues`).
The drafts, snapshots and reconnect flow are tested in Chromium; the queue's
offline/online replay also in Firefox and WebKit. The server entry needs Node
`^22.13.0 || ^24.0.0`. ESM only.
Changes follow [the changelog](../../CHANGELOG.md).

## Examples

[offline-progressive](../../examples/offline-progressive/README.md) combines
drafts, snapshots and logout clearing with a Live form; see also the
[offline guide](../../docs/guides/offline.md) and the core advisory indicator
[`nv:offline`](../../docs/reference/nv-offline.md).

## Status and limits

Status: **Partial**. Opt-in drafts, read-only snapshots, the safe reconnect flow, logout clearing and the opt-in allowlisted offline action queue are implemented and tested in real Chromium (the queue's offline/online replay also in Firefox and WebKit).

- [`examples/offline-progressive`](../../examples/offline-progressive/README.md) wires up the offline action queue: the allowlist, the replay guard, the status and the queue list.
- Multi-replica hosts must supply an atomic shared `OfflineReplayStore`; no Redis store ships.
- **No service worker.** Reloading a page while fully offline shows the
  browser's own error page; snapshots only help within an already loaded page.
- Conflict handling is limited to "review and submit again": the server stays
  authoritative and validates the resubmitted form as any other request.
- The commit marker compares a server timestamp to the client clock on first
  sight; large clock skew can keep or clear one draft unexpectedly.
- `BroadcastChannel` and storage events only reach tabs of the same origin
  and browser profile.
- The queue replays only while a page that created it is open; there is no
  background sync. The default replay store is per process.

## Testing

```sh
pnpm --filter @nestvexa/offline test
```

Runs `tests/offline-*.test.ts` ([drafts](../../tests/offline-drafts.test.ts), [snapshots](../../tests/offline-snapshot.test.ts), [server helpers](../../tests/offline-server.test.ts), [queue](../../tests/offline-queue.test.ts), [queue security](../../tests/offline-queue-security.test.ts), [replay guard](../../tests/offline-queue-server.test.ts), [offline/online replay in Chromium, Firefox and WebKit](../../tests/offline-queue-browsers.test.ts)) with the root Vitest config; the browser suites drive real Chromium against a strict-CSP fixture server. The tests import `packages/*/dist`, so run `pnpm --filter @nestvexa/offline... build` first. The example spec `tests/browser/offline-progressive.spec.ts` runs separately with `pnpm test:e2e`.

## Maintainers

Maintained by the Nestvexa project (GitHub organization `Nestvexa`). Review ownership per path is in [CODEOWNERS](../../.github/CODEOWNERS) and roles and the decision process are in [GOVERNANCE.md](../../GOVERNANCE.md). No individual maintainers are named until the owner appoints them. Changes are recorded in the [changelog](../../CHANGELOG.md).
