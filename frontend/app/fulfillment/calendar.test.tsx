import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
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
      return null;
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
  fireEvent.click(screen.getByText("Profile settings"));
  return reload;
}
it("guides invalid calendar timezone and tags without losing the draft", async () => {
  const reload = setup();
  const zone = screen.getByLabelText("Calendar time zone (IANA)");
  const games = screen.getByLabelText("Game capabilities (comma separated)");
  const save = screen.getByRole("button", { name: "Save calendar profile" });
  fireEvent.change(zone, { target: { value: "Not/AZone" } });
  fireEvent.change(games, { target: { value: "mlbb, wow" } });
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
      fireEvent.change(screen.getByLabelText("Staff calendar to manage"), {
        target: { value: "staff" },
      });
    fireEvent.click(
      screen.getByText(admin ? "Edit profile" : "Profile settings"),
    );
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
    const result = screen.getByRole("region", {
      name: "Calendar profile result",
    });
    await waitFor(() => expect(result).toHaveFocus());
    // R-013: the calendar has no standing Refresh; any other control that
    // survives the rerender serves as the focus probe.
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

it("puts published windows before closed setup and retains an unsaved profile through collapse", () => {
  setup();
  const zone = screen.getByLabelText("Calendar time zone (IANA)");
  fireEvent.change(zone, { target: { value: "Asia/Tehran" } });
  fireEvent.click(screen.getByText("Profile settings"));
  expect(zone).not.toBeVisible();
  expect(screen.getByText("Published availability")).toBeVisible();
  fireEvent.click(screen.getByText("Profile settings"));
  expect(zone).toHaveValue("Asia/Tehran");
  expect(post).not.toHaveBeenCalled();
});
it("keeps profile failures exposed and prevents collapsing a pending save", async () => {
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
  const summary = screen.getByText("Profile settings");
  fireEvent.click(summary);
  expect(screen.getByLabelText("Calendar time zone (IANA)")).toBeVisible();
  await act(async () => {
    rejectSave(new Error("Synthetic failure"));
    await Promise.resolve();
  });
  await screen.findByText("The service is unavailable. Please try again.");
  fireEvent.click(summary);
  expect(
    screen.getByText("The service is unavailable. Please try again."),
  ).toBeVisible();
});
it("retains availability dates when closed and reveals invalid review fields", async () => {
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
  const start = screen.getByLabelText("Window start date");
  expect(start).not.toBeVisible();
  fireEvent.click(screen.getByText("Add availability"));
  fireEvent.change(start, { target: { value: "2026-11-05" } });
  fireEvent.click(screen.getByText("Add availability"));
  fireEvent.click(screen.getByText("Add availability"));
  expect(start).toHaveValue("2026-11-05");
  fireEvent.click(screen.getByRole("button", { name: "Review dates" }));
  await waitFor(() =>
    expect(screen.getByLabelText("Window start time")).toHaveFocus(),
  );
  fireEvent.click(screen.getByText("Add availability"));
  expect(screen.getByLabelText("Window start time")).toBeVisible();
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
  const resourceState: { error: unknown; loading: boolean } = {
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
            ],
          },
          error: null,
          loading: false,
          reload: vi.fn(),
        }
      : {
          data: resourceState.error ? null : data,
          error: resourceState.error,
          loading: resourceState.loading,
          reload,
        },
  );
  const view = render(<AdminCalendar />);
  const selector = screen.getByLabelText("Staff calendar to manage");
  fireEvent.change(selector, { target: { value: "staff-one" } });
  return { selector, reload, profile, view, resourceState };
}
it("shows selected-person availability first and guards a collapsed unsaved profile from transfer", () => {
  const { selector } = managedCalendar();
  expect(screen.getByRole("button", { name: "Remove window" })).toBeVisible();
  expect(screen.getByLabelText("Calendar time zone (IANA)")).not.toBeVisible();
  expect(screen.getByLabelText("Window start date")).not.toBeVisible();
  fireEvent.click(screen.getByText("Edit profile"));
  fireEvent.change(screen.getByLabelText("Calendar time zone (IANA)"), {
    target: { value: "Asia/Tehran" },
  });
  fireEvent.click(screen.getByText("Edit profile"));
  fireEvent.change(selector, { target: { value: "staff-two" } });
  const dialog = screen.getByRole("dialog", { name: "Switch staff calendar?" });
  expect(dialog).toHaveTextContent("First booster");
  expect(dialog).toHaveTextContent("Second booster");
  expect(selector).toHaveValue("staff-one");
  fireEvent.click(
    screen.getByRole("button", { name: "Stay with First booster" }),
  );
  expect(selector).toHaveFocus();
  fireEvent.click(screen.getByText("Edit profile"));
  expect(screen.getByLabelText("Calendar time zone (IANA)")).toHaveValue(
    "Asia/Tehran",
  );
  fireEvent.change(selector, { target: { value: "staff-two" } });
  fireEvent.click(
    screen.getByRole("button", { name: "Discard changes and switch" }),
  );
  expect(selector).toHaveValue("staff-two");
  fireEvent.click(screen.getByText("Edit profile"));
  expect(screen.getByLabelText("Calendar time zone (IANA)")).toHaveValue("UTC");
  expect(post).not.toHaveBeenCalled();
});

