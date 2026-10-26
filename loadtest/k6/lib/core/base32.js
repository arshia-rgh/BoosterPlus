// RFC 4648 base32 decoding without padding requirements. Pure JS so the same
// module runs in k6 (Sobek) and in `node --test`.
const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

/**
 * Decode an RFC 4648 base32 string into bytes.
 * @param {string} input
 * @returns {Uint8Array}
 */
export function base32Decode(input) {
  const clean = String(input).toUpperCase().replace(/=+$/u, "").replace(/\s+/gu, "");
  if (!/^[A-Z2-7]*$/u.test(clean)) {
    throw new Error("invalid base32 secret");
  }
  const out = new Uint8Array(Math.floor((clean.length * 5) / 8));
  let buffer = 0;
  let bits = 0;
  let index = 0;
  for (const char of clean) {
    buffer = (buffer << 5) | ALPHABET.indexOf(char);
    bits += 5;
    if (bits >= 8) {
      bits -= 8;
      out[index] = (buffer >>> bits) & 0xff;
      index += 1;
    }
  }
  return out;
}
