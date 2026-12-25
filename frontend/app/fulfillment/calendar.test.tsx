import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { APIError, post } from "../identity/api";
import { useResource } from "../orders/resource";
import { AdminCalendar, BoosterCalendar } from "./calendar";
import "../../tests/dialog";
vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  post: vi.fn(),
}));
vi.mock("../orders/resource", () => ({ useResource: vi.fn() }));
// The agenda reports that it answered, as the real one does (R-007 gate).
vi.mock("./agenda", async () => {
  const { useEffect } = await import("react");
  return {
    default: function Agenda({ onSettled }: { onSettled?: () => void }) {
      useEffect(() => {
        onSettled?.();
      }, [onSettled]);
      return <p>Agenda stand-in</p>;
    },
  };
});
afterEach(() => vi.clearAllMocks());
function setup() {
  const reload = vi.fn();
  vi.mocked(useResource).mockReturnValue({
    data: {
      profile: {
        version: 1,
        timezone: "UTC",
        enabled: false,
        game_tags: ["mlbb"],
        region_tags: ["global"],
      },
      windows: [],
      next: "",
    },
    loading: false,
    error: null,
    reload,
  });
  render(<BoosterCalendar />);
  return reload;
}
it("guides invalid calendar timezone and tags without losing the draft", async () => {
  const reload = setup();
  const zone = screen.getByLabelText("Calendar time zone (IANA)");
  const games = screen.getByLabelText("Game capabilities (comma separated)");
  const save = screen.getByRole("button", { name: "Save calendar profile" });
  // #636: a clean profile leaves the primary to "Review dates".
  expect(save).toHaveAttribute("data-variant", "secondary");
  expect(screen.getByRole("button", { name: "Review dates" })).toHaveAttribute(
    "data-variant",
    "primary",
  );
  fireEvent.change(zone, { target: { value: "Not/AZone" } });
  fireEvent.change(games, { target: { value: "mlbb, wow" } });
  expect(save).toHaveAttribute("data-variant", "primary");
  expect(screen.getByRole("button", { name: "Review dates" })).toHaveAttribute(
    "data-variant",
    "secondary",
  );
  fireEvent.click(save);
  await waitFor(() => expect(zone).toHaveFocus());
  expect(zone).toHaveAttribute("aria-invalid", "true");
  expect(zone).toHaveAccessibleDescription(
    expect.stringContaining("IANA time zone"),
  );
  expect(games).toHaveValue("mlbb, wow");
  expect(post).not.toHaveBeenCalled();
  fireEvent.change(zone, { target: { value: "Europe/London" } });
  fireEvent.change(games, { target: { value: "mlbb, mlbb" } });
  fireEvent.click(save);
  await waitFor(() => expect(games).toHaveFocus());
  expect(games).toHaveAccessibleDescription(
    expect.stringContaining("12 different tags"),
  );
  vi.mocked(post).mockResolvedValue({});
  fireEvent.change(games, { target: { value: "mlbb, wow" } });
  fireEvent.click(save);
  await waitFor(() => {
    expect(reload).toHaveBeenCalledTimes(1);
  });
  expect(post).toHaveBeenCalledWith(
    "/booster/calendar",
    {
      version: 1,
      timezone: "Europe/London",
      enabled: false,
      game_tags: ["mlbb", "wow"],
      region_tags: ["global"],
    },
    expect.anything(),
  );
});
it("associates server profile issues without discarding a timezone draft", async () => {
  setup();
  vi.mocked(post).mockRejectedValueOnce(
    Object.assign(new APIError("Check calendar"), {
      status: 422,
      issues: [{ path: "timezone", message: "Review the calendar time zone." }],
    }),
  );
  const zone = screen.getByLabelText("Calendar time zone (IANA)");
  fireEvent.change(zone, { target: { value: "Asia/Tehran" } });
  fireEvent.click(
    screen.getByRole("button", { name: "Save calendar profile" }),
  );
  await waitFor(() => expect(zone).toHaveFocus());
  expect(zone).toHaveValue("Asia/Tehran");
  expect(zone).toHaveAccessibleDescription(
    expect.stringContaining("Review the calendar time zone."),
  );
  expect(screen.queryByText("Calendar profile saved.")).not.toBeInTheDocument();
});
it.each([false, true])(
  "announces a saved profile across refresh and restores only lost focus (admin=%s)",
  async (admin) => {
    let loading = false;
    const data = {
      profile: {
        version: 1,
        timezone: "UTC",
        enabled: false,
        game_tags: ["mlbb"],
        region_tags: ["global"],
      },
      windows: [],
      next: "",
    };
    const reload = vi.fn(() => {
      loading = true;
    });
    vi.mocked(useResource).mockImplementation((path) =>
      path === "/admin/fulfillment/staff"
        ? {
            data: {
              staff: [
                { id: "staff", alias: "Synthetic booster", role: "booster" },
              ],
            },
            error: null,
            loading: false,
            reload: vi.fn(),
          }
        : { data, error: null, loading, reload },
    );
    const component = () => (
      <>
        <button type="button">Outside calendar</button>
        {admin ? <AdminCalendar /> : <BoosterCalendar />}
      </>
    );
    const view = render(component());
    if (admin)
      fireEvent.click(screen.getByRole("button", { name: "Switch calendar" }));
    vi.mocked(post).mockResolvedValue(data.profile);
    const save = screen.getByRole("button", { name: "Save calendar profile" });
    save.focus();
    fireEvent.click(save);
    await waitFor(() => {
      expect(reload).toHaveBeenCalledOnce();
    });
    expect(screen.getByText("Calendar profile saved.")).toBeVisible();
    data.profile.version = 2;
    loading = false;
    view.rerender(component());
    const result = screen.getByRole("group", {
      name: "Calendar profile result",
    });
    await waitFor(() => expect(result).toHaveFocus());
    // Any control outside the calendar that survives the rerender serves
    // as the focus probe.
    const refresh = screen.getByRole("button", {
      name: "Outside calendar",
    });
    refresh.focus();
    view.rerender(component());
    expect(refresh).toHaveFocus();
    let resolveSave: (() => void) | undefined;
    vi.mocked(post).mockReturnValueOnce(
      new Promise((resolve) => {
        resolveSave = () => {
          resolve(data.profile);
        };
      }),
    );
    const secondSave = screen.getByRole("button", {
      name: "Save calendar profile",
    });
    secondSave.focus();
    fireEvent.click(secondSave);
    const movedFocus = admin
      ? screen.getByRole("button", { name: "Outside calendar" })
      : refresh;
    movedFocus.focus();
    expect(movedFocus).toHaveFocus();
    await act(async () => {
      resolveSave?.();
      await Promise.resolve();
    });
    expect(movedFocus).toHaveFocus();
    data.profile.version = 3;
    loading = false;
    view.rerender(component());
    expect(movedFocus).toHaveFocus();
    expect(screen.getByText("Calendar profile saved.")).toBeVisible();
    const zone = screen.getByLabelText("Calendar time zone (IANA)");
    fireEvent.change(zone, { target: { value: "Not/AZone" } });
    fireEvent.click(
      screen.getByRole("button", { name: "Save calendar profile" }),
    );
    await waitFor(() => expect(zone).toHaveFocus());
    expect(
      screen.queryByText("Calendar profile saved."),
    ).not.toBeInTheDocument();
    fireEvent.change(zone, { target: { value: "UTC" } });
    vi.mocked(post).mockRejectedValueOnce(
      new Error("Synthetic service failure"),
    );
    const retry = screen.getByRole("button", { name: "Save calendar profile" });
    retry.focus();
    fireEvent.click(retry);
    await screen.findByText("The service is unavailable. Please try again.");
    expect(retry).toHaveFocus();
    expect(
      screen.queryByText("Calendar profile saved."),
    ).not.toBeInTheDocument();
  },
);

