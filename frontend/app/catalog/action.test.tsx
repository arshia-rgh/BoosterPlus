import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { Action } from "./controls";

// Card #636, DESIGN §6.1: an Action is secondary unless it is the view's one
// main action, which says so with variant="primary".
it("draws an Action as secondary unless it is marked primary", () => {
  const noop = () => undefined;
  render(
    <>
      <Action onClick={noop}>Add row</Action>
      <Action variant="primary" onClick={noop}>
        Save
      </Action>
      <Action variant="destructive" onClick={noop}>
        Remove
      </Action>
    </>,
  );
  expect(screen.getByRole("button", { name: "Add row" })).toHaveClass(
    "button",
    "compact",
    "secondary",
  );
  const save = screen.getByRole("button", { name: "Save" });
  expect(save).toHaveClass("button", "compact");
  expect(save).not.toHaveClass("secondary");
  const remove = screen.getByRole("button", { name: "Remove" });
  expect(remove).not.toHaveClass("secondary");
  expect(remove).toHaveAttribute("data-variant", "destructive");
});
