import { MoneyPage } from "./shown-user";
import {
  act,
  render,
  screen,
  waitFor,
  fireEvent,
} from "@testing-library/react";
import { useEffect, useState } from "react";
import { Link, MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import Identity, { Form, Text } from "./identity";
import {
  command,
  get,
  post,
  errorMessage,
  APIError,
  sessionSchema,
} from "./api";
const user = {
  portal: "customer",
  id: "test-id",
  email: "person@example.test",
  display_name: "Person",
  role: "customer",
  staff_alias: "",
  suspended: false,
  mfa_enabled: false,
  notify_updates: true,
};
const session = {
  user: null,
  portal: "customer",
  csrf_token: "a".repeat(64),
  google_enabled: false,
  google_linked: false,
  mfa_required: false,
  capabilities: [],
  terms_version: "test-v1",
  terms_url: "/terms",
};
afterEach(() => vi.unstubAllGlobals());
function show() {
  render(
    <MemoryRouter>
      <Identity title="Your account" />
    </MemoryRouter>,
  );
}
it("explains why an unenrolled customer has no recovery codes and links to setup", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(
      Response.json({
        ...session,
        user,
        capabilities: ["account", "self"],
      }),
    ),
  );
  render(
    <MemoryRouter initialEntries={["/account/recovery"]}>
      <Identity title="Recovery codes" view="recovery" />
    </MemoryRouter>,
  );
  expect(
    await screen.findByText(/there are no recovery codes yet/),
  ).toBeVisible();
  expect(
    screen.getByRole("link", { name: "Set up an authenticator" }),
  ).toHaveAttribute("href", "/account/security");
  expect(screen.queryByText(/Each recovery code replaces/)).toBeNull();
});
it("loads passwordless sign-in without credentials in storage", async () => {
  const fetcher = vi
    .fn()
    .mockResolvedValue(new Response(JSON.stringify(session)));
  vi.stubGlobal("fetch", fetcher);
  show();
  expect(screen.getByText(/^Loading/).closest("[role=status]")).not.toBeNull();
  await screen.findByRole("button", { name: "Continue with email" });
  expect(screen.queryByLabelText(/password/i)).not.toBeInTheDocument();
  expect(localStorage.length).toBe(0);
});
it("shows a generic failure and allows retry", async () => {
  const fetcher = vi
    .fn()
    .mockRejectedValueOnce(new Error("private database detail"))
    .mockResolvedValueOnce(new Response(JSON.stringify(session)));
  vi.stubGlobal("fetch", fetcher);
  show();
  await screen.findByRole("alert");
  expect(screen.queryByText(/private database/)).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Check sign-in again" }));
  await screen.findByRole("button", { name: "Continue with email" });
});
it("gates staff before second-factor verification", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          ...session,
          user: { ...user, role: "owner" },
          mfa_required: true,
        }),
      ),
    ),
  );
  show();
  await screen.findByText(
    "Enter your authenticator code to finish signing in.",
  );
  expect(
    screen.queryByRole("button", { name: "Save profile" }),
  ).not.toBeInTheDocument();
  expect(
    screen.queryByRole("link", { name: "Administration" }),
  ).not.toBeInTheDocument();
});
it("never renders admin data for a customer", async () => {
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValue(
        new Response(
          JSON.stringify({ ...session, user, capabilities: ["account"] }),
        ),
      ),
  );
  render(
    <MemoryRouter>
      <Identity title="Administration" capability="admin" />
    </MemoryRouter>,
  );
  await screen.findByText("You do not have access to this portal.");
  expect(
    screen.queryByRole("button", { name: "Load users" }),
  ).not.toBeInTheDocument();
});
it("gets a fresh CSRF token for every mutation and uses same-origin cookies", async () => {
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce(new Response(JSON.stringify(session)))
    .mockResolvedValueOnce(new Response(null, { status: 204 }));
  vi.stubGlobal("fetch", fetcher);
  await command("/auth/logout");
  expect(fetcher).toHaveBeenNthCalledWith(
    2,
    "/api/v1/auth/portals/customer/logout",
    expect.objectContaining({
      method: "POST",
      credentials: "same-origin",
      headers: {
        "Content-Type": "application/json",
        "X-CSRF-Token": session.csrf_token,
        "X-Playora-Portal": "customer",
      },
    }),
  );
});
it("validates server roles and redacts unknown errors", async () => {
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValue(
        new Response(
          JSON.stringify({ ...session, user: { ...user, role: "superuser" } }),
        ),
      ),
  );
  await expect(get("/auth/session", sessionSchema)).rejects.toThrow();
  expect(errorMessage(new Error("secret"))).not.toContain("secret");
  expect(errorMessage(new APIError("Safe public error"))).toBe(
    "Safe public error",
  );
});
it("renders mapped verification failures", async () => {
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce(new Response(JSON.stringify(session)))
    .mockResolvedValueOnce(new Response(JSON.stringify(session)))
    .mockResolvedValueOnce(
      new Response(JSON.stringify({ code: "rate_limited" }), { status: 429 }),
    );
  vi.stubGlobal("fetch", fetcher);
  show();
  await screen.findByRole("button", { name: "Continue with email" });
  fireEvent.change(screen.getByLabelText("Email address"), {
    target: { value: "person@example.test" },
  });
  fireEvent.click(screen.getByRole("checkbox"));
  const form = screen
    .getByRole("button", { name: "Continue with email" })
    .closest("form");
  if (!form) throw new Error("Missing form");
  fireEvent.submit(form);
  await waitFor(() =>
    expect(screen.getByText(/Too many attempts/)).toBeInTheDocument(),
  );
});
it("ignores older session responses after a newer refresh", async () => {
  let older: ((response: Response) => void) | undefined;
  const delayed = new Promise<Response>((resolve) => {
    older = resolve;
  });
  const fetcher = vi
    .fn()
    .mockReturnValueOnce(delayed)
    .mockResolvedValueOnce(
      new Response(
        JSON.stringify({ ...session, user, capabilities: ["account"] }),
      ),
    );
  vi.stubGlobal("fetch", fetcher);
  show();
  await waitFor(() => {
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
  fireEvent(
    window,
    new CustomEvent("boosterplus:session-changed", {
      detail: { portal: "customer" },
    }),
  );
  await screen.findByRole("button", { name: "Save profile" });
  if (!older) throw new Error("Missing response resolver");
  older(new Response(JSON.stringify(session)));
  await waitFor(() =>
    expect(
      screen.getByRole("button", { name: "Save profile" }),
    ).toBeInTheDocument(),
  );
});

it("keeps safe input and blocks repeated form submission during a server cooldown", async () => {
  vi.useFakeTimers();
  try {
    const limited = new APIError("Wait for the supplied retry time.");
    limited.status = 429;
    limited.retryAt = Date.now() + 2000;
    const submit = vi.fn().mockRejectedValue(limited);
    render(
      <MemoryRouter>
        <Form title="Send request" submit={submit}>
          <Text name="note" label="Safe note" />
        </Form>
      </MemoryRouter>,
    );
    expect(screen.getByLabelText("Safe note").closest("form")).toHaveAttribute(
      "method",
      "post",
    );
    fireEvent.change(screen.getByLabelText("Safe note"), {
      target: { value: "Preserve this draft" },
    });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Send request" }));
      await Promise.resolve();
    });
    expect(
      screen.getByRole("button", { name: "Wait before trying again" }),
    ).toBeDisabled();
    expect(screen.getByLabelText("Safe note")).toHaveValue(
      "Preserve this draft",
    );
    fireEvent.submit(
      screen
        .getByRole("button", { name: "Wait before trying again" })
        .closest("form") ?? document.body,
    );
    expect(submit).toHaveBeenCalledTimes(1);
    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(screen.getByRole("button", { name: "Send request" })).toBeEnabled();
  } finally {
    vi.useRealTimers();
  }
});