it("shows published availability, Add availability and the profile together (card #567)", () => {
  setup();
  const headings = screen
    .getAllByRole("heading", { level: 2 })
    .map((heading) => heading.textContent);
  expect(headings).toEqual([
    "Published availability",
    "Add availability",
    "Staffing profile",
  ]);
  expect(screen.getByLabelText("Calendar time zone (IANA)")).toBeVisible();
  expect(screen.getByLabelText("Window start")).toBeVisible();
  expect(
    screen.getByRole("switch", { name: "Accept new session bookings" }),
  ).not.toBeChecked();
  expect(screen.getByText("Bookings paused")).toBeVisible();
  expect(post).not.toHaveBeenCalled();
});
it("keeps profile failures exposed after a pending save", async () => {
  setup();
  let rejectSave: (error: unknown) => void = () => {};
  vi.mocked(post).mockReturnValueOnce(
    new Promise((_, reject) => {
      rejectSave = reject;
    }),
  );
  fireEvent.click(
    screen.getByRole("button", { name: "Save calendar profile" }),
  );
  expect(screen.getByRole("button", { name: "Saving…" })).toHaveAttribute(
    "aria-disabled",
    "true",
  );
  await act(async () => {
    rejectSave(new Error("Synthetic failure"));
    await Promise.resolve();
  });
  expect(
    await screen.findByText("The service is unavailable. Please try again."),
  ).toBeVisible();
  expect(screen.getByLabelText("Calendar time zone (IANA)")).toBeVisible();
});
it("focuses the missing end of a new availability window", async () => {
  vi.mocked(useResource).mockReturnValue({
    data: {
      profile: {
        version: 1,
        timezone: "UTC",
        enabled: true,
        game_tags: [],
        region_tags: [],
      },
      windows: [],
      next: "",
    },
    loading: false,
    error: null,
    reload: vi.fn(),
  });
  render(<BoosterCalendar />);
  const start = screen.getByLabelText("Window start");
  fireEvent.change(start, { target: { value: "2026-11-05T10:00" } });
  fireEvent.click(screen.getByRole("button", { name: "Review dates" }));
  await waitFor(() =>
    expect(screen.getByLabelText("Window end")).toHaveFocus(),
  );
  expect(start).toHaveValue("2026-11-05T10:00");
  expect(post).not.toHaveBeenCalled();
});

