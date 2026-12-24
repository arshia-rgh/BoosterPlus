import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useEffect } from "react";
import { z } from "zod";
import {
  createMemoryRouter,
  MemoryRouter,
  RouterProvider,
  useNavigate,
} from "react-router";
import Identity from "./identity";
import { registerVerification } from "./action-verification";
import { ActionVerificationDialog } from "./action-verification-dialog";
import { command, get, post, reachable } from "./api";
import { reconnectedEvent, signedOutEvent, type Portal } from "./portal";
import { useConnection } from "../ui/connection-notice-store";
import { reloadIfReachable, useRefreshOnReturn } from "../ui/refresh-on-return";
import { useSellingProgress } from "../submissions/selling-progress";
import BoosterWallet from "../wallet/booster";
import { useWalletBalance } from "../wallet/balance";
import { balanceSchema } from "../wallet/model";
import { signOut } from "../account/header-account";
import WalletPage from "../wallet/page";
import Thread from "../support/thread";
import AdminOrderWorkspace from "../orders/admin-workspace";
import { BoosterOrder } from "../fulfillment/booster-workspace";
import { emptyConfiguration } from "../catalog/model";
import * as fixture from "../../tests/fixtures/wallet222/data";

const start = Date.parse("2026-12-23T10:00:00Z");
const minutes = (count: number) => count * 60_000;
const roles = { customer: "customer", booster: "booster", admin: "owner" };
const pages = {
  customer: "/account/wallet",
  booster: "/booster/wallet",
  admin: "/admin/finance",
};
const capabilities = {
  customer: "account",
  booster: "booster",
  admin: "admin",
};
const portals: Portal[] = ["customer", "booster", "admin"];
const session = (portal: Portal, id = "first-person") => ({
  portal,
  user: {
    portal,
    id,
    email: `${id}@example.test`,
    display_name: id,
    // eslint-disable-next-line security/detect-object-injection -- portal is the closed Portal union.
    role: roles[portal],
    staff_alias: "",
    suspended: false,
    mfa_enabled: true,
    notify_updates: true,
  },
  csrf_token: "a".repeat(64),
  google_enabled: false,
  google_linked: false,
  mfa_required: false,
  // eslint-disable-next-line security/detect-object-injection -- portal is the closed Portal union.
  capabilities: [capabilities[portal]],
  terms_version: "test-v1",
  terms_url: "/terms",
});
const offline = () => Promise.reject(new TypeError("Failed to fetch"));
const status =
  (code: number, body: unknown = { code: "unavailable" }) =>
  () =>
    Promise.resolve(Response.json(body, { status: code }));
const answer = (body: unknown) => () => Promise.resolve(Response.json(body));

/** The connection goes with the answer: nobody can be asked after it either. */
const cutOff = () => {
  check = offline;
  return offline();
};

let check: () => Promise<Response>;
let other: (url: string, options?: RequestInit) => Promise<Response>;
let checks: number;
let sent: string[];
const reload = vi.fn();
/** The second turn is for the words, which come a moment after the change. */
const settle = async () => {
  for (let turn = 0; turn < 2; turn++)
    await act(async () => {
      await vi.advanceTimersByTimeAsync(50);
    });
};
let leave: (path: string) => void;
function Page() {
  const navigate = useNavigate();
  useEffect(() => {
    leave = (path) => void navigate(path);
  }, [navigate]);
  useRefreshOnReturn(reload, 0);
  return <textarea aria-label="Note" />;
}
async function open(portal: Portal) {
  document.body.dataset.portal = portal;
  check = answer(session(portal));
  render(
    // eslint-disable-next-line security/detect-object-injection -- portal is the closed Portal union.
    <MemoryRouter initialEntries={[pages[portal]]}>
      <Identity
        title="Page"
        // eslint-disable-next-line security/detect-object-injection -- portal is the closed Portal union.
        capability={capabilities[portal] as "account" | "booster" | "admin"}
      >
        <Page />
      </Identity>
      <ActionVerificationDialog />
    </MemoryRouter>,
  );
  await settle();
  fireEvent.change(screen.getByLabelText("Note"), {
    target: { value: "Half a sentence" },
  });
  checks = 0;
}
async function comeBack() {
  fireEvent(window, new Event("focus"));
  await settle();
}
const says = () =>
  document.querySelector(".ui-visually-hidden[role=status]")?.textContent;
const note = () => screen.queryByLabelText<HTMLTextAreaElement>("Note");
const kept = () => {
  expect(note()).toHaveValue("Half a sentence");
};
const cleared = () => {
  expect(note()).not.toBeInTheDocument();
};

beforeEach(() => {
  vi.useFakeTimers({ now: start });
  checks = 0;
  sent = [];
  reload.mockClear();
  other = answer({});
  vi.stubGlobal("fetch", (url: string, options?: RequestInit) => {
    if (url.endsWith("/session")) {
      checks++;
      // A check that repeats without end would hang the test instead of failing it.
      return checks > 20 ? new Promise<Response>(() => undefined) : check();
    }
    if (options?.method === "POST") sent.push(url);
    return other(url, options);
  });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  delete document.body.dataset.portal;
});

