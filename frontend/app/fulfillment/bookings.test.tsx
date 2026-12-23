import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { APIError, get, post } from "../identity/api";
import type { Work } from "./model";
import Bookings, { bookingStateLabel } from "./bookings";
import { I18nProvider } from "../i18n/provider";
import { createTranslator, loadResources } from "../i18n/runtime";
import { calendarRange } from "./calendar-range";
import type { Booking } from "./calendar-model";
import "../../tests/dialog";
vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  get: vi.fn(),
  post: vi.fn(),
}));
afterEach(() => vi.clearAllMocks());
const work: Work = {
  coordination_id: "",
  coordination_shared: false,
  order_id: "synthetic-order",
  order_version: 1,
  access_version: 1,
  version: 1,
  game: "Synthetic game",
  service: "Rank boost",
  state: "queued",
  mode: "account",
  secret_hours: 1,
  alias: "Assigned booster",
  progress: 0,
  completion_pending: false,
  note: "Assigned",
  estimated_start: null,
  estimated_finish: null,
  forecast_review: false,
  shared: [],
  updated_at: "2026-09-10T00:00:00Z",
};

it("requires a current available window before presenting session detail inputs", async () => {
  let available = false;
  const slot = {
    availability_id: "window",
    starts_at: "2099-01-01T10:00:00Z",
    ends_at: "2099-01-01T11:00:00Z",
    timezone: "UTC",
  };
  vi.mocked(get).mockImplementation((path) =>
    Promise.resolve({
      items: path.includes("/slots") && available ? [slot] : [],
      next: "",
    }),
  );
  render(
    <MemoryRouter>
      <Bookings
        work={{ ...work, mode: "together" }}
        audience="account"
        reload={vi.fn()}
      />
    </MemoryRouter>,
  );
  await screen.findByText(/No free windows in this period/);
  expect(
    screen.queryByLabelText("Session time zone (IANA)"),
  ).not.toBeInTheDocument();
  expect(
    screen.queryByLabelText("Session action reason"),
  ).not.toBeInTheDocument();
  expect(
    screen.getByRole("button", { name: "Submit session proposal" }),
  ).toBeDisabled();
  expect(
    screen.getByRole("link", { name: "Ask about a session" }),
  ).toHaveAttribute("href", "/orders/synthetic-order/messages");
  available = true;
  fireEvent.click(screen.getByRole("button", { name: "Refresh availability" }));
  await waitFor(() => {
    expect(
      screen.getByLabelText("Available window").querySelectorAll("option"),
    ).toHaveLength(2);
  });
  fireEvent.change(screen.getByLabelText("Available window"), {
    target: { value: "window:" + slot.starts_at },
  });
  expect(screen.getByLabelText("Session time zone (IANA)")).toBeVisible();
  expect(
    screen.queryByLabelText("Session start: repeated clock hour"),
  ).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Session time zone (IANA)"), {
    target: { value: "Europe/London" },
  });
  expect(
    screen.getByLabelText("Session start: repeated clock hour"),
  ).toBeVisible();
  expect(
    screen.getByLabelText("Session end: repeated clock hour"),
  ).toBeVisible();
  fireEvent.change(screen.getByLabelText("Session time zone (IANA)"), {
    target: { value: "UTC" },
  });
  expect(
    screen.queryByLabelText("Session start: repeated clock hour"),
  ).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Availability period"), {
    target: { value: "1" },
  });
  expect(
    screen.queryByLabelText("Session time zone (IANA)"),
  ).not.toBeInTheDocument();
});

