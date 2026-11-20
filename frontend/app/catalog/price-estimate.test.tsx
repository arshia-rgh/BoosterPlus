import { act, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { I18nProvider } from "../i18n/provider";
import { loadResources } from "../i18n/runtime";
import PriceEstimate, { SettlingAmount } from "./price-estimate";

afterEach(() => {
  vi.unstubAllGlobals();
  delete document.documentElement.dataset.motion;
});

function frames() {
  const queue: FrameRequestCallback[] = [];
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
    queue.push(callback);
    return queue.length;
  });
  vi.stubGlobal("cancelAnimationFrame", () => undefined);
  return (time: number) => {
    const pending = queue.splice(0);
    act(() => {
      for (const callback of pending) callback(time);
    });
  };
}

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

it("counts a changed amount to its new value in 300 ms, then rests (DESIGN §10.3)", () => {
  const run = frames();
  const { container, rerender } = render(
    <SettlingAmount currency="USD" minor="2000" />,
  );
  const figure = container.querySelector(".money-settle-figure");
  const settle = container.querySelector(".money-settle");
  expect(figure).toHaveTextContent("USD 20.00");
  rerender(<SettlingAmount currency="USD" minor="3000" />);
  // The final value is read once; the moving figure is hidden.
  expect(screen.getByText("USD 30.00")).toHaveClass("sr-only");
  expect(figure).toHaveAttribute("aria-hidden", "true");
  expect(figure).toHaveTextContent("USD 20.00");
  // Hidden start and final copies hold the width during the count.
  expect(settle).toHaveAttribute("data-final", "USD 30.00");
  expect(settle).toHaveAttribute("data-start", "USD 20.00");
  run(1000);
  run(1150);
  const middle = figure?.textContent ?? "";
  expect(middle).not.toBe("USD 20.00");
  expect(middle).not.toBe("USD 30.00");
  run(1300);
  expect(figure).toHaveTextContent("USD 30.00");
  expect(settle).not.toHaveAttribute("data-start");
  expect(settle).not.toHaveAttribute("data-settling");
  expect(container.querySelector("[style]")).toBeNull();
});

it("shows the new amount at once under reduced motion", () => {
  frames();
  document.documentElement.dataset.motion = "reduce";
  const { container, rerender } = render(
    <SettlingAmount currency="USD" minor="2000" />,
  );
  rerender(<SettlingAmount currency="USD" minor="2375" />);
  expect(container.querySelector(".money-settle-figure")).toHaveTextContent(
    "USD 23.75",
  );
  expect(container.querySelector(".money-settle")).not.toHaveAttribute(
    "data-start",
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

it("settles a discounted estimate's new price without moving the layout (§10.3)", () => {
  const run = frames();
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
  const settle = now?.querySelector(".money-settle");
  expect(settle).toHaveAttribute("data-final", "USD 40.00");
  expect(container.querySelector(".ui-price-was")).toHaveTextContent(
    "USD 50.00",
  );
  rerender(<PriceEstimate state="estimated" estimate={estimate("3500")} />);
  expect(settle).toHaveAttribute("data-start", "USD 40.00");
  expect(settle).toHaveAttribute("data-final", "USD 35.00");
  run(1000);
  run(1300);
  expect(now?.querySelector(".money-settle-figure")).toHaveTextContent(
    "USD 35.00",
  );
  expect(settle).not.toHaveAttribute("data-start");
});
