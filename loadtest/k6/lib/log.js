// The only module allowed to print. Everything is redacted first.
import { redact } from "./core/redact.js";

export const log = {
  /** @param {string} message @param {unknown} [detail] */
  info(message, detail) {
    console.log(redact(detail === undefined ? message : `${message} ${redact(detail)}`));
  },
  /** @param {string} message @param {unknown} [detail] */
  warn(message, detail) {
    console.warn(redact(detail === undefined ? message : `${message} ${redact(detail)}`));
  },
  /** @param {string} message @param {unknown} [detail] */
  error(message, detail) {
    console.error(redact(detail === undefined ? message : `${message} ${redact(detail)}`));
  },
};