it("focuses an invalid session note or zone without sending a proposal", async () => {
  const slot = {
    availability_id: "window",
    starts_at: "2099-01-01T10:00:00Z",
    ends_at: "2099-01-01T11:00:00Z",
    timezone: "UTC",
  };
  vi.mocked(get).mockImplementation((path) =>
    Promise.resolve({ items: path.includes("/slots") ? [slot] : [], next: "" }),
  );
  render(
    <MemoryRouter>
      <Bookings
        work={{ ...work, mode: "together" }}
        audience="account"
        reload={vi.fn()}
      />
    </MemoryRouter>,
  );
  await waitFor(() => {
    expect(
      screen.getByLabelText("Available window").querySelectorAll("option"),
    ).toHaveLength(2);
  });
  fireEvent.change(screen.getByLabelText("Available window"), {
    target: { value: "window:" + slot.starts_at },
  });
  fireEvent.click(
    screen.getByRole("button", { name: "Submit session proposal" }),
  );
  await waitFor(() => {
    expect(screen.getByLabelText("Session note")).toHaveFocus();
  });
  fireEvent.change(screen.getByLabelText("Session note"), {
    target: { value: "Please use this agreed window." },
  });
  fireEvent.change(screen.getByLabelText("Session time zone (IANA)"), {
    target: { value: "not-a-zone" },
  });
  fireEvent.click(
    screen.getByRole("button", { name: "Submit session proposal" }),
  );
  await waitFor(() => {
    expect(screen.getByLabelText("Session time zone (IANA)")).toHaveFocus();
  });
  expect(screen.getByLabelText("Session note")).toHaveValue(
    "Please use this agreed window.",
  );
  expect(post).not.toHaveBeenCalled();
});

