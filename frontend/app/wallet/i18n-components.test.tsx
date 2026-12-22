import { MemoryRouter } from "react-router";
import { WithdrawalQueue } from "./finance-withdrawals";
import { render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "../i18n/provider";
import { createTranslator } from "../i18n/runtime";
import { SUPPORTED_LOCALES } from "../i18n/locale";
import en from "../i18n/locales/en/wallet.json";
import { GrantReceipt } from "./grant-receipt";
import { usd } from "./model";
import { walletDescription, walletSourceTitle, topupLabel } from "./labels";
const catalogs = import.meta.glob<typeof en>("../i18n/locales/*/wallet.json", {
  eager: true,
  import: "default",
});
afterEach(() => vi.unstubAllGlobals());
for (const locale of SUPPORTED_LOCALES) {
  const catalog = catalogs[`../i18n/locales/${locale}/wallet.json`];
  if (!catalog) throw new Error(`Missing wallet catalog: ${locale}`);
  const resources = { [locale]: { wallet: catalog } };
  describe(`${locale} wallet presentation`, () => {
    it.each(["customer", "booster"])(
      "keeps the %s portal query as protocol data",
      async (portal) => {
        const fetcher = vi
          .fn()
          .mockResolvedValue(Response.json({ withdrawals: [], next: "" }));
        vi.stubGlobal("fetch", fetcher);
        render(
          <I18nProvider locale={locale} resources={resources}>
            <MemoryRouter initialEntries={[`/admin/finance?portal=${portal}`]}>
              <WithdrawalQueue />
            </MemoryRouter>
          </I18nProvider>,
        );
        await waitFor(() => {
          expect(fetcher).toHaveBeenCalled();
        });
        const url = String(fetcher.mock.calls[0]?.[0]);
        expect(
          new URL(url, "http://local.test").searchParams.get("person_portal"),
        ).toBe(portal);
      },
    );

    it("renders credit restrictions and exact huge USD amounts while preserving authored customer text", () => {
      const authored =
        "Reviewed adjustment — user-authored text <script>plain</script>";
      const amount = "900719925474099301";
      render(
        <I18nProvider locale={locale} resources={resources}>
          <GrantReceipt
            grant={{
              id: "grant-reference",
              user_id: "customer",
              amount_minor: amount,
              remaining_minor: "0",
              categories: ["shop", "accounts"],
              customer_message: authored,
              created_at: "2026-11-03T12:00:00Z",
              expires_at: null,
            }}
          />
        </I18nProvider>,
      );
      expect(screen.getByText(authored)).toBeVisible();
      expect(document.querySelector("script")).toBeNull();
      expect(
        screen.getByText(
          catalog.grantReceipt.noSpendingCreditRemainsFromThisGrant,
        ),
      ).toBeVisible();
      expect(
        screen.getByText(catalog.grantReceipt.noExpiryCannotBeWithdrawn),
      ).toBeVisible();
      expect(screen.getByRole("heading").textContent).toContain(
        usd(amount, locale),
      );
      const digits = Array.from({ length: 10 }, (_, digit) =>
        new Intl.NumberFormat(locale, { useGrouping: false }).format(digit),
      );
      const normalized = usd(amount, locale)
        .replace(/\p{Decimal_Number}/gu, (char) =>
          digits.includes(char) ? String(digits.indexOf(char)) : char,
        )
        .replace(/\D/g, "");
      expect(normalized).toBe(amount);
      expect(usd(amount, locale)).toMatch(/USD|\$US|US\$/);
    });
    it("translates only the approved system registry and keeps unknown authored text unchanged", () => {
      const t = createTranslator(locale, resources, "another-module");
      expect(walletDescription("Recorded wallet movement.", t)).toBe(
        catalog.descriptions.recorded,
      );
      expect(walletDescription("Authored custom credit reason.", t)).toBe(
        "Authored custom credit reason.",
      );
      expect(
        walletSourceTitle(
          { kind: "purchase", title: "Authored game purchase name" },
          t,
        ),
      ).toBe("Authored game purchase name");
      expect(
        walletSourceTitle(
          { kind: "topup", title: "Confirmed wallet top-up" },
          t,
        ),
      ).toBe(catalog.sourceTitles.topup);
      expect(topupLabel("settled", t)).toBe(catalog.topupStates.settled);
      expect(topupLabel("unknown_private_state", t)).toBe(
        "Unknown private state",
      );
    });
  });
}
