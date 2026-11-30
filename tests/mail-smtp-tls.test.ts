/**
 * EXT-029: TLS and SMTP AUTH for `nodemailerTransport`. A real nodemailer
 * transporter talks to in-process `smtp-server` instances on loopback, with a
 * certificate generated for this run. The negative cases prove that no
 * credentials or message reach a server whose certificate isn't trusted, or
 * one that doesn't offer TLS when the transporter requires it.
 */
import 'reflect-metadata';
import type { AddressInfo } from 'node:net';
import nodemailer from 'nodemailer';
import { SMTPServer } from 'smtp-server';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import {
  MailError,
  Mailer,
  nodemailerTransport,
} from '../packages/mail/dist/index.js';
import { selfSignedCertificate } from './support/self-signed.js';

const { key, cert } = selfSignedCertificate();
const user = 'mailer@example.test';
const pass = 'correct-horse-battery';

const logins: { readonly method: string; readonly secure: boolean }[] = [];
const received: { readonly secure: boolean; readonly user: string }[] = [];

type ServerOptions = NonNullable<ConstructorParameters<typeof SMTPServer>[0]>;
function smtp(options: ServerOptions): SMTPServer {
  return new SMTPServer({
    logger: false,
    onAuth(auth, session, callback) {
      logins.push({ method: auth.method, secure: session.secure });
      if (auth.username === user && auth.password === pass)
        callback(null, { user });
      else callback(new Error('Invalid username or password'));
    },
    onData(stream, session, callback) {
      stream.resume();
      stream.on('end', () => {
        received.push({ secure: session.secure, user: String(session.user) });
        callback();
      });
    },
    ...options,
  });
}
/** TLS from the first byte (port 465 style). */
const implicit = smtp({ secure: true, key, cert });
/** Plain connection upgraded with STARTTLS (port 587 style); AUTH needs TLS. */
const startTls = smtp({ key, cert });
/** Offers neither STARTTLS nor AUTH over TLS. */
const plain = smtp({
  disabledCommands: ['STARTTLS'],
  allowInsecureAuth: true,
});
const servers = [implicit, startTls, plain];
const portOf = (server: SMTPServer) =>
  (server.server.address() as AddressInfo).port;

beforeAll(async () => {
  for (const server of servers) {
    // A client that rejects the certificate resets the connection.
    server.on('error', () => undefined);
    await new Promise<void>((done) =>
      server.listen(0, '127.0.0.1', () => done()),
    );
  }
});
afterAll(async () => {
  for (const server of servers)
    await new Promise<void>((done) => server.close(() => done()));
});
afterEach(() => {
  logins.length = 0;
  received.length = 0;
});

interface Connection {
  readonly secure?: boolean;
  readonly requireTLS?: boolean;
  /** Trust the generated certificate. */
  readonly trusted?: boolean;
  readonly password?: string;
}
function mailer(server: SMTPServer, options: Connection): Mailer {
  return new Mailer({
    transport: nodemailerTransport(
      nodemailer.createTransport({
        host: '127.0.0.1',
        port: portOf(server),
        secure: options.secure ?? false,
        requireTLS: options.requireTLS ?? false,
        auth: { user, pass: options.password ?? pass },
        ...(options.trusted === false ? {} : { tls: { ca: cert } }),
      }),
    ),
    from: 'noreply@example.test',
  });
}
const message = { to: 'ada@example.test', subject: 'Hi', text: 'Hello' };
async function failure(target: Mailer): Promise<MailError> {
  const error: unknown = await target.send(message).then(
    () => undefined,
    (reason: unknown) => reason,
  );
  if (!(error instanceof MailError)) throw new Error('Expected a MailError');
  expect(error.code).toBe('TRANSPORT_FAILED');
  // Credentials never reach the error the application sees.
  expect(error.message).not.toContain(pass);
  return error;
}

describe('nodemailerTransport over TLS with SMTP AUTH (EXT-029)', () => {
  it('delivers over implicit TLS with a trusted certificate and valid login', async () => {
    const delivery = await mailer(implicit, { secure: true }).send(message);
    expect(delivery.transport).toBe('nodemailer');
    expect(logins).toEqual([{ method: 'PLAIN', secure: true }]);
    expect(received).toEqual([{ secure: true, user }]);
  });

  it('upgrades with STARTTLS before it authenticates', async () => {
    await mailer(startTls, { requireTLS: true }).send(message);
    expect(logins).toEqual([{ method: 'PLAIN', secure: true }]);
    expect(received).toEqual([{ secure: true, user }]);
  });

  it.each([
    ['implicit TLS', implicit, { secure: true }],
    ['STARTTLS', startTls, { requireTLS: true }],
  ] as const)(
    'refuses an untrusted certificate over %s before sending credentials',
    async (_name, server, options) => {
      const error = await failure(
        mailer(server, { ...options, trusted: false }),
      );
      expect(String(error.cause)).toMatch(/self-signed certificate/i);
      expect(logins).toEqual([]);
      expect(received).toEqual([]);
    },
  );

  it('refuses a server without STARTTLS when TLS is required', async () => {
    await failure(mailer(plain, { requireTLS: true }));
    expect(logins).toEqual([]);
    expect(received).toEqual([]);
  });

  it('reports a wrong password as TRANSPORT_FAILED and delivers nothing', async () => {
    const error = await failure(
      mailer(implicit, { secure: true, password: 'wrong-password' }),
    );
    expect(error.message).not.toContain('wrong-password');
    expect(error.cause).toMatchObject({ code: 'EAUTH', responseCode: 535 });
    expect(logins).toEqual([{ method: 'PLAIN', secure: true }]);
    expect(received).toEqual([]);
  });
});