describe.each(portals)(
  "the connection is lost on the %s site (#907)",
  (portal) => {
    it("keeps the page and its text when the server can't be reached", async () => {
      await open(portal);
      check = offline;
      await comeBack();
      await comeBack();
      expect(checks).toBeGreaterThan(1);
      kept();
      check = answer(session(portal));
      await comeBack();
      kept();
    });

    it.each([
      ["no session", { user: null, capabilities: [] }],
      ["another person", session(portal, "second-person")],
      ["a missing authenticator step", { mfa_required: true }],
    ])("clears the page when the check then finds %s", async (_, found) => {
      await open(portal);
      check = offline;
      await comeBack();
      kept();
      check = answer({ ...session(portal), ...found });
      await comeBack();
      // Another person gets the page too, but never the first one's text.
      expect(note()?.value ?? "").toBe("");
    });

    it.each([
      ["a server error", status(500)],
      [
        "a restarting server",
        () => Promise.resolve(new Response("<h1>502</h1>", { status: 502 })),
      ],
      [
        "no answer in time",
        () => Promise.reject(new DOMException("", "TimeoutError")),
      ],
    ])("keeps the page through %s", async (_, failing) => {
      await open(portal);
      check = failing;
      await comeBack();
      kept();
    });

    it.each([
      ["a refusal", status(403, { code: "forbidden" })],
      ["a rate limit", status(429, { code: "rate_limited" })],
      [
        "an unreadable answer",
        () => Promise.resolve(new Response("<h1>Sign in to Wi-Fi</h1>")),
      ],
      [
        "an answer for another site",
        () => answer(session(portal === "admin" ? "customer" : "admin"))(),
      ],
    ])("clears the page after %s, and asks once", async (_, failing) => {
      await open(portal);
      check = failing;
      await comeBack();
      cleared();
      expect(checks).toBe(1);
    });

    it("clears the page when a session event comes with the lost connection", async () => {
      const event = () =>
        fireEvent(
          window,
          new CustomEvent("boosterplus:session-changed", {
            detail: { portal },
          }),
        );
      // The event first.
      await open(portal);
      check = offline;
      event();
      await settle();
      cleared();
      cleanup();
      // During the check on return.
      await open(portal);
      let fail: (cause: Error) => void = () => undefined;
      check = () => new Promise((_, reject) => (fail = reject));
      fireEvent(window, new Event("focus"));
      check = offline;
      event();
      fail(new TypeError("Failed to fetch"));
      await settle();
      cleared();
      cleanup();
      // While the page stays: at once, before the next check answers.
      await open(portal);
      check = offline;
      await comeBack();
      kept();
      check = () => new Promise((_, reject) => (fail = reject));
      event();
      cleared();
      fail(new TypeError("Failed to fetch"));
      await settle();
      cleared();
    });

    const unconfirmed = () =>
      screen.queryByRole("heading", {
        name: "We couldn’t confirm that you’re signed out",
      });
    it.each([
      ["before it is sent", 0],
      ["before its answer", 1],
    ])(
      "closes the page at once when a sign-out loses the connection %s (#920)",
      async (_, requests) => {
        await open(portal);
        // What a confirmed sign-out drops: the drafts, and codes on screen.
        const drafts = [`playora.google-return.${portal}`];
        if (portal === "customer") drafts.push("playora.configuration");
        for (const draft of drafts) sessionStorage.setItem(draft, "typed");
        const dropped = vi.fn();
        window.addEventListener(signedOutEvent, dropped, { once: true });
        note()?.focus();
        if (requests) other = cutOff;
        else check = offline;
        await act(async () => {
          await command("/auth/logout").catch(() => undefined);
        });
        await settle();
        expect(sent).toHaveLength(requests);
        // Who is signed in was asked for the sign-out, and once more after it.
        expect(checks).toBe(2);
        cleared();
        expect(unconfirmed()).toHaveFocus();
        expect(dropped).toHaveBeenCalledOnce();
        for (const draft of drafts)
          expect(sessionStorage.getItem(draft)).toBeNull();
        // A try that fails too changes nothing.
        fireEvent.click(
          screen.getByRole("button", { name: "Retry connection" }),
        );
        await settle();
        expect(unconfirmed()).toBeVisible();
        // Still signed in: the page is back, without what was typed.
        check = answer(session(portal));
        fireEvent.click(
          screen.getByRole("button", { name: "Retry connection" }),
        );
        await settle();
        expect(unconfirmed()).toBeNull();
        expect(note()).toHaveValue("");
      },
    );

    it.each([
      ["403", status(403)],
      ["429", status(429)],
      [
        "nobody signed in",
        answer({ ...session(portal), user: null, capabilities: [] }),
      ],
    ])(
      "drops what is private when the check after a lost sign-out answers %s",
      async (_, next) => {
        await open(portal);
        const drafts = [`playora.google-return.${portal}`];
        if (portal === "customer") drafts.push("playora.configuration");
        for (const draft of drafts) sessionStorage.setItem(draft, "typed");
        const dropped = vi.fn();
        window.addEventListener(signedOutEvent, dropped, { once: true });
        other = () => {
          check = next;
          return offline();
        };
        await act(async () => {
          await command("/auth/logout").catch(() => undefined);
        });
        await settle();
        expect(note()).toBeNull();
        expect(unconfirmed()).toBeNull();
        expect(dropped).toHaveBeenCalledOnce();
        for (const draft of drafts)
          expect(sessionStorage.getItem(draft)).toBeNull();
      },
    );

    it("keeps the page when the server still knows the person after a lost sign-out", async () => {
      await open(portal);
      other = offline;
      await act(async () => {
        await command("/auth/logout").catch(() => undefined);
      });
      await settle();
      expect(checks).toBe(2);
      kept();
    });

    it.each(["/auth/logout", "/auth/sessions/revoke"])(
      "gives the title the focus when the button pressed for %s had none (#920)",
      async (path) => {
        await open(portal);
        other = cutOff;
        expect(document.body).toHaveFocus();
        await act(async () => {
          await command(path).catch(() => undefined);
        });
        await settle();
        expect(
          path === "/auth/logout"
            ? unconfirmed()
            : screen.getByRole("heading", { name: "Connection unavailable" }),
        ).toHaveFocus();
      },
    );

    it("opens a page closed by a lost sign-out only on a new answer (#920)", async () => {
      await open(portal);
      other = cutOff;
      await act(async () => {
        await command("/auth/logout").catch(() => undefined);
      });
      await settle();
      expect(unconfirmed()).toBeVisible();
      checks = 0;
      check = answer(session(portal));
      fireEvent(window, new Event("blur"));
      fireEvent(window, new Event("online"));
      fireEvent(document, new Event("visibilitychange"));
      await settle();
      expect(checks).toBe(0);
      expect(unconfirmed()).toBeVisible();
      check = offline;
      await comeBack();
      expect(checks).toBe(1);
      expect(unconfirmed()).toBeVisible();
      check = answer(session(portal));
      await comeBack();
      expect(checks).toBe(2);
      expect(unconfirmed()).toBeNull();
      expect(screen.queryByRole("button", { name: /Retry/ })).toBeNull();
    });

    it("lets the check after a sign-out answer before a waiting page closes", async () => {
      await open(portal);
      check = offline;
      await comeBack();
      kept();
      let late: (response: Response) => void = () => undefined;
      // The check before the sign-out fails; the one after it takes long.
      check = () => {
        check = () => new Promise((resolve) => (late = resolve));
        return offline();
      };
      const failed = vi.fn();
      void command("/auth/logout").catch(failed);
      await settle();
      fireEvent(window, new Event("focus"));
      await settle();
      // "Signing out…" until the answer is known.
      expect(failed).not.toHaveBeenCalled();
      late(Response.json(session(portal)));
      await settle();
      expect(failed).toHaveBeenCalledOnce();
      kept();
    });

    it.each([
      "/auth/logout",
      "/auth/sessions/revoke",
      "/me/google/unlink",
      "/auth/mfa/recovery-codes",
    ])(
      "reports a lost answer to %s only once the check after it has ended",
      async (path) => {
        await open(portal);
        let late: (response: Response) => void = () => undefined;
        other = () => {
          check = () => new Promise((resolve) => (late = resolve));
          return offline();
        };
        const failed = vi.fn();
        void post(path, {}, z.unknown(), portal).catch(failed);
        await settle();
        expect(failed).not.toHaveBeenCalled();
        late(Response.json(session(portal)));
        await settle();
        expect(failed).toHaveBeenCalledOnce();
        kept();
      },
    );

    it("closes a page that already waits for the connection when it is signed out", async () => {
      await open(portal);
      check = offline;
      await comeBack();
      kept();
      await act(async () => {
        await command("/auth/logout").catch(() => undefined);
      });
      await settle();
      cleared();
      expect(unconfirmed()).toBeVisible();
    });

    it.each([
      ["during", false],
      ["during and after", true],
    ])(
      "clears the page when a check was answered %s a sign-out whose answer was lost",
      async (_, after) => {
        await open(portal);
        let lose: (cause: Error) => void = () => undefined;
        other = () => new Promise((_, reject) => (lose = reject));
        const signOut = command("/auth/logout").catch(() => undefined);
        await settle();
        expect(sent).toHaveLength(1);
        // Answered while the sign-out was on its way: still signed in.
        await comeBack();
        kept();
        // This one starts before the sign-out ends and is answered after it.
        let late: (response: Response) => void = () => undefined;
        check = () => new Promise((resolve) => (late = resolve));
        if (after) fireEvent(window, new Event("focus"));
        check = offline;
        lose(new TypeError("Failed to fetch"));
        await act(() => signOut);
        await settle();
        cleared();
        late(Response.json(session(portal)));
        await settle();
        cleared();
      },
    );

    it.each([
      "/auth/sessions/revoke",
      "/auth/mfa/disable",
      "/auth/mfa/verify",
      "/auth/mfa/recovery-codes",
      "/me/google/unlink",
      "/auth/email/verify",
    ])("clears the page when the answer to %s was lost", async (path) => {
      await open(portal);
      other = cutOff;
      await act(async () => {
        await command(path).catch(() => undefined);
      });
      await settle();
      expect(sent).toHaveLength(1);
      cleared();
      // Nobody asked to sign out, so the page doesn't speak of it.
      expect(
        screen.getByRole("heading", { name: "Connection unavailable" }),
      ).toBeVisible();
    });

    it.each(["/auth/mfa/recovery-codes", "/auth/sessions/revoke"])(
      "keeps the page after %s succeeded, also without a connection later",
      async (path) => {
        await open(portal);
        other = answer(null);
        await act(async () => {
          await command(path);
        });
        await settle();
        check = offline;
        await comeBack();
        kept();
      },
    );

    it.each([
      ["a wrong code", "/auth/mfa/disable", 400, "invalid_code"],
      ["a wrong sign-in code", "/auth/mfa/verify", 400, "invalid_code"],
      [
        "a cancelled verification",
        "/auth/sessions/revoke",
        403,
        "recent_auth_required",
      ],
    ])(
      "keeps the page after %s, which ended nothing",
      async (_, path, code, name) => {
        await open(portal);
        const unregister = registerVerification(() =>
          Promise.reject(new Error("cancelled")),
        );
        other = status(code, { code: name });
        await act(async () => {
          await command(path).catch(() => undefined);
        });
        unregister();
        expect(sent).toHaveLength(1);
        check = offline;
        await comeBack();
        kept();
      },
    );

    it.each([401, 500])(
      "clears the page after a %s to a sign-out",
      async (code) => {
        await open(portal);
        other = () => {
          check = offline;
          return status(code)();
        };
        await act(async () => {
          await command("/auth/logout").catch(() => undefined);
        });
        await settle();
        cleared();
      },
    );

    it("clears the page when a refused action ends after a lost sign-out", async () => {
      await open(portal);
      let refuse: (response: Response) => void = () => undefined;
      other = () => new Promise((resolve) => (refuse = resolve));
      const removal = command("/auth/mfa/disable").catch(() => undefined);
      await settle();
      other = cutOff;
      await act(async () => {
        await command("/auth/logout").catch(() => undefined);
      });
      await settle();
      cleared();
      refuse(Response.json({ code: "invalid_code" }, { status: 400 }));
      await act(() => removal);
      await comeBack();
      cleared();
    });

    it.each([
      ["nobody", answer({ ...session(portal), user: null, capabilities: [] })],
      ["no access", status(401)],
    ])(
      "clears the page when a check found %s before a wrong code's answer",
      async (_, found) => {
        await open(portal);
        let refuse: (response: Response) => void = () => undefined;
        other = () => new Promise((resolve) => (refuse = resolve));
        const removal = command("/auth/mfa/disable").catch(() => undefined);
        await settle();
        check = found;
        await act(() => reachable());
        refuse(Response.json({ code: "invalid_code" }, { status: 400 }));
        await act(() => removal);
        check = offline;
        await comeBack();
        cleared();
      },
    );

    it("clears the page when the answer after a verification was lost", async () => {
      await open(portal);
      const unregister = registerVerification(() => {
        other = cutOff;
        return Promise.resolve();
      });
      other = status(403, { code: "recent_auth_required" });
      await act(async () => {
        await command("/auth/sessions/revoke").catch(() => undefined);
      });
      await settle();
      unregister();
      expect(sent).toHaveLength(2);
      cleared();
    });

    it("asks anew after a sign-out instead of joining an older check", async () => {
      await open(portal);
      let lose: (cause: Error) => void = () => undefined;
      other = () => new Promise((_, reject) => (lose = reject));
      void command("/auth/logout").catch(() => undefined);
      await settle();
      const unanswered: ((response: Response) => void)[] = [];
      check = () => new Promise((resolve) => unanswered.push(resolve));
      fireEvent(window, new Event("focus"));
      checks = 0;
      lose(new TypeError("Failed to fetch"));
      await settle();
      expect(checks).toBe(1);
      // What comes next joins that new check, not the older one.
      void command("/me/anything").catch(() => undefined);
      await settle();
      expect(checks).toBe(1);
      for (const late of unanswered) late(Response.json(session(portal)));
      await settle();
    });

    it("stops saying it is connected again once the person leaves the page", async () => {
      await open(portal);
      check = offline;
      await comeBack();
      check = answer(session(portal));
      await comeBack();
      expect(says()).toMatch(/^Connected again\./);
      act(() => {
        leave("/somewhere-else");
      });
      await settle();
      expect(says()).toBe("");
      act(() => {
        // eslint-disable-next-line security/detect-object-injection -- portal is the closed Portal union.
        leave(pages[portal]);
      });
      await settle();
      expect(says()).toBe("");
    });

    it("leaves no notice behind for the next page", async () => {
      await open(portal);
      check = offline;
      await comeBack();
      const { result } = renderHook(() => useConnection());
      expect(result.current?.phase).toBe("lost");
      cleanup();
      expect(renderHook(() => useConnection()).result.current).toBeNull();
    });

    it("clears the page when an action's own check was refused", async () => {
      await open(portal);
      check = status(403, { code: "forbidden" });
      await act(async () => {
        await command("/me/anything").catch(() => undefined);
      });
      expect(sent).toHaveLength(0);
      check = offline;
      await comeBack();
      cleared();
    });

    it("keeps the page when the connection breaks inside an answer", async () => {
      await open(portal);
      check = () =>
        Promise.resolve(
          new Response(
            new ReadableStream({
              start(body) {
                body.enqueue(new TextEncoder().encode('{"portal":'));
                body.error(new TypeError("network error"));
              },
            }),
          ),
        );
      await comeBack();
      kept();
      expect(reload).not.toHaveBeenCalled();
    });

    it("is connected again when another part of the page got an answer", async () => {
      await open(portal);
      check = status(502);
      await comeBack();
      expect(says()).toMatch(/^Connection lost\./);
      check = answer(session(portal));
      await act(async () => {
        await command("/me/anything").catch(() => undefined);
      });
      await settle();
      expect(says()).toBe("Connected again. Details may have changed.");
      expect(reload).toHaveBeenCalledTimes(1);
      kept();
    });

    it("says so, and only a pressed try changes the words", async () => {
      await open(portal);
      expect(says()).toBe("");
      check = offline;
      await comeBack();
      await comeBack();
      const limit = new Date(start + minutes(29)).toLocaleTimeString("en-GB", {
        hour: "2-digit",
        minute: "2-digit",
      });
      const rest =
        portal === "customer"
          ? "This page may be out of date."
          : `Reconnect by ${limit}, or this page closes and unsent text is lost.`;
      expect(says()).toBe(`Connection lost. ${rest}`);
      const button = screen.getByRole("button", { name: "Reconnect" });
      expect(button).not.toHaveFocus();
      let fail: (cause: Error) => void = () => undefined;
      check = () => new Promise((_, reject) => (fail = reject));
      fireEvent.click(button);
      expect(button).toHaveAccessibleName("Trying…");
      expect(says()).toBe(`Connection lost. ${rest}`);
      fail(new TypeError("Failed to fetch"));
      await settle();
      expect(button).toHaveAccessibleName("Reconnect");
      expect(says()).toBe(`Still no connection. ${rest}`);
      // Pressed again with Enter: the answer can be there before the key is up.
      check = offline;
      const heard: (string | null | undefined)[] = [];
      const status = document.querySelector(".ui-visually-hidden[role=status]");
      const observer = new MutationObserver(() => heard.push(says()));
      if (status)
        observer.observe(status, {
          childList: true,
          characterData: true,
          subtree: true,
        });
      fireEvent.keyDown(button, { key: "Enter" });
      fireEvent.click(button);
      await settle();
      fireEvent.keyUp(button, { key: "Enter" });
      await settle();
      await comeBack();
      observer.disconnect();
      expect(heard).toEqual(["", `Still no connection. ${rest}`]);
      check = answer(session(portal));
      note()?.focus();
      button.focus();
      fireEvent.click(button);
      await settle();
      expect(says()).toBe("Connected again. Details may have changed.");
      fireEvent.click(button);
      expect(says()).toBe("");
      expect(note()).toHaveFocus();
      kept();
    });

    it("joins a press to the silent try under way", async () => {
      await open(portal);
      check = offline;
      await comeBack();
      let fail: (cause: Error) => void = () => undefined;
      check = () => new Promise((_, reject) => (fail = reject));
      fireEvent(window, new Event("focus"));
      fireEvent.click(screen.getByRole("button", { name: "Reconnect" }));
      fail(new TypeError("Failed to fetch"));
      await settle();
      expect(says()).toMatch(/^Still no connection\./);
    });

    it.each([
      ["nothing", offline, "Connection unavailable", "Retry connection"],
      [
        "a server error",
        status(500),
        "We couldn’t check your sign-in",
        "Check sign-in again",
      ],
      [
        "a refusal",
        status(403, { code: "forbidden" }),
        "We couldn’t check your sign-in",
        "Check sign-in again",
      ],
    ])(
      "shows the panel when the first check gets %s",
      async (_, first, title, button) => {
        document.body.dataset.portal = portal;
        check = first;
        render(
          <MemoryRouter initialEntries={["/anything"]}>
            <Identity title="Page" capability="account">
              <Page />
            </Identity>
          </MemoryRouter>,
        );
        await settle();
        expect(screen.getByRole("heading", { name: title })).not.toHaveFocus();
        expect(screen.getByRole("button", { name: button })).toBeVisible();
        expect(says()).toBe("");
      },
    );

    it.each([
      ["nobody signed in", { user: null, capabilities: [] }],
      ["the authenticator step missing", { mfa_required: true }],
    ])("clears the page when an action has just found %s", async (_, found) => {
      await open(portal);
      check = answer({ ...session(portal), ...found });
      other = offline;
      await act(async () => {
        await command("/me/anything").catch(() => undefined);
      });
      check = offline;
      await comeBack();
      cleared();
    });

    it("checks by itself when the browser is online again, only while it waits", async () => {
      await open(portal);
      fireEvent(window, new Event("online"));
      await settle();
      expect(checks).toBe(0);
      check = offline;
      await comeBack();
      const before = checks;
      check = answer({ ...session(portal), user: null, capabilities: [] });
      fireEvent(window, new Event("online"));
      await settle();
      expect(checks).toBe(before + 1);
      cleared();
    });

    it("ignores an answer that arrives after a newer one", async () => {
      await open(portal);
      let late: (response: Response) => void = () => undefined;
      check = () => new Promise((resolve) => (late = resolve));
      fireEvent(window, new Event("focus"));
      check = answer({ ...session(portal), user: null, capabilities: [] });
      fireEvent(
        window,
        new CustomEvent("boosterplus:session-changed", { detail: { portal } }),
      );
      await settle();
      cleared();
      late(Response.json(session(portal)));
      await settle();
      cleared();
    });

    it("reads the page's data again only once the server answers", async () => {
      await open(portal);
      check = offline;
      await comeBack();
      expect(reload).not.toHaveBeenCalled();
      check = answer(session(portal));
      fireEvent(window, new Event("online"));
      await settle();
      expect(reload).toHaveBeenCalledTimes(1);
      kept();
      await comeBack();
      expect(reload).toHaveBeenCalledTimes(2);
    });
  },
);