it("respects cooldown on focus and allows only one explicit retry in flight", async () => {
  vi.useFakeTimers();
  try {
    let finish: ((response: Response) => void) | undefined;
    const retry = new Promise<Response>((resolve) => {
      finish = resolve;
    });
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ code: "rate_limited" }), {
          status: 429,
          headers: { "Retry-After": "2" },
        }),
      )
      .mockReturnValueOnce(retry);
    vi.stubGlobal("fetch", fetcher);
    await act(async () => {
      show();
      await Promise.resolve();
    });
    expect(
      screen.getByRole("heading", { name: "Please wait before trying again" }),
    ).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Retry connection" }),
    ).toBeDisabled();
    fireEvent(window, new Event("focus"));
    fireEvent(
      window,
      new CustomEvent("boosterplus:session-changed", {
        detail: { portal: "customer" },
      }),
    );
    expect(fetcher).toHaveBeenCalledTimes(1);
    act(() => {
      vi.advanceTimersByTime(2000);
    });
    const retryButton = screen.getByRole("button", {
      name: "Retry connection",
    });
    retryButton.focus();
    fireEvent.click(retryButton);
    // Busy keeps focus and ignores presses (#681).
    const checking = screen.getByRole("button", {
      name: "Trying…",
    });
    expect(checking).toHaveAttribute("aria-disabled", "true");
    expect(checking).toHaveFocus();
    fireEvent.click(checking);
    fireEvent(window, new Event("focus"));
    expect(fetcher).toHaveBeenCalledTimes(2);
    await act(async () => {
      finish?.(new Response(JSON.stringify(session)));
      await Promise.resolve();
    });
    expect(
      screen.getByRole("button", { name: "Continue with email" }),
    ).toBeVisible();
  } finally {
    vi.useRealTimers();
  }
});

