import "../../../tests/dialog";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { useEffect, useRef, useState } from "react";
import { expect, it, vi } from "vitest";
import { Dialog, DialogClose, DialogsSuspended } from "./dialog";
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

it("steps aside with the part of the page around it (#981)", () => {
  const view = (hidden: boolean) => (
    <DialogsSuspended value={hidden}>
      <div hidden={hidden}>
        <Harness />
      </div>
    </DialogsSuspended>
  );
  const { rerender } = render(view(false));
  fireEvent.click(screen.getByRole("button", { name: "Open" }));
  const dialog = screen.getByRole("dialog", { name: "Edit name" });
  const name = screen.getByRole("textbox", { name: "Name" });
  fireEvent.change(name, { target: { value: "Aria" } });
  rerender(view(true));
  expect(dialog).not.toHaveAttribute("open");
  rerender(view(false));
  expect(dialog).toHaveAttribute("open");
  expect(name).toHaveValue("Aria");
  expect(name).toHaveFocus();
});

it("goes back under a dialog that was opened after it (#994)", async () => {
  const onClose = vi.fn();
  function Page({ aside = false, form = true }) {
    return (
      <>
        <Dialog open={form} suspended={aside} title="Form">
          <input aria-label="Answer" />
        </Dialog>
        <Dialog title="Confirm it’s you" onClose={onClose}>
          <input aria-label="Code" />
        </Dialog>
      </>
    );
  }
  // The last one shown is on top.
  const shown = vi.spyOn(HTMLDialogElement.prototype, "showModal");
  const top = () => shown.mock.contexts.at(-1);
  const page = render(<Page />);
  const form = screen.getByRole("dialog", { name: "Form" });
  const code = screen.getByRole("dialog", { name: "Confirm it’s you" });
  const field = screen.getByLabelText("Code");
  field.focus();
  fireEvent.change(field, { target: { value: "123" } });
  page.rerender(<Page aside />);
  expect(form).not.toHaveAttribute("open");
  await act(async () => {
    page.rerender(<Page />);
    await Promise.resolve();
  });
  expect(form).toHaveAttribute("open");
  expect(code).toHaveAttribute("open");
  expect(top()).toBe(code);
  expect(field).toHaveFocus();
  expect(field).toHaveValue("123");
  expect(onClose).not.toHaveBeenCalled();
  // Closed and opened anew, the form is the later one.
  page.rerender(<Page form={false} />);
  page.rerender(<Page />);
  expect(top()).toBe(form);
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

/** The next Escape in a row: the page can't refuse it. */
async function forceClose(dialog: HTMLDialogElement) {
  await act(async () => {
    dialog.dispatchEvent(new Event("cancel", { cancelable: false }));
    // Browsers run the page's pending work before they close the dialog.
    await Promise.resolve();
    dialog.close();
    await Promise.resolve();
  });
}

function Asks({
  onClose,
  onCancel,
  suspended,
}: {
  onClose: () => void;
  onCancel?: ((element: HTMLDialogElement | null) => void) | undefined;
  suspended?: boolean;
}) {
  const [asking, setAsking] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const question = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (asking) question.current?.focus();
  }, [asking]);
  return (
    <Dialog
      ref={dialog}
      title="Unsaved"
      initialFocus="heading"
      suspended={suspended}
      onClose={onClose}
      onCancel={() => {
        if (onCancel) onCancel(dialog.current);
        else setAsking(true);
      }}
    >
      {asking && (
        <h3 ref={question} tabIndex={-1}>
          Discard this draft?
        </h3>
      )}
      <input aria-label="Note" />
    </Dialog>
  );
}

it("comes back on its question, and its owner never hears that it closed", async () => {
  const onClose = vi.fn();
  render(<Asks onClose={onClose} />);
  const dialog = screen.getByRole<HTMLDialogElement>("dialog");
  fireEvent.change(screen.getByLabelText("Note"), {
    target: { value: "Keep this" },
  });
  for (let press = 0; press < 3; press++) {
    await forceClose(dialog);
    expect(dialog).toHaveAttribute("open");
    expect(
      screen.getByRole("heading", { name: "Discard this draft?" }),
    ).toHaveFocus();
  }
  expect(screen.getByLabelText("Note")).toHaveValue("Keep this");
  expect(onClose).not.toHaveBeenCalled();
  // A later close by the page itself is a real one.
  await act(async () => {
    dialog.close();
    await Promise.resolve();
  });
  expect(dialog).not.toHaveAttribute("open");
  expect(onClose).toHaveBeenCalledTimes(1);
});

