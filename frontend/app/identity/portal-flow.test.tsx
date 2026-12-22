import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import Login from "../routes/login";

const anonymous = {
  portal: "admin",
  user: null,
  csrf_token: "a".repeat(64),
  google_enabled: true,
  google_linked: false,
  mfa_required: false,
  capabilities: [],
  terms_version: "test",
  terms_url: "/terms",
};
afterEach(() => {
  vi.unstubAllGlobals();
  window.history.replaceState({}, "", "/");
});
function entry() {
  window.history.replaceState({}, "", "/admin/login");
  return render(
    <MemoryRouter initialEntries={["/admin/login"]}>
      <Login />
    </MemoryRouter>,
  );
}
function submit(label: string) {
  const form = screen.getByRole("button", { name: label }).closest("form");
  if (!form) throw new Error("Expected form");
  fireEvent.submit(form);
}
it("keeps role identity visible and blocks both methods during a server cooldown", async () => {
  const fetcher = vi.fn((url: string) =>
    Promise.resolve(
      url.endsWith("/session")
        ? new Response(JSON.stringify(anonymous))
        : new Response(JSON.stringify({ code: "rate_limited" }), {
            status: 429,
            headers: { "Retry-After": "60" },
          }),
    ),
  );
  vi.stubGlobal("fetch", fetcher);
  entry();
  await screen.findByLabelText("Work email address");
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
    "Sign in to PLAYORA Admin",
  );
  // AdmLogin's foot: the access help and its recovery ghost; no website link.
  expect(screen.getByText("Need access to this workspace?")).toBeVisible();
  expect(
    screen.getByText(
      "Ask the owner to add your invited Admin account in People → Staff.",
    ),
  ).toBeVisible();
  expect(
    screen.queryByRole("link", { name: /Visit the PLAYORA website/ }),
  ).toBeNull();
  fireEvent.change(screen.getByLabelText("Work email address"), {
    target: { value: "staff@example.test" },
  });
  fireEvent.change(screen.getByLabelText("Work email address"), {
    target: { value: "staff@example.test" },
  });
  fireEvent.click(screen.getByRole("checkbox", { name: /account terms/ }));
  submit("Continue with email");
  await screen.findByText(/Too many attempts/);
  const buttons = screen.getAllByRole("button", {
    name: "Wait before trying again",
  });
  expect(buttons).toHaveLength(2);
  for (const button of buttons) expect(button).toBeDisabled();
  const count = fetcher.mock.calls.length;
  const googleWait = buttons[1];
  if (!googleWait) throw new Error("Expected Google cooldown control");
  fireEvent.click(googleWait);
  expect(fetcher).toHaveBeenCalledTimes(count);
  expect(
    screen.getByRole("button", { name: "Request account recovery" }),
  ).toBeEnabled();
});
it("moves focus from email verification into the staff authenticator step", async () => {
  let verified = false;
  vi.stubGlobal(
    "fetch",
    vi.fn((url: string) => {
      if (url.endsWith("/session"))
        return Promise.resolve(
          new Response(
            JSON.stringify(
              verified
                ? {
                    ...anonymous,
                    user: {
                      id: "staff",
                      portal: "admin",
                      email: "staff@example.test",
                      display_name: "Staff",
                      role: "administrator",
                      staff_alias: "Staff",
                      suspended: false,
                      mfa_enabled: true,
                      notify_updates: true,
                    },
                    mfa_required: true,
                  }
                : anonymous,
            ),
          ),
        );
      if (url.endsWith("/email/request"))
        return Promise.resolve(
          new Response(
            JSON.stringify({
              challenge_id: "challenge",
              retry_after_seconds: 60,
              expires_in_seconds: 600,
            }),
          ),
        );
      if (url.endsWith("/email/verify")) {
        verified = true;
        return Promise.resolve(
          new Response(JSON.stringify({ purpose: "login" })),
        );
      }
      return Promise.resolve(new Response(null, { status: 404 }));
    }),
  );
  entry();
  await screen.findByLabelText("Work email address");
  fireEvent.change(screen.getByLabelText("Work email address"), {
    target: { value: "staff@example.test" },
  });
  fireEvent.change(screen.getByLabelText("Work email address"), {
    target: { value: "staff@example.test" },
  });
  fireEvent.click(screen.getByRole("checkbox", { name: /account terms/ }));
  submit("Continue with email");
  const code = await screen.findByLabelText("Email verification code");
  await waitFor(() => expect(code).toHaveFocus());
  fireEvent.change(code, { target: { value: "123456" } });
  submit("Verify email code");
  await screen.findByRole("heading", { name: "Verify authenticator" });
  // R-009: focus lands in the code field; "Verify" is the only primary and
  // signing out is a text link under it.
  const authenticator = screen.getByLabelText("Authenticator or recovery code");
  await waitFor(() => expect(authenticator).toHaveFocus());
  expect(authenticator).toHaveAttribute("autocomplete", "one-time-code");
  expect(authenticator).toHaveAttribute("inputmode", "numeric");
  expect(screen.getByRole("button", { name: "Verify" })).toBeInTheDocument();
  expect(screen.getByText(/Not you\?/)).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Sign out" })).not.toHaveAttribute(
    "data-variant",
    "primary",
  );
  expect(screen.getByText("Can’t use your authenticator?")).toBeInTheDocument();
  expect(
    screen.queryByRole("button", { name: "Save profile" }),
  ).not.toBeInTheDocument();
  expect(
    screen.getByRole("button", { name: "Request account recovery" }),
  ).toBeInTheDocument();
});
it("stops the sign-in spinner when a verified code yields no session", async () => {
  // A suspended account's code verifies but issues no session: the card must
  // not stay on "Loading your workspace…" (engineer review r1, card #564).
  vi.stubGlobal(
    "fetch",
    vi.fn((url: string) => {
      if (url.endsWith("/session"))
        return Promise.resolve(new Response(JSON.stringify(anonymous)));
      if (url.endsWith("/email/request"))
        return Promise.resolve(
          new Response(
            JSON.stringify({
              challenge_id: "challenge",
              retry_after_seconds: 60,
              expires_in_seconds: 600,
            }),
          ),
        );
      if (url.endsWith("/email/verify"))
        return Promise.resolve(
          new Response(JSON.stringify({ purpose: "login" })),
        );
      return Promise.resolve(new Response(null, { status: 404 }));
    }),
  );
  entry();
  await screen.findByLabelText("Work email address");
  fireEvent.change(screen.getByLabelText("Work email address"), {
    target: { value: "staff@example.test" },
  });
  fireEvent.click(screen.getByRole("checkbox", { name: /account terms/ }));
  submit("Continue with email");
  fireEvent.change(await screen.findByLabelText("Email verification code"), {
    target: { value: "123456" },
  });
  submit("Verify email code");
  await screen.findByText("Email verified.");
  expect(screen.queryByText("Loading your workspace…")).toBeNull();
});
it("blocks Google while email issuance is still in flight", async () => {
  let release: ((value: Response) => void) | undefined;
  vi.stubGlobal(
    "fetch",
    vi.fn((url: string) =>
      url.endsWith("/session")
        ? Promise.resolve(new Response(JSON.stringify(anonymous)))
        : new Promise<Response>((resolve) => {
            release = resolve;
          }),
    ),
  );
  entry();
  await screen.findByLabelText("Work email address");
  fireEvent.change(screen.getByLabelText("Work email address"), {
    target: { value: "staff@example.test" },
  });
  fireEvent.click(screen.getByRole("checkbox", { name: /account terms/ }));
  submit("Continue with email");
  await waitFor(() =>
    expect(
      screen.getByRole("button", { name: "Continue with Google" }),
    ).toBeDisabled(),
  );
  act(() => {
    release?.(
      new Response(
        JSON.stringify({
          challenge_id: "challenge",
          retry_after_seconds: 60,
          expires_in_seconds: 600,
        }),
      ),
    );
  });
  await screen.findByLabelText("Email verification code");
  // The code step no longer offers Google (card #564).
  expect(
    screen.queryByRole("button", { name: "Continue with Google" }),
  ).toBeNull();
});