it("names rate limiting even without a valid Retry-After header", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ code: "rate_limited" }), {
        status: 429,
        headers: { "Retry-After": "invalid" },
      }),
    ),
  );
  show();
  await screen.findByRole("heading", {
    name: "Please wait before trying again",
  });
  expect(
    screen.getByRole("button", { name: "Retry connection" }),
  ).toBeEnabled();
});

it("links server validation to the matching field and preserves other inputs", async () => {
  const error = new APIError("Check these fields.");
  error.issues = [
    { path: "display_name", message: "Use at least three characters." },
  ];
  const submit = vi
    .fn()
    .mockRejectedValueOnce(error)
    .mockResolvedValueOnce(undefined);
  render(
    <MemoryRouter>
      <Form title="Profile" submit={submit}>
        <Text
          name="display_name"
          label="Display name"
          help="Your visible name"
        />
        <Text name="note" label="Note" />
      </Form>
    </MemoryRouter>,
  );
  fireEvent.change(screen.getByLabelText("Display name"), {
    target: { value: "Al" },
  });
  fireEvent.change(screen.getByLabelText("Note"), {
    target: { value: "Retain this" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Profile" }));
  const link = await screen.findByRole("link", {
    name: "Display name: Use at least three characters.",
  });
  expect(screen.getByLabelText("Display name")).toHaveAttribute(
    "aria-invalid",
    "true",
  );
  expect(screen.getByLabelText("Display name")).toHaveAccessibleDescription(
    "Your visible name Use at least three characters.",
  );
  await waitFor(() => {
    expect(screen.getByLabelText("Display name")).toHaveFocus();
  });
  fireEvent.click(link);
  expect(screen.getByLabelText("Display name")).toHaveFocus();
  fireEvent.change(screen.getByLabelText("Display name"), {
    target: { value: "Alice" },
  });
  expect(screen.getByLabelText("Display name")).not.toHaveAttribute(
    "aria-invalid",
  );
  expect(screen.getByLabelText("Note")).toHaveValue("Retain this");
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  expect(screen.queryByText("Check these fields.")).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Profile" }));
  await screen.findByText("Request completed.");
});

it("does not expose upstream details for an unrecognized historical payment error", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          code: "payment_below_minimum",
          detail: "private upstream detail",
        }),
        { status: 400 },
      ),
    ),
  );
  await expect(get("/orders/synthetic/payment", sessionSchema)).rejects.toThrow(
    "That didn't go through. Try again.",
  );
  await expect(
    get("/orders/synthetic/payment", sessionSchema),
  ).rejects.not.toThrow("payment_below_minimum");
  await expect(
    get("/orders/synthetic/payment", sessionSchema),
  ).rejects.not.toThrow("private upstream detail");
});

