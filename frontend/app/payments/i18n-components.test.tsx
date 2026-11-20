import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { I18nProvider } from "../i18n/provider";
import { createTranslator } from "../i18n/runtime";
import { SUPPORTED_LOCALES } from "../i18n/locale";
import en from "../i18n/locales/en/payments.json";
import DepositInstructions from "./deposit-instructions";
import { appealsLine } from "./case-labels";
import { transferPresentation } from "./presentation";
const catalogs = import.meta.glob<typeof en>(
  "../i18n/locales/*/payments.json",
  {
    eager: true,
    import: "default",
  },
);
const now = Date.parse("2026-11-13T12:00:00Z");
const deposit = {
  payment_id: "100",
  address: "synthetic-not-payable-address",
  memo: "memo-123",
  amount: "0.000000000000001",
  currency: "usdttrc20",
  network: "trx",
  expires_at: new Date(now + 600000).toISOString(),
  checked_at: new Date(now).toISOString(),
  valid_until: new Date(now + 120000).toISOString(),
  qr: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl6pAAAAABJRU5ErkJggg==",
};
for (const locale of SUPPORTED_LOCALES) {
  const catalog = catalogs[`../i18n/locales/${locale}/payments.json`];
  if (!catalog) throw new Error(`Missing payments catalog: ${locale}`);
  const resources = { [locale]: { payments: catalog } };
  describe(`${locale} finance presentation`, () => {
    it("localizes instructions without changing exact copied financial values or the stale-instruction gate", async () => {
      const writeText = vi.fn().mockResolvedValue(undefined);
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: { writeText },
      });
      const props = {
        deposit,
        route: { code: "usdttrc20", label: "Synthetic USDT", network: "trx" },
        now,
        currentTime: () => now,
        unavailable: false,
      };
      const view = render(
        <I18nProvider locale={locale} resources={resources}>
          <DepositInstructions {...props} />
        </I18nProvider>,
      );
      expect(
        screen.getByRole("img", {
          name: catalog.depositInstructions.qRCodeForThePaymentAddress,
        }),
      ).toBeVisible();
      expect(screen.getByText(deposit.amount)).toHaveAttribute("dir", "ltr");
      fireEvent.click(
        screen.getByRole("button", {
          name: catalog.depositInstructions.copyAmount,
        }),
      );
      await vi.waitFor(() => {
        expect(writeText).toHaveBeenLastCalledWith(deposit.amount);
      });
      fireEvent.click(
        screen.getByRole("button", {
          name: catalog.depositInstructions.copyAddress,
        }),
      );
      await vi.waitFor(() => {
        expect(writeText).toHaveBeenLastCalledWith(deposit.address);
      });
      fireEvent.click(
        screen.getByRole("button", {
          name: catalog.depositInstructions.copyMemo,
        }),
      );
      await vi.waitFor(() => {
        expect(writeText).toHaveBeenLastCalledWith(deposit.memo);
      });
      view.rerender(
        <I18nProvider locale={locale} resources={resources}>
          <DepositInstructions
            {...props}
            now={now + 600000}
            currentTime={() => now + 600000}
          />
        </I18nProvider>,
      );
      expect(
        screen.queryByRole("button", {
          name: catalog.depositInstructions.copyAddress,
        }),
      ).not.toBeInTheDocument();
      expect(screen.queryByText(deposit.address)).not.toBeInTheDocument();
    });
    it("uses explicit financial namespace for dynamic recipient messages and language plural categories", () => {
      const t = createTranslator(locale, resources, "another-module");
      expect(transferPresentation("recipient_pending", "seller", t).title).toBe(
        catalog.presentation.pendingTitleSeller,
      );
      expect(
        transferPresentation("recipient_pending", "customer", t).title,
      ).toBe(catalog.presentation.pendingTitleCustomer);
      for (const count of [1, 2, 3, 11, 21, 101]) {
        const text = appealsLine(count, t);
        expect(text).not.toMatch(/payments:|\{\{/);
        if (locale !== "en") expect(text).not.toMatch(/You've appealed/);
      }
      if (locale === "ar") expect(appealsLine(2, t)).toBe("قدمت استئنافين.");
      if (locale === "ru")
        expect(appealsLine(21, t)).toBe("Вы обжаловали решение 21 раз.");
    });
  });
}
