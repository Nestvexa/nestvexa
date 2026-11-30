import { generateKeyPairSync, randomBytes, sign } from 'node:crypto';

/*
 * A throwaway self-signed certificate for loopback TLS tests. Node cannot
 * create X.509 certificates and not every host has `openssl`, so the few DER
 * structures needed are encoded here. It is valid for one hour, for
 * `localhost` and 127.0.0.1, and the private key never leaves the process.
 */

function der(tag: number, ...parts: readonly Buffer[]): Buffer {
  const body = Buffer.concat(parts);
  if (body.length < 0x80)
    return Buffer.concat([Buffer.from([tag, body.length]), body]);
  const size: number[] = [];
  for (let rest = body.length; rest > 0; rest = Math.floor(rest / 256))
    size.unshift(rest % 256);
  return Buffer.concat([Buffer.from([tag, 0x80 | size.length, ...size]), body]);
}
const sequence = (...parts: Buffer[]) => der(0x30, ...parts);
/** An OBJECT IDENTIFIER from its already encoded content. */
const oid = (hex: string) => der(0x06, Buffer.from(hex, 'hex'));
const utcTime = (date: Date) =>
  der(
    0x17,
    Buffer.from(
      date
        .toISOString()
        .replace(/\.\d{3}Z$/, 'Z')
        .replace(/[-:T]/g, '')
        .slice(2),
      'ascii',
    ),
  );
const bitString = (value: Buffer) => der(0x03, Buffer.from([0]), value);
const boolean = () => der(0x01, Buffer.from([0xff]));

export interface SelfSignedCertificate {
  /** PEM private key. */
  readonly key: string;
  /** PEM certificate; also the `ca` a client needs to trust it. */
  readonly cert: string;
}

export function selfSignedCertificate(): SelfSignedCertificate {
  const { privateKey, publicKey } = generateKeyPairSync('ec', {
    namedCurve: 'P-256',
  });
  const now = Date.now();
  const ecdsaWithSha256 = sequence(oid('2a8648ce3d040302'));
  const commonName = sequence(
    der(
      0x31,
      sequence(oid('550403'), der(0x0c, Buffer.from('localhost', 'utf8'))),
    ),
  );
  const basicConstraints = sequence(
    oid('551d13'),
    boolean(),
    der(0x04, sequence(boolean())),
  );
  const subjectAltName = sequence(
    oid('551d11'),
    der(
      0x04,
      sequence(
        der(0x82, Buffer.from('localhost', 'ascii')),
        der(0x87, Buffer.from([127, 0, 0, 1])),
      ),
    ),
  );
  // A positive serial number: the leading byte is 1 to 127.
  const serial = randomBytes(16);
  serial[0] = ((serial[0] ?? 0) & 0x7f) | 0x01;
  const body = sequence(
    der(0xa0, der(0x02, Buffer.from([2]))),
    der(0x02, serial),
    ecdsaWithSha256,
    commonName,
    sequence(
      utcTime(new Date(now - 60_000)),
      utcTime(new Date(now + 3_600_000)),
    ),
    commonName,
    publicKey.export({ format: 'der', type: 'spki' }),
    der(0xa3, sequence(basicConstraints, subjectAltName)),
  );
  const certificate = sequence(
    body,
    ecdsaWithSha256,
    bitString(sign('sha256', body, privateKey)),
  );
  const lines = certificate.toString('base64').match(/.{1,64}/g) ?? [];
  return {
    key: privateKey.export({ format: 'pem', type: 'pkcs8' }).toString(),
    cert: `-----BEGIN CERTIFICATE-----\n${lines.join('\n')}\n-----END CERTIFICATE-----\n`,
  };
}
