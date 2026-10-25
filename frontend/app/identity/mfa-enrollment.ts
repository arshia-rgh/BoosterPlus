import type { Portal } from "./portal";

export function authenticatorIssuer(portal: Portal): string {
  return `PLAYORA ${portal === "admin" ? "Admin" : portal === "booster" ? "Booster" : "Customer"}`;
}

export interface MFAEnrollment {
  secret: string;
  url: string;
  qr_code: string;
  issuer: string;
  account: string;
}

/** Validate the authenticated API payload and private backend-generated PNG without external image requests. */
export function parseMFAEnrollment(
  result: { secret: string; url: string; qr_code: string },
  expectedAccount: string,
  portal: Portal = "customer",
): MFAEnrollment {
  const issuer = authenticatorIssuer(portal);
  const invalid = () => new Error("Invalid authenticator setup response");
  if (result.url.length > 1536 || !/^[A-Z2-7]{32,128}$/.test(result.secret))
    throw invalid();
  if (
    result.qr_code.length > 131072 ||
    !/^data:image\/png;base64,iVBORw0KGgo[A-Za-z0-9+/]+={0,2}$/.test(
      result.qr_code,
    )
  )
    throw invalid();
  let uri: URL;
  let label: string;
  try {
    uri = new URL(result.url);
    label = decodeURIComponent(uri.pathname.slice(1));
  } catch {
    throw invalid();
  }
  const expected = new Map([
    ["issuer", issuer],
    ["secret", result.secret],
    ["digits", "6"],
    ["period", "30"],
    ["algorithm", "SHA1"],
  ]);
  if (
    uri.protocol !== "otpauth:" ||
    uri.hostname !== "totp" ||
    uri.username ||
    uri.password ||
    uri.port ||
    uri.hash ||
    label !== `${issuer}:${expectedAccount}` ||
    uri.searchParams.size !== expected.size ||
    [...expected].some(([name, value]) => uri.searchParams.get(name) !== value)
  )
    throw invalid();
  return {
    secret: result.secret,
    url: result.url,
    qr_code: result.qr_code,
    issuer,
    account: expectedAccount,
  };
}
