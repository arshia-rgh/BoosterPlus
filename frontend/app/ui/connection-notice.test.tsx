import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ConnectionNotice, OwnConnectionNotice } from "./connection-notice";
import {
  DialogOpen,
  setConnection,
  useOwnConnectionNotice,
  whenReleased,
  type Connection,
} from "./connection-notice-store";

const retry = vi.fn();
const dismiss = vi.fn(() => {
  setConnection(null);
});
const show = (next: Partial<Connection> | null) => {
  act(() => {
    setConnection(
      next && {
        phase: "lost",
        trying: false,
        tries: 0,
        closesAt: null,
        entry: false,
        retry,
        dismiss,
        ...next,
      },
    );
  });
  speak();
};
/** The words come back a moment after the region was emptied. */
const speak = () => {
  act(() => {
    vi.advanceTimersByTime(40);
  });
};
beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  show(null);
  fireEvent.pointerUp(document.body);
  vi.runAllTimers();
  vi.useRealTimers();
  vi.clearAllMocks();
});

it("goes from lost to trying, still lost and connected with one button", () => {
  render(<ConnectionNotice />);
  // The region is there before the words, so they are announced.
  const status = screen.getByRole("status");
  expect(status).toBeEmptyDOMElement();
  show({});
  expect(status).toHaveTextContent(
    "Connection lost. This page may be out of date.",
  );
  const button = screen.getByRole("button", { name: "Reconnect" });
  expect(status).not.toContainElement(button);
  expect(button).not.toHaveFocus();
  fireEvent.click(button);
  expect(retry).toHaveBeenCalledTimes(1);
  show({ trying: true });
  expect(button).toHaveAccessibleName("Trying…");
  fireEvent.click(button);
  expect(retry).toHaveBeenCalledTimes(1);
  show({ phase: "failed" });
  expect(status).toHaveTextContent(
    "Still no connection. This page may be out of date.",
  );
  expect(button).toHaveAccessibleName("Reconnect");
  show({ phase: "back" });
  expect(status).toHaveTextContent(
    "Connected again. Details may have changed.",
  );
  expect(button).toHaveAccessibleName("Dismiss");
  expect(screen.getByRole("button")).toBe(button);
});

it("names the time a staff page closes, and only the connection on sign-in", () => {
  render(<ConnectionNotice />);
  const at = new Date(2026, 11, 23, 14, 5).getTime();
  show({ closesAt: at });
  expect(screen.getByRole("status")).toHaveTextContent(
    "Connection lost. Reconnect by 14:05, or this page closes and unsent text is lost.",
  );
  show({ phase: "failed", closesAt: at });
  expect(screen.getByRole("status")).toHaveTextContent(
    "Still no connection. Reconnect by 14:05, or this page closes and unsent text is lost.",
  );
  show({ entry: true });
  expect(screen.getByRole("status").textContent).toBe("Connection lost.");
  show({ entry: true, phase: "back" });
  expect(screen.getByRole("status").textContent).toBe("Connected again.");
});

it("returns the focus to the control used before, or to the title", () => {
  render(
    <>
      <h1 tabIndex={-1}>Wallet</h1>
      <ConnectionNotice />
      <input aria-label="Amount" />
    </>,
  );
  show({ phase: "back" });
  const amount = screen.getByRole("textbox");
  amount.focus();
  let button = screen.getByRole("button", { name: "Dismiss" });
  button.focus();
  fireEvent.click(button);
  expect(dismiss).toHaveBeenCalledTimes(1);
  expect(amount).toHaveFocus();
  // Safari does not focus a pressed button, so the press itself counts too.
  show({ phase: "back" });
  button = screen.getByRole("button", { name: "Dismiss" });
  fireEvent.pointerDown(button);
  amount.blur();
  fireEvent.pointerUp(button);
  fireEvent.click(button);
  expect(amount).toHaveFocus();
  amount.blur();
  show({ phase: "back" });
  fireEvent.click(screen.getByRole("button", { name: "Dismiss" }));
  expect(screen.getByRole("heading")).toHaveFocus();
});