it("keeps an unsent selected-person editor mounted through a newer profile refresh", () => {
  const { profile, view } = managedCalendar();
  fireEvent.click(screen.getByText("Edit profile"));
  const zone = screen.getByLabelText("Calendar time zone (IANA)");
  fireEvent.change(zone, { target: { value: "Asia/Tehran" } });
  fireEvent.click(screen.getByText("Add availability"));
  const date = screen.getByLabelText("Window start date");
  fireEvent.change(date, { target: { value: "2099-01-01" } });
  profile.version = 2;
  view.rerender(<AdminCalendar />);
  expect(screen.getByLabelText("Calendar time zone (IANA)")).toBe(zone);
  expect(zone).toHaveValue("Asia/Tehran");
  expect(screen.getByLabelText("Window start date")).toBe(date);
  expect(date).toHaveValue("2099-01-01");
});

it("locks person changes during save and keeps a failed profile draft available", async () => {
  const { selector } = managedCalendar();
  let rejectSave: (cause: unknown) => void = () => {};
  vi.mocked(post).mockReturnValueOnce(
    new Promise((_, reject) => {
      rejectSave = reject;
    }),
  );
  fireEvent.click(screen.getByText("Edit profile"));
  fireEvent.change(screen.getByLabelText("Calendar time zone (IANA)"), {
    target: { value: "Asia/Tehran" },
  });
  fireEvent.click(
    screen.getByRole("button", { name: "Save calendar profile" }),
  );
  expect(selector).toBeDisabled();
  fireEvent.change(selector, { target: { value: "staff-two" } });
  expect(selector).toHaveValue("staff-one");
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
  fireEvent.change(selector, { target: { value: "staff-two" } });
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
  fireEvent.click(screen.getByText("Add availability"));
  for (const [label, value] of [
    ["Window start date", "2099-01-01"],
    ["Window end date", "2099-01-01"],
    ["Window start time", "10:00"],
    ["Window end time", "11:00"],
  ]) {
    if (!label) throw new Error("Missing test field");
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
  }
  fireEvent.click(screen.getByRole("button", { name: "Review dates" }));
  fireEvent.click(screen.getByText("Add availability"));
  fireEvent.change(selector, { target: { value: "staff-two" } });
  expect(
    screen.getByRole("dialog", { name: "Switch staff calendar?" }),
  ).toBeVisible();
  fireEvent.click(
    screen.getByRole("button", { name: "Stay with First booster" }),
  );
  fireEvent.click(screen.getByText("Add availability"));
  expect(screen.getByLabelText("Date 1 start date")).toHaveValue("2099-01-01");
  fireEvent.click(
    screen.getByRole("button", { name: "Publish reviewed availability" }),
  );
  await screen.findByRole("button", { name: "Retry same publication" });
  // The editor reports the uncertain publication to the calendar from an
  // effect; wait for that report before checking every guarded control.
  await waitFor(() => {
    expect(
      screen.getByRole("button", { name: "Remove window" }),
    ).toBeDisabled();
  });
  expect(selector).toBeDisabled();
  expect(
    screen.getByRole("button", { name: "Refresh calendar" }),
  ).toBeDisabled();
  expect(screen.getByRole("button", { name: "Remove window" })).toBeDisabled();
  expect(screen.getByRole("button", { name: "Back to dates" })).toBeDisabled();
  fireEvent.change(selector, { target: { value: "staff-two" } });
  expect(selector).toHaveValue("staff-one");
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
  fireEvent.change(selector, { target: { value: "staff-two" } });
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(selector).toHaveValue("staff-two");
});

