import decodeQR from "qr/decode.js";
import { authenticatorIssuer } from "../../app/identity/mfa-enrollment";
import { portalFromPath, authPath } from "../../app/identity/portal";
import { readFileSync } from "node:fs";
import { createHmac } from "node:crypto";
import { expect, type Page, type APIRequestContext } from "@playwright/test";
import { z } from "zod";
const settingsSchema = z.object({ fixtures: z.record(z.string(), z.string()) });
export function fixture(project: string, role: string) {
  const file = process.env.BROWSER_TEST_CONFIG;
  if (!file) throw new Error("Browser identity environment is required");
  const settings = settingsSchema.parse(JSON.parse(readFileSync(file, "utf8")));
  const email = settings.fixtures[project + "_" + role];
  if (!email) throw new Error("Missing fixture");
  return email;
}
function totp(secret: string) {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = "";
  for (const character of secret) {
    const index = alphabet.indexOf(character);
    if (index < 0) throw new Error("Invalid base32 secret");
    bits += index.toString(2).padStart(5, "0");
  }
  const key = Buffer.from(
    bits.match(/.{8}/g)?.map((byte) => parseInt(byte, 2)) ?? [],
  );
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000)));
  const digest = createHmac("sha1", key).update(counter).digest();
  const offset = (digest[19] ?? 0) & 15;
  return ((digest.readUInt32BE(offset) & 0x7fffffff) % 1000000)
    .toString()
    .padStart(6, "0");
}
export async function mailCode(request: APIRequestContext, email: string) {
  let code = "";
  await expect
    .poll(
      async () => {
        const response = await request.get(
          "http://127.0.0.1:8025/api/v1/search",
          { params: { query: "to:" + email } },
        );
        const data = z
          .object({ messages: z.array(z.object({ ID: z.string() })) })
          .parse(await response.json());
        const message = data.messages[0];
        if (!message) return "";
        const detail = await request.get(
          "http://127.0.0.1:8025/api/v1/message/" + message.ID,
        );
        const body = z
          .object({
            Text: z.string(),
            Subject: z.string(),
            From: z.object({ Name: z.string() }),
          })
          .parse(await detail.json());
        expect(body.Subject).toContain("PLAYORA");
        expect(body.From.Name).toBe("PLAYORA");
        code = body.Text.match(/\b[0-9]{6}\b/)?.[0] ?? "";
        return code;
      },
      { timeout: 20000 },
    )
    .toMatch(/^\d{6}$/);
  return code;
}
export function authURL(page: Page, action: string) {
  return (
    "/api/v1" + authPath(portalFromPath(new URL(page.url()).pathname), action)
  );
}
export async function signIn(
  page: Page,
  request: APIRequestContext,
  email: string,
  entry = "/account",
) {
  await page.goto(entry);
  await page
    .getByLabel(
      portalFromPath(new URL(page.url()).pathname) === "customer"
        ? "Email address"
        : "Work email address",
      { exact: true },
    )
    .fill(email);
  await page.getByRole("checkbox", { name: /I accept/ }).check();
  await page.getByRole("button", { name: "Continue with email" }).click();
  await page
    .getByLabel("Email verification code")
    .fill(await mailCode(request, email));
  await page
    .getByRole("button", {
      name:
        portalFromPath(new URL(page.url()).pathname) === "customer"
          ? "Verify email"
          : "Verify email code",
      exact: true,
    })
    .click();
}
export async function accountDestination(page: Page, label: string) {
  if (
    [
      "Profile",
      "Security",
      "Sessions",
      "Recovery codes",
      "Preferences",
    ].includes(label)
  ) {
    const settings = page.getByRole("navigation", {
      name: "Account settings",
      exact: true,
    });
    if (!(await settings.isVisible()))
      await accountDestination(page, "Settings");
    await settings.getByRole("link", { name: label, exact: true }).click();
    return;
  }
  // DESIGN §7.3: customers have the "Your account" side list from 1024 and
  // the "Account section" picker below it; Pro has its staff menu, behind
  // "Open navigation" below 1024, where Profile stands for Settings.
  const wide = (page.viewportSize()?.width ?? 1280) >= 1024;
  if (new URL(page.url()).pathname.startsWith("/booster")) {
    if (!wide)
      await page
        .getByRole("button", { name: "Open navigation", exact: true })
        .click();
    await page
      .getByRole("navigation", { name: "Pro navigation", exact: true })
      .getByRole("link", {
        name: label === "Settings" ? "Profile" : label,
        exact: true,
      })
      .click();
    return;
  }
  if (!wide)
    await page.getByRole("button", { name: /^Account section / }).click();
  await page
    .getByRole("navigation", {
      name: wide ? "Your account" : "Account section",
      exact: true,
    })
    .getByRole("link", { name: label, exact: true })
    .click();
}
export async function signOut(page: Page) {
  const booster = new URL(page.url()).pathname.startsWith("/booster");
  const wide = (page.viewportSize()?.width ?? 1280) >= 1024;
  // The workspace navigation is in place before signing out.
  await expect(
    wide
      ? page.getByRole("navigation", {
          name: booster ? "Pro navigation" : "Your account",
          exact: true,
        })
      : page.getByRole("button", {
          name: booster ? /^Open navigation$/ : /^Account section /,
        }),
  ).toBeVisible();
  const result = page.waitForResponse(
    (response) =>
      response.url().endsWith(authURL(page, "logout")) &&
      response.request().method() === "POST",
  );
  if (booster || wide) {
    // The avatar menu: "Account menu" in the Pro top bar at every width,
    // "Your account" in the storefront header from 1024 (§7.1, §7.2).
    await page
      .getByRole("button", {
        name: booster ? "Account menu" : "Your account",
        exact: true,
      })
      .click();
    await page.getByRole("menuitem", { name: "Sign out", exact: true }).click();
  } else {
    // Below 1024 the customer's Sign out is in the "Open menu" sheet.
    await page.getByRole("button", { name: "Open menu", exact: true }).click();
    await page
      .getByRole("dialog", { name: "Menu" })
      .getByRole("button", { name: "Sign out", exact: true })
      .click();
  }
  expect((await result).status()).toBe(204);
}
export async function enroll(page: Page) {
  await expect(
    page
      .getByRole("button", { name: "Set up authenticator", exact: true })
      .or(page.getByRole("heading", { name: "Your account", level: 1 }))
      // Any settings tab (card #564: each tab has its own heading).
      .or(page.getByRole("navigation", { name: "Account settings" }))
      .first(),
  ).toBeVisible();
  if (
    !(await page
      .getByRole("button", { name: "Set up authenticator", exact: true })
      .isVisible())
  )
    await accountDestination(page, "Security");
  const enrollment = page.waitForResponse(
    (response) =>
      response.url().endsWith(authURL(page, "mfa/enroll")) &&
      response.request().method() === "POST",
  );
  await page.getByRole("button", { name: "Set up authenticator" }).click();
  const payload = z
    .object({ url: z.string() })
    .parse(await (await enrollment).json());
  expect(new URL(payload.url).searchParams.get("issuer")).toBe(
    authenticatorIssuer(portalFromPath(new URL(page.url()).pathname)),
  );
  await expect(
    page.getByRole("img", {
      name: "Authenticator setup QR code for your PLAYORA account",
    }),
  ).toBeVisible();
  // Decode the actual backend PNG independently of the response-derived TOTP.
  const pixels = await page
    .locator(".mfa-setup-qr")
    .evaluate(async (element) => {
      const image = element as HTMLImageElement;
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Missing fixture canvas");
      context.drawImage(image, 0, 0);
      return {
        width: canvas.width,
        height: canvas.height,
        data: [...context.getImageData(0, 0, canvas.width, canvas.height).data],
      };
    });
  expect(
    decodeQR({ ...pixels, data: new Uint8ClampedArray(pixels.data) }),
  ).toBe(payload.url);
  const secret = new URL(payload.url).searchParams.get("secret");
  if (!secret) throw new Error("Missing fixture setup key");
  await page.getByLabel("Six-digit authenticator code").fill(totp(secret));
  // "Verify authenticator" in Settings, "Enable authenticator" at sign-in.
  await page
    .getByRole("button", { name: /^(Enable|Verify) authenticator$/ })
    .click();
  await expect(
    page.getByRole("heading", { name: "Save your recovery codes" }),
  ).toBeVisible();
  const codes = await page
    .locator(".mfa-recovery-codes code")
    .allTextContents();
  expect(codes).toHaveLength(10);
  await page
    .getByRole("checkbox", { name: "I saved my recovery codes" })
    .check();
  await page.getByRole("button", { name: "Done", exact: true }).click();
  return codes;
}
