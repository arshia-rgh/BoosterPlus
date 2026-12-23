import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { followNotice } from "./switched-focus";

beforeEach(() => {
  vi.useFakeTimers();
  document.body.innerHTML = `
    <div data-switched-notice tabindex="-1">Notice</div>
    <main><button id="pay">Pay</button></main>
    <h2 tabindex="-1">Resume your request</h2>
    <button id="other">Other</button>`;
});
afterEach(() => {
  vi.useRealTimers();
});
const at = (selector: string) => {
  const element = document.querySelector<HTMLElement>(selector);
  if (!element) throw new Error(selector);
  return element;
};
const settle = () => vi.advanceTimersByTimeAsync(0);

it("brings the notice into view once, wherever the pressed button is", async () => {
  const scroll = vi.spyOn(at("[data-switched-notice]"), "scrollIntoView");
  followNotice(at("#pay"));
  at("#other").remove();
  await settle();
  expect(scroll).toHaveBeenCalledOnce();
  expect(document.body).toHaveFocus();
});

/** Each time the notice is brought into view from now on. */
const shows = () => vi.spyOn(at("[data-switched-notice]"), "scrollIntoView");
const scrollAway = () => document.dispatchEvent(new Event("scroll"));

it("brings the notice back when the page puts an old scroll position back", async () => {
  followNotice(at("#pay"));
  // Long after, as when the review closes only once its answer is in.
  await vi.advanceTimersByTimeAsync(3000);
  const show = shows();
  scrollAway();
  expect(show).not.toHaveBeenCalled();
  at("main").replaceChildren();
  await settle();
  show.mockClear(); // Taking the focus shows it too.
  scrollAway();
  expect(show).toHaveBeenCalledOnce();
  await vi.advanceTimersByTimeAsync(2100);
  scrollAway();
  expect(show).toHaveBeenCalledOnce();
});

it("lets the person scroll away from the notice", async () => {
  followNotice(at("#pay"));
  await settle();
  const show = shows();
  scrollAway();
  expect(show).toHaveBeenCalledOnce();
  document.body.dispatchEvent(new Event("wheel", { bubbles: true }));
  scrollAway();
  expect(show).toHaveBeenCalledOnce();
  // Their wheel does not cost them the focus when the form then goes.
  at("main").replaceChildren();
  await settle();
  expect(at("[data-switched-notice]")).toHaveFocus();
});

it("leaves the focus where it is while the pressed button is still there", async () => {
  // Safari does not focus a clicked button.
  followNotice(at("#pay"));
  await settle();
  expect(document.body).toHaveFocus();
  at("#other").focus();
  await settle();
  expect(at("#other")).toHaveFocus();
});

it.each([
  [
    "is replaced",
    () => {
      at("main").replaceChildren();
    },
  ],
  [
    "is hidden with its form",
    () => {
      at("main").hidden = true;
    },
  ],
])("takes the focus when the pressed button %s", async (_, lose) => {
  at("#pay").focus();
  followNotice(at("#pay"));
  lose();
  await settle();
  expect(at("[data-switched-notice]")).toHaveFocus();
  // The new page's own heading comes up next.
  at("h2").focus();
  await settle();
  expect(at("[data-switched-notice]")).toHaveFocus();
});

it.each(["keydown", "pointerdown", "click"])(
  "gives the focus back to the person on %s",
  async (action) => {
    followNotice(at("#pay"));
    at("main").replaceChildren();
    await settle();
    document.body.dispatchEvent(new Event(action, { bubbles: true }));
    at("#other").focus();
    await settle();
    expect(at("#other")).toHaveFocus();
  },
);

it("lets a screen reader move on once the page has settled", async () => {
  followNotice(at("#pay"));
  at("main").replaceChildren();
  await vi.advanceTimersByTimeAsync(2000);
  at("#other").focus();
  await settle();
  expect(at("#other")).toHaveFocus();
  // The notice moves under the page's own title: a lost focus follows it.
  at("#other").remove();
  await settle();
  expect(at("[data-switched-notice]")).toHaveFocus();
});

it("closes a window that comes back over the notice", async () => {
  followNotice(at("#pay"));
  at("main").replaceChildren();
  await vi.advanceTimersByTimeAsync(5000);
  const dialog = document.createElement("dialog");
  dialog.open = true;
  dialog.innerHTML = "<input>";
  dialog.addEventListener("cancel", () => {
    dialog.remove();
  });
  document.body.append(dialog);
  at("input").focus();
  await settle();
  expect(dialog.isConnected).toBe(false);
  expect(at("[data-switched-notice]")).toHaveFocus();
});

it("keeps the window that shows the notice itself", async () => {
  const dialog = document.createElement("dialog");
  dialog.open = true;
  const cancelled = vi.fn();
  dialog.addEventListener("cancel", cancelled);
  dialog.innerHTML =
    '<button>Reserve</button><div data-switched-notice tabindex="-1"></div>';
  document.body.append(dialog);
  followNotice(at("dialog button"));
  at("dialog button").remove();
  await settle();
  expect(at("dialog [data-switched-notice]")).toHaveFocus();
  expect(cancelled).not.toHaveBeenCalled();
});
