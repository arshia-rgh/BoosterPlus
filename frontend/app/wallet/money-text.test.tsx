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
it("labels the requested, sent and credited states", () => {
  expect(withdrawalStatus.requested).toBe("Requested");
  expect(withdrawalStatus.sent).toBe("Sent");
  expect(topupStatus.credited).toBe("Credited to wallet");
});
