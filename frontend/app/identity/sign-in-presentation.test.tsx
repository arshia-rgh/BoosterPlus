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
import Login from "../routes/login";
import { SignInDone } from "./sign-in-forms";

afterEach(() => {
  vi.unstubAllGlobals();
  window.history.replaceState({}, "", "/");
});

it.each(["customer", "admin", "booster"])(
  "puts %s consent above the primary in the boards' order and requires it for both methods",
  async (portal) => {
    const fetcher = vi.fn((url: string) =>
      Promise.resolve(
        url.endsWith("/session")
          ? new Response(
              JSON.stringify({
                portal,
                user: null,
                csrf_token: "a".repeat(64),
                google_enabled: true,
                google_linked: false,
                mfa_required: false,
                capabilities: [],
                terms_version: "test",
                terms_url: "/terms",
              }),
            )
          : new Response(
              JSON.stringify({
                challenge_id: "synthetic",
                retry_after_seconds: 120,
                expires_in_seconds: 600,
              }),
            ),
      ),
    );
    vi.stubGlobal("fetch", fetcher);
    const path = portal === "customer" ? "/login" : `/${portal}/login`;
    window.history.replaceState({}, "", path);
    render(
      <MemoryRouter initialEntries={[path]}>
        <Login />
      </MemoryRouter>,
    );
    const send = await screen.findByRole("button", {
      name: "Continue with email",
    });
    const consent = screen.getByRole("checkbox", { name: /account terms/ });
    const email = screen.getByLabelText(
      portal === "customer" ? "Email address" : "Work email address",
    );
    // The boards' order: customer (SignIn) Google, "or", email, terms,
    // primary; staff (AdmLogin, ProLogin) email, terms, primary, Google.
    const google = screen.getByRole("button", { name: "Continue with Google" });
    expect(
      portal === "customer"
        ? google.compareDocumentPosition(email)
        : send.compareDocumentPosition(google),
    ).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(email.compareDocumentPosition(consent)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
    expect(consent.compareDocumentPosition(send)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
    expect(send).toHaveAttribute("data-size", "lg");
    if (portal !== "customer") {
      const steps = screen.getByRole("list", { name: "Sign-in steps" });
      expect(
        within(steps)
          .getAllByRole("listitem")
          .map((item) => item.getAttribute("aria-current")),
      ).toEqual(["step", null, null]);
      // Not scrolling (no layout here), so it is not a tab stop (card #586).
      expect(steps).not.toHaveAttribute("tabindex");
    }
    expect(screen.queryByText(/or use email/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/no password/i)).not.toBeInTheDocument();
    if (portal === "customer") {
      expect(screen.queryByText("Sign in or create your account")).toBeNull();
    } else {
      expect(
        screen.getByText(
          `Use your invited ${portal === "admin" ? "Admin" : "Booster"} account. Email or Google verification is followed by your authenticator.`,
        ),
      ).toBeVisible();
    }
    fireEvent.change(
      screen.getByLabelText(
        portal === "customer" ? "Email address" : "Work email address",
      ),
      {
        target: { value: "synthetic@example.test" },
      },
    );
    const before = fetcher.mock.calls.length;
    for (const button of [
      screen.getByRole("button", { name: "Continue with Google" }),
      send,
    ]) {
      fireEvent.click(button);
      await waitFor(() => expect(consent).toHaveFocus());
      expect(consent).toHaveAccessibleDescription("Tick this box to continue.");
      expect(fetcher).toHaveBeenCalledTimes(before);
    }
    fireEvent.click(consent);
    fireEvent.click(send);
    await screen.findByLabelText("Email verification code");
    expect(
      fetcher.mock.calls.filter(([url]) => url.endsWith("/email/request")),
    ).toHaveLength(1);
    // Every step's primary is the large one (card #564).
    expect(
      screen.getByRole("button", {
        name: portal === "customer" ? "Verify email" : "Verify email code",
      }),
    ).toHaveAttribute("data-size", "lg");
    // The code step draws neither Google nor its CSS-drawn "or" (card #564).
    expect(
      screen.queryByRole("button", { name: "Continue with Google" }),
    ).toBeNull();
  },
);

const anonymous = (portal: string, google = true) => ({
  portal,
  user: null,
  csrf_token: "a".repeat(64),
  google_enabled: google,
  google_linked: false,
  mfa_required: false,
  capabilities: [],
  terms_version: "test",
  terms_url: "/terms",
});

it.each([
  ["customer", "you@example.com", ["Account terms", "Can’t sign in?"]],
  ["booster", "name@company.com", ["Can’t sign in?"]],
  ["admin", "name@company.com", ["Request account recovery"]],
] as const)(
  "draws the %s board's placeholder and card foot, with the language in the footer row",
  async (portal, placeholder, footer) => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() =>
        Promise.resolve(new Response(JSON.stringify(anonymous(portal)))),
      ),
    );
    const path = portal === "customer" ? "/login" : `/${portal}/login`;
    window.history.replaceState({}, "", path);
    const { container } = render(
      <MemoryRouter initialEntries={[path]}>
        <Login />
      </MemoryRouter>,
    );
    const email = await screen.findByLabelText(
      portal === "customer" ? "Email address" : "Work email address",
    );
    expect(email).toHaveAttribute("placeholder", placeholder);
    const row = container.querySelector(".sign-in-footer") as HTMLElement;
    expect(
      within(row)
        .queryAllByRole("link")
        .concat(within(row).queryAllByRole("button"))
        .map((control) => control.textContent),
    ).toEqual(footer);
    expect(
      within(row).getByRole("combobox", { name: "Language" }),
    ).toBeInTheDocument();
    if (portal === "customer") {
      expect(
        within(row).getByRole("link", { name: "Account terms" }),
      ).toHaveAttribute("href", "/terms");
      expect(screen.queryByText("Need access to this workspace?")).toBeNull();
    } else {
      // ProLogin and AdmLogin: the access help is plain text, not a disclosure.
      expect(screen.getByText("Need access to this workspace?")).toBeVisible();
      expect(
        screen.getByText(
          portal === "admin"
            ? "Ask the owner to add your invited Admin account in People → Staff."
            : "Ask the owner to add your invited Booster account in People → Boosters.",
        ),
      ).toBeVisible();
      expect(container.querySelector("details")).toBeNull();
    }
    expect(screen.queryByText(/Visit the PLAYORA website/)).toBeNull();
    expect(screen.queryByText("Lost access to your email?")).toBeNull();
  },
);

