import "../../../tests/dialog";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { useRef, useState } from "react";
import { expect, it, vi } from "vitest";
import { Dialog, DialogClose } from "./dialog";
import { SegmentedControl } from "./segmented-control";

function Harness({
  onCancel,
  suspended = false,
}: {
  onCancel?: () => void;
  suspended?: boolean;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => {
          setOpen(true);
        }}
      >
        Open
      </button>
      <Dialog
        open={open}
        suspended={suspended}
        title="Edit name"
        closeLabel="Close name editor"
        size="sm"
        initialFocus="first-field"
        returnFocus
        onCancel={() => {
          onCancel?.();
          setOpen(false);
        }}
      >
        <label>
          Name <input />
        </label>
      </Dialog>
    </>
  );
}

it("opens modally, focuses the first field and returns focus to the opener", () => {
  const show = vi.spyOn(HTMLDialogElement.prototype, "showModal");
  render(<Harness />);
  const opener = screen.getByRole("button", { name: "Open" });
  opener.focus();
  fireEvent.click(opener);
  const dialog = screen.getByRole("dialog", { name: "Edit name" });
  expect(show).toHaveBeenCalledTimes(1);
  expect(dialog).toHaveAttribute("open");
  expect(dialog).toHaveAttribute("data-size", "sm");
  expect(dialog).not.toHaveAttribute("data-money-dialog");
  expect(screen.getByRole("textbox", { name: "Name" })).toHaveFocus();
  fireEvent.click(screen.getByRole("button", { name: "Close name editor" }));
  expect(dialog).not.toHaveAttribute("open");
  expect(opener).toHaveFocus();
});

it("routes Escape through onCancel instead of the native close", () => {
  const cancel = vi.fn();
  render(<Harness onCancel={cancel} />);
  fireEvent.click(screen.getByRole("button", { name: "Open" }));
  const dialog = screen.getByRole("dialog", { name: "Edit name" });
  const event = new Event("cancel", { cancelable: true });
  act(() => {
    dialog.dispatchEvent(event);
  });
  expect(event.defaultPrevented).toBe(true);
  expect(cancel).toHaveBeenCalledTimes(1);
  expect(dialog).not.toHaveAttribute("open");
});

it("leaves the top layer while suspended and resumes focus where it was", () => {
  const { rerender } = render(<Harness />);
  fireEvent.click(screen.getByRole("button", { name: "Open" }));
  const dialog = screen.getByRole("dialog", { name: "Edit name" });
  const close = screen.getByRole("button", { name: "Close name editor" });
  close.focus();
  rerender(<Harness suspended />);
  expect(dialog).not.toHaveAttribute("open");
  rerender(<Harness />);
  expect(dialog).toHaveAttribute("open");
  expect(close).toHaveFocus();
});

it("lets a caller own the focus return", () => {
  const back = vi.fn();
  function Owned() {
    const [open, setOpen] = useState(true);
    const heading = useRef<HTMLHeadingElement>(null);
    return (
      <Dialog
        open={open}
        aria-label="Owned"
        initialFocus={heading}
        returnFocus={back}
      >
        <h2 ref={heading} tabIndex={-1}>
          Owned
        </h2>
        <DialogClose
          label="Done"
          onClick={() => {
            setOpen(false);
          }}
        />
      </Dialog>
    );
  }
  render(<Owned />);
  expect(screen.getByRole("heading", { name: "Owned" })).toHaveFocus();
  fireEvent.click(screen.getByRole("button", { name: "Done" }));
  expect(back).toHaveBeenCalledTimes(1);
});

it("switches segments with aria-pressed buttons", () => {
  const change = vi.fn();
  render(
    <SegmentedControl
      label="View"
      value="a"
      onChange={change}
      options={[
        { value: "a", label: "First", controls: "first" },
        { value: "b", label: "Second" },
      ]}
    />,
  );
  expect(screen.getByRole("group", { name: "View" })).toHaveClass(
    "segmented-control",
  );
  expect(screen.getByRole("button", { name: "First" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  expect(screen.getByRole("button", { name: "First" })).toHaveAttribute(
    "aria-controls",
    "first",
  );
  fireEvent.click(screen.getByRole("button", { name: "Second" }));
  expect(change).toHaveBeenCalledWith("b");
});
