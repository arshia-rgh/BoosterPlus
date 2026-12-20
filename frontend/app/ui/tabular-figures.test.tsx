import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { tabularFigures } from "./tabular-figures";

describe("tabularFigures", () => {
  it("keeps each whole number in one sans tabular LTR span", () => {
    const { container } = render(
      <p>{tabularFigures("USD 24.00 · 22:30–1 000 stars")}</p>,
    );
    expect(
      [...container.querySelectorAll(".ltr.tabular")].map(
        (el) => el.textContent,
      ),
    ).toEqual(["24.00", "22:30", "1 000"]);
    // Card #642: counts in running text are not set in Geist Mono.
    expect(container.querySelector(".mono")).toBeNull();
    expect(container.textContent).toBe("USD 24.00 · 22:30–1 000 stars");
  });
});
