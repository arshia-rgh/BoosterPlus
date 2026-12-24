import "../../tests/dialog";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import PortalPage from "../routes/portal";
import { PortalRoutingProvider } from "../portal-router";
import { IdentityFrame } from "./frame";
import { sessionSchema } from "./api";
import AdminShell from "../admin/shell";
import CustomerShell from "../experience/customer-shell";

const origins = {
  customer: "https://playora.example",
  admin: "https://admin.playora.example",
  booster: "https://pro.playora.example",
};
function session(portal: "admin" | "booster") {
  return {
    portal,
    user: {
      id: `${portal}-identity`,
      portal,
      email: "same@example.test",
      email_verified: true,
      deleted: false,
      display_name: "Separate profile",
      role: portal === "admin" ? "owner" : "booster",
      staff_alias: "Staff",
      suspended: false,
      mfa_enabled: true,
      notify_updates: true,
    },
    csrf_token: "x".repeat(64),
    google_enabled: true,
    google_linked: false,
    mfa_required: false,
    capabilities:
      portal === "admin" ? ["admin", "owner", "self"] : ["booster", "self"],
    terms_version: "test",
    terms_url: "/terms",
  };
}
afterEach(() => {
  vi.unstubAllGlobals();
  delete document.body.dataset.portal;
  window.history.replaceState({}, "", "/");
});
function open(
  portal: "admin" | "booster",
  section: string,
  wrongSession = false,
) {
  const identity = session(portal);
  const fetcher = vi.fn((url: string, options?: RequestInit) => {
    if (url.endsWith("/session"))
      return Promise.resolve(Response.json(identity));
    if (url.endsWith("/me/sessions"))
      return Promise.resolve(
        Response.json({
          sessions: [
            {
              id: "session-id",
              portal: wrongSession ? "customer" : portal,
              current: true,
              created_at: "2026-10-08T00:00:00Z",
              last_seen_at: "2026-10-08T01:00:00Z",
              expires_at: "2026-10-09T00:00:00Z",
              browser_family: "Firefox",
              os_family: "Linux",
            },
          ],
        }),
      );
    if (url.endsWith("/me/profile")) {
      if (typeof options?.body !== "string")
        throw new Error("Missing JSON request");
      const body = JSON.parse(options.body) as {
        display_name: string;
      };
      identity.user.display_name = body.display_name;
      return Promise.resolve(new Response(null, { status: 204 }));
    }
    if (url.endsWith("/mfa/recovery-codes"))
      return Promise.resolve(
        Response.json({
          recovery_codes: ["SYNTHETIC-RECOVERY-ONE", "SYNTHETIC-RECOVERY-TWO"],
        }),
      );
    throw new Error("Unexpected synthetic staff route");
  });
  vi.stubGlobal("fetch", fetcher);
  const path = `/account/${section}`;
  document.body.dataset.portal = portal;
  window.history.replaceState({}, "", path);
  render(
    <MemoryRouter initialEntries={[path]}>
      <PortalRoutingProvider routing={{ portal, origins }}>
        <IdentityFrame value={portal === "admin" ? AdminShell : CustomerShell}>
          <PortalPage />
        </IdentityFrame>
      </PortalRoutingProvider>
    </MemoryRouter>,
  );
  return fetcher;
}

it.each(["admin", "booster"] as const)(
  "retains the %s shell and same-host own-account navigation",
  async (portal) => {
    const fetcher = open(portal, "settings");
    await screen.findByRole("button", { name: "Save profile" });
    expect(
      screen.getByText(
        /profile, sign-in methods, authenticator and sessions belong to this workspace only/,
      ),
    ).toBeVisible();
    expect(
      screen.getByRole("navigation", {
        name: portal === "admin" ? "Admin navigation" : "Pro navigation",
      }),
    ).toBeVisible();
    for (const name of ["Security", "Sessions", "Recovery codes"]) {
      for (const link of screen.getAllByRole("link", { name }))
        expect(link.getAttribute("href")).toMatch(/^\/account\//);
    }
    expect(
      screen.queryByRole("link", { name: "My account" }),
    ).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Display name"), {
      target: { value: "This workspace only" },
    });
    const form = screen
      .getByRole("button", { name: "Save profile" })
      .closest("form");
    if (!form) throw new Error("Missing profile form");
    fireEvent.submit(form);
    await screen.findByText("Profile saved.");
    const mutation = fetcher.mock.calls.find(([path]) =>
      path.endsWith("/me/profile"),
    );
    expect(mutation?.[1]?.headers).toEqual(
      expect.objectContaining({ "X-Playora-Portal": portal }),
    );
  },
);

