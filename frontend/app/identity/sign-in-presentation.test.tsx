import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import Login from "../routes/login";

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
      // The row scrolls on phones at enlarged text: it takes keyboard focus
      // (axe scrollable-region-focusable, card #586).
      expect(steps).toHaveAttribute("tabindex", "0");
    }
    expect(screen.queryByText(/or use email/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/no password/i)).not.toBeInTheDocument();
    if (portal === "customer") {
      expect(screen.queryByText("Sign in or create your account")).toBeNull();
    } else {
      expect(
        screen.getByText(
          `Use your invited ${portal} account. Email or Google verification is followed by your authenticator.`,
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
      expect(consent).toHaveAccessibleDescription(
        "Accept the account terms to continue.",
      );
      expect(fetcher).toHaveBeenCalledTimes(before);
    }
    fireEvent.click(consent);
    fireEvent.click(send);
    await screen.findByLabelText("Email verification code");
    expect(
      fetcher.mock.calls.filter(([url]) => url.endsWith("/email/request")),
    ).toHaveLength(1);
  },
);