it("retains unsent dates if the selected profile becomes paused, without allowing new publication", () => {
  const { profile, view } = managedCalendar();
  fireEvent.click(screen.getByText("Add availability"));
  const date = screen.getByLabelText("Window start date");
  fireEvent.change(date, { target: { value: "2099-01-01" } });
  profile.enabled = false;
  profile.version = 2;
  view.rerender(<AdminCalendar />);
  expect(screen.getByLabelText("Window start date")).toBe(date);
  expect(date).toHaveValue("2099-01-01");
  expect(date).toBeDisabled();
  expect(screen.getByRole("button", { name: "Review dates" })).toBeDisabled();
  expect(screen.getByText(/Your unsent dates are retained/)).toBeVisible();
  expect(post).not.toHaveBeenCalled();
});

it("retains selected-person profile and date drafts through a failed read, then clears them on denied access", () => {
  const { view, resourceState, selector } = managedCalendar();
  fireEvent.click(screen.getByText("Edit profile"));
  fireEvent.change(screen.getByLabelText("Calendar time zone (IANA)"), {
    target: { value: "Asia/Tehran" },
  });
  fireEvent.click(screen.getByText("Add availability"));
  fireEvent.change(screen.getByLabelText("Window start date"), {
    target: { value: "2099-01-01" },
  });
  const zone = screen.getByLabelText("Calendar time zone (IANA)");
  const date = screen.getByLabelText("Window start date");
  resourceState.error = new Error("Synthetic read failure");
  view.rerender(<AdminCalendar />);
  expect(zone).toBeDisabled();
  expect(date).toBeDisabled();
  expect(zone).toHaveValue("Asia/Tehran");
  expect(date).toHaveValue("2099-01-01");
  expect(
    screen.getByRole("button", { name: "Refresh calendar" }),
  ).toBeEnabled();
  expect(
    screen.getByText(/previously loaded details and your drafts are retained/),
  ).toBeVisible();
  resourceState.error = null;
  view.rerender(<AdminCalendar />);
  expect(screen.getByLabelText("Calendar time zone (IANA)")).toBe(zone);
  expect(screen.getByLabelText("Window start date")).toBe(date);
  expect(date).toBeEnabled();
  resourceState.error = Object.assign(new APIError("Not permitted"), {
    status: 403,
  });
  view.rerender(<AdminCalendar />);
  expect(
    screen.queryByLabelText("Calendar time zone (IANA)"),
  ).not.toBeInTheDocument();
  expect(screen.queryByLabelText("Window start date")).not.toBeInTheDocument();
  fireEvent.change(selector, { target: { value: "staff-two" } });
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(selector).toHaveValue("staff-two");
  expect(post).not.toHaveBeenCalled();
});
it("asks before removing a window, and Escape keeps it (R-095)", async () => {
  managedCalendar();
  vi.mocked(post).mockResolvedValue({});
  const trigger = screen.getByRole("button", { name: "Remove window" });
  fireEvent.click(trigger);
  const prompt = screen.getByRole("alertdialog", {
    name: "Remove this window? Sessions already confirmed stay.",
  });
  expect(screen.getByRole("button", { name: "Keep" })).toHaveFocus();
  fireEvent.keyDown(screen.getByRole("button", { name: "Keep" }), {
    key: "Escape",
  });
  expect(prompt).not.toBeInTheDocument();
  expect(trigger).toHaveFocus();
  expect(post).not.toHaveBeenCalled();
  fireEvent.click(trigger);
  fireEvent.click(screen.getByRole("button", { name: "Keep" }));
  expect(screen.queryByRole("alertdialog")).toBeNull();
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
