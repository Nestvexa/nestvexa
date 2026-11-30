# @nestvexa/mail

Optional email and notification bridge for Nestvexa: render subject, HTML and
plain-text templates with the view engine your application already uses, validate
the message, and hand it to the mail integration you already run. It is **not**
part of the default `nestvexa` install and it is **not** a mail provider: it never
opens SMTP connections or holds credentials.

Alpha software; consult the root release blockers before production use. See the
[email and notifications guide](../../docs/guides/mail.md) for a full recipe.

## Install

Not published yet. Build local tarballs with `pnpm build && pnpm test:pack`
(written to `artifacts/packages`) and install the `.tgz` file. After
owner-authorized publication the registry syntax will be:

```sh
npm install @nestvexa/mail
pnpm add @nestvexa/mail
yarn add @nestvexa/mail
```

Peers: `@nestjs/common` 12, `reflect-metadata` 0.2, `rxjs` 7.8. Node 22.13+ or 24,
ESM only (CommonJS `require` is untested). No runtime dependencies, including
no Nestvexa packages: the view engine and the delivery library are supplied by
the host, and the realtime channel takes any object with `publish`.

## Templates

Each mail is three views under `views/emails/` (the directory is configurable):

```text
views/emails/welcome.subject.hbs   Welcome, {{name}}
views/emails/welcome.html.hbs      <h1>Hello {{name}}</h1><p><a href="{{url}}">Confirm</a></p>
views/emails/welcome.text.hbs      Hello {{name}}. Confirm: {{url}}
views/emails/layout.hbs            optional HTML layout, receives {{{body}}}
```

`MailTemplates` renders them through any object with
`render(view, model, options)`: the `HbsEngine` from `nestvexa`/`@nestvexa/engine-hbs`,
or the EJS, Pug and Nunjucks adapters. Rules:

- **HTML** keeps the engine's escaping (`{{name}}` is escaped, `{{{raw}}}` is not).
  The application's page layout is never applied; set `layout: 'emails/layout'`
  for a mail layout.
- **Text and subject** are plain text, so the entities the engine produced
  (`&amp;`, `&lt;`, `&#x27;` ...) are decoded before sending. Text is never
  rendered as HTML by mail clients, so this is not an injection path.
- **Subject** is folded to one line (all whitespace runs, including CR/LF and
  U+2028, become one space), so a model value can never start a new header. A
  remaining control character fails with `INVALID_HEADER`.
- `text: 'derive'` (globally or per render) generates the text part from the HTML
  instead of a `.text` view: links become `label (href)`, list items `- item`,
  head/style/script are dropped. The converter is a single linear scan.
- `locale` is exposed as `locale` and `i18n.locale`, which is where
  `@nestvexa/i18n` helpers read it. Pass the helpers per render:
  `{ locale: 'ar', helpers: i18n.helpers() }`.
- Template names are lowercase path segments (`invoice/paid`); anything else is
  refused with `TEMPLATE_FAILED`.

## Module

```ts
import { Module } from '@nestjs/common';
import { HbsEngine } from 'nestvexa';
import {
  ConsoleMailTransport,
  MailModule,
  nodemailerTransport,
} from '@nestvexa/mail';
import { createTransport } from 'nodemailer';

@Module({
  imports: [
    MailModule.forRootAsync({
      global: true,
      inject: [HbsEngine],
      useFactory: (views: HbsEngine) => ({
        transport:
          process.env['NODE_ENV'] === 'production'
            ? nodemailerTransport(createTransport(process.env['SMTP_URL']))
            : new ConsoleMailTransport(),
        from: { address: 'noreply@example.com', name: 'Example' },
        templates: { renderer: views, layout: 'emails/layout' },
      }),
    }),
  ],
})
export class AppModule {}
```

```ts
@Injectable()
export class SignupService {
  constructor(@Inject(Mailer) private readonly mailer: Mailer) {}
  async welcome(user: { email: string; name: string; locale: string }) {
    await this.mailer.sendTemplate('welcome', {
      to: { address: user.email, name: user.name },
      model: { name: user.name, url: confirmUrl(user) },
      locale: user.locale,
    });
  }
}
```

