// TOTP for k6 using k6/crypto HMAC-SHA1 (backend mfa.go parameters).
import crypto from "k6/crypto";
import { stepAt, totpForStep } from "./core/totp-core.js";

/** @param {Uint8Array} key @param {Uint8Array} message */
function hmacSha1(key, message) {
  const hex = crypto.hmac(
    "sha1",
    /** @type {ArrayBuffer} */ (key.buffer),
    /** @type {ArrayBuffer} */ (message.buffer),
    "hex",
  );
  const out = new Uint8Array(hex.length / 2);
  for (let index = 0; index < out.length; index += 1) out[index] = parseInt(hex.slice(index * 2, index * 2 + 2), 16);
  return out;
}

/** @param {string} secretBase32 @param {number} step */
export function totpAtStep(secretBase32, step) {
  return totpForStep(hmacSha1, secretBase32, step);
}

/** @param {number} [nowMs] */
export function currentStep(nowMs = Date.now()) {
  return stepAt(nowMs);
}
