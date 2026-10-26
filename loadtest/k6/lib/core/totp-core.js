// RFC 6238 TOTP matching backend/internal/identity/mfa.go: HMAC-SHA1, 6 digits,
// 30 s period. The HMAC primitive is injected so k6 (k6/crypto) and Node
// (node:crypto) share this implementation and its unit tests.
import { base32Decode } from "./base32.js";

export const TOTP_PERIOD_SECONDS = 30;
export const TOTP_DIGITS = 6;

/**
 * Encode a step counter as an 8-byte big-endian buffer.
 * @param {number} step
 * @returns {Uint8Array}
 */
export function counterBytes(step) {
  const bytes = new Uint8Array(8);
  let value = Math.floor(step);
  for (let index = 7; index >= 0; index -= 1) {
    bytes[index] = value % 256;
    value = Math.floor(value / 256);
  }
  return bytes;
}

/**
 * @param {number} nowMs
 * @returns {number}
 */
export function stepAt(nowMs) {
  return Math.floor(nowMs / 1000 / TOTP_PERIOD_SECONDS);
}

/**
 * Compute the code for an explicit step.
 * @param {(key: Uint8Array, message: Uint8Array) => Uint8Array} hmacSha1
 * @param {string} secretBase32
 * @param {number} step
 * @returns {string}
 */
export function totpForStep(hmacSha1, secretBase32, step) {
  const digest = hmacSha1(base32Decode(secretBase32), counterBytes(step));
  const offset = digest[digest.length - 1] & 0x0f;
  const binary =
    ((digest[offset] & 0x7f) << 24) |
    ((digest[offset + 1] & 0xff) << 16) |
    ((digest[offset + 2] & 0xff) << 8) |
    (digest[offset + 3] & 0xff);
  return String(binary % 10 ** TOTP_DIGITS).padStart(TOTP_DIGITS, "0");
}
