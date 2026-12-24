import fixtures from "../../tests/fixtures/mfa/enrollment.json";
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
import Login from "../routes/login";
import type { Portal } from "./portal";
import { authenticatorIssuer } from "./mfa-enrollment";

const secret = "JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP";
const email = "staff@example.test";

const qrName = "Authenticator setup QR code for your PLAYORA account";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  window.history.replaceState({}, "", "/");
});

function start(portal: Portal, alreadyEnrolled = false) {
  const issuer = authenticatorIssuer(portal);
  const url = `otpauth://totp/${encodeURIComponent(issuer)}:${email}?algorithm=SHA1&digits=6&issuer=${encodeURIComponent(issuer)}&period=30&secret=${secret}`;
  let verified = false;
  let verificationFails = false;
  const user = {
    id: "synthetic-user",
    portal,
    email,
    display_name: "Synthetic user",
    role:
      portal === "customer"
        ? "customer"
        : portal === "admin"
          ? "owner"
          : "booster",
    staff_alias: "Support",
    suspended: false,
    mfa_enabled: alreadyEnrolled,
    notify_updates: true,
  };
  const session = () => ({
    user: { ...user, mfa_enabled: alreadyEnrolled || verified },
    portal,
    csrf_token: "a".repeat(64),
    google_enabled: true,
    google_linked: true,
    mfa_required: !verified,
    capabilities: [portal === "customer" ? "account" : portal],
    terms_version: "test",
    terms_url: "/terms",
  });
  const fetcher = vi.fn((path: string) => {
    if (path.endsWith("/session"))
      return Promise.resolve(new Response(JSON.stringify(session())));
    if (path.endsWith("/mfa/enroll"))
      return Promise.resolve(
        new Response(
          JSON.stringify({
            secret,
            url,
            qr_code: (portal === "admin"
              ? fixtures.admin
              : portal === "booster"
                ? fixtures.booster
                : fixtures.customer
            ).qr_code,
          }),
        ),
      );
    if (path.endsWith("/mfa/verify")) {
      if (verificationFails)
        return Promise.resolve(
          new Response(JSON.stringify({ code: "invalid_verification" }), {
            status: 400,
          }),
        );
      verified = true;
      return Promise.resolve(
        new Response(
          JSON.stringify({
            recovery_codes: Array.from(
              { length: 10 },
              (_, index) => `${"A".repeat(25)}${String(index)}`,
            ),
          }),
        ),
      );
    }
    return Promise.reject(new Error("Unexpected synthetic route"));
  });
  vi.stubGlobal("fetch", fetcher);
  const path = portal === "customer" ? "/login" : `/${portal}/login`;
  window.history.replaceState({}, "", path);
  const rendered = render(
    <MemoryRouter initialEntries={[path]}>
      <Login />
    </MemoryRouter>,
  );
  return {
    ...rendered,
    fetcher,
    failVerification: () => {
      verificationFails = true;
    },
    allowVerification: () => {
      verificationFails = false;
    },
  };
}

function submit(title: string) {
  const form = screen.getByRole("button", { name: title }).closest("form");
  if (!form) throw new Error("Missing fixture form");
  fireEvent.submit(form);
}

