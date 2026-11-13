import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it } from "vitest";
import {
  onScreenKeyboardOpen,
  useOnScreenKeyboard,
} from "./on-screen-keyboard";

class FakeViewport extends EventTarget {
  height = 800;
  scale = 1;
}
let viewport: FakeViewport;
const original = Object.getOwnPropertyDescriptor(window, "visualViewport");
beforeEach(() => {
  viewport = new FakeViewport();
  Object.defineProperty(window, "visualViewport", {
    configurable: true,
    value: viewport,
  });
  Object.defineProperty(window, "innerHeight", {
    configurable: true,
    value: 800,
  });
});
afterEach(() => {
  if (original) Object.defineProperty(window, "visualViewport", original);
  else Reflect.deleteProperty(window, "visualViewport");
  document.body.innerHTML = "";
});

function Probe() {
  const open = useOnScreenKeyboard();
  return (
    <>
      <input aria-label="Zone ID" />
      <input aria-label="Agree" type="checkbox" />
      <output>{open ? "keyboard open" : "keyboard closed"}</output>
    </>
  );
}

it("reports a keyboard only while a typing field has focus and the viewport shrinks", () => {
  render(<Probe />);
  expect(screen.getByText("keyboard closed")).toBeInTheDocument();
  act(() => {
    screen.getByLabelText("Zone ID").focus();
  });
  // Focus alone (a hardware keyboard, a desktop) keeps the bar.
  expect(screen.getByText("keyboard closed")).toBeInTheDocument();
  act(() => {
    viewport.height = 420;
    viewport.dispatchEvent(new Event("resize"));
  });
  expect(screen.getByText("keyboard open")).toBeInTheDocument();
  act(() => {
    screen.getByLabelText("Zone ID").blur();
  });
  expect(screen.getByText("keyboard closed")).toBeInTheDocument();
});

it("ignores pinch zoom, toolbars and non-typing controls", () => {
  render(<Probe />);
  const field = screen.getByLabelText("Zone ID");
  field.focus();
  // Pinch zoom: the visual viewport shrinks by its scale.
  viewport.height = 400;
  viewport.scale = 2;
  expect(onScreenKeyboardOpen()).toBe(false);
  // A browser toolbar sliding in.
  viewport.height = 720;
  viewport.scale = 1;
  expect(onScreenKeyboardOpen()).toBe(false);
  viewport.height = 420;
  expect(onScreenKeyboardOpen()).toBe(true);
  screen.getByLabelText("Agree").focus();
  expect(onScreenKeyboardOpen()).toBe(false);
});
