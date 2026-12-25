import { afterEach, describe, expect, it, vi } from "vitest";
import { installChunkReload, sending } from "./chunk-reload";

// One fake window for the whole file: the handler installs once per page.
const reload = vi.fn();
let storage: Storage | null = window.sessionStorage;
let online = true;
const fake = {
  document,
  navigator: {
    get onLine() {
      return online;
    },
  },
  location: { pathname: "/orders/1/payment", reload },
  get sessionStorage() {
    if (!storage) throw new DOMException("denied", "SecurityError");
    return storage;
  },
  addEventListener: window.addEventListener.bind(window),
} as unknown as Window;
installChunkReload(fake);

const fail = (message: string) => {
  const event = new Event("vite:preloadError", { cancelable: true });
  Object.assign(event, { payload: new Error(message) });
  window.dispatchEvent(event);
};

afterEach(() => {
  reload.mockClear();
  storage = window.sessionStorage;
  online = true;
  window.sessionStorage.clear();
  document.body.innerHTML = "";
});

describe("chunk reload (card #442)", () => {
  it("reloads once for a failed chunk, then leaves the error page", () => {
    fail("Failed to fetch dynamically imported module: /assets/checkout-a1.js");
    expect(reload).toHaveBeenCalledTimes(1);
    fail("Failed to fetch dynamically imported module: /assets/checkout-a1.js");
    expect(reload).toHaveBeenCalledTimes(1);
    fail("Failed to fetch dynamically imported module: /assets/messages-b2.js");
    expect(reload).toHaveBeenCalledTimes(2);
  });

  it("never reloads while a payment or message is being sent", async () => {
    let finish!: () => void;
    const sent = sending(new Promise<void>((r) => (finish = r)));
    fail("Failed to fetch dynamically imported module: /assets/c3.js");
    expect(reload).not.toHaveBeenCalled();
    finish();
    await sent;
    fail("Failed to fetch dynamically imported module: /assets/c3.js");
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("keeps typed text: no reload while a field holds what was typed", () => {
    const field = document.createElement("textarea");
    field.setAttribute("aria-label", "Message");
    document.body.append(field);
    field.value = "My account is ready";
    field.dispatchEvent(new Event("input", { bubbles: true }));
    fail("Failed to fetch dynamically imported module: /assets/d4.js");
    expect(reload).not.toHaveBeenCalled();
    field.value = "";
    fail("Failed to fetch dynamically imported module: /assets/d4.js");
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("does not reload when session storage is unavailable", () => {
    storage = null;
    fail("Failed to fetch dynamically imported module: /assets/e5.js");
    expect(reload).not.toHaveBeenCalled();
  });

  it("does not reload while offline, so the app's offline page stays", () => {
    online = false;
    fail("Failed to fetch dynamically imported module: /assets/f6.js");
    expect(reload).not.toHaveBeenCalled();
    online = true;
    fail("Failed to fetch dynamically imported module: /assets/f6.js");
    expect(reload).toHaveBeenCalledTimes(1);
  });
});