it.each(["customer", "booster"] as const)(
  "words the %s code step as its board does",
  async (portal) => {
    vi.stubGlobal(
      "fetch",
      vi.fn((url: string) =>
        Promise.resolve(
          new Response(
            JSON.stringify(
              url.endsWith("/session")
                ? anonymous(portal)
                : {
                    challenge_id: "synthetic",
                    retry_after_seconds: 120,
                    expires_in_seconds: 600,
                  },
            ),
          ),
        ),
      ),
    );
    const path = portal === "customer" ? "/login" : `/${portal}/login`;
    window.history.replaceState({}, "", path);
    render(
      <MemoryRouter initialEntries={[path]}>
        <Login />
      </MemoryRouter>,
    );
    fireEvent.change(
      await screen.findByLabelText(
        portal === "customer" ? "Email address" : "Work email address",
      ),
      { target: { value: "synthetic@example.test" } },
    );
    fireEvent.click(screen.getByRole("checkbox", { name: /account terms/ }));
    fireEvent.click(
      screen.getByRole("button", { name: "Continue with email" }),
    );
    const code = await screen.findByLabelText("Email verification code");
    expect(code).toHaveAttribute("placeholder", "123456");
    expect(screen.getByRole("button", { name: "Change email" })).toBeEnabled();
    if (portal === "customer") {
      expect(
        screen.getByText(
          (_, node) =>
            node?.tagName === "P" &&
            node.textContent ===
              "We sent a six-digit code to synthetic@example.test.",
        ),
      ).toBeVisible();
      expect(
        screen.getByRole("button", { name: "Verify email" }),
      ).toBeEnabled();
      expect(screen.getByText("Not there? Check spam.")).toBeVisible();
    } else {
      expect(
        screen.getByText(
          (_, node) =>
            node?.tagName === "P" &&
            node.textContent ===
              "We sent a code to synthetic@example.test. Not there? Check spam.",
        ),
      ).toBeVisible();
      expect(
        screen.getByRole("heading", { name: "Check your inbox" }),
      ).toBeVisible();
      expect(
        screen.getByRole("button", { name: "Verify email code" }),
      ).toBeEnabled();
    }
  },
);

it.each([
  ["customer", "/login?returnTo=%2Forders", "Continue", "/orders"],
  ["booster", "/booster/login", "Open PLAYORA Pro", "/booster"],
  ["admin", "/admin/login", "Open PLAYORA Admin", "/admin"],
] as const)(
  "shows the %s board's signed-in state with a way on",
  (portal, entry, action, target) => {
    render(
      <MemoryRouter initialEntries={[entry]}>
        <SignInDone portal={portal} saving={false} />
      </MemoryRouter>,
    );
    expect(screen.getByRole("link", { name: action })).toHaveAttribute(
      "href",
      target,
    );
    expect(screen.getByRole("status")).toHaveTextContent(
      portal === "customer" ? "You are signed in" : "Opening your workspace…",
    );
  },
);

it("waits for saved recovery codes before a first sign-in moves on", () => {
  render(
    <MemoryRouter initialEntries={["/admin/login"]}>
      <SignInDone portal="admin" saving />
    </MemoryRouter>,
  );
  expect(screen.getByRole("status")).toHaveTextContent(
    "Save your recovery codes to finish signing in.",
  );
  expect(screen.queryByRole("link")).toBeNull();
});

// Under the loader the foot jumps when the form replaces it (layout shift).
it("draws the card's foot with the form, not under the loader", async () => {
  let answer: (response: Response) => void = () => undefined;
  const session = new Promise<Response>((resolve) => {
    answer = resolve;
  });
  vi.stubGlobal(
    "fetch",
    vi.fn(() => session),
  );
  window.history.replaceState({}, "", "/login");
  render(
    <MemoryRouter initialEntries={["/login"]}>
      <Login />
    </MemoryRouter>,
  );
  await screen.findByText("Loading your workspace…");
  // The forms module is already loaded (SignInDone above): only the session
  // is outstanding.
  await act(() => new Promise((resolve) => setTimeout(resolve, 50)));
  expect(screen.queryByText("Can’t sign in?")).toBeNull();
  answer(Response.json(anonymous("customer")));
  await screen.findByRole("button", { name: "Continue with email" });
  expect(screen.getByText("Can’t sign in?")).toBeVisible();
});
