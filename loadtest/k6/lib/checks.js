// Check helpers. Check names are static strings: never interpolate values.
import { check } from "k6";

/** @param {import("k6/http").RefinedResponse<any>} res @param {string} label */
export function expectOk(res, label) {
  return check(res, { [label]: (r) => r.status >= 200 && r.status < 300 });
}

/** @param {import("k6/http").RefinedResponse<any>} res @param {number[]} statuses @param {string} label */
export function expectStatus(res, statuses, label) {
  return check(res, { [label]: (r) => statuses.includes(r.status) });
}

/** @param {unknown} value @param {string} label */
export function expectTrue(value, label) {
  return check(null, { [label]: () => Boolean(value) });
}