it.each(["admin", "booster"] as const)(
  "focuses the %s one-time replacement codes and returns focus after acknowledgment",
  async (portal) => {
    open(portal, "recovery");
    fireEvent.click(
      await screen.findByRole("button", { name: "Replace recovery codes" }),
    );
    // A confirmation replaces the old checkbox; the server still asks for a
    // recent factor through the Confirm it's you dialog.
    const dialog = await screen.findByRole("dialog", {
      name: "Replace recovery codes?",
    });
    const form = dialog.querySelector("form");
    if (!form) throw new Error("Missing recovery form");
    fireEvent.submit(form);
    const heading = await screen.findByRole("heading", {
      name: "Recovery codes ready",
    });
    await waitFor(() => expect(heading).toHaveFocus());
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByText("SYNTHETIC-RECOVERY-ONE")).toBeVisible();
    // "Done" stays enabled; without the acknowledgement it explains and
    // moves focus to the checkbox (DESIGN §6.9, §8.1).
    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    const saved = screen.getByRole("checkbox", {
      name: "I saved my recovery codes",
    });
    expect(saved).toHaveFocus();
    expect(saved).toHaveAttribute("aria-invalid", "true");
    expect(heading).toBeInTheDocument();
    fireEvent.click(saved);
    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    expect(heading).not.toBeInTheDocument();
    expect(
      screen.queryByText("SYNTHETIC-RECOVERY-ONE"),
    ).not.toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByRole("heading", { level: 1 })).toHaveFocus(),
    );
  },
);

// Card #564: unsaved codes outlive the Recovery tab, never the sign-in.
type Server = (url: string, options?: RequestInit) => Promise<Response>;
async function replaceCodes(portal: "admin" | "booster") {
  const fetcher = open(portal, "recovery");
  const answer = fetcher.getMockImplementation() as Server;
  fireEvent.click(
    await screen.findByRole("button", { name: "Replace recovery codes" }),
  );
  const form = (
    await screen.findByRole("dialog", { name: "Replace recovery codes?" })
  ).querySelector("form");
  if (!form) throw new Error("Missing recovery form");
  return {
    form,
    /** Session reads get `reply` from now on, or once Sign out has landed. */
    session(
      reply: () => Response | Promise<Response>,
      afterSignOut = false,
      signOutStatus = 204,
    ) {
      let ended = !afterSignOut;
      fetcher.mockImplementation((url: string, options?: RequestInit) => {
        if (url.endsWith("/logout") || url.endsWith("/sessions/revoke")) {
          ended = true;
          return Promise.resolve(new Response(null, { status: signOutStatus }));
        }
        return ended && url.endsWith("/session")
          ? Promise.resolve(reply())
          : answer(url, options);
      });
      if (ended)
        fireEvent(
          window,
          new CustomEvent("boosterplus:session-changed", {
            detail: { portal },
          }),
        );
    },
  };
}
const unavailable = () => new Response(null, { status: 503 });
const signedOut = () =>
  Response.json({ ...session("booster"), user: null, capabilities: [] });
function another(portal: "admin" | "booster") {
  const next = session(portal);
  next.user.id = "another-identity";
  next.user.display_name = "Another person";
  return () => Response.json(next);
}
const code = () => screen.queryByText("SYNTHETIC-RECOVERY-ONE");
/** Lets every queued reply, effect and re-render finish. */
const settle = () =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 50));
  });

