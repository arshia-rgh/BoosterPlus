import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { monoFigures } from "./mono-figures";

describe("monoFigures", () => {
  it("keeps each whole number in one span", () => {
    const { container } = render(
      <p>{monoFigures("USD 24.00 · 22:30–1 000 stars")}</p>,
    );
    expect(
      [...container.querySelectorAll(".mono")].map((el) => el.textContent),
    ).toEqual(["24.00", "22:30", "1 000"]);
    expect(container.textContent).toBe("USD 24.00 · 22:30–1 000 stars");
  });
});