describe("how long a page stays without a confirmed session (#907)", () => {
  it.each(["booster", "admin"] as const)(
    "%s: until the server's 30 idle minutes, counted from the last confirmed check",
    async (portal) => {
      await open(portal);
      await act(() => vi.advanceTimersByTimeAsync(minutes(20)));
      check = offline;
      await comeBack();
      kept();
      await act(() => vi.advanceTimersByTimeAsync(minutes(8)));
      kept();
      await act(() => vi.advanceTimersByTimeAsync(minutes(2)));
      cleared();
    },
  );

  it.each(portals)(
    "%s: a part that reads on a timer starts it while the window keeps the focus",
    async (portal) => {
      await open(portal);
      check = offline;
      const read = async () => {
        act(() => {
          reloadIfReachable(reload);
        });
        await settle();
      };
      await read();
      expect(says()).toContain("Connection lost");
      kept();
      const before = checks;
      await read();
      expect(checks).toBe(before + 1);
      expect(reload).not.toHaveBeenCalled();
      await act(() => vi.advanceTimersByTimeAsync(minutes(30)));
      if (portal === "customer") kept();
      else cleared();
    },
  );

  it("gives no extra time when the clock is set back", async () => {
    await open("admin");
    check = offline;
    await comeBack();
    kept();
    vi.setSystemTime(start - minutes(60));
    await act(() => vi.advanceTimersByTimeAsync(minutes(1)));
    cleared();
  });

  it("counts the time a computer slept, when no timer ran", async () => {
    await open("admin");
    check = offline;
    await comeBack();
    kept();
    vi.setSystemTime(start + minutes(31));
    fireEvent(document, new Event("visibilitychange"));
    cleared();
  });

  it("says why the page went, and keeps saying it until the server answers", async () => {
    await open("booster");
    const box = note();
    check = offline;
    await comeBack();
    box?.focus();
    await act(() => vi.advanceTimersByTimeAsync(minutes(30)));
    cleared();
    const title = screen.getByRole("heading", { name: "This page was closed" });
    // Not its button: a key press under way must not start anything.
    expect(title).toHaveFocus();
    expect(
      screen.getByText(
        /check whether it went through before you send it again/,
      ),
    ).toBeVisible();
    expect(says()).toBe("");
    const retry = screen.getByRole("button", { name: "Retry connection" });
    fireEvent.click(retry);
    await settle();
    expect(title).toHaveTextContent("This page was closed");
    check = answer(session("booster"));
    retry.focus();
    fireEvent.click(retry);
    await settle();
    expect(note()).toHaveValue("");
    expect(screen.getByRole("heading", { level: 1 })).toHaveFocus();
    expect(says()).toBe("");
    // The next reason is its own.
    check = offline;
    fireEvent(
      window,
      new CustomEvent("boosterplus:session-changed", {
        detail: { portal: "booster" },
      }),
    );
    await settle();
    expect(
      screen.getByRole("heading", { name: "Connection unavailable" }),
    ).toBeVisible();
  });

  it("counts from when a check began, not from when it was answered", async () => {
    await open("admin");
    await act(() => vi.advanceTimersByTimeAsync(minutes(5)));
    let late: (response: Response) => void = () => undefined;
    check = () => new Promise((resolve) => (late = resolve));
    fireEvent(window, new Event("focus"));
    vi.setSystemTime(start + minutes(9));
    late(Response.json(session("admin")));
    await settle();
    check = offline;
    vi.setSystemTime(start + minutes(33));
    await comeBack();
    kept();
    vi.setSystemTime(start + minutes(35));
    await comeBack();
    cleared();
  });

  it("counts the check before an action as a confirmed one", async () => {
    await open("admin");
    await act(() => vi.advanceTimersByTimeAsync(minutes(25)));
    await act(async () => {
      await command("/admin/anything").catch(() => undefined);
    });
    await act(() => vi.advanceTimersByTimeAsync(minutes(25)));
    check = offline;
    await comeBack();
    kept();
  });

  it("customer: a page with a money warning stays for weeks", async () => {
    await open("customer");
    check = offline;
    await comeBack();
    vi.setSystemTime(start + minutes(25 * 24 * 60));
    await comeBack();
    kept();
    vi.setSystemTime(start + minutes(31 * 24 * 60));
    await comeBack();
    cleared();
  });
});