it.each([
  ["booster", "Sign out", signedOut],
  ["booster", "Sign out", unavailable],
  ["admin", "Sign out", unavailable],
  ["booster", "Sign out this device", unavailable],
  ["booster", "Sign out everywhere", unavailable],
  // The answer to Sign out is lost (#920).
  ["booster", "Sign out", unavailable, 503],
  ["admin", "Sign out", () => new Response(null, { status: 429 }), 503],
  ["booster", "Sign out", () => new Response(null, { status: 403 }), 503],
  ["booster", "Sign out", () => new Response("<p>Wi-Fi</p>"), 503],
  ["booster", "Sign out", signedOut, 503],
] as const)(
  "drops unsaved %s recovery codes on %s, whatever the next session read says",
  async (portal, name, reply, signOutStatus?: number) => {
    const page = await replaceCodes(portal);
    fireEvent.submit(page.form);
    await screen.findByText("SYNTHETIC-RECOVERY-ONE");
    page.session(reply, true, signOutStatus);
    const control = { name, hidden: true };
    if (name === "Sign out")
      fireEvent.click(
        screen.getByRole(portal === "admin" ? "button" : "menuitem", control),
      );
    else {
      // The codes follow the person to the Sessions tab.
      const [tab] = screen.getAllByRole("link", { name: "Sessions" });
      if (!tab) throw new Error("Missing Sessions tab");
      fireEvent.click(tab);
      const button = await screen.findByRole("button", control);
      expect(code()).toBeVisible();
      fireEvent.click(button);
      if (name === "Sign out everywhere") {
        const form = (
          await screen.findByRole("dialog", { name: /everywhere/ })
        ).querySelector("form");
        if (!form) throw new Error("Missing confirmation form");
        fireEvent.submit(form);
      }
    }
    await settle();
    expect(
      screen.queryByRole("navigation", { name: "Account settings" }),
    ).not.toBeInTheDocument();
    expect(code()).not.toBeInTheDocument();
    // Dropped, not hidden: the same account's next sign-in has none either.
    page.session(() => Response.json(session(portal)));
    await screen.findByRole("navigation", { name: "Account settings" });
    await settle();
    expect(code()).not.toBeInTheDocument();
  },
);

it("drops unsaved recovery codes before a slow session read answers", async () => {
  const page = await replaceCodes("booster");
  fireEvent.submit(page.form);
  await screen.findByText("SYNTHETIC-RECOVERY-ONE");
  let answer: (response: Response) => void = () => undefined;
  const slow = new Promise<Response>((resolve) => {
    answer = resolve;
  });
  page.session(() => slow, true);
  fireEvent.click(
    screen.getByRole("menuitem", { name: "Sign out", hidden: true }),
  );
  await settle();
  expect(code()).not.toBeInTheDocument();
  answer(signedOut());
  await settle();
});

/** Unsaved codes, then "Sign out this device" without an answer. */
async function loseRemoval() {
  const page = await replaceCodes("booster");
  fireEvent.submit(page.form);
  await screen.findByText("SYNTHETIC-RECOVERY-ONE");
  const [tab] = screen.getAllByRole("link", { name: "Sessions" });
  if (!tab) throw new Error("Missing Sessions tab");
  fireEvent.click(tab);
  const button = await screen.findByRole("button", {
    name: "Sign out this device",
  });
  expect(code()).toBeVisible();
  page.session(unavailable, true, 503);
  fireEvent.click(button);
  await settle();
  expect(
    screen.queryByRole("navigation", { name: "Account settings" }),
  ).not.toBeInTheDocument();
  expect(code()).not.toBeInTheDocument();
  return page;
}

it("hides unsaved recovery codes on the page a lost session removal closed, and gives them back to the same person", async () => {
  const page = await loseRemoval();
  // Known again, but without the authenticator step: still none, and none when
  // the connection goes once more.
  for (const reply of [
    () => Response.json({ ...session("booster"), mfa_required: true }),
    unavailable,
  ]) {
    page.session(reply);
    await settle();
    expect(code()).not.toBeInTheDocument();
  }
  // Not signed out after all: the old set is replaced, so these still count.
  page.session(() => Response.json(session("booster")));
  expect(await screen.findByText("SYNTHETIC-RECOVERY-ONE")).toBeVisible();
});

it.each([
  ["someone else", another("booster")],
  ["nobody", signedOut],
])(
  "never shows codes hidden after a lost session removal to %s, nor to the first person after that",
  async (_, reply) => {
    const page = await loseRemoval();
    for (const next of [reply, () => Response.json(session("booster"))]) {
      page.session(next);
      await settle();
      expect(code()).not.toBeInTheDocument();
    }
    expect(
      screen.getByRole("navigation", { name: "Account settings" }),
    ).toBeVisible();
  },
);

it("keeps unsaved recovery codes when sign-out itself fails", async () => {
  // Still signed in, and the server has already replaced the old set.
  const page = await replaceCodes("booster");
  fireEvent.submit(page.form);
  await screen.findByText("SYNTHETIC-RECOVERY-ONE");
  page.session(() => Response.json(session("booster")), true, 503);
  fireEvent.click(
    screen.getByRole("menuitem", { name: "Sign out", hidden: true }),
  );
  await settle();
  expect(code()).toBeVisible();
});

