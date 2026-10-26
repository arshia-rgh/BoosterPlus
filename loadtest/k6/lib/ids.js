// Identifiers and run-tagged text.
import { randomBytes } from "k6/crypto";
import { CFG } from "./config.js";

/** RFC 4122 version 4 UUID from k6/crypto random bytes. */
export function uuid() {
  const bytes = new Uint8Array(randomBytes(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (value) => value.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/** @param {string} text */
export function runText(text) {
  return `[LT ${CFG.runId}] ${text}`;
}

/** Short random lowercase token for synthetic values (never a credential). */
export function token(length = 10) {
  const alphabet = "abcdefghijklmnopqrstuvwxyz0123456789";
  let out = "";
  for (let index = 0; index < length; index += 1) out += alphabet[Math.floor(Math.random() * alphabet.length)];
  return out;
}