it.each(["the connection (#907)", "the answer to the emailed code (#920)"])(
  "keeps the typed email on the sign-in page without %s",
  async (lost) => {
    document.body.dataset.portal = "customer";
    check = answer({ ...session("customer"), user: null, capabilities: [] });
    render(
      <MemoryRouter initialEntries={["/login"]}>
        <Identity title="Sign in" />
      </MemoryRouter>,
    );
    vi.useRealTimers();
    const email = await screen.findByLabelText("Email address");
    fireEvent.change(email, { target: { value: "person@example.test" } });
    if (lost.includes("code")) {
      other = cutOff;
      await act(async () => {
        await command("/auth/email/verify").catch(() => undefined);
      });
      expect(sent).toHaveLength(1);
    } else {
      check = offline;
      fireEvent(window, new Event("focus"));
    }
    await act(() => new Promise((resolve) => setTimeout(resolve, 20)));
    expect(screen.getByLabelText("Email address")).toHaveValue(
      "person@example.test",
    );
  },
);

describe("a money request whose answer was lost (#859, #907)", () => {
  // jsdom has no modal dialogs; open it the way a browser would.
  const modal = {
    showModal(this: HTMLDialogElement) {
      this.open = true;
    },
    close(this: HTMLDialogElement) {
      this.open = false;
    },
    scrollTo() {},
  };
  beforeEach(() => {
    for (const [name, value] of Object.entries(modal))
      Object.defineProperty(HTMLDialogElement.prototype, name, {
        configurable: true,
        value,
      });
  });
  afterEach(() => {
    for (const name of Object.keys(modal))
      Reflect.deleteProperty(HTMLDialogElement.prototype, name);
    sessionStorage.clear();
  });
  const press = async (name: string | RegExp) => {
    const dialog = screen.getByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name }));
    await settle();
  };
  const amount = () => {
    fireEvent.change(screen.getByLabelText(/^Amount to/), {
      target: { value: "40" },
    });
  };
  const address = () => {
    fireEvent.change(screen.getByLabelText(/receiving address|BNB/i), {
      target: { value: "0x" + "ab".repeat(20) },
    });
  };
  const forms: [string, Portal, string, () => Promise<void>, string][] = [
    [
      "customer withdrawal",
      "customer",
      "/account/wallet?action=withdraw",
      async () => {
        amount();
        address();
        await press("Review request");
        await press("Withdraw USD 40.00");
      },
      "Check same withdrawal",
    ],
    [
      "booster withdrawal",
      "booster",
      "/booster/wallet?action=withdraw",
      async () => {
        amount();
        await press("Continue");
        address();
        await press("Review your withdrawal");
        await press("Withdraw USD 40.00");
      },
      "Check same withdrawal",
    ],
    [
      "top-up",
      "customer",
      "/account/wallet?action=topup",
      async () => {
        amount();
        fireEvent.click(screen.getByRole("checkbox"));
        await press("Continue to NOWPayments");
      },
      "Check same top-up",
    ],
  ];
  it("closes the verification dialog together with the page", async () => {
    await open("booster");
    other = status(403, { code: "recent_auth_required" });
    let code: unknown;
    void command("/me/anything").catch((error: unknown) => {
      code = (error as { code?: string }).code;
    });
    await settle();
    await act(() => vi.dynamicImportSettled());
    await settle();
    const stays = () => screen.queryByText(/Your draft stays on this page/);
    expect(stays()).toBeVisible();
    check = offline;
    await comeBack();
    expect(screen.getByRole("dialog")).toBeVisible();
    // The notice says the opposite now; the warning about codes stays.
    expect(stays()).toBeNull();
    expect(screen.getByText(/Never share a code with support/)).toBeVisible();
    await act(() => vi.advanceTimersByTimeAsync(minutes(30)));
    cleared();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(code).toBe("verification_cancelled");
  });

  it("asks nothing for a hidden wallet page", async () => {
    document.body.dataset.portal = "customer";
    check = answer(session("customer"));
    other = (url) =>
      answer(
        url.includes("/balance")
          ? fixture.balance
          : url.includes("/activity")
            ? fixture.activity
            : fixture.wallet,
      )();
    render(
      <MemoryRouter initialEntries={["/account/wallet"]}>
        <WalletPage />
      </MemoryRouter>,
    );
    await settle();
    checks = 0;
    const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(true);
    await act(() => vi.advanceTimersByTimeAsync(minutes(1)));
    await comeBack();
    expect(checks).toBe(0);
    hidden.mockRestore();
    await comeBack();
    expect(checks).toBe(1);
  });

  it.each(forms)(
    "keeps the %s, its warning and its request through the way back",
    async (_, portal, path, send, again) => {
      document.body.dataset.portal = portal;
      check = answer(session(portal));
      const bodies: unknown[] = [];
      let down = false;
      other = (url, options) => {
        if (options?.method === "POST") {
          bodies.push(options.body);
          return offline();
        }
        if (down) return offline();
        const booster = {
          funding_available: false,
          funding_policy: null,
          topups: [],
          withdrawals: [],
          grants: [],
        };
        return answer(
          url.includes("/balance")
            ? fixture.balance
            : url.includes("/activity")
              ? fixture.activity
              : { ...fixture.wallet, ...(portal === "booster" ? booster : {}) },
        )();
      };
      render(
        <MemoryRouter initialEntries={[path]}>
          <Identity
            title="Wallet"
            capability={portal === "booster" ? "booster" : "account"}
          >
            {portal === "booster" ? <BoosterWallet /> : <WalletPage />}
          </Identity>
        </MemoryRouter>,
      );
      await settle();
      // The form's code loads when it opens.
      await act(() => vi.dynamicImportSettled());
      await settle();
      await send();
      const warned = () => {
        expect(
          screen.getByText(/We couldn’t confirm whether this went through/),
        ).toBeVisible();
      };
      expect(bodies).toHaveLength(1);
      warned();
      down = true;
      check = offline;
      await comeBack();
      await act(() => vi.advanceTimersByTimeAsync(minutes(2)));
      await comeBack();
      warned();
      // Its own timer reads too while a request is open.
      if (portal === "customer")
        expect(screen.getAllByText("USD 80.00")[0]).toBeInTheDocument();
      down = false;
      check = answer(session(portal));
      fireEvent(window, new Event("online"));
      await settle();
      warned();
      await press(again);
      expect(bodies).toHaveLength(2);
      expect(bodies[1]).toBe(bodies[0]);
    },
  );
});

