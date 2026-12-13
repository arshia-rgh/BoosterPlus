import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "../i18n/provider";
import { createTranslator, loadResources } from "../i18n/runtime";
import { visibleGroups } from "../admin/modules";
import type { Locale } from "../i18n/locale";
import en from "../i18n/locales/en/identity.json";
import ar from "../i18n/locales/ar/identity.json";
import fr from "../i18n/locales/fr/identity.json";
import id from "../i18n/locales/id/identity.json";
import ja from "../i18n/locales/ja/identity.json";
import zh from "../i18n/locales/zh-Hans/identity.json";
import ru from "../i18n/locales/ru/identity.json";
import Identity from "./identity";
import { PrivateCopy } from "./private-copy";
import { RecoveryResult } from "./recovery-result";
import VerificationDialog from "./action-verification-content";
import { localizeActionLabel } from "./action-verification";
import "../../tests/dialog";
import { APIError, errorMessage } from "./api";

const catalogs = { en, ar, fr, id, ja, "zh-Hans": zh, ru };
const session = {
  user: null,
  portal: "customer",
  csrf_token: "a".repeat(64),
  google_enabled: false,
  google_linked: false,
  mfa_required: false,
  capabilities: [],
  terms_version: "test-v1",
  terms_url: "/terms",
};
afterEach(() => vi.unstubAllGlobals());

