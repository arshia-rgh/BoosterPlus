import { render } from "@testing-library/react";
import { expect, it } from "vitest";
import { TitleText } from "./title-text";

it("keeps each separator with the word before it and the text unchanged", () => {
  const { container } = render(
    <h1>
      <TitleText text="55 Diamonds · Global" />
    </h1>,
  );
  expect(container.querySelector("h1")?.textContent).toBe(
    "55 Diamonds · Global",
  );
  expect(
    [...container.querySelectorAll(".title-glue")].map((n) => n.textContent),
  ).toEqual(["Diamonds ·"]);
});

it("leaves a title without separators as plain text", () => {
  const { container } = render(<TitleText text="Weekly Diamond Pass" />);
  expect(container.textContent).toBe("Weekly Diamond Pass");
  expect(container.querySelector(".title-glue")).toBeNull();
});