it("asks again on the next return after one without an answer, and not once it has left", async () => {
  document.body.dataset.portal = "customer";
  check = offline;
  const page = renderHook(() => {
    useRefreshOnReturn(reload);
  });
  await act(() => vi.advanceTimersByTimeAsync(30_000));
  await comeBack();
  expect(checks).toBe(1);
  let late: (response: Response) => void = () => undefined;
  check = () => new Promise((resolve) => (late = resolve));
  await comeBack();
  expect(checks).toBe(2);
  page.unmount();
  late(Response.json(session("customer")));
  await settle();
  expect(reload).not.toHaveBeenCalled();
});

it("keeps the balance while its own reads can't get through (#907)", async () => {
  document.body.dataset.portal = "customer";
  check = answer(session("customer"));
  other = answer(fixture.balance);
  const { result } = renderHook(() => useWalletBalance());
  await settle();
  const balance = result.current.data;
  expect(balance).toBeTruthy();
  check = other = offline;
  await act(() => vi.advanceTimersByTimeAsync(minutes(3)));
  expect(result.current.data).toEqual(balance);
  other = answer({ ...fixture.balance, available_minor: "1" });
  fireEvent(window, new Event(reconnectedEvent));
  await settle();
  expect(result.current.data).not.toEqual(balance);
});