it.each(["customer", "admin", "booster"] as const)(
  "keeps %s enrollment on its portal and requires server verification before recovery codes",
  async (portal) => {
    const fixture = start(portal);
    await screen.findByRole("button", { name: "Set up authenticator" });
    submit("Set up authenticator");
    await screen.findByRole("img", { name: qrName });
    expect(fixture.container.innerHTML).not.toContain(secret);
    expect(
      screen.queryByRole("heading", { name: "Save your recovery codes" }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByLabelText("Six-digit authenticator code"),
    ).toHaveAttribute("inputmode", "numeric");
    // The setup board's "123456", as on the staff sign-in step (card #564).
    expect(
      screen.getByLabelText("Six-digit authenticator code"),
    ).toHaveAttribute("placeholder", "123456");
    fixture.failVerification();
    fireEvent.change(screen.getByLabelText("Six-digit authenticator code"), {
      target: { value: "000000" },
    });
    submit("Enable authenticator");
    await waitFor(() => {
      expect(fixture.fetcher).toHaveBeenCalledWith(
        `/api/v1/auth/portals/${portal}/mfa/verify`,
        expect.anything(),
      );
    });
    await waitFor(() =>
      expect(
        screen.getByRole("button", {
          name: "Enable authenticator",
        }),
      ).not.toBeDisabled(),
    );
    expect(screen.getByRole("img", { name: qrName })).toBeVisible();
    expect(
      screen.queryByRole("heading", { name: "Save your recovery codes" }),
    ).not.toBeInTheDocument();
    fixture.allowVerification();
    submit("Enable authenticator");
    const recovery = await screen.findByRole("heading", {
      name: "Save your recovery codes",
    });
    await waitFor(() => expect(recovery).toHaveFocus());
    expect(screen.queryByRole("img", { name: qrName })).not.toBeInTheDocument();
    expect(fixture.container.innerHTML).not.toContain(secret);
  },
);

it("clears the QR on expiry and requires a fresh enrollment", async () => {
  start("admin");
  await screen.findByRole("button", { name: "Set up authenticator" });
  vi.useFakeTimers();
  await act(async () => {
    submit("Set up authenticator");
    await Promise.resolve();
  });
  expect(screen.getByRole("img", { name: qrName })).toBeVisible();
  act(() => {
    vi.advanceTimersByTime(10 * 60 * 1000);
  });
  expect(screen.queryByRole("img", { name: qrName })).not.toBeInTheDocument();
  expect(
    screen.getByText(
      "Your setup code expired. Start setup again to get a new QR code.",
    ),
  ).toBeVisible();
  expect(
    screen.getByRole("button", { name: "Start setup again" }),
  ).toBeVisible();
});

it("clears the QR before leaving the page and never regenerates a key automatically", async () => {
  const fixture = start("booster");
  await screen.findByRole("button", { name: "Set up authenticator" });
  submit("Set up authenticator");
  await screen.findByRole("img", { name: qrName });
  const requests = fixture.fetcher.mock.calls.length;
  fireEvent(window, new Event("pagehide"));
  expect(screen.queryByRole("img", { name: qrName })).not.toBeInTheDocument();
  expect(fixture.fetcher).toHaveBeenCalledTimes(requests);
});

it("does not expose setup again for an already enrolled authenticator", async () => {
  const fixture = start("admin", true);
  await screen.findByLabelText("Authenticator or recovery code");
  expect(screen.queryByRole("img", { name: qrName })).not.toBeInTheDocument();
  expect(
    screen.queryByRole("button", { name: "Set up authenticator" }),
  ).not.toBeInTheDocument();
  expect(
    fixture.fetcher.mock.calls.every(([path]) => path.endsWith("/session")),
  ).toBe(true);
});

it("cancels setup and reveals a fresh key only after a new request", async () => {
  const fixture = start("customer");
  await screen.findByRole("button", { name: "Set up authenticator" });
  submit("Set up authenticator");
  await screen.findByRole("dialog", { name: "Set up your authenticator" });
  fireEvent.click(
    screen.getByRole("button", { name: "Can’t scan? Show setup key" }),
  );
  expect(screen.getByText(secret)).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Cancel setup" }));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(fixture.container.innerHTML).not.toContain(secret);
  submit("Set up authenticator");
  await screen.findByRole("img", { name: qrName });
  expect(screen.queryByText(secret)).not.toBeInTheDocument();
  expect(
    fixture.fetcher.mock.calls.filter(([path]) => path.endsWith("/mfa/enroll")),
  ).toHaveLength(2);
});
it("keeps one-time codes in page memory when closed, then clears them on page exit", async () => {
  const fixture = start("admin");
  await screen.findByRole("button", { name: "Set up authenticator" });
  submit("Set up authenticator");
  await screen.findByRole("img", { name: qrName });
  fireEvent.change(screen.getByLabelText("Six-digit authenticator code"), {
    target: { value: "123456" },
  });
  submit("Enable authenticator");
  await screen.findByRole("dialog", { name: "Save your recovery codes" });
  const requests = fixture.fetcher.mock.calls.length;
  fireEvent.click(
    screen.getByRole("button", { name: "Close recovery codes for now" }),
  );
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Save recovery codes" }));
  expect(
    screen.getByRole("dialog", { name: "Save your recovery codes" }),
  ).toBeVisible();
  expect(fixture.fetcher).toHaveBeenCalledTimes(requests);
  fireEvent(window, new Event("pagehide"));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(fixture.container.innerHTML).not.toContain("A".repeat(25));
});

it("keeps focus on the busy Set up authenticator submit (#637)", async () => {
  const fixture = start("customer");
  const button = await screen.findByRole("button", {
    name: "Set up authenticator",
  });
  const original = fixture.fetcher.getMockImplementation();
  let release: () => void = () => undefined;
  fixture.fetcher.mockImplementation((path: string) =>
    path.endsWith("/mfa/enroll")
      ? new Promise<Response>((resolve, reject) => {
          release = () => {
            original?.(path).then(resolve, reject);
          };
        })
      : (original?.(path) ?? Promise.reject(new Error("no fetcher"))),
  );
  button.focus();
  fireEvent.click(button);
  await waitFor(() => {
    expect(button).toHaveAttribute("aria-busy", "true");
  });
  expect(button).not.toBeDisabled();
  expect(button).toHaveFocus();
  // Clicks, submits and requestSubmit while busy start no second enrollment.
  const enrolls = () =>
    fixture.fetcher.mock.calls.filter(([path]) => path.endsWith("/mfa/enroll"))
      .length;
  const form = button.closest("form");
  if (!form) throw new Error("Setup form missing");
  fireEvent.click(button);
  fireEvent.submit(form);
  form.requestSubmit();
  expect(enrolls()).toBe(1);
  release();
  expect(await screen.findByRole("img", { name: qrName })).toBeVisible();
  expect(enrolls()).toBe(1);
});

// Shown only once, so a page that closes keeps them (#907, #920).
it.each(["customer", "admin", "booster"] as const)(
  "keeps the new %s recovery codes when the check after the setup fails",
  async (portal) => {
    const fixture = start(portal);
    await screen.findByRole("button", { name: "Set up authenticator" });
    submit("Set up authenticator");
    await screen.findByRole("img", { name: qrName });
    const answer = fixture.fetcher.getMockImplementation();
    let set = false;
    fixture.fetcher.mockImplementation((path: string) => {
      if (set && path.endsWith("/session"))
        return Promise.reject(new TypeError("Failed to fetch"));
      set ||= path.endsWith("/mfa/verify");
      return answer?.(path) ?? Promise.reject(new Error("no fetcher"));
    });
    fireEvent.change(screen.getByLabelText("Six-digit authenticator code"), {
      target: { value: "123456" },
    });
    submit("Enable authenticator");
    expect(
      await screen.findByRole("button", {
        name: "Retry connection",
        hidden: true,
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Save your recovery codes" }),
    ).toBeVisible();
  },
);
