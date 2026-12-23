import { focusValidationTarget } from "../ui/form-validation";

/** How long the page may still settle, taking the focus or scrolling away. */
const settling = 2000;
const away = "[hidden], dialog:not([open])";
let stop = () => {};

/**
 * Moves the focus to the "signed in as someone else" notice once `pressed`,
 * the button that was refused, has gone with its form (#862). The page is read
 * again for the new person a moment later, so its own headings and windows may
 * open over the notice, and the router may put back an old scroll position,
 * until then. The person's next action ends it.
 */
export function followNotice(pressed: Element) {
  stop();
  let seen = false;
  let lost = false;
  let settled = false;
  let scrolled = false;
  let timer = 0;
  const asked = new WeakSet<Element>();
  const settle = () => {
    settled = false;
    window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      settled = true;
    }, settling);
  };
  const find = () => {
    const notices = [
      ...document.querySelectorAll<HTMLElement>("[data-switched-notice]"),
    ].filter((item) => !item.closest(away));
    return notices.find((item) => item.closest("dialog")) ?? notices.at(0);
  };
  // The pressed button may be in a bar far from the notice.
  const show = () => {
    if (!settled && !scrolled)
      find()?.scrollIntoView({ block: "nearest", behavior: "instant" });
  };
  const check = () => {
    const notice = find();
    const gone = !pressed.isConnected || !!pressed.closest(away);
    if (!notice) {
      lost ||= gone;
      return;
    }
    if (!seen) {
      seen = true;
      settle();
      show();
    }
    // Gone for good, or hidden for a while as a saved order is looked up.
    if (gone && !lost) {
      lost = true;
      settle();
    }
    if (!lost) return;
    // A window the address keeps open comes back for the new person and would
    // cover the notice: close it, as Escape does.
    for (const dialog of document.querySelectorAll("dialog[open]"))
      if (!dialog.contains(notice) && !asked.has(dialog)) {
        asked.add(dialog);
        settle();
        dialog.dispatchEvent(new Event("cancel", { cancelable: true }));
      }
    // Later, only a lost focus is brought back: a screen reader can move it
    // without a key or press the page hears about.
    const active = document.activeElement;
    if (active !== notice && (!settled || !active || active === document.body))
      focusValidationTarget(notice);
  };
  const soon = () => {
    queueMicrotask(check);
  };
  const page = new MutationObserver(check);
  page.observe(document.body, {
    childList: true,
    subtree: true,
    attributeFilter: ["hidden", "open"],
  });
  const wheel = () => {
    scrolled = true;
  };
  const actions = ["keydown", "pointerdown", "click"] as const;
  const end = () => {
    stop();
  };
  document.addEventListener("focusin", soon);
  document.addEventListener("scroll", show, true);
  document.addEventListener("wheel", wheel, { capture: true, passive: true });
  for (const action of actions) document.addEventListener(action, end, true);
  stop = () => {
    page.disconnect();
    window.clearTimeout(timer);
    document.removeEventListener("focusin", soon);
    document.removeEventListener("scroll", show, true);
    document.removeEventListener("wheel", wheel, true);
    for (const action of actions)
      document.removeEventListener(action, end, true);
    stop = () => {};
  };
  check();
}