`Mailer.send(message)` sends an already rendered message. Both return
`{ id, transport, message }`. `onDelivery` receives ids, counts, the template name
and a closed error code only (no addresses or content); a throwing hook is ignored.

## Transports

| Transport                      | Use                                                                                                   |
| ------------------------------ | ----------------------------------------------------------------------------------------------------- |
| `nodemailerTransport(t)`       | A nodemailer `Transporter` you configured (SMTP, SES, ...). Typed structurally, no dependency.        |
| `nestMailerTransport(service)` | `@nestjs-modules/mailer`'s `MailerService` (inject it in `forRootAsync`); Nestvexa renders, it sends. |
| `ConsoleMailTransport`         | Development: logs a summary and the text part through the Nest `Logger` (bcc counted, HTML omitted).  |
| `MemoryMailTransport`          | **Test transport**: keeps messages for assertions (`last()`, `to(address)`, `byId(id)`), bounded.     |
| your own `MailTransport`       | `{ name, send(message): Promise<{ id }> }` for an HTTP API provider.                                  |

`ConsoleMailTransport` and `MemoryMailTransport` deliver nothing; they throw
`UNSAFE_ENVIRONMENT` when constructed with `NODE_ENV=production` unless
`allowProduction: true` is passed, because silently swallowing mail or logging
reset links in production is a defect.

## Timeouts and outages

`sendTimeoutMs` (default 30000) bounds every transport call. A send that times
out fails with `TRANSPORT_FAILED`, and the `onDelivery` event reports
`TRANSPORT_TIMEOUT`. Transports cannot be cancelled, so the message may still
be delivered later: do not retry blindly. A circuit breaker (`circuitBreaker`,
default 5 consecutive failures, then a 10 second cooldown) makes sends fail at
once while the transport is down. The error is still `TRANSPORT_FAILED`, the
event reports `CIRCUIT_OPEN` and the transport is not called. After the
cooldown, one probe send decides whether the circuit closes. `mailer.circuit`
reports the state. See
[timeouts and circuit breakers](../../docs/guides/resilience.md).

## Message validation

`normalizeMailMessage` (run by `Mailer` for every send) enforces:

- addresses: `local@domain.tld`, dot-atom local parts only (no quoted local parts,
  comments, IP literals or `Name <addr>` strings; use `{ address, name }`);
- CR, LF, NUL, other C0 controls, DEL and U+2028/U+2029 are rejected in the
  subject, display names and extra headers (header injection);
- extra header names are tokens; address, subject, date, message id and MIME
  headers are reserved for the typed fields; duplicates are rejected;
- at most 50 recipients (to + cc + bcc), 20 extra headers and 2 MiB of body by
  default (`limits`), checked before the HTML is converted to text;
- display names are quoted and escaped when formatted for providers.

Errors are `MailError` with a closed `code` and a message that names the field,
never its value.

## Notifications

```ts
const notifications = new NotificationBridge<User>([
  mailChannel<User>(mailer, {
    address: (user) => user.email,
    locale: (user) => user.locale,
  }),
  realtimeChannel<User>(realtime, {
    channel: (user) => `user:${user.id}:notifications`,
  }),
]);
await notifications.notify(user, { type: 'invoice.paid', data: { amount } });
```

`mailChannel` renders the template named after the type (`invoice/paid`).
`realtimeChannel` publishes `{ type }` (or your `payload`) through any object with
`publish(channel, data)`, such as `RealtimeService` from `@nestvexa/realtime`;
channel authorization stays in the realtime module. Channels run independently and
report `delivered`, `skipped` or `failed` (with a closed code) per channel, so a
mail outage does not drop the realtime update.

## Security