function managedCalendar() {
  const profile = {
    version: 1,
    timezone: "UTC",
    enabled: true,
    game_tags: ["mlbb"],
    region_tags: ["global"],
  };
  const reload = vi.fn();
  const resourceState: { error: unknown; loading: boolean; empty?: boolean } = {
    error: null,
    loading: false,
  };
  const data = {
    profile,
    windows: [
      {
        id: "window",
        version: 1,
        starts_at: "2099-01-01T10:00:00Z",
        ends_at: "2099-01-01T11:00:00Z",
        timezone: "UTC",
        active: true,
      },
    ],
    next: "",
  };
  vi.mocked(useResource).mockImplementation((path) =>
    path === "/admin/fulfillment/staff"
      ? {
          data: {
            staff: [
              { id: "staff-one", alias: "First booster", role: "booster" },
              { id: "staff-two", alias: "Second booster", role: "booster" },
              { id: "staff-ops", alias: "Boosting team", role: "admin" },
            ],
          },
          error: null,
          loading: false,
          reload: vi.fn(),
        }
      : {
          data: resourceState.error || resourceState.empty ? null : data,
          error: resourceState.error,
          loading: resourceState.loading,
          reload,
        },
  );
  const view = render(<AdminCalendar />);
  const selector = screen.getByLabelText("Choose staff");
  fireEvent.change(selector, { target: { value: "staff-one" } });
  fireEvent.click(switchButton());
  return { selector, reload, profile, view, resourceState };
}
const switchButton = () =>
  screen.getByRole("button", { name: "Switch calendar" });
/** The staff member whose calendar is open. */
const current = () =>
  screen.getByText("Selected staff member").nextElementSibling?.textContent;
/** Choose another person and ask to switch (card #567, board AdmCalendar). */
function choose(selector: HTMLElement, value: string) {
  fireEvent.change(selector, { target: { value } });
  if (!(switchButton() as HTMLButtonElement).disabled)
    fireEvent.click(switchButton());
}
it("guards an unsaved selected-person profile from a calendar switch", () => {
  const { selector } = managedCalendar();
  expect(current()).toBe("First booster");
  expect(screen.getByRole("button", { name: /^Remove window/ })).toBeVisible();
  fireEvent.change(screen.getByLabelText("Calendar time zone (IANA)"), {
    target: { value: "Asia/Tehran" },
  });
  choose(selector, "staff-two");
  const dialog = screen.getByRole("dialog", { name: "Switch staff calendar?" });
  expect(dialog).toHaveTextContent("First booster");
  expect(dialog).toHaveTextContent("Second booster");
  expect(current()).toBe("First booster");
  fireEvent.click(
    screen.getByRole("button", { name: "Stay with First booster" }),
  );
  expect(switchButton()).toHaveFocus();
  expect(screen.getByLabelText("Calendar time zone (IANA)")).toHaveValue(
    "Asia/Tehran",
  );
  fireEvent.click(switchButton());
  fireEvent.click(
    screen.getByRole("button", { name: "Discard changes and switch" }),
  );
  expect(current()).toBe("Second booster");
  expect(screen.getByLabelText("Calendar time zone (IANA)")).toHaveValue("UTC");
  expect(post).not.toHaveBeenCalled();
});

