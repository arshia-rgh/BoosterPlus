// The end date of a server's certificate, read from the start of a TLS 1.2
// handshake. Workers offer no other way to see a certificate. Nothing is sent
// after the first message, and nothing here decides whether to trust a server.

const LIMIT = 65_536;

/** A length in `size` bytes, then the bytes. */
const block = (size, bytes) => [
  ...Array.from({ length: size }, (_, index) => (bytes.length >> (8 * (size - 1 - index))) & 255),
  ...bytes,
];
const extension = (type, body) => [0, type, ...block(2, body)];

export function clientHello(host) {
  const extensions = [
    ...extension(0, block(2, [0, ...block(2, [...new TextEncoder().encode(host)])])), // server name
    ...extension(10, block(2, [0, 29, 0, 23, 0, 24])), // x25519, P-256, P-384
    ...extension(11, block(1, [0])), // uncompressed points
    ...extension(13, block(2, [4, 3, 5, 3, 8, 4, 8, 5, 4, 1, 5, 1])), // ECDSA, RSA-PSS and RSA signatures
  ];
  const hello = [
    ...[3, 3], // TLS 1.2: from 1.3 on, the certificate is encrypted
    ...crypto.getRandomValues(new Uint8Array(32)),
    0, // no earlier session
    ...block(2, [0xc0, 0x2b, 0xc0, 0x2f, 0xc0, 0x2c, 0xc0, 0x30, 0xcc, 0xa9, 0xcc, 0xa8]), // ECDHE with AEAD
    ...block(1, [0]), // no compression
    ...block(2, extensions),
  ];
  return Uint8Array.from([22, 3, 1, ...block(2, [1, ...block(3, hello)])]);
}

const number = (bytes, at, size) => bytes.slice(at, at + size).reduce((sum, byte) => sum * 256 + byte, 0);

/** The first certificate in the bytes received so far, or null when more is needed. */
export function leaf(received) {
  const handshake = [];
  for (let at = 0; at + 5 <= received.length; ) {
    const end = at + 5 + number(received, at + 3, 2);
    if (received[at] !== 22) throw new Error("The server refused the handshake");
    if (end > received.length) break;
    handshake.push(...received.slice(at + 5, end));
    at = end;
  }
  for (let at = 0; at + 4 <= handshake.length; ) {
    const end = at + 4 + number(handshake, at + 1, 3);
    if (end > handshake.length) return null;
    // Certificate message: length of the list, length of the first, the first.
    if (handshake[at] === 11) return handshake.slice(at + 10, at + 10 + number(handshake, at + 7, 3));
    at = end;
  }
  return null;
}

function field(bytes, at) {
  let start = at + 2;
  let length = bytes[at + 1];
  if (length & 128) {
    const size = length & 127;
    length = number(bytes, start, size);
    start += size;
  }
  return { tag: bytes[at], start, end: start + length };
}

/** `notAfter` of a DER certificate, in Unix milliseconds. */
export function notAfter(certificate) {
  let part = field(certificate, field(certificate, field(certificate, 0).start).start);
  if (part.tag === 0xa0) part = field(certificate, part.end); // version
  for (let skip = 0; skip < 3; skip++) part = field(certificate, part.end); // serial, algorithm, issuer
  const until = field(certificate, field(certificate, part.start).end);
  let text = String.fromCharCode(...certificate.slice(until.start, until.end));
  if (until.tag === 0x17) text = "20" + text; // UTCTime has two digits for the year
  const [, ...parts] = /^(\d{4})(\d\d)(\d\d)(\d\d)(\d\d)(\d\d)Z$/.exec(text) ?? [];
  if (!parts.length) throw new Error("The certificate has no readable end date");
  const [year, month, ...rest] = parts.map(Number);
  return Date.UTC(year, month - 1, ...rest);
}

export async function certificateEnd(host, via, connect, timeout = 10_000) {
  const socket = connect({ hostname: via, port: 443 });
  let timer;
  const read = async () => {
    const writer = socket.writable.getWriter();
    await writer.write(clientHello(host));
    const received = [];
    for await (const chunk of socket.readable) {
      received.push(...chunk);
      const certificate = leaf(received);
      if (certificate) return notAfter(certificate);
      if (received.length > LIMIT) break;
    }
    throw new Error("The server sent no certificate");
  };
  try {
    return await Promise.race([
      read(),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error("The server did not answer in time")), timeout);
      }),
    ]);
  } finally {
    clearTimeout(timer);
    // Not awaited: closing has no time limit of its own and must not hold up the round.
    Promise.resolve(socket.close()).catch(() => {});
  }
}
