import { render } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { useAnchoredPopover } from "./popover-anchor";

function Menu() {
  useAnchoredPopover("anchored");
  return (
    <>
      <button type="button" popoverTarget="anchored">
        Open
      </button>
      <div id="anchored" popover="auto">
        List
      </div>
    </>
  );
}

function rect(top: number, height: number, left = 0, width = 0) {
  return {
    top,
    bottom: top + height,
    height,
    left,
    right: left + width,
    width,
  } as DOMRect;
}

function EndMenu() {
  useAnchoredPopover("ending", true);
  return (
    <>
      <button type="button" popoverTarget="ending">
        Open
      </button>
      <div id="ending" popover="auto">
        List
      </div>
    </>
  );
}

it("ends the list under its control's end in page coordinates, inside the window", () => {
  vi.stubGlobal("requestAnimationFrame", () => 1);
  vi.stubGlobal("scrollX", 0);
  Object.defineProperty(document.documentElement, "clientWidth", {
    configurable: true,
    value: 1920,
  });
  const { container } = render(<EndMenu />);
  const trigger = container.querySelector("button") as HTMLElement;
  const menu = container.querySelector("#ending") as HTMLElement;
  const open = () => {
    menu.dispatchEvent(
      Object.assign(new Event("beforetoggle"), { newState: "open" }),
    );
  };
  // The centred header's account button ends 336 px from the window's end.
  trigger.getBoundingClientRect = () => rect(14, 44, 1540, 44);
  menu.getBoundingClientRect = () => rect(0, 300, 0, 280);
  open();
  expect(menu.style.getPropertyValue("--menu-end")).toBe("336px");
  // A control near the start: the list stays inside the page's gutter.
  menu.style.setProperty("--wrap-margin", "16px");
  trigger.getBoundingClientRect = () => rect(14, 44, 0, 100);
  open();
  expect(menu.style.getPropertyValue("--menu-end")).toBe("1624px");
  // A control at the very end keeps the gutter too.
  trigger.getBoundingClientRect = () => rect(14, 44, 1916, 4);
  open();
  expect(menu.style.getPropertyValue("--menu-end")).toBe("16px");
  vi.unstubAllGlobals();
});

it("places the list in page coordinates under its control, and above it before it paints when there is no room below", () => {
  const frames: FrameRequestCallback[] = [];
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
    frames.push(callback);
    return frames.length;
  });
  vi.stubGlobal("innerHeight", 800);
  vi.stubGlobal("scrollY", 500);
  const { container } = render(<Menu />);
  const trigger = container.querySelector("button") as HTMLElement;
  const menu = container.querySelector("#anchored") as HTMLElement;
  const open = () => {
    menu.dispatchEvent(
      Object.assign(new Event("beforetoggle"), { newState: "open" }),
    );
  };
  // Hidden before it opens: no height yet.
  menu.getBoundingClientRect = () => rect(0, 0);
  trigger.getBoundingClientRect = () => rect(100, 44);
  open();
  expect(menu.style.getPropertyValue("--menu-top")).toBe("652px");
  // A footer control near the bottom: shown, the list is 300 px tall, and
  // the frame before its first paint moves it above the control.
  trigger.getBoundingClientRect = () => rect(700, 44);
  open();
  menu.getBoundingClientRect = () => rect(0, 300);
  frames.at(-1)?.(0);
  expect(menu.style.getPropertyValue("--menu-top")).toBe("892px");
  vi.unstubAllGlobals();
});
