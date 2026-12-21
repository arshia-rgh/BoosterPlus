import { render } from "@testing-library/react";
import { expect, it } from "vitest";
import { moneyText } from "./presentation";
import { topupStatus, withdrawalStatus } from "./page";

// AB3 (D1): only the amounts in a title are money; states read as words.
it("wraps each USD amount and leaves the words neutral", () => {
  const { container } = render(
    <h3>{moneyText("USD 10.00 remaining of USD 12.00")}</h3>,
  );
  expect(container.textContent).toBe("USD 10.00 remaining of USD 12.00");
  expect(
    [...container.querySelectorAll(".money")].map((e) => e.textContent),
  ).toEqual(["USD 10.00", "USD 12.00"]);
  expect(
    render(<p>{moneyText("No amount")}</p>).container.querySelector(".money"),
  ).toBeNull();
});
it("finds amounts whose locale puts the code after the number", () => {
  const { container } = render(
    <p>
      {moneyText(
        "Payé 1\u202f234,00\u00a0USD · \u200f\u200e-43.00\u00a0USD · 19 Dec",
      )}
    </p>,
  );
  expect(
    [...container.querySelectorAll(".money")].map((e) => e.textContent),
  ).toEqual(["1\u202f234,00\u00a0USD", "\u200f\u200e-43.00\u00a0USD"]);
});
it("finds Arabic-Indic amounts and stops at the two decimals", () => {
  const { container } = render(
    <p>
      {moneyText(
        "USD\u00a042.00\u00a019 Dec · \u200f٤٣٫٠٠\u00a0USD · USD 1,234.56 · \u061c-\u200f٤٣٫٠٠\u00a0USD",
      )}
    </p>,
  );
  expect(
    [...container.querySelectorAll(".money")].map((e) => e.textContent),
  ).toEqual([
    "USD\u00a042.00",
    "\u200f٤٣٫٠٠\u00a0USD",
    "USD 1,234.56",
    "\u061c-\u200f٤٣٫٠٠\u00a0USD",
  ]);
});
it("stays fast on a long run of direction marks (no ReDoS)", () => {
  const text = "\u200e".repeat(20000) + "x";
  const start = performance.now();
  const { container } = render(<p>{moneyText(text)}</p>);
  expect(performance.now() - start).toBeLessThan(500);
  expect(container.textContent).toBe(text);
  expect(container.querySelector(".money")).toBeNull();
});
it("labels the requested, sent and credited states", () => {
  expect(withdrawalStatus.requested).toBe("Requested");
  expect(withdrawalStatus.sent).toBe("Sent");
  expect(topupStatus.credited).toBe("Credited to wallet");
});
