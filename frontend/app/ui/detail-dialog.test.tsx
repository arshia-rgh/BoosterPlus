import { useRef, useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import "../../tests/dialog";
import { WorkspaceDialog } from "./detail-dialog";

function Example({ busy = false }: { busy?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        onClick={() => {
          setOpen(true);
        }}
      >
        Review request
      </button>
      <WorkspaceDialog
        open={open}
        title="Request review"
        busy={busy}
        onClose={() => {
          setOpen(false);
        }}
      >
        <label>
          Internal note
          <textarea defaultValue="" />
        </label>
      </WorkspaceDialog>
    </>
  );
}

it("retains the draft and restores its trigger when the review closes", () => {
  render(<Example />);
  const trigger = screen.getByRole("button", { name: "Review request" });
  trigger.focus();
  fireEvent.click(trigger);
  expect(screen.getByRole("heading", { name: "Request review" })).toHaveFocus();
  fireEvent.change(screen.getByLabelText("Internal note"), {
    target: { value: "Retain this unsent note" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Close Request review" }));
  expect(trigger).toHaveFocus();
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  fireEvent.click(trigger);
  expect(screen.getByLabelText("Internal note")).toHaveValue(
    "Retain this unsent note",
  );
});

it("keeps an in-flight decision open when Escape or Close is requested", () => {
  render(<Example busy />);
  fireEvent.click(screen.getByRole("button", { name: "Review request" }));
  expect(
    screen.getByRole("button", { name: "Close Request review" }),
  ).toBeDisabled();
  expect(
    screen.getByRole("region", { name: "Request review" }),
  ).toHaveAttribute("tabindex", "0");
  fireEvent(
    screen.getByRole("dialog"),
    new Event("cancel", { cancelable: true }),
  );
  expect(screen.getByRole("dialog", { name: "Request review" })).toBeVisible();
});

function PendingReview({ busy }: { busy: boolean }) {
  return (
    <WorkspaceDialog open title="Pending review" busy={busy} onClose={vi.fn()}>
      <button disabled={busy}>Confirm decision</button>
      <a href="#evidence">View evidence</a>
    </WorkspaceDialog>
  );
}

it.each(["disabled action", "lost document focus"])(
  "hands %s to the pending dialog content without scrolling",
  (state) => {
    const view = render(<PendingReview busy={false} />);
    const action = screen.getByRole("button", { name: "Confirm decision" });
    action.focus();
    if (state === "lost document focus") action.blur();
    const content = screen.getByRole("region", { name: "Pending review" });
    const focus = vi.spyOn(content, "focus");
    view.rerender(<PendingReview busy />);
    expect(content).toHaveFocus();
    expect(focus).toHaveBeenCalledWith({ preventScroll: true });
    expect(action).toBeDisabled();
    expect(
      screen.getByRole("button", { name: "Close Pending review" }),
    ).toBeDisabled();
    view.rerender(<PendingReview busy={false} />);
    expect(content).toHaveFocus();
    expect(action).toBeEnabled();
  },
);

it("keeps a valid focused control when a dialog becomes busy", () => {
  const view = render(<PendingReview busy={false} />);
  const evidence = screen.getByRole("link", { name: "View evidence" });
  evidence.focus();
  view.rerender(<PendingReview busy />);
  expect(evidence).toHaveFocus();
});

it("does not take focus from another open dialog during a pending update", () => {
  function TwoReviews({ busy }: { busy: boolean }) {
    return (
      <>
        <PendingReview busy={busy} />
        <WorkspaceDialog open title="Other review" onClose={vi.fn()}>
          <button>Continue other review</button>
        </WorkspaceDialog>
      </>
    );
  }
  const view = render(<TwoReviews busy={false} />);
  const other = screen.getByRole("button", { name: "Continue other review" });
  other.focus();
  view.rerender(<TwoReviews busy />);
  expect(other).toHaveFocus();
});

it("returns a directly opened detail to its page fallback when there was no trigger", () => {
  function DirectLink() {
    const fallback = useRef<HTMLHeadingElement>(null);
    const [open, setOpen] = useState(true);
    return (
      <>
        <h1 ref={fallback} tabIndex={-1}>
          Wallet
        </h1>
        <WorkspaceDialog
          open={open}
          title="Receipt"
          onClose={() => {
            setOpen(false);
          }}
          fallbackFocus={fallback}
        >
          Selected receipt
        </WorkspaceDialog>
      </>
    );
  }
  render(<DirectLink />);
  fireEvent.click(screen.getByRole("button", { name: "Close Receipt" }));
  expect(screen.getByRole("heading", { name: "Wallet" })).toHaveFocus();
});