it("comes back with the focus where it was while its owner refuses to close", async () => {
  const onClose = vi.fn();
  // What a dialog does while something is being sent.
  render(<Asks onClose={onClose} onCancel={() => undefined} />);
  screen.getByLabelText("Note").focus();
  const dialog = screen.getByRole<HTMLDialogElement>("dialog");
  await forceClose(dialog);
  expect(dialog).toHaveAttribute("open");
  expect(screen.getByLabelText("Note")).toHaveFocus();
  expect(onClose).not.toHaveBeenCalled();
});

it("stays closed when its owner accepts that second Escape", async () => {
  render(<Harness />);
  fireEvent.click(screen.getByRole("button", { name: "Open" }));
  const dialog = screen.getByRole<HTMLDialogElement>("dialog");
  await forceClose(dialog);
  expect(dialog).not.toHaveAttribute("open");
});

it("stays closed when its owner closes the element itself", async () => {
  const onClose = vi.fn();
  render(<Asks onClose={onClose} onCancel={(element) => element?.close()} />);
  const dialog = screen.getByRole<HTMLDialogElement>("dialog");
  await forceClose(dialog);
  expect(dialog).not.toHaveAttribute("open");
  expect(onClose).toHaveBeenCalledTimes(1);
});

it("stays closed when the page suspends or removes it on that Escape", async () => {
  function Page({ remove }: { remove: boolean }) {
    const [left, setLeft] = useState(false);
    return remove && left ? null : (
      <Asks
        onClose={() => undefined}
        suspended={left}
        onCancel={() => {
          setLeft(true);
        }}
      />
    );
  }
  const show = vi.spyOn(HTMLDialogElement.prototype, "showModal");
  const page = render(<Page remove={false} />);
  const suspended = screen.getByRole<HTMLDialogElement>("dialog");
  await forceClose(suspended);
  expect(suspended).not.toHaveAttribute("open");
  page.unmount();
  render(<Page remove />);
  await forceClose(screen.getByRole<HTMLDialogElement>("dialog"));
  expect(screen.queryByRole("dialog", { hidden: true })).toBeNull();
  expect(show).toHaveBeenCalledTimes(2);
});

it("closes on the first Escape when it asks nothing", async () => {
  const onClose = vi.fn();
  render(
    <Dialog title="Filters" onClose={onClose}>
      Text
    </Dialog>,
  );
  const dialog = screen.getByRole<HTMLDialogElement>("dialog");
  const escape = new Event("cancel", { cancelable: true });
  fireEvent(dialog, escape);
  expect(escape.defaultPrevented).toBe(false);
  await forceClose(dialog);
  expect(dialog).not.toHaveAttribute("open");
  expect(onClose).toHaveBeenCalledTimes(1);
});

it("hears nothing when a file picker inside is dismissed", () => {
  const onCancel = vi.fn();
  render(<Asks onClose={() => undefined} onCancel={onCancel} />);
  // A file field's own cancel bubbles to the dialog.
  fireEvent(
    screen.getByLabelText("Note"),
    new Event("cancel", { bubbles: true }),
  );
  expect(onCancel).not.toHaveBeenCalled();
  fireEvent(
    screen.getByRole("dialog"),
    new Event("cancel", { cancelable: true }),
  );
  expect(onCancel).toHaveBeenCalledTimes(1);
});

it("hears nothing when a dialog inside is cancelled or closed", async () => {
  const outer = { onCancel: vi.fn(), onClose: vi.fn() };
  const inner = { onCancel: vi.fn(), onClose: vi.fn() };
  render(
    <Dialog title="Outer" {...outer}>
      <Dialog title="Inner" {...inner}>
        Text
      </Dialog>
    </Dialog>,
  );
  const dialog = screen.getByRole<HTMLDialogElement>("dialog", {
    name: "Inner",
  });
  fireEvent(dialog, new Event("cancel", { cancelable: true }));
  expect(inner.onCancel).toHaveBeenCalledTimes(1);
  expect(outer.onCancel).not.toHaveBeenCalled();
  // Both close together: each owner hears its own, once.
  await act(async () => {
    screen.getByRole<HTMLDialogElement>("dialog", { name: "Outer" }).close();
    dialog.close();
    await Promise.resolve();
  });
  expect(inner.onClose).toHaveBeenCalledTimes(1);
  expect(outer.onClose).toHaveBeenCalledTimes(1);
});

it("lets the page close it after a file picker inside was dismissed", async () => {
  const onClose = vi.fn();
  render(<Asks onClose={onClose} onCancel={() => undefined} />);
  const dialog = screen.getByRole<HTMLDialogElement>("dialog");
  // A file field's own cancel bubbles to the dialog and can't be refused.
  fireEvent(
    screen.getByLabelText("Note"),
    new Event("cancel", { bubbles: true }),
  );
  await act(async () => {
    dialog.close();
    await Promise.resolve();
  });
  expect(dialog).not.toHaveAttribute("open");
  expect(onClose).toHaveBeenCalledTimes(1);
});