it("keeps the seller's page while its own reads can't get through (#907)", async () => {
  document.body.dataset.portal = "customer";
  check = answer(session("customer"));
  const progress = {
    submission_state: "accepted",
    offer_state: "accepted",
    offer_id: "offer",
    arrangement: "consignment",
    handover: { state: "missing", locked: false, received_at: null },
    listing_id: "listing",
    listing_state: "published",
    payout_state: "recipient_pending",
    blockers: [],
  };
  other = answer(progress);
  const { result } = renderHook(() => useSellingProgress("sale", false, 1));
  await settle();
  expect(result.current.data?.listing_state).toBe("published");
  check = other = offline;
  await comeBack();
  await act(() => vi.advanceTimersByTimeAsync(minutes(2)));
  expect(result.current.data?.listing_state).toBe("published");
  other = answer({ ...progress, listing_state: "sold" });
  fireEvent(window, new Event(reconnectedEvent));
  await settle();
  expect(result.current.data?.listing_state).toBe("sold");
});

describe("a page that polls while the window keeps the focus (#907)", () => {
  const time = "2026-12-23T09:00:00Z";
  const pages = {
    "staff order": {
      portal: "admin" as const,
      path: "/admin/orders/:id",
      at: "/admin/orders/order?section=overview",
      page: <AdminOrderWorkspace />,
      reply: () => ({
        order: {
          id: "order",
          version: 2,
          kind: "custom",
          state: "submitted",
          slug: "game",
          service: "boost",
          package: "",
          variant: "",
          game_name: "Private words",
          created_at: time,
          updated_at: time,
        },
        offer: {
          id: "release",
          game_id: "game",
          slug: "game",
          version: 1,
          paused: false,
          created_at: time,
          configuration: emptyConfiguration("Game"),
        },
        answers: {},
        coupon_code: "",
        estimate: {
          release_id: "release",
          version: 1,
          evaluator: "manual-review-v1",
          expires_at: "2099-01-01T00:00:00Z",
          outcome: "manual_review",
          currency: "",
          amount_minor: "0",
          answers: {},
          lines: [],
          issues: [],
        },
      }),
    },
    "booster job": {
      portal: "booster" as const,
      path: "/booster/orders/:id",
      at: "/booster/orders/work?section=progress",
      page: <BoosterOrder />,
      reply: (url: string) =>
        url.includes("/readiness")
          ? {
              ready: true,
              requirement: "ready",
              checked_at: time,
              blockers: [],
            }
          : {
              coordination_id: "thread",
              coordination_shared: true,
              order_id: "work",
              order_version: 1,
              access_version: 1,
              version: 1,
              game: "Private words",
              service: "Boost",
              state: "in_progress",
              mode: "account",
              secret_hours: 1,
              alias: "Assigned staff",
              progress: 20,
              completion_pending: false,
              note: "Reviewed",
              estimated_start: null,
              estimated_finish: null,
              forecast_review: false,
              shared: [],
              updated_at: time,
            },
    },
    "staff chat": {
      portal: "admin" as const,
      path: "/admin/support/:id",
      at: "/admin/support/one",
      page: <Thread admin />,
      reply: (url: string) =>
        url.includes("/messages")
          ? {
              messages: [
                {
                  purpose: "message",
                  id: "m1",
                  sequence: 1,
                  sender_label: "Customer",
                  sender_role: "customer",
                  visibility: "public",
                  body: "Private words",
                  created_at: time,
                },
              ],
              next: 0,
              latest: 1,
            }
          : {
              id: "one",
              booster_shared: false,
              kind: "presales",
              order_id: "",
              linked_order_id: "",
              subject: "Help",
              slug: "game",
              state: "open",
              version: 1,
              sequence: 1,
              unread: 0,
              updated_at: time,
              created_at: time,
            },
    },
  };
  it.each(Object.entries(pages))(
    "%s: says that the connection is lost, and closes in time",
    async (_, { portal, path, at, page, reply }) => {
      document.body.dataset.portal = portal;
      check = answer(session(portal));
      other = (url) => answer(reply(url))();
      const element = (
        <Identity
          title="Page"
          capability={portal === "admin" ? "admin" : "booster"}
        >
          {page}
        </Identity>
      );
      render(
        <RouterProvider
          router={createMemoryRouter([{ path, element }], {
            initialEntries: [at],
          })}
        />,
      );
      await settle();
      await act(() => vi.dynamicImportSettled());
      await settle();
      const shown = () => screen.queryAllByText(/Private words/).length;
      expect(shown()).toBeGreaterThan(0);
      check = other = offline;
      const pass = async (count: number) => {
        for (let i = 0; i < count; i++)
          await act(() => vi.advanceTimersByTimeAsync(minutes(1)));
      };
      await pass(2);
      expect(shown()).toBeGreaterThan(0);
      expect(
        screen.getAllByText(/Connection lost. Reconnect by/).length,
      ).toBeGreaterThan(0);
      await pass(28);
      expect(shown()).toBe(0);
    },
  );

  it("asks nothing more when a read was given up because its part left", async () => {
    await open("customer");
    const left = new AbortController();
    other = () => Promise.reject(new DOMException("", "AbortError"));
    left.abort();
    await act(() =>
      get("/wallet/balance", balanceSchema, "customer", left.signal).catch(
        () => undefined,
      ),
    );
    await settle();
    expect(checks).toBe(0);
  });
});