it.each([Number.NaN, Infinity, -Infinity])(
  "rejects non-finite numeric input before any request or null serialization (%s)",
  async (invalid) => {
    const fetcher = vi.fn();
    vi.stubGlobal("fetch", fetcher);
    const error = await post(
      "/admin/example",
      { configuration: { packages: [{ stock_limit: invalid }] } },
      sessionSchema,
    ).catch((cause: unknown) => cause);
    expect(error).toBeInstanceOf(APIError);
    expect(error).toMatchObject({
      status: 400,
      issues: [
        {
          path: "packages.0.stock_limit",
          message: "Enter a whole number before continuing.",
        },
      ],
    });
    expect(fetcher).not.toHaveBeenCalled();
  },
);
it.each([
  ["an authorized page", ["account", "admin"], true],
  ["a page the person cannot open", ["account"], false],
])(
  "shows the page's primary action beside the h1 only on %s",
  async (_, capabilities, shown) => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          new Response(JSON.stringify({ ...session, user, capabilities })),
        ),
    );
    render(
      <MemoryRouter initialEntries={["/discounts"]}>
        <Identity
          title="Discounts"
          capability="admin"
          action={<a href="/discounts/new">New discount</a>}
        >
          <p>Discount list</p>
        </Identity>
      </MemoryRouter>,
    );
    if (shown) {
      await screen.findByText("Discount list");
      const action = screen.getByRole("link", { name: "New discount" });
      // DESIGN §7.1: the page header holds the h1 and the primary action.
      expect(action.closest(".page-heading")).toContainElement(
        screen.getByRole("heading", { level: 1, name: "Discounts" }),
      );
    } else {
      await screen.findByText("You do not have access to this portal.");
      expect(
        screen.queryByRole("link", { name: "New discount" }),
      ).not.toBeInTheDocument();
    }
  },
);

// The session cookie is shared by tabs, so another tab can change who is signed
// in while this page still shows the person before them (#862).
const refused =
  "You’re now signed in as someone else, so this was not sent. Check who is signed in before you continue.";