it("filters the staff list by the roles that have staff", () => {
  const { selector } = managedCalendar();
  const roles = screen.getByRole("group", { name: "Staff role" });
  expect(
    within(roles)
      .getAllByRole("button")
      .map((button) => button.textContent),
  ).toEqual(["booster", "admin"]);
  // Repeated aliases stay apart by their short id.
  expect(selector).toHaveTextContent("First booster · staff-on");
  fireEvent.click(within(roles).getByRole("button", { name: "admin" }));
  expect(selector).toHaveValue("staff-ops");
  expect(selector).toHaveTextContent("Boosting team · staff-op");
  fireEvent.click(within(roles).getByRole("button", { name: "booster" }));
  expect(selector).toHaveValue("staff-one");
});

it("opens the person the picker shows on the first visit, and a role change never swaps it (card #567)", () => {
  managedCalendar();
  // managedCalendar switched to staff-one, the first booster; it was open already.
  expect(current()).toBe("First booster");
  fireEvent.change(screen.getByLabelText("Calendar time zone (IANA)"), {
    target: { value: "Asia/Tehran" },
  });
  const roles = screen.getByRole("group", { name: "Staff role" });
  fireEvent.click(within(roles).getByRole("button", { name: "admin" }));
  expect(current()).toBe("First booster");
  expect(screen.getByLabelText("Calendar time zone (IANA)")).toHaveValue(
    "Asia/Tehran",
  );
});

it.each([
  [
    "drops the open person",
    { staff: [{ id: "staff-two", alias: "Second booster", role: "booster" }] },
  ],
  ["fails", null],
])(
  "keeps the open calendar and its draft when a staff reload %s (card #567)",
  (_, staffData) => {
    const { view } = managedCalendar();
    const zone = screen.getByLabelText("Calendar time zone (IANA)");
    fireEvent.change(zone, { target: { value: "Asia/Tehran" } });
    const original = vi.mocked(useResource).getMockImplementation();
    if (!original) throw new Error("managedCalendar sets the mock");
    vi.mocked(useResource).mockImplementation((path, schema) =>
      path === "/admin/fulfillment/staff"
        ? {
            data: staffData,
            error: staffData ? null : new Error("Synthetic staff failure"),
            loading: false,
            reload: vi.fn(),
          }
        : original(path, schema),
    );
    view.rerender(<AdminCalendar />);
    expect(screen.getByLabelText("Calendar time zone (IANA)")).toBe(zone);
    expect(zone).toHaveValue("Asia/Tehran");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  },
);

it("announces the first read of a switched-to calendar (card #567)", () => {
  const { selector, resourceState } = managedCalendar();
  resourceState.empty = true;
  resourceState.loading = true;
  fireEvent.change(selector, { target: { value: "staff-two" } });
  fireEvent.click(switchButton());
  expect(screen.getByText("Loading the calendar…")).toBeInTheDocument();
});

it("keeps an unsent selected-person editor mounted through a newer profile refresh", () => {
  const { profile, view } = managedCalendar();
  const zone = screen.getByLabelText("Calendar time zone (IANA)");
  fireEvent.change(zone, { target: { value: "Asia/Tehran" } });
  const date = screen.getByLabelText("Window start");
  fireEvent.change(date, { target: { value: "2099-01-01T10:00" } });
  profile.version = 2;
  view.rerender(<AdminCalendar />);
  expect(screen.getByLabelText("Calendar time zone (IANA)")).toBe(zone);
  expect(zone).toHaveValue("Asia/Tehran");
  expect(screen.getByLabelText("Window start")).toBe(date);
  expect(date).toHaveValue("2099-01-01T10:00");
});

