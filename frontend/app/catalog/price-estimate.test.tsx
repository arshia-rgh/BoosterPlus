import { render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { I18nProvider } from "../i18n/provider";
import { loadResources } from "../i18n/runtime";
import PriceEstimate from "./price-estimate";

it("translates evaluator labels and preserves a rule's independently authored description", async () => {
  const { container } = render(
    <I18nProvider
      locale="fr"
      resources={await loadResources("fr", ["catalog", "ui"])}
    >
      <PriceEstimate
        estimate={{
          release_id: "r",
          version: 1,
          evaluator: "pricing-v1",
          outcome: "estimated",
          currency: "GBP",
          amount_minor: "1200",
          expires_at: "2099-01-01T00:00:00Z",
          answers: {},
          issues: [],
          lines: [
            { key: "base", label: "Base price", amount_minor: "1000" },
            { key: "custom_rule", label: "Base price", amount_minor: "500" },
            {
              key: "bounds",
              label: "Configured price bounds",
              amount_minor: "-300",
            },
          ],
        }}
      />
    </I18nProvider>,
  );
  expect(container.querySelector("ul")).toHaveTextContent("Prix de base");
  expect(container.querySelector("ul")).toHaveTextContent("Base price");
  expect(container.querySelector("ul")).toHaveTextContent(
    "Limites de prix configurées",
  );
});

it("labels the figure Estimate and says staff confirm the final price (§6.8)", () => {
  render(
    <PriceEstimate
      state="estimated"
      estimate={{
        release_id: "r",
        version: 1,
        evaluator: "pricing-v1",
        outcome: "estimated",
        currency: "USD",
        amount_minor: "2375",
        expires_at: "2099-01-01T00:00:00Z",
        answers: {},
        lines: [],
        issues: [],
      }}
      context="From Mythic, 2 stars to Mythical Glory."
    />,
  );
  expect(
    screen.getByRole("heading", { name: "Estimate USD 23.75" }),
  ).toBeVisible();
  expect(screen.getByText("Staff confirm the final price.")).toBeVisible();
});

it("keeps the figure's place with a skeleton while loading and explains a failure", () => {
  const retry = vi.fn();
  const { container, rerender } = render(<PriceEstimate state="checking" />);
  expect(screen.getByText("Updating your estimate…")).toHaveClass("sr-only");
  expect(
    container.querySelectorAll(".estimate-skeleton[aria-hidden] > span"),
  ).toHaveLength(2);
  rerender(<PriceEstimate state="error" retry={retry} />);
  expect(
    screen.getByText(
      "We couldn’t calculate an estimate. You can still continue; staff will quote.",
    ),
  ).toBeVisible();
  screen.getByRole("button", { name: "Try again" }).click();
  expect(retry).toHaveBeenCalledOnce();
});

it("shows a revised discounted estimate immediately with its original price", () => {
  const estimate = (amount: string) => ({
    release_id: "r",
    version: 1,
    evaluator: "pricing-v1",
    outcome: "estimated" as const,
    currency: "USD",
    amount_minor: amount,
    original_minor: "5000",
    sale: {
      percent_off: 20,
      amount_off_minor: (5000n - BigInt(amount)).toString(),
      token: "sale",
    },
    expires_at: "2099-01-01T00:00:00Z",
    answers: {},
    lines: [],
    issues: [],
  });
  const { container, rerender } = render(
    <PriceEstimate state="estimated" estimate={estimate("4000")} />,
  );
  const now = container.querySelector(".ui-price-now");
  expect(now).toHaveTextContent("USD 40.00");
  expect(container.querySelector(".ui-price-was")).toHaveTextContent(
    "USD 50.00",
  );
  rerender(<PriceEstimate state="estimated" estimate={estimate("3500")} />);
  expect(now).toHaveTextContent("USD 35.00");
  expect(now).not.toHaveTextContent("USD 40.00");
});
