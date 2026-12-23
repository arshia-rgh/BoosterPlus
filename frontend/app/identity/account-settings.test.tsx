import "../../tests/dialog";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import CustomerActivity from "../account/activity";
import Identity from "./identity";
import { setMotionSetting } from "../ui/reduced-motion";
import fixtures from "../../tests/fixtures/mfa/enrollment.json";

// Customer settings tabs rebuilt to the canvas boards (card #564).
const user = {
  portal: "customer",
  id: "customer-reference-1",
  email: "person@example.test",
  email_verified: true,
  display_name: "Person",
  role: "customer",
  staff_alias: "",
  suspended: false,
  mfa_enabled: false,
  notify_updates: true,
  notify_availability: false,
  time_zone: "",
};
type View = "profile" | "security" | "sessions" | "recovery" | "preferences";
type Sessions = "ok" | "error" | "empty" | "mismatch" | "pending" | "labelled";

afterEach(() => {
  setMotionSetting("device");
  window.localStorage.clear();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function open(
  view: View,
  {
    mfa = false,
    sessions = "ok",
    hold,
    google = false,
    holdCodes,
  }: {
    mfa?: boolean;
    sessions?: Sessions;
    hold?: Promise<void>;
    google?: boolean;
    holdCodes?: Promise<void>;
  } = {},
) {
  const bodies: Record<string, unknown>[] = [];
  let held = false;
  const identity = { ...user, mfa_enabled: mfa };
  const fetcher = vi.fn((url: string, options?: RequestInit) => {
    if (typeof options?.body === "string")
      bodies.push({
        url,
        ...(JSON.parse(options.body) as Record<string, unknown>),
      });
    if (url.endsWith("/session"))
      return Promise.resolve(
        Response.json({
          user: identity,
          portal: "customer",
          csrf_token: "a".repeat(64),
          google_enabled: google,
          google_linked: false,
          mfa_required: false,
          capabilities: ["account", "self"],
          terms_version: "test",
          terms_url: "/terms",
        }),
      );
    if (url.endsWith("/me/sessions")) {
      if (sessions === "pending") return new Promise<Response>(() => {});
      if (sessions === "error")
        return Promise.resolve(
          Response.json({ code: "unavailable" }, { status: 503 }),
        );
      return Promise.resolve(
        Response.json({
          sessions:
            sessions === "empty"
              ? []
              : sessions === "labelled"
                ? [
                    ["s1", true, "Chrome", "macOS"],
                    ["s2", false, "Other", "iOS"],
                    ["s3", false, "", ""],
                    ["s4", false, "Other", "Other"],
                  ].map(([id, current, browser_family, os_family]) => ({
                    id,
                    portal: "customer",
                    current,
                    created_at: "2026-10-08T00:00:00Z",
                    last_seen_at: "2026-10-08T01:00:00Z",
                    expires_at: "2026-10-09T00:00:00Z",
                    browser_family,
                    os_family,
                  }))
                : [
                    {
                      id: "s1",
                      portal: sessions === "mismatch" ? "admin" : "customer",
                      current: true,
                      created_at: "2026-10-08T00:00:00Z",
                      last_seen_at: "2026-10-08T01:00:00Z",
                      expires_at: "2026-10-09T00:00:00Z",
                    },
                  ],
        }),
      );
    }
    if (url.endsWith("/me/profile")) {
      const body = JSON.parse(options?.body as string) as typeof user;
      const apply = () => {
        Object.assign(identity, body);
        return new Response(null, { status: 204 });
      };
      // `hold` keeps the first profile save in flight until the test releases it.
      if (hold && !held) {
        held = true;
        return hold.then(apply);
      }
      return Promise.resolve(apply());
    }
    if (url.endsWith("/google/start"))
      return Promise.resolve(
        Response.json({ url: "https://accounts.google.com/o/oauth2/auth" }),
      );
    if (url.endsWith("/mfa/recovery-codes"))
      return (holdCodes ?? Promise.resolve()).then(() =>
        Response.json({
          recovery_codes: ["AAAA-1111", "BBBB-2222"],
        }),
      );
    if (url.endsWith("/mfa/enroll"))
      return Promise.resolve(
        Response.json({
          secret: "JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP",
          url: `otpauth://totp/${encodeURIComponent("PLAYORA Customer:person@example.test")}?algorithm=SHA1&digits=6&issuer=PLAYORA%20Customer&period=30&secret=JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP`,
          qr_code: fixtures.customer.qr_code,
        }),
      );
    return Promise.reject(new Error(`Unexpected synthetic route ${url}`));
  });
  vi.stubGlobal("fetch", fetcher);
  const path = `/account/${view === "profile" ? "settings" : view}`;
  const page = render(
    <MemoryRouter initialEntries={[path]}>
      <Identity title="Settings" view={view} capability="account" />
    </MemoryRouter>,
  );
  // Another tab of the same page (the route's view changes, the page stays).
  const show = (next: View) => {
    page.rerender(
      <MemoryRouter initialEntries={[path]}>
        <Identity title="Settings" view={next} capability="account" />
      </MemoryRouter>,
    );
  };
  return { fetcher, bodies, identity, unmount: page.unmount, show };
}

/** The codes' dialog opens a moment after React has drawn it. */
const codesShown = () =>
  waitFor(() => {
    expect(screen.getByText("AAAA-1111")).toBeVisible();
  });

it("hides the account reference until asked", async () => {
  open("profile");
  const show = await screen.findByRole("button", { name: "Show reference" });
  expect(screen.queryByText(user.id)).toBeNull();
  expect(screen.getByText("Hidden")).toBeVisible();
  fireEvent.click(show);
  expect(screen.getByText(user.id)).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Hide reference" }));
  expect(screen.queryByText(user.id)).toBeNull();
});

it("saves the time zone on its own and keeps the other profile fields", async () => {
  const { bodies } = open("profile");
  const select = await screen.findByLabelText("Time zone");
  vi.useFakeTimers({ shouldAdvanceTime: true });
  fireEvent.change(select, { target: { value: "Asia/Tokyo" } });
  await act(async () => {
    vi.advanceTimersByTime(700);
    await Promise.resolve();
  });
  vi.useRealTimers();
  expect(await screen.findByText("Time zone saved.")).toBeVisible();
  expect(
    bodies.find((body) => String(body.url).endsWith("/me/profile")),
  ).toEqual({
    url: "/api/v1/me/profile",
    time_zone: "Asia/Tokyo",
  });
});

it("sends time zone saves in order so the latest choice lands last", async () => {
  let release = () => {};
  const hold = new Promise<void>((resolve) => {
    release = resolve;
  });
  const { bodies, identity } = open("profile", { hold });
  const select = await screen.findByLabelText("Time zone");
  const profileSaves = () =>
    bodies.filter((body) => String(body.url).endsWith("/me/profile"));
  vi.useFakeTimers({ shouldAdvanceTime: true });
  for (const zone of ["Europe/Paris", "Asia/Tokyo"]) {
    fireEvent.change(select, { target: { value: zone } });
    await act(async () => {
      vi.advanceTimersByTime(700);
      await Promise.resolve();
    });
  }
  vi.useRealTimers();
  // Tokyo waits for the Paris save still in flight.
  expect(profileSaves().map((body) => body.time_zone)).toEqual([
    "Europe/Paris",
  ]);
  release();
  await waitFor(() => {
    expect(profileSaves().map((body) => body.time_zone)).toEqual([
      "Europe/Paris",
      "Asia/Tokyo",
    ]);
  });
  expect(await screen.findByText("Time zone saved.")).toBeVisible();
  expect(identity.time_zone).toBe("Asia/Tokyo");
});

it.each(["display name", "time zone"])(
  "keeps a display name and a time zone saved together when the %s lands last (card #807)",
  async (last) => {
    let release = () => {};
    const hold = new Promise<void>((resolve) => {
      release = resolve;
    });
    const { bodies, identity } = open("profile", { hold });
    const select = await screen.findByLabelText("Time zone");
    const name = screen.getByLabelText("Display name");
    const form = name.closest("form");
    if (!form) throw new Error("Missing profile form");
    const saves = () =>
      bodies.filter((body) => String(body.url).endsWith("/me/profile")).length;
    const steps = [
      async () => {
        vi.useFakeTimers({ shouldAdvanceTime: true });
        fireEvent.change(select, { target: { value: "Asia/Tokyo" } });
        await act(async () => {
          vi.advanceTimersByTime(700);
          await Promise.resolve();
        });
        vi.useRealTimers();
      },
      () => {
        fireEvent.change(name, { target: { value: "Renamed" } });
        fireEvent.submit(form);
        return Promise.resolve();
      },
    ];
    // The first save is held until the second has landed.
    if (last === "display name") steps.reverse();
    let sent = 0;
    for (const step of steps) {
      await step();
      sent++;
      await waitFor(() => {
        expect(saves()).toBe(sent);
      });
    }
    release();
    expect(await screen.findByText("Time zone saved.")).toBeVisible();
    expect(await screen.findByText("Profile saved.")).toBeVisible();
    expect(identity).toMatchObject({
      display_name: "Renamed",
      time_zone: "Asia/Tokyo",
    });
  },
);

it("still saves a time zone picked just before leaving the tab", async () => {
  const { bodies, unmount } = open("profile");
  const select = await screen.findByLabelText("Time zone");
  fireEvent.change(select, { target: { value: "Asia/Tokyo" } });
  unmount();
  await waitFor(() => {
    expect(
      bodies.filter((body) => String(body.url).endsWith("/me/profile")),
    ).toEqual([expect.objectContaining({ time_zone: "Asia/Tokyo" })]);
  });
});

/** Another tab signs someone else in, and this window gets focus again. */
async function switchTo(identity: typeof user) {
  Object.assign(identity, {
    id: "customer-reference-2",
    display_name: "Other",
  });
  fireEvent.focus(window);
  await waitFor(() => {
    expect(screen.getByLabelText("Display name")).toHaveValue("Other");
  });
}
const saves = (bodies: Record<string, unknown>[]) =>
  bodies
    .filter((body) => String(body.url).endsWith("/me/profile"))
    .map((body) => body.time_zone);
it("does not save one person's time zone on the account of someone who signed in meanwhile (#862)", async () => {
  const { bodies, identity } = open("profile");
  fireEvent.change(await screen.findByLabelText("Time zone"), {
    target: { value: "Asia/Tokyo" },
  });
  await switchTo(identity);
  expect(
    await screen.findByText(
      "You’re now signed in as someone else, so this was not sent. Check who is signed in before you continue.",
    ),
  ).toBeVisible();
  expect(saves(bodies)).toEqual([]);
  // The new person's own choice is theirs to save.
  fireEvent.change(screen.getByLabelText("Time zone"), {
    target: { value: "Europe/Paris" },
  });
  await waitFor(
    () => {
      expect(saves(bodies)).toEqual(["Europe/Paris"]);
    },
    { timeout: 3000 },
  );
});
it("does not send a choice queued behind a slow save as someone else (#862)", async () => {
  let release = () => {};
  const { bodies, identity } = open("profile", {
    hold: new Promise((resolve) => {
      release = resolve;
    }),
  });
  const select = await screen.findByLabelText("Time zone");
  fireEvent.change(select, { target: { value: "Asia/Tokyo" } });
  await waitFor(
    () => {
      expect(saves(bodies)).toEqual(["Asia/Tokyo"]);
    },
    { timeout: 3000 },
  );
  fireEvent.change(select, { target: { value: "Europe/Paris" } });
  await switchTo(identity);
  release();
  expect(
    await screen.findByText(
      "You’re now signed in as someone else, so this was not sent. Check who is signed in before you continue.",
    ),
  ).toBeVisible();
  expect(saves(bodies)).toEqual(["Asia/Tokyo"]);
});

it("returns a Google link to the Profile tab it started from", async () => {
  // The customer Google row moved from Security to Profile (card #564).
  window.sessionStorage.clear();
  const assign = vi.fn();
  const { href, origin, pathname, search, hash } = window.location;
  vi.spyOn(window, "location", "get").mockReturnValue({
    href,
    origin,
    pathname,
    search,
    hash,
    assign,
  } as unknown as Location);
  open("profile", { google: true });
  const link = (
    await screen.findByRole("button", { name: "Link Google" })
  ).closest("form");
  if (!link) throw new Error("Expected the Link Google form");
  fireEvent.submit(link);
  await waitFor(() => {
    expect(assign).toHaveBeenCalled();
  });
  const stored = JSON.parse(
    window.sessionStorage.getItem("playora.google-return.customer") ?? "{}",
  ) as { path?: string };
  expect(stored.path).toBe("/account/settings");
});

it("scrolls the current tab into its row on load", async () => {
  // A 300 px row with the current tab 500 px in.
  const rects = vi
    .spyOn(HTMLElement.prototype, "getBoundingClientRect")
    .mockImplementation(function (this: HTMLElement) {
      return this.matches('.settings-tabs [aria-current="page"]')
        ? new DOMRect(500, 0, 100, 48)
        : new DOMRect(0, 0, 300, 48);
    });
  const scrolled = vi.spyOn(Element.prototype, "scrollLeft", "set");
  try {
    open("preferences");
    const current = await screen.findByRole("link", { name: "Preferences" });
    expect(current).toHaveAttribute("aria-current", "page");
    // 600 - (300 - 40 px of fade) = 340.
    await waitFor(() => {
      expect(scrolled).toHaveBeenCalledWith(340);
    });
    expect(scrolled.mock.contexts[0]).toBe(current.closest("nav"));
  } finally {
    rects.mockRestore();
    scrolled.mockRestore();
  }
});

it("keeps replaced recovery codes on screen after switching tab", async () => {
  // The server has cancelled the old set by then (engineer review r3).
  const { show } = open("recovery", { mfa: true });
  fireEvent.click(
    await screen.findByRole("button", { name: "Replace recovery codes" }),
  );
  const dialog = await screen.findByRole("dialog", {
    name: "Replace recovery codes?",
  });
  const confirm = within(dialog)
    .getByRole("button", { name: "Replace recovery codes" })
    .closest("form");
  if (!confirm) throw new Error("Expected the confirm form");
  fireEvent.submit(confirm);
  await codesShown();
  show("security");
  await codesShown();
  expect(screen.getByText("BBBB-2222")).toBeVisible();
});

it("keeps codes that arrive after a tab switch on a page restored with Back", async () => {
  let release = () => {};
  const holdCodes = new Promise<void>((resolve) => {
    release = resolve;
  });
  const { show } = open("recovery", { mfa: true, holdCodes });
  const replace = await screen.findByRole("button", {
    name: "Replace recovery codes",
  });
  // Left and restored from the back/forward cache before replacing.
  act(() => {
    window.dispatchEvent(new Event("pagehide"));
  });
  fireEvent.click(replace);
  const dialog = await screen.findByRole("dialog", {
    name: "Replace recovery codes?",
  });
  const confirm = within(dialog)
    .getByRole("button", { name: "Replace recovery codes" })
    .closest("form");
  if (!confirm) throw new Error("Expected the confirm form");
  fireEvent.submit(confirm);
  await waitFor(() => {
    expect(within(dialog).getByRole("button", { busy: true })).toBeVisible();
  });
  show("security");
  release();
  await codesShown();
});

it("keeps new codes when the connection is lost the moment they arrive (#907)", async () => {
  const { fetcher } = open("recovery", { mfa: true });
  fireEvent.click(
    await screen.findByRole("button", { name: "Replace recovery codes" }),
  );
  const dialog = await screen.findByRole("dialog", {
    name: "Replace recovery codes?",
  });
  const confirm = within(dialog)
    .getByRole("button", { name: "Replace recovery codes" })
    .closest("form");
  if (!confirm) throw new Error("Expected the confirm form");
  const answer = fetcher.getMockImplementation();
  if (!answer) throw new Error("Expected the synthetic server");
  let replaced = false;
  fetcher.mockImplementation((url, options) => {
    if (replaced && url.endsWith("/session"))
      return Promise.reject(new TypeError("Failed to fetch"));
    replaced ||= url.endsWith("/mfa/recovery-codes");
    return answer(url, options);
  });
  fireEvent.submit(confirm);
  expect(
    await screen.findByRole("button", { name: "Retry connection" }),
  ).toBeVisible();
  await codesShown();
});

it("sends the package availability switch with email preferences", async () => {
  const { bodies } = open("preferences");
  const availability = await screen.findByRole("switch", {
    name: "Package availability emails",
  });
  expect(availability).toHaveAttribute("aria-checked", "false");
  fireEvent.click(availability);
  expect(availability).toHaveAttribute("aria-checked", "true");
  const form = screen
    .getByRole("button", { name: "Save preferences" })
    .closest("form");
  if (!form) throw new Error("Missing preferences form");
  fireEvent.submit(form);
  expect(await screen.findByText("Email preferences saved.")).toBeVisible();
  const body = bodies.find((item) => String(item.url).endsWith("/me/profile"));
  expect(body).toEqual({
    url: "/api/v1/me/profile",
    notify_updates: true,
    notify_availability: true,
  });
});

it.each([
  ["pending", "Loading sessions…"],
  ["error", "We couldn’t load your sessions."],
  ["empty", "No active sessions found. Refresh to check your sign-in."],
  [
    "mismatch",
    "Session information did not match this workspace. Refresh this page before trying again.",
  ],
] as const)("shows the %s sessions state", async (sessions, text) => {
  open("sessions", { sessions });
  expect(await screen.findByText(text)).toBeInTheDocument();
  expect(
    screen.queryByRole("button", { name: "Sign out this device" }),
  ).toBeNull();
});

it("names sessions by browser and OS family, and Unknown device when both are unknown (card #564)", async () => {
  open("sessions", { sessions: "labelled" });
  await screen.findByRole("button", { name: "Sign out this device" });
  expect(screen.getByText("Chrome on macOS")).toBeVisible();
  expect(screen.getByText("Unknown browser on iOS")).toBeVisible();
  expect(screen.getAllByText("Unknown device")).toHaveLength(2);
  // The pill sits on the name's line (Sessions boards).
  expect(screen.getByText("Chrome on macOS").parentElement).toContainElement(
    screen.getByText("This device"),
  );
  expect(screen.getByText("This device")).toBeVisible();
  expect(screen.getAllByText("Other session")).toHaveLength(3);
});

it.each([
  ["keeps", "Sign out this session"],
  ["clears", "Sign out this device"],
  ["clears", "Sign out everywhere"],
] as const)(
  "%s the signed-in header after %s (card #818)",
  async (effect, name) => {
    const { fetcher } = open("sessions", { sessions: "labelled" });
    let revoked = false;
    const answer = fetcher.getMockImplementation();
    fetcher.mockImplementation((url: string, options?: RequestInit) => {
      if (!url.endsWith("/sessions/revoke"))
        return (
          answer?.(url, options) ?? Promise.reject(new Error("No fixture"))
        );
      revoked = true;
      return Promise.resolve(new Response(null, { status: 204 }));
    });
    render(
      <MemoryRouter initialEntries={["/account/sessions"]}>
        <CustomerActivity />
      </MemoryRouter>,
    );
    const account = { name: "Your account" };
    expect(await screen.findByRole("button", account)).toBeVisible();
    const [button] = await screen.findAllByRole("button", { name });
    if (!button) throw new Error("Missing sign-out button");
    fireEvent.click(button);
    if (name === "Sign out everywhere")
      fireEvent.click(
        within(
          await screen.findByRole("dialog", { name: "Sign out everywhere?" }),
        ).getByRole("button", { name }),
      );
    await waitFor(() => {
      expect(revoked).toBe(true);
    });
    // Lets the reply and the session read that follows it finish.
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 50));
    });
    expect(screen.queryAllByRole("button", account)).toHaveLength(
      effect === "keeps" ? 1 : 0,
    );
  },
);