it("keeps unsaved recovery codes through a failed session read, but not in front of the authenticator step", async () => {
  const page = await replaceCodes("booster");
  fireEvent.submit(page.form);
  await screen.findByText("SYNTHETIC-RECOVERY-ONE");
  page.session(unavailable);
  await settle();
  expect(code()).toBeVisible();
  page.session(() =>
    Response.json({ ...session("booster"), mfa_required: true }),
  );
  await settle();
  expect(code()).not.toBeInTheDocument();
  page.session(() => Response.json(session("booster")));
  expect(await screen.findByText("SYNTHETIC-RECOVERY-ONE")).toBeVisible();
});

it("drops recovery codes that arrive after another account signed in", async () => {
  const page = await replaceCodes("booster");
  let arrive: (response: Response) => void = () => undefined;
  const late = new Promise<Response>((resolve) => {
    arrive = resolve;
  });
  const fetcher = vi.mocked(fetch);
  const answer = fetcher.getMockImplementation() as unknown as Server;
  fetcher.mockImplementation(((url: string, options?: RequestInit) =>
    url.endsWith("/mfa/recovery-codes")
      ? late
      : answer(url, options)) as unknown as typeof fetch);
  fireEvent.submit(page.form);
  await settle();
  page.session(another("booster"));
  await settle();
  arrive(
    Response.json({
      recovery_codes: ["SYNTHETIC-RECOVERY-ONE", "SYNTHETIC-RECOVERY-TWO"],
    }),
  );
  await settle();
  expect(
    screen.getByRole("heading", { name: "Recovery for this account" }),
  ).toBeVisible();
  expect(code()).not.toBeInTheDocument();
});

it.each(["admin", "booster"] as const)(
  "keeps %s sessions and recovery management inside the staff shell",
  async (portal) => {
    open(portal, "sessions");
    await screen.findByRole("button", { name: "Sign out this device" });
    expect(screen.getByRole("cell", { name: /Current/ })).toBeVisible();
    // Card #564: the coarse browser and OS families under the session name.
    expect(screen.getByText("Firefox · Linux")).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Sign out everywhere" }),
    ).toBeVisible();
    expect(
      screen.getByRole("heading", { level: 1, name: "Your sessions" }),
    ).toBeVisible();
    for (const link of screen.getAllByRole("link", {
      name: "Recovery codes",
    }))
      expect(link).toHaveAttribute("href", "/account/recovery");
    expect(
      screen.getByText(
        `These sessions belong only to your ${portal === "admin" ? "Admin" : "Booster"} account. Customer and other staff sessions are separate.`,
      ),
    ).toBeVisible();
  },
);

it("does not show another realm’s session metadata", async () => {
  open("admin", "sessions", true);
  await screen.findByText(/Session information did not match this workspace/);
  expect(
    screen.queryByRole("button", { name: "Sign out this device" }),
  ).not.toBeInTheDocument();
});

it.each(["admin", "booster"] as const)(
  "rejects a customer identity disguised as a %s session",
  (portal) => {
    const forged = session(portal);
    expect(
      sessionSchema.safeParse({
        ...forged,
        user: { ...forged.user, portal: "customer" },
      }).success,
    ).toBe(false);
    const missing = { ...forged.user } as Record<string, unknown>;
    delete missing.portal;
    expect(sessionSchema.safeParse({ ...forged, user: missing }).success).toBe(
      false,
    );
  },
);

it.each(["admin", "booster"] as const)(
  "keeps %s recovery and sensitive verification in its own shell",
  async (portal) => {
    open(portal, "recovery");
    await screen.findByRole("button", { name: "Replace recovery codes" });
    expect(screen.getByText(/Each recovery code replaces one/)).toBeVisible();
    expect(
      screen.getByRole("navigation", {
        name: portal === "admin" ? "Admin navigation" : "Pro navigation",
      }),
    ).toBeVisible();
    expect(
      screen.getByText(
        /Email verification alone does not remove the second factor/,
      ),
    ).toBeInTheDocument();
  },
);
it.each(["admin", "booster"] as const)(
  "does not offer disabling MFA in %s security",
  async (portal) => {
    open(portal, "security");
    await screen.findByRole("heading", { name: "Authenticator security" });
    expect(
      screen.queryByRole("button", { name: "Verify authenticator" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Disable authenticator" }),
    ).not.toBeInTheDocument();
    // The server refuses to turn staff MFA off (DisableMFA is customer-only).
    expect(
      screen.getByText("Authenticator enabled for this account."),
    ).toBeVisible();
    expect(
      screen.getByRole("link", { name: "Recovery codes" }),
    ).toHaveAttribute("href", "/account/recovery");
    expect(
      screen.getByRole("navigation", {
        name: portal === "admin" ? "Admin navigation" : "Pro navigation",
      }),
    ).toBeVisible();
  },
);