describe("signing out in another tab (#907)", () => {
  class Channel {
    static open = new Set<Channel>();
    onmessage: ((event: { data: unknown }) => void) | null = null;
    constructor() {
      Channel.open.add(this);
    }
    postMessage(data: unknown) {
      heard.push(data);
    }
    close() {
      Channel.open.delete(this);
    }
  }
  let heard: unknown[];
  const fromOtherTab = async (portal: Portal) => {
    act(() => {
      for (const channel of Channel.open) channel.onmessage?.({ data: portal });
    });
    await settle();
  };
  beforeEach(() => {
    heard = [];
    Channel.open.clear();
    vi.stubGlobal("BroadcastChannel", Channel);
  });

  it.each(portals)(
    "%s: clears a page that can't ask, and keeps it for who is still signed in",
    async (portal) => {
      await open(portal);
      await fromOtherTab(portal);
      expect(checks).toBe(1);
      kept();
      await fromOtherTab(portal === "admin" ? "customer" : "admin");
      expect(checks).toBe(1);
      check = offline;
      await fromOtherTab(portal);
      cleared();
      cleanup();
      expect(Channel.open.size).toBe(0);
    },
  );

  it("clears a page that already says the connection is lost", async () => {
    await open("customer");
    check = offline;
    await comeBack();
    kept();
    await fromOtherTab("customer");
    cleared();
  });

  it("tells them from a public page, where nothing listens", async () => {
    check = answer(session("customer"));
    other = answer(null);
    await signOut("customer");
    expect(heard).toEqual(["customer"]);
    expect(Channel.open.size).toBe(0);
  });

  it("asks anew when an older check is still under way", async () => {
    await open("customer");
    check = () => new Promise(() => undefined);
    await comeBack();
    check = offline;
    await fromOtherTab("customer");
    expect(checks).toBe(2);
    cleared();
  });

  it("tells the other tabs, also when the answer was lost, but not after a refusal", async () => {
    await open("customer");
    other = status(400, { code: "invalid_code" });
    const send = (path: string) =>
      act(async () => {
        await command(path).catch(() => undefined);
      });
    await send("/auth/mfa/disable");
    expect(heard).toEqual([]);
    other = offline;
    await send("/auth/logout");
    expect(heard).toEqual(["customer"]);
  });
});