The package renders and validates; it never opens connections or holds
credentials. Header injection is refused (subject folding, control characters
rejected in headers and display names), addresses are checked strictly, sizes
and recipient counts are bounded, and errors and `onDelivery` events name
fields and codes, never values or addresses (`tests/mail-security.test.ts`).
Test and console transports refuse `NODE_ENV=production` by default. TLS,
authentication and provider credentials belong to the host's transport.

## Performance

Every send is bounded by `sendTimeoutMs` (default 30 s) and a circuit breaker
fails fast while the transport is down. Size limits are checked before the
HTML-to-text conversion, which is a single linear scan. Sending is in the
request unless you call `Mailer.send` from a job; mail throughput is not
benchmarked.

## Compatibility

- Node `^22.13.0 || ^24.0.0`, ESM only (CommonJS `require` is untested).
- Peers `@nestjs/common` ^12 (tested with 12.2.0), `reflect-metadata`, `rxjs`.
- Any renderer with `render(view, model, options)`; the tests use the HBS
  engine. nodemailer 10.3.1 is tested against a real SMTP server
  (`tests/mail-smtp.test.ts`).

## Examples

[auth-passport](../../examples/auth-passport/README.md) (verification and reset
mail through `MailModule`) and [showcase](../../examples/showcase/README.md)
(notifications through `NotificationBridge`, captured by the memory transport
on `/app/outbox`).

## Status and limits

Status: **Shipped (alpha)**. Template rendering, message validation, the
module, all listed transports and the notification bridge work and are tested
(see Testing); there is no stability promise before 1.0.

- No attachments, inline images or calendar parts yet; send those through your
  provider directly (EXT-029).
- Queueing and retries belong to your job system (`JobRunner` in
  `@nestvexa/realtime`, BullMQ, ...): call `Mailer.send` from the job.
- The address check is deliberately stricter than RFC 5322; internationalized
  (non-ASCII) addresses are rejected.
- `nodemailerTransport` is tested with a real nodemailer SMTP transporter
  against an in-process `smtp-server` on loopback (delivery, recipient
  rejection, unreachable server, greeting timeout, header injection:
  `tests/mail-smtp.test.ts`). `nestMailerTransport` is still tested only
  against a structural `sendMail` stand-in, not a real `@nestjs-modules/mailer`
  `MailerService`. TLS and SMTP AUTH are tested in
  `tests/mail-smtp-tls.test.ts`.

## Testing

```sh
pnpm --filter @nestvexa/mail test
```

Runs `tests/mail.test.ts` and `tests/mail-security.test.ts` with the root
Vitest config; the tests import `packages/*/dist` (including the HBS engine
and `@nestvexa/i18n`), so run `pnpm --filter @nestvexa/mail...
--filter @nestvexa/engine-hbs... --filter @nestvexa/i18n... build` first.

`tests/mail.test.ts` renders real HBS templates (escaping, layouts, derived text,
Arabic and English with `@nestvexa/i18n` helpers), wires `MailModule` with
`@nestjs/testing`, and covers the transports and the notification bridge.
`tests/mail-security.test.ts` covers header injection, reserved headers, address
validation, limits and the production refusal of non-delivering transports.
`tests/mail-smtp.test.ts` drives `nodemailerTransport` with a real nodemailer
SMTP transporter against an in-process `smtp-server` (both exact-pinned root
devDependencies, never runtime dependencies) on loopback ports 4246-4248: the
delivered message (envelope, Bcc only in the envelope, headers, text and HTML
parts, Message-ID as the delivery id), a 550 recipient rejection and a refused
connection as `TRANSPORT_FAILED` with the SMTP error as `cause`, a greeting
timeout, and header injection refused before any connection is opened.

## Maintainers

Maintained by the Nestvexa project (GitHub organization `Nestvexa`). Review ownership per path is in [CODEOWNERS](../../.github/CODEOWNERS) and roles and the decision process are in [GOVERNANCE.md](../../GOVERNANCE.md). No individual maintainers are named until the owner appoints them. Changes are recorded in the [changelog](../../CHANGELOG.md).