it("locks person changes during save and keeps a failed profile draft available", async () => {
  const { selector } = managedCalendar();
  let rejectSave: (cause: unknown) => void = () => {};
  vi.mocked(post).mockReturnValueOnce(
    new Promise((_, reject) => {
      rejectSave = reject;
    }),
  );
  fireEvent.change(screen.getByLabelText("Calendar time zone (IANA)"), {
    target: { value: "Asia/Tehran" },
  });
  fireEvent.click(
    screen.getByRole("button", { name: "Save calendar profile" }),
  );
  expect(selector).toBeDisabled();
  expect(switchButton()).toBeDisabled();
  expect(current()).toBe("First booster");
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  await act(async () => {
    rejectSave(new Error("Synthetic failure"));
    await Promise.resolve();
  });
  expect(
    await screen.findByText("The service is unavailable. Please try again."),
  ).toBeVisible();
  expect(selector).toBeEnabled();
  expect(screen.getByLabelText("Calendar time zone (IANA)")).toHaveValue(
    "Asia/Tehran",
  );
  choose(selector, "staff-two");
  expect(
    screen.getByRole("dialog", { name: "Switch staff calendar?" }),
  ).toBeVisible();
});

it("keeps an uncertain date publication on the same person with its exact retry identity", async () => {
  const { selector, resourceState, view } = managedCalendar();
  const unavailable = Object.assign(new APIError("Connection interrupted"), {
    status: 503,
  });
  vi.mocked(post)
    .mockRejectedValueOnce(unavailable)
    .mockResolvedValueOnce({ windows: [] });
  fireEvent.change(screen.getByLabelText("Window start"), {
    target: { value: "2099-01-01T10:00" },
  });
  fireEvent.change(screen.getByLabelText("Window end"), {
    target: { value: "2099-01-01T11:00" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Review dates" }));
  choose(selector, "staff-two");
  expect(
    screen.getByRole("dialog", { name: "Switch staff calendar?" }),
  ).toBeVisible();
  fireEvent.click(
    screen.getByRole("button", { name: "Stay with First booster" }),
  );
  expect(screen.getByLabelText("Date 1 start date")).toHaveValue("2099-01-01");
  fireEvent.click(
    screen.getByRole("button", { name: "Publish reviewed availability" }),
  );
  await screen.findByRole("button", { name: "Retry same publication" });
  // The editor reports the uncertain publication to the calendar from an
  // effect; wait for that report before checking every guarded control.
  await waitFor(() => {
    expect(
      screen.getByRole("button", { name: /^Remove window/ }),
    ).toBeDisabled();
  });
  expect(selector).toBeDisabled();
  expect(
    screen.getByRole("button", { name: "Refresh calendar" }),
  ).toBeDisabled();
  expect(screen.getByRole("button", { name: /^Remove window/ })).toBeDisabled();
  expect(screen.getByRole("button", { name: "Back to dates" })).toBeDisabled();
  expect(switchButton()).toBeDisabled();
  expect(current()).toBe("First booster");
  resourceState.error = new Error("Synthetic calendar refresh failure");
  view.rerender(<AdminCalendar />);
  expect(
    screen.getByRole("button", { name: "Retry same publication" }),
  ).toBeDisabled();
  expect(
    screen.getByRole("button", { name: "Refresh calendar" }),
  ).toBeEnabled();
  expect(screen.getByLabelText("Date 1 start date")).toHaveValue("2099-01-01");
  resourceState.error = null;
  view.rerender(<AdminCalendar />);
  fireEvent.click(
    screen.getByRole("button", { name: "Retry same publication" }),
  );
  await waitFor(() => {
    expect(post).toHaveBeenCalledTimes(2);
  });
  expect(vi.mocked(post).mock.calls[0]?.[0]).toBe(
    "/admin/staff/staff-one/calendar/window-series",
  );
  expect(vi.mocked(post).mock.calls[1]?.[1]).toEqual(
    vi.mocked(post).mock.calls[0]?.[1],
  );
  await waitFor(() => {
    expect(selector).toBeEnabled();
  });
  choose(selector, "staff-two");
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(current()).toBe("Second booster");
});

it("retains unsent dates if the selected profile becomes paused, without allowing new publication", () => {
  const { profile, view } = managedCalendar();
  const date = screen.getByLabelText("Window start");
  fireEvent.change(date, { target: { value: "2099-01-01T10:00" } });
  profile.enabled = false;
  profile.version = 2;
  view.rerender(<AdminCalendar />);
  expect(screen.getByLabelText("Window start")).toBe(date);
  expect(date).toHaveValue("2099-01-01T10:00");
  expect(date).toBeDisabled();
  expect(screen.getByRole("button", { name: "Review dates" })).toBeDisabled();
  expect(screen.getByText(/Your unsent dates are retained/)).toBeVisible();
  expect(post).not.toHaveBeenCalled();
});

it("retains selected-person profile and date drafts through a failed read, then clears them on denied access", () => {
  const { view, resourceState, selector } = managedCalendar();
  fireEvent.change(screen.getByLabelText("Calendar time zone (IANA)"), {
    target: { value: "Asia/Tehran" },
  });
  fireEvent.change(screen.getByLabelText("Window start"), {
    target: { value: "2099-01-01T10:00" },
  });
  const zone = screen.getByLabelText("Calendar time zone (IANA)");
  const date = screen.getByLabelText("Window start");
  resourceState.error = new Error("Synthetic read failure");
  view.rerender(<AdminCalendar />);
  expect(zone).toBeDisabled();
  expect(date).toBeDisabled();
  expect(zone).toHaveValue("Asia/Tehran");
  expect(date).toHaveValue("2099-01-01T10:00");
  expect(
    screen.getByRole("button", { name: "Refresh calendar" }),
  ).toBeEnabled();
  expect(
    screen.getByText(/previously loaded details and your drafts are retained/),
  ).toBeVisible();
  resourceState.error = null;
  view.rerender(<AdminCalendar />);
  expect(screen.getByLabelText("Calendar time zone (IANA)")).toBe(zone);
  expect(screen.getByLabelText("Window start")).toBe(date);
  expect(date).toBeEnabled();
  resourceState.error = Object.assign(new APIError("Not permitted"), {
    status: 403,
  });
  view.rerender(<AdminCalendar />);
  expect(
    screen.queryByLabelText("Calendar time zone (IANA)"),
  ).not.toBeInTheDocument();
  expect(screen.queryByLabelText("Window start")).not.toBeInTheDocument();
  choose(selector, "staff-two");
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(current()).toBe("Second booster");
  expect(post).not.toHaveBeenCalled();
});
it("asks before removing a window in a dialog, and Escape or Keep keeps it (card #567)", async () => {
  managedCalendar();
  vi.mocked(post).mockResolvedValue({});
  const trigger = screen.getByRole("button", {
    name: /^Remove window .*2099/,
  });
  fireEvent.click(trigger);
  const prompt = screen.getByRole("dialog", { name: "Remove this window?" });
  expect(prompt).toHaveTextContent(
    "Remove this window? Sessions already confirmed stay.",
  );
  expect(
    screen.getByRole("heading", { name: "Remove this window?" }),
  ).toHaveFocus();
  fireEvent(prompt, new Event("cancel", { cancelable: true }));
  await waitFor(() => {
    expect(trigger).toHaveFocus();
  });
  expect(prompt).not.toHaveAttribute("open");
  expect(post).not.toHaveBeenCalled();
  fireEvent.click(trigger);
  fireEvent.click(screen.getByRole("button", { name: "Keep" }));
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(post).not.toHaveBeenCalled();
  fireEvent.click(trigger);
  fireEvent.click(screen.getByRole("button", { name: "Remove" }));
  await waitFor(() => {
    expect(post).toHaveBeenCalledWith(
      expect.stringMatching(/\/windows\/[^/]+\/remove$/),
      expect.objectContaining({ version: expect.any(Number) as number }),
      expect.anything(),
    );
  });
});

it("shows a failed calendar read once, with Try again, instead of a stuck skeleton (card #567)", () => {
  const reload = vi.fn();
  vi.mocked(useResource).mockReturnValue({
    data: null,
    error: new Error("Synthetic calendar read failure"),
    loading: false,
    reload,
  });
  render(<BoosterCalendar />);
  expect(screen.queryByText("Loading your calendar…")).not.toBeInTheDocument();
  expect(
    screen.getAllByRole("heading", { level: 1, name: "Your staff calendar" }),
  ).toHaveLength(1);
  expect(screen.getByRole("alert")).toHaveTextContent(
    "We couldn’t load the calendar.",
  );
  // The sessions that need an answer still show beside the error.
  expect(screen.getByText("Agenda stand-in")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(reload).toHaveBeenCalled();
});

it("keeps focus on the one page heading while the calendar settles (card #567)", () => {
  const loaded = {
    profile: {
      version: 1,
      timezone: "UTC",
      enabled: false,
      game_tags: ["mlbb"],
      region_tags: ["global"],
    },
    windows: [],
    next: "",
  };
  vi.mocked(useResource).mockReturnValue({
    data: null,
    loading: true,
    error: null,
    reload: vi.fn(),
  });
  const view = render(<BoosterCalendar />);
  const heading = screen.getByRole("heading", {
    level: 1,
    name: "Your staff calendar",
  });
  heading.focus();
  // A disabled placeholder holds the actions row while loading.
  expect(
    screen.getByRole("button", { name: "Refresh calendar" }),
  ).toBeDisabled();
  vi.mocked(useResource).mockReturnValue({
    data: loaded,
    loading: false,
    error: null,
    reload: vi.fn(),
  });
  view.rerender(<BoosterCalendar />);
  expect(
    screen.getByRole("button", { name: "Refresh calendar" }),
  ).toBeEnabled();
  expect(
    screen.getAllByRole("heading", { level: 1, name: "Your staff calendar" }),
  ).toEqual([heading]);
  expect(heading).toHaveFocus();
});

it("holds one placeholder until the staff list and the first calendar answer (card #567)", () => {
  const staff = {
    data: null as null | {
      staff: { id: string; alias: string; role: string }[];
    },
    loading: true,
  };
  const calendar = { data: null as unknown, loading: true };
  vi.mocked(useResource).mockImplementation((path) =>
    path === "/admin/fulfillment/staff"
      ? { ...staff, error: null, reload: vi.fn() }
      : { ...calendar, error: null, reload: vi.fn() },
  );
  const view = render(<AdminCalendar />);
  const placeholder = () => screen.queryByText("Loading staff…");
  expect(placeholder()).toBeInTheDocument();
  expect(screen.queryByLabelText("Choose staff")).not.toBeInTheDocument();
  staff.data = {
    staff: [{ id: "staff-one", alias: "First booster", role: "booster" }],
  };
  staff.loading = false;
  view.rerender(<AdminCalendar />);
  // The staff list alone does not end the wait: the calendar is still loading.
  expect(placeholder()).toBeInTheDocument();
  expect(screen.queryByText("Selected staff member")).not.toBeVisible();
  calendar.data = {
    profile: {
      version: 1,
      timezone: "UTC",
      enabled: true,
      game_tags: [],
      region_tags: [],
    },
    windows: [],
    next: "",
  };
  calendar.loading = false;
  view.rerender(<AdminCalendar />);
  expect(placeholder()).not.toBeInTheDocument();
  expect(screen.getByText("Selected staff member")).toBeVisible();
  expect(screen.getByLabelText("Choose staff")).toBeVisible();
});

// #1050 (board PhoneAdmCalendar): below 768 the staff profile editor is
// hidden (R-088), so the page keeps the note and the profile to read. The
// admin shell's CSS shows `data-phone-only` only on phones; jsdom shows both.
it("gives staff a read-only profile with the phone note in its place", () => {
  managedCalendar();
  // The note stands under the page header, above the staff picker.
  const note = screen.getByRole("note");
  expect(note).toHaveTextContent("Editing needs a larger screen.");
  expect(note).toHaveAttribute("data-phone-only");
  expect(
    note.compareDocumentPosition(screen.getByLabelText("Choose staff")) &
      Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
  const phone = document
    .querySelector(".work-facts")
    ?.closest<HTMLElement>("[data-phone-only]");
  expect(phone).toBeTruthy();
  const facts = within(phone as HTMLElement);
  expect(
    facts.getByRole("heading", { level: 2, name: "Staffing profile" }),
  ).toBeVisible();
  expect(
    [...(phone as HTMLElement).querySelectorAll("dt, dd")].map(
      (node) => node.textContent,
    ),
  ).toEqual([
    "Calendar time zone (IANA)",
    "UTC",
    "Accept new session bookings",
    "On",
    "Game capabilities",
    "mlbb",
    "Regions",
    "global",
  ]);
  // Nothing on it can change the profile.
  expect(facts.queryByRole("textbox")).toBeNull();
  expect(facts.queryByRole("switch")).toBeNull();
  expect(facts.queryByRole("button")).toBeNull();
  // The editor it replaces is the one the shell hides on phones.
  expect(
    screen
      .getByRole("button", { name: "Save calendar profile" })
      .closest("[data-edit-entry]"),
  ).not.toBeNull();
});

it("keeps the booster's own profile editable on a phone, with no read-only copy", () => {
  setup();
  expect(document.querySelector("[data-phone-only]")).toBeNull();
});