const firstSession: Booking = {
  id: "session-one",
  order_id: work.order_id,
  version: 3,
  previous_id: "",
  starts_at: "2099-01-01T10:00:00Z",
  ends_at: "2099-01-01T11:00:00Z",
  timezone: "UTC",
  state: "proposed",
  history: [],
};
function sessions(items: Booking[]) {
  vi.mocked(get).mockImplementation((path) =>
    Promise.resolve({
      items: path.includes("/bookings?") ? items : [],
      next: "",
    }),
  );
}
function bookingView(
  audience: "account" | "admin" | "booster",
  props: { visible?: boolean; disabled?: boolean } = {},
) {
  return (
    <MemoryRouter>
      <Bookings
        work={{ ...work, mode: "together" }}
        audience={audience}
        reload={vi.fn()}
        {...props}
      />
    </MemoryRouter>
  );
}
it("keeps reasons keyed to their session across closed dialogs and reviews only the chosen record", async () => {
  const secondSession: Booking = {
    ...firstSession,
    id: "session-two",
    state: "confirmed",
    starts_at: "2099-01-02T10:00:00Z",
    ends_at: "2099-01-02T11:00:00Z",
  };
  sessions([firstSession, secondSession]);
  render(bookingView("admin"));
  const first = await screen.findByRole("button", {
    name: /^Review proposed session:/,
  });
  first.focus();
  fireEvent.click(first);
  expect(screen.getByRole("heading", { name: "Review session" })).toHaveFocus();
  expect(screen.getByRole("dialog")).toHaveTextContent("synthetic-order");
  expect(screen.getByRole("dialog")).toHaveTextContent("Synthetic game");
  fireEvent.change(screen.getByLabelText("Session action reason"), {
    target: { value: "Confirm the first agreed time" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Close Review session" }));
  expect(first).toHaveFocus();
  const second = screen.getByRole("button", {
    name: /^Review confirmed session:/,
  });
  fireEvent.click(second);
  expect(screen.getByLabelText("Session action reason")).toHaveValue("");
  fireEvent.change(screen.getByLabelText("Session action reason"), {
    target: { value: "The second session needs cancellation" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Close Review session" }));
  fireEvent.click(first);
  expect(screen.getByLabelText("Session action reason")).toHaveValue(
    "Confirm the first agreed time",
  );
  expect(
    screen.queryByRole("button", { name: "Confirm session" }),
  ).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Review confirmation" }));
  expect(
    screen.getByRole("heading", { name: "Confirm session" }),
  ).toHaveFocus();
  expect(post).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Back to session" }));
  expect(
    screen.getByRole("button", { name: "Review confirmation" }),
  ).toHaveFocus();
  expect(screen.getByLabelText("Session action reason")).toHaveValue(
    "Confirm the first agreed time",
  );
  fireEvent.click(screen.getByRole("button", { name: "Review confirmation" }));
  const confirmedFirst: Booking = {
    ...firstSession,
    state: "confirmed",
    version: 4,
  };
  vi.mocked(post).mockResolvedValue(confirmedFirst);
  let finishRefresh!: () => void;
  const refreshPending = new Promise<void>((resolve) => {
    finishRefresh = resolve;
  });
  vi.mocked(get).mockImplementationOnce(async () => {
    await refreshPending;
    return { items: [confirmedFirst, secondSession], next: "" };
  });
  fireEvent.click(screen.getByRole("button", { name: "Confirm session" }));
  await waitFor(() => {
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
  expect(post).toHaveBeenCalledWith(
    "/admin/fulfillment/synthetic-order/bookings/session-one/confirm",
    { version: 3, note: "Confirm the first agreed time" },
    expect.anything(),
  );
  expect(second).toBeDisabled();
  await act(async () => {
    finishRefresh();
    await refreshPending;
  });
  await waitFor(() => {
    expect(second).toBeInTheDocument();
    expect(second).toBeEnabled();
  });
  fireEvent.click(second);
  const dialog = within(
    await screen.findByRole("dialog", { name: "Review session" }),
  );
  expect(dialog.getByText(secondSession.id)).toBeVisible();
  expect(dialog.getByLabelText("Session action reason")).toHaveValue(
    "The second session needs cancellation",
  );
});

it("disables an open review during refresh, suspends it when hidden, and keeps its note", async () => {
  sessions([firstSession]);
  const view = render(bookingView("booster"));
  fireEvent.click(
    await screen.findByRole("button", { name: /^Review proposed session:/ }),
  );
  fireEvent.change(screen.getByLabelText("Session action reason"), {
    target: { value: "Keep this review draft" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Review confirmation" }));
  view.rerender(bookingView("booster", { disabled: true }));
  expect(screen.getByRole("dialog")).toBeVisible();
  expect(
    screen.getByRole("button", { name: "Confirm session" }),
  ).toBeDisabled();
  fireEvent.click(screen.getByRole("button", { name: "Confirm session" }));
  expect(post).not.toHaveBeenCalled();
  view.rerender(bookingView("booster", { visible: false }));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  view.rerender(bookingView("booster"));
  expect(screen.getByRole("dialog")).toBeVisible();
  expect(screen.getByLabelText("Session action reason")).toHaveValue(
    "Keep this review draft",
  );
  expect(screen.getByRole("button", { name: "Confirm session" })).toBeEnabled();
});

it("keeps a pending session command locked and retains its reason after an unsuccessful result", async () => {
  sessions([firstSession]);
  let fail: (cause: unknown) => void = () => {};
  vi.mocked(post).mockReturnValue(
    new Promise((_, reject) => {
      fail = reject;
    }),
  );
  render(bookingView("booster"));
  fireEvent.click(
    await screen.findByRole("button", { name: /^Review proposed session:/ }),
  );
  fireEvent.click(screen.getByRole("button", { name: "Review confirmation" }));
  fireEvent.click(screen.getByRole("button", { name: "Confirm session" }));
  await waitFor(() => {
    expect(screen.getByLabelText("Session action reason")).toHaveFocus();
  });
  expect(post).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText("Session action reason"), {
    target: { value: "The agreed session is ready" },
  });
  const confirm = screen.getByRole("button", { name: "Confirm session" });
  fireEvent.click(confirm);
  fireEvent.click(confirm);
  expect(post).toHaveBeenCalledOnce();
  expect(
    screen.getByText(/Saving this session update/).closest("[role=status]"),
  ).not.toBeNull();
  expect(
    screen.getByRole("button", { name: "Close Review session" }),
  ).toBeDisabled();
  fireEvent(
    screen.getByRole("dialog"),
    new Event("cancel", { cancelable: true }),
  );
  expect(screen.getByRole("dialog")).toBeVisible();
  await act(async () => {
    fail(new Error("Synthetic unavailable"));
    await Promise.resolve();
  });
  expect(
    await screen.findByText("The service is unavailable. Please try again."),
  ).toBeVisible();
  expect(screen.getByLabelText("Session action reason")).toHaveValue(
    "The agreed session is ready",
  );
  expect(confirm).toBeEnabled();
});

it.each(["admin", "booster"] as const)(
  "keeps time eligibility and staff roles for %s session actions",
  async (audience) => {
    sessions([
      {
        ...firstSession,
        state: "confirmed",
        starts_at: new Date(Date.now() - 3600_000).toISOString(),
        ends_at: new Date(Date.now() + 3600_000).toISOString(),
      },
    ]);
    render(bookingView(audience));
    fireEvent.click(
      await screen.findByRole("button", { name: /^Review confirmed session:/ }),
    );
    const dialog = within(screen.getByRole("dialog"));
    expect(
      dialog.getByRole("button", { name: "Review attendance" }),
    ).toBeEnabled();
    expect(
      dialog.getByRole("button", { name: "Review no-show" }),
    ).toBeDisabled();
    expect(
      dialog.queryByRole("button", { name: "Reschedule this session" }),
    ).not.toBeInTheDocument();
    expect(
      dialog.queryByRole("button", { name: "Review confirmation" }),
    ).not.toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
  },
);

it("keeps customer replacement separate from staff confirmation and attendance", async () => {
  sessions([{ ...firstSession, state: "confirmed" }]);
  render(bookingView("account"));
  fireEvent.click(
    await screen.findByRole("button", { name: /^Review confirmed session:/ }),
  );
  const dialog = within(screen.getByRole("dialog"));
  expect(
    dialog.queryByRole("button", { name: "Review confirmation" }),
  ).not.toBeInTheDocument();
  expect(
    dialog.queryByRole("button", { name: "Review attendance" }),
  ).not.toBeInTheDocument();
  fireEvent.click(
    dialog.getByRole("button", { name: "Reschedule this session" }),
  );
  expect(post).not.toHaveBeenCalled();
  fireEvent.click(
    dialog.getByRole("button", { name: "Continue to replacement proposal" }),
  );
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(
    screen.getByRole("group", { name: "Session proposal form" }),
  ).toHaveFocus();
  expect(post).not.toHaveBeenCalled();
});

it("allows no-show review only for an ended confirmed session and retains the exact prior reference", async () => {
  sessions([
    {
      ...firstSession,
      state: "confirmed",
      previous_id: "previous-session",
      timezone: "Asia/Tehran",
      starts_at: "2020-01-01T06:30:00Z",
      ends_at: "2020-01-01T08:00:00Z",
    },
  ]);
  render(bookingView("admin"));
  fireEvent.click(
    await screen.findByRole("button", { name: /^Review confirmed session:/ }),
  );
  const dialog = within(screen.getByRole("dialog"));
  expect(dialog.getByText(/previous-session/)).toBeVisible();
  expect(dialog.getByRole("button", { name: "Review no-show" })).toBeEnabled();
  fireEvent.click(dialog.getByRole("button", { name: "Review no-show" }));
  expect(dialog.getByRole("button", { name: "Record no-show" })).toBeVisible();
  expect(
    dialog.getByText(/Record a no-show for this exact ended session/),
  ).toBeVisible();
  expect(post).not.toHaveBeenCalled();
});

it("closes a session review when its resource becomes unavailable without reviving old records", async () => {
  let allowed = true;
  vi.mocked(get).mockImplementation(() =>
    allowed
      ? Promise.resolve({ items: [firstSession], next: "" })
      : Promise.reject(
          Object.assign(new Error("Synthetic access failure"), { status: 403 }),
        ),
  );
  const view = render(bookingView("admin"));
  fireEvent.click(
    await screen.findByRole("button", { name: /^Review proposed session:/ }),
  );
  fireEvent.change(screen.getByLabelText("Session action reason"), {
    target: { value: "Private unsent session reason" },
  });
  allowed = false;
  view.rerender(
    <MemoryRouter>
      <Bookings
        work={{ ...work, mode: "together", version: 2 }}
        audience="admin"
        reload={vi.fn()}
      />
    </MemoryRouter>,
  );
  await screen.findByText("The service is unavailable. Please try again.");
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(screen.queryByText("session-one")).not.toBeInTheDocument();
  expect(
    screen.queryByLabelText("Session action reason"),
  ).not.toBeInTheDocument();
  expect(post).not.toHaveBeenCalled();
});

describe("a refused replacement keeps what the customer typed", () => {
  const confirmed: Booking = { ...firstSession, state: "confirmed" };
  const slot = {
    availability_id: "free-window",
    starts_at: "2099-01-05T10:00:00Z",
    ends_at: "2099-01-05T11:00:00Z",
    timezone: "UTC",
  };
  function loading(items: () => Booking[]) {
    vi.mocked(get).mockImplementation((path) =>
      Promise.resolve(
        path.includes("/bookings?")
          ? { items: items(), next: "" }
          : { items: [slot], next: "" },
      ),
    );
  }
  function changed() {
    const refused = new APIError("changed");
    refused.status = 409;
    return refused;
  }
  async function typeReplacement() {
    render(bookingView("account"));
    fireEvent.click(
      await screen.findByRole("button", {
        name: /^Review confirmed session:/,
      }),
    );
    const dialog = within(screen.getByRole("dialog"));
    fireEvent.click(
      dialog.getByRole("button", { name: "Reschedule this session" }),
    );
    fireEvent.click(
      dialog.getByRole("button", { name: "Continue to replacement proposal" }),
    );
    const window = await screen.findByRole("option", { name: /2099/ });
    fireEvent.change(screen.getByLabelText("Available window"), {
      target: { value: (window as HTMLOptionElement).value },
    });
    fireEvent.change(screen.getByLabelText("Session note"), {
      target: { value: "Evening suits me" },
    });
  }
  async function settled() {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve));
    });
  }
  function submit() {
    fireEvent.click(
      screen.getByRole("button", { name: "Submit session proposal" }),
    );
  }
  const sent = (call: number) =>
    vi.mocked(post).mock.calls.at(call)?.[1] as {
      previous_id: string;
      previous_version: number;
      note: string;
    };

  it("retries against the session's latest version", async () => {
    let items = [confirmed];
    loading(() => items);
    await typeReplacement();
    vi.mocked(post).mockRejectedValueOnce(changed());
    items = [{ ...confirmed, version: 4 }];
    submit();
    await waitFor(() => {
      expect(post).toHaveBeenCalledTimes(1);
    });
    expect(await screen.findByLabelText("Session note")).toHaveValue(
      "Evening suits me",
    );
    expect(
      screen.getByRole("heading", { name: "Propose a replacement session" }),
    ).toBeVisible();
    vi.mocked(post).mockResolvedValueOnce(confirmed);
    await settled();
    submit();
    await waitFor(() => {
      expect(post).toHaveBeenCalledTimes(2);
    });
    expect(sent(1)).toMatchObject({
      previous_id: confirmed.id,
      previous_version: 4,
      note: "Evening suits me",
    });
  });

  it("says so when the session can no longer be replaced", async () => {
    let items = [confirmed];
    loading(() => items);
    await typeReplacement();
    vi.mocked(post).mockRejectedValueOnce(changed());
    items = [{ ...confirmed, version: 4, state: "cancelled" }];
    submit();
    expect(await screen.findByRole("status")).toHaveTextContent(
      "can no longer be changed",
    );
    expect(screen.getByLabelText("Session note")).toHaveValue(
      "Evening suits me",
    );
    expect(
      screen.getByRole("heading", { name: "Propose a session" }),
    ).toBeVisible();
  });

  it("does not move the version on a background change", async () => {
    let items = [confirmed];
    loading(() => items);
    await typeReplacement();
    items = [{ ...confirmed, version: 4 }];
    fireEvent.click(
      screen.getByRole("button", { name: "Refresh availability" }),
    );
    vi.mocked(post).mockResolvedValueOnce(confirmed);
    await settled();
    submit();
    await waitFor(() => {
      expect(post).toHaveBeenCalledTimes(1);
    });
    expect(sent(0).previous_version).toBe(confirmed.version);
  });
});

it("updates the confirmation state and session range if the language changes after saving", async () => {
  const resources = await loadResources("ja", ["fulfillment"]);
  const t = createTranslator("ja", resources, "fulfillment");
  const viewFor = (locale: "en" | "ja") => (
    <I18nProvider resources={resources} locale={locale}>
      {bookingView("admin")}
    </I18nProvider>
  );
  const proposed = { ...firstSession, timezone: "Asia/Tokyo" };
  const confirmed = { ...proposed, state: "confirmed" as const };
  sessions([proposed]);
  vi.mocked(post).mockResolvedValue(confirmed);
  const view = render(viewFor("en"));
  fireEvent.click(
    await screen.findByRole("button", { name: /^Review proposed session:/ }),
  );
  fireEvent.change(screen.getByLabelText("Session action reason"), {
    target: { value: "Record the agreed session time" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Review confirmation" }));
  fireEvent.click(screen.getByRole("button", { name: "Confirm session" }));
  await screen.findByText(/^Session confirmed:/i);
  view.rerender(viewFor("ja"));
  const time = calendarRange(
    confirmed.starts_at,
    confirmed.ends_at,
    confirmed.timezone,
    "ja",
  );
  expect(
    screen.getByText(
      t("sentences.session", {
        value: bookingStateLabel(confirmed.state, t),
        time,
      }).replace(/\s+/g, " "),
    ),
  ).toBeVisible();
  expect(post).toHaveBeenCalledOnce();
});
