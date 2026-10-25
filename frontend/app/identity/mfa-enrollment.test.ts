import fixtures from "../../tests/fixtures/mfa/enrollment.json";
import { expect, it } from "vitest";
import { parseMFAEnrollment, authenticatorIssuer } from "./mfa-enrollment";

// Public, synthetic fixture: never a real enrollment key.
const secret = "JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP";
function payload(account = "staff@example.test") {
  return {
    secret,
    qr_code: fixtures.customer.qr_code,
    url: `otpauth://totp/${encodeURIComponent(`PLAYORA Customer:${account}`)}?algorithm=SHA1&digits=6&issuer=PLAYORA%20Customer&period=30&secret=${secret}`,
  };
}

it("preserves the complete issuer/account URI without making a navigation target", () => {
  const input = payload("staff+security@example.test");
  expect(parseMFAEnrollment(input, "staff+security@example.test")).toEqual({
    ...input,
    issuer: "PLAYORA Customer",
    account: "staff+security@example.test",
  });
});

it.each([
  ["HTTPS URL", (url: string) => url.replace("otpauth:", "https:")],
  ["HOTP", (url: string) => url.replace("//totp/", "//hotp/")],
  [
    "foreign issuer",
    (url: string) => url.replace("issuer=PLAYORA", "issuer=OTHER"),
  ],
  ["foreign account", (url: string) => url.replace("staff", "other")],
  ["mismatched secret", (url: string) => url.replace(secret, "A".repeat(32))],
  ["duplicate secret", (url: string) => `${url}&secret=${secret}`],
  ["extra query", (url: string) => `${url}&redirect=https://example.test`],
  ["fragment", (url: string) => `${url}#fragment`],
  ["credentials", (url: string) => url.replace("//totp/", "//user:pass@totp/")],
  ["wrong digit count", (url: string) => url.replace("digits=6", "digits=8")],
  ["wrong algorithm", (url: string) => url.replace("SHA1", "SHA512")],
  ["wrong period", (url: string) => url.replace("period=30", "period=60")],
  ["malformed escape", (url: string) => url.replace("PLAYORA", "%ZZ")],
  ["oversize URI", (url: string) => url + "x".repeat(1536)],
])("rejects %s without echoing private material", (_name, change) => {
  const input = payload();
  expect(() =>
    parseMFAEnrollment(
      { ...input, url: change(input.url) },
      "staff@example.test",
    ),
  ).toThrow("Invalid authenticator setup response");
});

it("rejects malformed or empty secrets without exposing private material", () => {
  for (const invalid of ["", "not-base32", "A".repeat(129)])
    expect(() =>
      parseMFAEnrollment(
        { ...payload(), secret: invalid },
        "staff@example.test",
      ),
    ).toThrow("Invalid authenticator setup response");
});

it.each([
  "https://example.test/qr.png",
  "data:image/svg+xml;base64,PHN2Zz4=",
  "data:image/png;base64,AAAA",
  "data:image/png;base64,iVBORw0KGgo!",
  "x".repeat(131073),
])("rejects an invalid backend image", (qr_code) => {
  expect(() =>
    parseMFAEnrollment({ ...payload(), qr_code }, "staff@example.test"),
  ).toThrow("Invalid authenticator setup response");
});

it.each(["customer", "admin", "booster"] as const)(
  "binds the %s issuer to the exact authenticated workspace",
  (portal) => {
    const issuer = authenticatorIssuer(portal);
    const url = `otpauth://totp/${encodeURIComponent(`${issuer}:same@example.test`)}?algorithm=SHA1&digits=6&issuer=${encodeURIComponent(issuer)}&period=30&secret=${secret}`;
    expect(
      parseMFAEnrollment(
        {
          secret,
          url,
          qr_code: (portal === "admin"
            ? fixtures.admin
            : portal === "booster"
              ? fixtures.booster
              : fixtures.customer
          ).qr_code,
        },
        "same@example.test",
        portal,
      ).issuer,
    ).toBe(issuer);
    const other = portal === "admin" ? "customer" : "admin";
    expect(() =>
      parseMFAEnrollment(
        {
          secret,
          url,
          qr_code: (portal === "admin"
            ? fixtures.admin
            : portal === "booster"
              ? fixtures.booster
              : fixtures.customer
          ).qr_code,
        },
        "same@example.test",
        other,
      ),
    ).toThrow("Invalid authenticator setup response");
  },
);
