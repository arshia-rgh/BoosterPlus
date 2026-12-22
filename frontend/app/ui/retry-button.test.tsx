import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { APIError } from "../identity/api";
import { RegionError } from "./feedback";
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

// Card #753: the wait disables the pressed button, so focus goes to the error.
it("moves focus to its error when a retry has to wait", () => {
  const panel = (deadline: number | undefined, busy: boolean) => (
    <section>
      <p role="alert">Too many requests.</p>
      <div>
        <RetryButton deadline={deadline} onRetry={() => undefined} busy={busy}>
          Retry
        </RetryButton>
      </div>
    </section>
  );
  const { rerender } = render(panel(undefined, false));
  const button = screen.getByRole("button", { name: "Retry" });
  button.focus();
  rerender(panel(undefined, true));
  expect(button).toHaveFocus();
  rerender(panel(Date.now() + 60_000, false));
  expect(button).toBeDisabled();
  expect(screen.getByRole("alert")).toHaveFocus();
});

it("moves focus to a region's error when its retry has to wait", () => {
  const region = (error: APIError) => (
    <RegionError error={error} message="No wallet." retry={() => undefined} />
  );
  const { rerender } = render(region(new APIError("Failed.")));
  const button = screen.getByRole("button", { name: "Try again" });
  button.focus();
  rerender(
    region(
      Object.assign(new APIError("Failed."), { retryAt: Date.now() + 60_000 }),
    ),
  );
  expect(button).toBeDisabled();
  expect(screen.getByRole("alert")).toHaveFocus();
});

it("leaves focus alone when a background read has to wait", () => {
  const region = (error: APIError) => (
    <RegionError error={error} message="No wallet." retry={() => undefined} />
  );
  const { rerender } = render(region(new APIError("Failed.")));
  rerender(
    region(
      Object.assign(new APIError("Failed."), { retryAt: Date.now() + 60_000 }),
    ),
  );
  expect(screen.getByRole("button", { name: "Try again" })).toBeDisabled();
  expect(document.body).toHaveFocus();
});
