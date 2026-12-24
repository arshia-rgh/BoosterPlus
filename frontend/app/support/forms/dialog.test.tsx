import "../../../tests/dialog";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useState } from "react";
import { expect, it, vi } from "vitest";
import { FormDialog, useFormGuard } from "./dialog";

function Guarded({
  dirty = false,
  busy = false,
  uncertain = false,
}: {
  dirty?: boolean;
  busy?: boolean;
  uncertain?: boolean;
}) {
  useFormGuard(dirty, busy, uncertain);
  return <input aria-label="Answer" />;
}

it("keeps the chat-form layout and blocks closing while busy without busy copy", () => {
  const close = vi.fn();
  const { rerender } = render(
    <FormDialog title="Access request" close={close}>
      <Guarded busy />
    </FormDialog>,
  );
  const dialog = screen.getByRole("dialog", { name: "Access request" });
  expect(dialog).toHaveClass("chat-form-dialog");
  expect(dialog).not.toHaveClass("form-dialog-sticky");
  expect(screen.getByRole("button", { name: "Close form" })).toBeDisabled();
  rerender(
    <FormDialog title="Access request" close={close}>
      <Guarded dirty />
    </FormDialog>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Close form" }));
  expect(
    screen.getByRole("heading", { name: "Discard this draft?" }),
  ).toBeInTheDocument();
  expect(
    screen.getByText("Your unsent entries will be cleared."),
  ).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Discard draft" }));
  expect(close).toHaveBeenCalledOnce();
});

it("uses the sticky layout with per-reason prompts, including a running action", () => {
  const close = vi.fn();
  function Host() {
    const [busy, setBusy] = useState(true);
    return (
      <FormDialog
        title="Sell your account"
        className="sell-dialog"
        close={close}
        header={<p>Step 1 of 3</p>}
        footer={
          <button
            type="button"
            onClick={() => {
              setBusy(false);
            }}
          >
            Finish
          </button>
        }
        confirm={{
          busy: {
            title: "Upload in progress",
            body: "Closing stops it.",
            stay: "Keep uploading",
            leave: "Stop and close",
          },
          dirty: {
            title: "Discard unsaved changes?",
            body: "Your saved draft stays.",
            stay: "Return to form",
            leave: "Discard changes",
          },
        }}
      >
        <Guarded busy={busy} dirty />
      </FormDialog>
    );
  }
  render(<Host />);
  const dialog = screen.getByRole("dialog", { name: "Sell your account" });
  expect(dialog).toHaveClass(
    "chat-form-dialog",
    "form-dialog-sticky",
    "sell-dialog",
  );
  expect(dialog.querySelector(".form-dialog-head")).toHaveTextContent(
    "Step 1 of 3",
  );
  expect(dialog.querySelector(".form-dialog-foot")).toContainElement(
    screen.getByRole("button", { name: "Finish" }),
  );
  const closeButton = screen.getByRole("button", { name: "Close form" });
  expect(closeButton).toBeEnabled();
  fireEvent.click(closeButton);
  expect(
    screen.getByRole("heading", { name: "Upload in progress" }),
  ).toHaveFocus();
  expect(dialog.querySelector(".form-dialog-foot")).toHaveAttribute("hidden");
  fireEvent.click(screen.getByRole("button", { name: "Keep uploading" }));
  expect(close).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Finish" }));
  fireEvent.click(closeButton);
  expect(
    screen.getByRole("heading", { name: "Discard unsaved changes?" }),
  ).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Discard changes" }));
  expect(close).toHaveBeenCalledOnce();
});

it("goes back to the footer's button when the fields are locked", async () => {
  render(
    <FormDialog
      title="Reserve"
      close={vi.fn()}
      footer={<button type="button">Retry</button>}
    >
      <fieldset disabled>
        <Guarded uncertain />
      </fieldset>
    </FormDialog>,
  );
  const retry = screen.getByRole("button", { name: "Retry" });
  const leave = screen.getByRole("button", { name: "Close form" });
  for (const from of [retry, leave]) {
    from.focus();
    fireEvent.click(leave);
    expect(retry).not.toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Return to form" }));
    await waitFor(() => {
      expect(retry).toHaveFocus();
    });
    // Enter still held from the way back doesn't press it.
    expect(fireEvent.keyDown(retry, { key: "Enter", repeat: true })).toBe(
      false,
    );
  }
});

it("focuses the title only after showModal when asked, and never by default", () => {
  const { unmount } = render(
    <FormDialog title="Review" close={vi.fn()} focusTitle footer={<p>Foot</p>}>
      <p>Body</p>
    </FormDialog>,
  );
  const title = screen.getByRole("heading", { name: "Review" });
  expect(title.closest("dialog")).toHaveAttribute("open");
  expect(title).toHaveFocus();
  unmount();
  render(
    <FormDialog title="Plain" close={vi.fn()}>
      <p>Body</p>
    </FormDialog>,
  );
  const plain = screen.getByRole("heading", { name: "Plain" });
  expect(plain).not.toHaveFocus();
  expect(plain).not.toHaveAttribute("tabindex");
});

it("closes natively while suspended, keeps its contents and reopens", () => {
  const view = (suspended: boolean) => (
    <FormDialog title="Review" close={vi.fn()} suspended={suspended}>
      <input aria-label="Answer" />
    </FormDialog>
  );
  const { rerender } = render(view(false));
  const input = screen.getByLabelText("Answer");
  fireEvent.change(input, { target: { value: "kept" } });
  rerender(view(true));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  rerender(view(false));
  expect(screen.getByRole("dialog", { name: "Review" })).toBeInTheDocument();
  expect(screen.getByLabelText("Answer")).toHaveValue("kept");
});