for (const [language, catalog] of Object.entries(catalogs)) {
  const locale = language as Locale;
  const resources = { [locale]: { identity: catalog } };
  describe(`${locale} identity presentation`, () => {
    it.each([
      {
        portal: "admin",
        href: "/admin/team/staff",
        signInRole: catalog.portal.admin,
        workspace: catalog.identity.admin,
      },
      {
        portal: "booster",
        href: "/admin/team/boosters",
        signInRole: catalog.portal.booster,
        workspace: catalog.identity.booster,
      },
    ])(
      "names the owner’s current menu path on the $portal sign-in page",
      async ({ portal, href, signInRole, workspace }) => {
        const loginResources = await loadResources(locale, ["identity", "ui"]);
        const ownerResources = await loadResources(locale, ["admin", "ui"]);
        const groups = visibleGroups(
          true,
          createTranslator(locale, ownerResources),
        );
        const group = groups.find((entry) =>
          entry.modules.some((module) => module.href === href),
        );
        const section = group?.modules.find((module) => module.href === href);
        if (!group || !section)
          throw new Error(`Owner menu is missing ${href}`);

        vi.stubGlobal(
          "fetch",
          vi.fn().mockResolvedValue(Response.json({ ...session, portal })),
        );
        render(
          <I18nProvider locale={locale} resources={loginResources}>
            <MemoryRouter initialEntries={[`/${portal}/login`]}>
              <Identity title="PLAYORA" />
            </MemoryRouter>
          </I18nProvider>,
        );
        expect(
          await screen.findByText(
            // Testing Library collapses the page's non-breaking spaces.
            catalog.identity.staffSignInInstructions
              .replace("{{portal}}", signInRole)
              .replace(/\s+/g, " "),
          ),
        ).toBeVisible();
        const heading =
          portal === "admin"
            ? catalog.identity.signInToPLAYORAAdmin
            : catalog.identity.signInToPLAYORAPro;
        expect(document.title).toBe(`${heading} — PLAYORA`);
        // The sign-in forms load after the page (#558: off the order page).
        fireEvent.click(
          await screen.findByRole("button", {
            name: catalog.identity.needAccessToThisWorkspace,
          }),
        );
        const help = screen.getByText(
          catalog.identity.askWorkspaceAccess
            .replace("{{group}}", group.label)
            .replace("{{section}}", section.label)
            .replace("{{portal}}", workspace)
            .replace(/\s+/g, " "),
        );
        expect(help).toBeVisible();
        expect(help).toHaveTextContent(group.label);
        expect(help).toHaveTextContent(section.label);
      },
    );

    it("renders sign-in controls and the full terms sentence in the selected language", async () => {
      vi.stubGlobal(
        "fetch",
        vi
          .fn()
          .mockResolvedValue(
            Response.json({ ...session, google_enabled: true }),
          ),
      );
      const loginResources = await loadResources(locale, [
        "identity",
        "metadata",
      ]);
      render(
        <I18nProvider locale={locale} resources={loginResources}>
          <MemoryRouter initialEntries={["/login"]}>
            <Identity title="PLAYORA" />
          </MemoryRouter>
        </I18nProvider>,
      );
      expect(
        await screen.findByRole("button", {
          name: catalog.identity.continueWithEmail,
        }),
      ).toBeVisible();
      expect(document.title).toBe(
        `${catalog.identity.signInToPLAYORA} — PLAYORA`,
      );
      const email = screen.getByLabelText(catalog.identity.emailAddress);
      expect(email).toHaveAttribute("type", "email");
      expect(
        document.querySelector(".google-sign-in")?.closest("form"),
      ).toHaveAttribute("data-method-divider", catalog.identity.methodDivider);
      const consent = screen.getByRole("checkbox");
      expect(consent.closest("label")).toHaveTextContent(
        catalog.identity.acceptAccountTerms.replace(/<\/?terms>/g, ""),
      );
      expect(consent.closest("label")?.querySelector("a")).toHaveAttribute(
        "href",
        "/terms",
      );
    });

    it("keeps recovery-code bytes and the save acknowledgement gate unchanged", () => {
      const acknowledge = vi.fn();
      const code = "ABCD-EFGH-2345";
      render(
        <I18nProvider locale={locale} resources={resources}>
          <RecoveryResult codes={[code]} acknowledge={acknowledge} />
        </I18nProvider>,
      );
      expect(
        screen.getByRole("dialog", {
          name: catalog.recoveryResult.saveYourRecoveryCodes,
        }),
      ).toBeVisible();
      expect(screen.getByText(code)).toHaveAttribute("dir", "ltr");
      fireEvent.click(
        screen.getByRole("button", { name: catalog.recoveryResult.done }),
      );
      expect(acknowledge).not.toHaveBeenCalled();
      expect(
        screen.getByText(catalog.recoveryResult.tickTheBoxOnceYourCodesAre),
      ).toBeVisible();
      fireEvent.click(
        screen.getByRole("checkbox", {
          name: catalog.recoveryResult.savedCodes,
        }),
      );
      fireEvent.click(
        screen.getByRole("button", { name: catalog.recoveryResult.done }),
      );
      expect(acknowledge).toHaveBeenCalledTimes(1);
      expect(screen.getByText(code)).toHaveTextContent(code);
    });

    it("localizes a protected action while preserving OTP validation and private action text", () => {
      const finish = vi.fn();
      const t = createTranslator(locale, resources, "other-module");
      const action = localizeActionLabel("Request this wallet withdrawal", t);
      expect(action).toBe(catalog.actions.request_this_wallet_withdrawal);
      expect(localizeActionLabel("Owner-authored instruction", t)).toBe(
        "Owner-authored instruction",
      );
      render(
        <I18nProvider locale={locale} resources={resources}>
          <VerificationDialog
            prompt={{
              portal: "customer",
              route: "/",
              userId: "fixture",
              email: "person@example.test",
              authenticator: true,
              action: "Request this wallet withdrawal",
              resolve: vi.fn(),
              reject: vi.fn(),
            }}
            finish={finish}
          />
        </I18nProvider>,
      );
      const input = screen.getByLabelText(
        catalog.actionVerificationContent.sixDigitAuthenticatorCode,
      );
      expect(input).toHaveAttribute("dir", "ltr");
      fireEvent.change(input, { target: { value: "12345" } });
      fireEvent.click(
        screen.getByRole("button", {
          name: catalog.actionVerificationContent.verifyAndContinue,
        }),
      );
      expect(
        screen.getByText(
          catalog.actionVerificationContent.enterTheSixDigitCodeToContinue,
        ),
      ).toBeVisible();
      expect(finish).not.toHaveBeenCalled();
      expect(input).toHaveValue("12345");
      const error = new APIError("private provider text");
      error.code = "wallet_insufficient";
      expect(errorMessage(error, t)).toBe(catalog.errors.wallet_insufficient);
      expect(errorMessage(new Error("private provider text"), t)).toBe(
        catalog.errors.unavailable,
      );
    });
  });
}

it("updates a saved copy notice after changing language without copying again", async () => {
  const writeText = vi.fn().mockResolvedValue(undefined);
  vi.stubGlobal("navigator", { clipboard: { writeText } });
  const resources = { en: { identity: en }, fr: { identity: fr } };
  const view = render(
    <I18nProvider locale="en" resources={resources}>
      <PrivateCopy value="ABCD-2345" label="Copy" subject="codes" />
    </I18nProvider>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Copy" }));
  expect(await screen.findByText(en.privateCopy.copied)).toBeVisible();
  view.rerender(
    <I18nProvider locale="fr" resources={resources}>
      <PrivateCopy value="ABCD-2345" label="Copier" subject="codes" />
    </I18nProvider>,
  );
  expect(screen.getByRole("status")).toHaveTextContent(fr.privateCopy.copied);
  expect(writeText).toHaveBeenCalledExactlyOnceWith("ABCD-2345");
});