function signedIn() {
  const state = {
    id: "test-id",
    mfa: false,
    writes: vi.fn<(url: string) => void>(),
  };
  vi.stubGlobal(
    "fetch",
    vi.fn((url: string, init?: RequestInit) => {
      if (init?.method === "POST") {
        state.writes(url);
        return Promise.resolve(new Response(null, { status: 204 }));
      }
      return Promise.resolve(
        new Response(
          JSON.stringify({
            ...session,
            user: { ...user, id: state.id },
            mfa_required: state.mfa,
            capabilities: ["account"],
          }),
        ),
      );
    }),
  );
  return state;
}
function privatePage(act: () => void) {
  return render(
    <MemoryRouter>
      <Identity title="Your account">
        <button onClick={act}>Act</button>
      </Identity>
    </MemoryRouter>,
  );
}
it.each([
  ["another person's withdrawal", "/wallet/withdrawals", "other-id", 0],
  ["the same person's withdrawal", "/wallet/withdrawals", "test-id", 1],
  ["a sign-out by anyone", "/auth/logout", "other-id", 1],
])(
  "sends an action only as the person on the page: %s",
  async (_, path, now, sends) => {
    const state = signedIn();
    const outcome = vi.fn<(result: string) => void>();
    privatePage(() => {
      command(path).then(
        () => {
          outcome("sent");
        },
        (error: unknown) => {
          outcome(errorMessage(error));
        },
      );
    });
    const button = await screen.findByRole("button", { name: "Act" });
    state.id = now;
    fireEvent.click(button);
    await waitFor(() => {
      expect(outcome).toHaveBeenCalledWith(sends ? "sent" : refused);
    });
    expect(state.writes).toHaveBeenCalledTimes(sends);
    if (sends) {
      expect(screen.queryByText(refused)).toBeNull();
      return;
    }
    // The form is replaced with the new person's; the reason stays in view.
    await waitFor(() => {
      expect(button).not.toBeInTheDocument();
    });
    await screen.findByRole("button", { name: "Act" });
    expect(screen.getByRole("alert")).toHaveTextContent(refused);
  },
);
/** As a chat thread or a video preview does. */
function SendsOnLoad() {
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    void command("/conversations/one/read").then(() => {
      setLoaded(true);
    });
  }, []);
  return loaded ? <p>Loaded</p> : null;
}
it("drops the refusal once it no longer applies (#862)", async () => {
  const state = signedIn();
  render(
    <MemoryRouter initialEntries={["/account/one"]}>
      <Link to="/account/two">Next record</Link>
      <Link to="/account/one">First record</Link>
      <Identity title="Your account">
        <button
          onClick={() => {
            command("/wallet/withdrawals").catch(() => {});
          }}
        >
          Act
        </button>
        <SendsOnLoad />
      </Identity>
    </MemoryRouter>,
  );
  const act = () => screen.findByRole("button", { name: "Act" });
  const sentOnLoad = async (times: number) => {
    await waitFor(() => {
      expect(state.writes).toHaveBeenCalledTimes(times);
    });
    // Let the answer settle, so it could have ended the notice.
    await waitFor(() => {
      expect(screen.getByText("Loaded")).toBeVisible();
    });
  };
  async function refuse(id: string) {
    const button = await act();
    state.id = id;
    fireEvent.click(button);
    await screen.findByText(refused);
    await waitFor(() => {
      expect(button).not.toBeInTheDocument();
    });
  }
  await act();
  await sentOnLoad(1);
  await refuse("someone-else");
  // Refused again: the click that led there does not count either.
  await refuse("other-id");
  // The new person's page sends again as it loads; that is not their action.
  await sentOnLoad(3);
  expect(screen.getByText(refused)).toBeVisible();
  fireEvent.click(await act());
  await waitFor(() => {
    expect(screen.queryByText(refused)).toBeNull();
  });
  expect(state.writes).toHaveBeenCalledTimes(4);
  await refuse("test-id");
  fireEvent.click(screen.getByRole("link", { name: "Next record" }));
  await waitFor(() => {
    expect(screen.queryByText(refused)).toBeNull();
  });
  // Coming back does not bring it back.
  fireEvent.click(screen.getByRole("link", { name: "First record" }));
  await act();
  expect(screen.queryByText(refused)).toBeNull();
});
it("ends the notice as the next action begins, not when it is answered (#862)", async () => {
  const state = signedIn();
  privatePage(() => {
    command("/wallet/withdrawals").catch(() => {});
  });
  const button = await screen.findByRole("button", { name: "Act" });
  state.id = "other-id";
  fireEvent.click(button);
  await screen.findByText(refused);
  await waitFor(() => {
    expect(button).not.toBeInTheDocument();
  });
  const next = await screen.findByRole("button", { name: "Act" });
  const fetching = fetch;
  let answer = () => {};
  const held = new Promise<void>((resolve) => {
    answer = resolve;
  });
  vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
    await held;
    return fetching(url, init);
  });
  fireEvent.click(next);
  await waitFor(() => {
    expect(screen.queryByText(refused)).toBeNull();
  });
  expect(state.writes).not.toHaveBeenCalled();
  answer();
  await waitFor(() => {
    expect(state.writes).toHaveBeenCalledTimes(1);
  });
});
const checkHistory =
  "An earlier attempt may have gone through. Check the history first.";