it("lists this device first and asks before signing out everywhere", async () => {
  open("sessions");
  await screen.findByRole("button", { name: "Sign out this device" });
  expect(screen.getByText("This device")).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Sign out everywhere" }));
  const dialog = await screen.findByRole("dialog", {
    name: "Sign out everywhere?",
  });
  fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
  await waitFor(() => {
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});

it("asks before disabling the authenticator and warns that it signs out every session", async () => {
  open("security", { mfa: true });
  expect(await screen.findByText("On")).toBeVisible();
  fireEvent.click(
    screen.getByRole("button", { name: "Disable authenticator" }),
  );
  const dialog = await screen.findByRole("dialog", {
    name: "Disable authenticator?",
  });
  expect(
    within(dialog).getByRole("button", { name: "Disable and sign out" }),
  ).toBeVisible();
  fireEvent.click(within(dialog).getByRole("button", { name: "Keep it on" }));
  await waitFor(() => {
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});

it("shows Setup expired in the Security tab once the setup code expires", async () => {
  open("security");
  const setup = await screen.findByRole("button", {
    name: "Set up authenticator",
  });
  vi.useFakeTimers({ shouldAdvanceTime: true });
  const form = setup.closest("form");
  if (!form) throw new Error("Missing setup form");
  fireEvent.submit(form);
  await screen.findByRole("img", { name: /Authenticator setup QR code/ });
  act(() => {
    vi.advanceTimersByTime(10 * 60 * 1000);
  });
  vi.useRealTimers();
  expect(
    screen.queryByRole("img", { name: /Authenticator setup QR code/ }),
  ).toBeNull();
  expect(
    await screen.findByRole("heading", { name: "Setup expired" }),
  ).toBeVisible();
  expect(
    screen.getByText("The setup code expired before it was verified."),
  ).toBeVisible();
  expect(
    screen.getByRole("button", { name: "Start setup again" }),
  ).toBeVisible();
});

it("offers the motion setting with language and times (H-BT10a-1)", async () => {
  open("profile");
  const group = await screen.findByRole("group", { name: "Motion" });
  const device = within(group).getByRole("button", { name: "Follow device" });
  const reduce = within(group).getByRole("button", { name: "Reduce motion" });
  expect(device).toHaveAttribute("aria-pressed", "true");
  fireEvent.click(reduce);
  expect(reduce).toHaveAttribute("aria-pressed", "true");
  expect(device).toHaveAttribute("aria-pressed", "false");
  fireEvent.click(device);
  expect(device).toHaveAttribute("aria-pressed", "true");
  expect(screen.getByLabelText("Language")).toBeVisible();
});
