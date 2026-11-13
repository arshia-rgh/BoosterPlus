import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { ListPill, pillText } from "./list-rows";

it("writes status pill words in sentence case (§2.3)", () => {
  expect(pillText("submitted")).toBe("Submitted");
  expect(pillText("in queue")).toBe("In queue");
  expect(pillText("awaiting_payment")).toBe("Awaiting payment");
  expect(pillText("Waiting for you")).toBe("Waiting for you");
  render(<ListPill tone="working">in_progress</ListPill>);
  expect(screen.getByText("In progress")).toHaveClass("list-pill");
});
