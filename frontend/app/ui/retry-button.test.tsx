import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { RetryButton } from "./retry-button";

// Card #681: a busy retry keeps focus and ignores presses; the wait before a
// retry still disables it natively.
it("keeps focus while busy and ignores presses", () => {
  const retry = vi.fn();
  const { rerender } = render(
    <RetryButton deadline={undefined} onRetry={retry}>
      Retry
    </RetryButton>,
  );
  const button = screen.getByRole("button", { name: "Retry" });
  button.focus();
  fireEvent.click(button);
  expect(retry).toHaveBeenCalledOnce();
  rerender(
    <RetryButton deadline={undefined} onRetry={retry} busy>
      Retry
    </RetryButton>,
  );
  expect(button).toHaveFocus();
  expect(button).toBeEnabled();
  expect(button).toHaveAttribute("aria-disabled", "true");
  expect(button).toHaveAttribute("aria-busy", "true");
  fireEvent.click(button);
  expect(retry).toHaveBeenCalledOnce();
});

it("stays natively disabled until its retry time", () => {
  render(
    <RetryButton deadline={60_000} onRetry={() => undefined}>
      Retry
    </RetryButton>,
  );
  const button = screen.getByRole("button", { name: "Retry" });
  expect(button).toBeDisabled();
  expect(button).not.toHaveAttribute("aria-disabled");
});
