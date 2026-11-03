import { useRef, useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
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
  fireEvent(
    screen.getByRole("dialog"),
    new Event("cancel", { cancelable: true }),
  );
  expect(screen.getByRole("dialog", { name: "Request review" })).toBeVisible();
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