it.each([true, false])(
  "asks for a look at the history only where the action moves money: %s (#862)",
  async (money) => {
    const state = signedIn();
    render(
      <MemoryRouter>
        <Identity title="Wallet detail">
          {money && <MoneyPage />}
          <button
            onClick={() => {
              command("/admin/credit").catch(() => {});
            }}
          >
            Act
          </button>
        </Identity>
      </MemoryRouter>,
    );
    const button = await screen.findByRole("button", { name: "Act" });
    state.id = "other-id";
    fireEvent.click(button);
    const notice = await screen.findByRole("alert");
    expect(notice).toHaveTextContent(refused);
    expect(notice).toHaveAttribute("data-tone", "warning");
    expect(notice.textContent.includes(checkHistory)).toBe(money);
  },
);
it("moves the focus to the notice only when the pressed button is gone (#862)", async () => {
  const state = signedIn();
  render(
    <MemoryRouter>
      <Identity title="Your account">
        <button
          onClick={() => {
            command("/wallet/withdrawals").catch(() => {});
          }}
        >
          Act
        </button>
      </Identity>
      <button
        onClick={() => {
          command("/wallet/withdrawals").catch(() => {});
        }}
      >
        Outside the page
      </button>
    </MemoryRouter>,
  );
  const refuse = async (name: string, id: string) => {
    const inside = await screen.findByRole("button", { name: "Act" });
    const button = await screen.findByRole("button", { name });
    state.id = id;
    // Safari leaves a clicked button unfocused.
    if (name !== "Act") button.focus();
    fireEvent.click(button);
    await screen.findByText(refused);
    await waitFor(() => {
      expect(inside).not.toBeInTheDocument();
    });
    await screen.findByRole("button", { name: "Act" });
    return button;
  };
  const stays = await refuse("Outside the page", "other-id");
  expect(stays).toHaveFocus();
  // Clicking on empty space is not a lost button.
  stays.blur();
  document.body.append(document.createElement("i"));
  await new Promise((resolve) => setTimeout(resolve, 0));
  expect(document.body).toHaveFocus();
  await refuse("Act", "test-id");
  await waitFor(() => {
    expect(screen.getByRole("alert").parentElement).toHaveFocus();
  });
});
it.each(["keydown", "beforeinput"])(
  "leaves the focus with someone typing (%s) when the page sends by itself (#862)",
  async (typed) => {
    const state = signedIn();
    function Tip() {
      const [open, setOpen] = useState(true);
      return open ? (
        <button
          onClick={() => {
            setOpen(false);
          }}
        >
          Got it
        </button>
      ) : null;
    }
    render(
      <MemoryRouter>
        <Identity title="Your account">
          <p>Your page</p>
        </Identity>
        <Tip />
        <input aria-label="Goal" />
      </MemoryRouter>,
    );
    await screen.findByText("Your page");
    fireEvent.click(screen.getByRole("button", { name: "Got it" }));
    const goal = screen.getByLabelText("Goal");
    goal.focus();
    fireEvent(goal, new Event(typed, { bubbles: true }));
    state.id = "other-id";
    await expect(command("/estimate")).rejects.toThrow(refused);
    await screen.findByText("Your page");
    expect(screen.getByText(refused)).toBeVisible();
    expect(goal).toHaveFocus();
  },
);
it("forgets the person once their page is gone or on the sign-in page", async () => {
  const state = signedIn();
  const page = privatePage(() => {});
  await screen.findByRole("button", { name: "Act" });
  page.unmount();
  state.id = "other-id";
  await command("/availability");
  // Someone still at the authenticator step stays on the sign-in page, and
  // signing in there may replace them.
  state.mfa = true;
  render(
    <MemoryRouter initialEntries={["/login"]}>
      <Identity title="Sign in" />
    </MemoryRouter>,
  );
  await screen.findByRole("button", { name: /authenticator/i });
  state.id = "test-id";
  await command("/auth/mfa/verify");
  expect(state.writes).toHaveBeenCalledTimes(2);
});
it("does not save one person's profile on another's account (#862, #873)", async () => {
  const state = signedIn();
  show();
  const save = await screen.findByRole("button", { name: "Save profile" });
  state.id = "other-id";
  fireEvent.click(save);
  expect(await screen.findByText(refused)).toBeVisible();
  await waitFor(() => {
    expect(save).not.toBeInTheDocument();
  });
  expect(state.writes).not.toHaveBeenCalled();
});
it("tells the whole page when any part finds someone else signed in (#862)", async () => {
  const state = signedIn();
  const changed = vi.fn();
  window.addEventListener("boosterplus:session-changed", changed);
  const read = () => get("/auth/session", sessionSchema, "customer");
  await read();
  changed.mockClear();
  await read();
  expect(changed).not.toHaveBeenCalled();
  state.id = "other-id";
  await read();
  await read();
  expect(changed).toHaveBeenCalledTimes(1);
  window.removeEventListener("boosterplus:session-changed", changed);
});
