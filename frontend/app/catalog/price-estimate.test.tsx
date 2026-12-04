import { render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { I18nProvider } from "../i18n/provider";
import { loadResources } from "../i18n/runtime";
import PriceEstimate from "./price-estimate";

afterEach(() => {
  vi.unstubAllGlobals();
});

const estimate = (amount: string) => ({
  release_id: "r",
  version: 1,
  evaluator: "pricing-v1",
  outcome: "estimated" as const,
  currency: "USD",
  amount_minor: amount,
  expires_at: "2099-01-01T00:00:00Z",
  answers: {},
  lines: [],
  issues: [],
});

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

it("shows a new amount at once, never counting through other values (H-BT03-2)", () => {
  const frame = vi.fn();
  vi.stubGlobal("requestAnimationFrame", frame);
  const { container, rerender } = render(
    <PriceEstimate state="estimated" estimate={estimate("2000")} />,
  );
  const figure = () => container.querySelector(".configuration-price-figure");
  expect(figure()).toHaveTextContent("USD 20.00");
  // The request runs: the same row says "Updating…", never a money value.
  rerender(<PriceEstimate state="checking" />);
  expect(figure()).toHaveTextContent("Updating…");
  expect(figure()?.closest("h3")).toHaveAttribute("data-updating", "true");
  rerender(<PriceEstimate state="estimated" estimate={estimate("3000")} />);
  expect(figure()).toHaveTextContent("USD 30.00");
  expect(frame).not.toHaveBeenCalled();
  expect(container.querySelector(".money-settle, [style]")).toBeNull();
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
  expect(screen.getByText("Our team confirms the final price.")).toBeVisible();
});

it("keeps the figure's row while updating and explains a failure (R-045)", () => {
  const retry = vi.fn();
  const { container, rerender } = render(<PriceEstimate state="checking" />);
  expect(
    screen.getByRole("heading", { name: "Estimate Updating…" }),
  ).toBeVisible();
  expect(container.querySelector(".estimate-skeleton")).toBeNull();
  rerender(<PriceEstimate state="error" retry={retry} />);
  expect(
    screen.getByText(
      "We couldn’t calculate an estimate. You can still continue, and our team will send a quote.",
    ),
  ).toBeVisible();
  screen.getByRole("button", { name: "Try again" }).click();
  expect(retry).toHaveBeenCalledOnce();
});

it("names what the estimate waits for (PR-3)", () => {
  render(<PriceEstimate state="incomplete" waiting="Add your current stars" />);
  expect(screen.getByText("Add your current stars")).toBeInTheDocument();
});

it("shows a discounted estimate's new price without animating it", () => {
  const sale = (amount: string) => ({
    ...estimate(amount),
    original_minor: "5000",
    sale: {
      percent_off: 20,
      amount_off_minor: (5000n - BigInt(amount)).toString(),
      token: "sale",
    },
  });
  const { container, rerender } = render(
    <PriceEstimate state="estimated" estimate={sale("4000")} />,
  );
  const now = container.querySelector(".ui-price-now");
  expect(now).toHaveTextContent("USD 40.00");
  expect(container.querySelector(".ui-price-was")).toHaveTextContent(
    "USD 50.00",
  );
  rerender(<PriceEstimate state="estimated" estimate={sale("3500")} />);
  expect(now).toHaveTextContent("USD 35.00");
  expect(container.querySelector(".money-settle")).toBeNull();
});

it("keeps one money slot through no estimate, Updating… and a figure (H-BT05-1)", () => {
  const { container, rerender } = render(<PriceEstimate />);
  const slot = container.querySelector("[data-money-slot]");
  expect(slot).not.toBeNull();
  rerender(<PriceEstimate state="checking" />);
  expect(container.querySelector("[data-money-slot]")).toBe(slot);
  expect(slot).toHaveAttribute("data-updating", "true");
  rerender(<PriceEstimate state="estimated" estimate={estimate("3000")} />);
  expect(container.querySelector("[data-money-slot]")).toBe(slot);
  expect(slot).not.toHaveAttribute("data-updating");
});

it("keeps the breakdown's row while an update runs, with no old lines (R-045)", () => {
  const { container, rerender } = render(
    <PriceEstimate state="estimated" estimate={estimate("3000")} />,
  );
  expect(screen.getByRole("button", { name: "Price breakdown" })).toBeVisible();
  rerender(<PriceEstimate state="checking" />);
  const wait = container.querySelector(".configuration-price-wait");
  expect(wait).toHaveTextContent("Price breakdown");
  expect(wait).toHaveAttribute("aria-hidden", "true");
  expect(screen.queryByText(/USD 30\.00/)).toBeNull();
});