it("says the same words again after another pressed try failed, and only then", () => {
  render(<ConnectionNotice />);
  const status = screen.getByRole("status");
  const heard: (string | null)[] = [];
  const observer = new MutationObserver(() => undefined);
  observer.observe(status, {
    childList: true,
    characterData: true,
    subtree: true,
  });
  const changes = () => {
    heard.push(status.textContent);
    return observer.takeRecords().length;
  };
  show({ phase: "failed", tries: 1 });
  expect(changes()).toBeGreaterThan(0);
  show({ phase: "failed", tries: 1 });
  expect(changes()).toBe(0);
  act(() => {
    setConnection({
      phase: "failed",
      trying: false,
      tries: 2,
      closesAt: null,
      entry: false,
      retry,
      dismiss,
    });
  });
  changes();
  speak();
  changes();
  const words = "Still no connection. This page may be out of date.";
  expect(heard).toEqual([words, words, "", words]);
});

it("waits until a held key or pointer is up", () => {
  const change = vi.fn();
  whenReleased(change);
  expect(change).toHaveBeenCalledTimes(1);
  for (const [down, up] of [
    [fireEvent.pointerDown, fireEvent.pointerUp],
    [fireEvent.keyDown, fireEvent.keyUp],
    [
      fireEvent.pointerDown,
      // A native menu took the release; the pointer comes back unpressed.
      (target: Element) => fireEvent.pointerMove(target, { buttons: 0 }),
    ],
  ] as const) {
    change.mockClear();
    down(document.body);
    whenReleased(change);
    const cancelled = vi.fn();
    whenReleased(cancelled)();
    expect(change).not.toHaveBeenCalled();
    up(document.body);
    vi.runAllTimers();
    expect(change).toHaveBeenCalledTimes(1);
    expect(cancelled).not.toHaveBeenCalled();
  }
});

it("doesn't dismiss under a held Enter", () => {
  render(<ConnectionNotice />);
  show({ phase: "back" });
  const button = screen.getByRole("button");
  fireEvent.keyDown(button, { key: "Enter" });
  fireEvent.click(button);
  expect(dismiss).not.toHaveBeenCalled();
  fireEvent.keyUp(button, { key: "Enter" });
  act(() => {
    vi.runAllTimers();
  });
  expect(dismiss).toHaveBeenCalledTimes(1);
});

it("leaves the page to a part with its own notice, but not a dialog", () => {
  function Chat({ active }: { active: boolean }) {
    return <p>{useOwnConnectionNotice(active)?.phase}</p>;
  }
  const page = (active: boolean) => (
    <>
      <ConnectionNotice />
      <Chat active={active} />
    </>
  );
  const view = render(page(true));
  show({});
  expect(screen.getByText("lost")).toBeVisible();
  expect(screen.queryByRole("button")).toBeNull();
  view.rerender(page(false));
  expect(screen.getByRole("button", { name: "Reconnect" })).toBeVisible();
  view.unmount();
  render(
    <>
      <Chat active />
      <DialogOpen value>
        <ConnectionNotice />
      </DialogOpen>
    </>,
  );
  expect(screen.getByRole("button", { name: "Reconnect" })).toBeVisible();
});

it("ends Connected again with the dialog that showed it, but not a lost connection", () => {
  const page = (open: boolean) => (
    <DialogOpen value={open}>
      <ConnectionNotice />
    </DialogOpen>
  );
  const view = render(page(true));
  show({});
  view.rerender(page(false));
  expect(dismiss).not.toHaveBeenCalled();
  view.rerender(page(true));
  show({ phase: "back" });
  expect(dismiss).not.toHaveBeenCalled();
  view.rerender(page(false));
  expect(dismiss).toHaveBeenCalledTimes(1);
});

it("says when a section's page closes in place of its promise about drafts", () => {
  render(
    <>
      <ConnectionNotice />
      <OwnConnectionNotice>Your drafts stay in memory.</OwnConnectionNotice>
    </>,
  );
  const drafts = () => screen.queryByText("Your drafts stay in memory.");
  expect(drafts()).toBeVisible();
  show({});
  expect(drafts()).toBeVisible();
  // The section speaks for the page.
  expect(screen.queryByRole("button")).toBeNull();
  const closesAt = new Date(2026, 11, 23, 14, 5).getTime();
  show({ closesAt });
  expect(drafts()).toBeNull();
  expect(screen.getByText(/Reconnect by 14:05/)).toBeVisible();
  show({ closesAt, phase: "back" });
  expect(drafts()).toBeVisible();
});