it("gives customer MFA recovery public help without a staff contact or inbox loop", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(() =>
      Promise.resolve(
        new Response(
          JSON.stringify({
            ...anonymous,
            portal: "customer",
            user: {
              id: "customer",
              portal: "customer",
              email: "buyer@example.test",
              display_name: "Buyer",
              role: "customer",
              staff_alias: "",
              suspended: false,
              mfa_enabled: true,
              notify_updates: true,
            },
            mfa_required: true,
          }),
        ),
      ),
    ),
  );
  window.history.replaceState({}, "", "/login");
  render(
    <MemoryRouter initialEntries={["/login"]}>
      <Login />
    </MemoryRouter>,
  );
  await screen.findByRole("heading", { name: "Verify authenticator" });
  expect(screen.queryByText("2 · Verify authenticator")).toBeNull();
  expect(screen.queryByText(/Staff must verify/)).not.toBeInTheDocument();
  const recoveryHelp = screen.getByRole("button", {
    name: "Can’t use your authenticator?",
  });
  expect(recoveryHelp).toHaveAttribute("aria-expanded", "false");
  fireEvent.click(recoveryHelp);
  // Recovery codes are typed into the same field, so it takes letters now.
  expect(
    screen.getByLabelText("Authenticator or recovery code"),
  ).toHaveAttribute("inputmode", "text");
  expect(screen.getByRole("link", { name: "account terms" })).toHaveAttribute(
    "href",
    "/terms",
  );
  expect(
    screen.queryByText(/established staff contact/),
  ).not.toBeInTheDocument();
  expect(
    screen.queryByRole("link", { name: /Support inbox/ }),
  ).not.toBeInTheDocument();
});
