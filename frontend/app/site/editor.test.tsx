import {
  act,
  within,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { useState } from "react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { beforeEach, expect, it, vi } from "vitest";
import { useResource } from "../orders/resource";
import { post, APIError } from "../identity/api";
import { setConnection } from "../ui/connection-notice-store";
import { PageHeader, PageTitleProvider } from "../ui/page-header";
import ContentEditor from "./editor";
import { defaultHome, type Content } from "./model";
vi.mock("../orders/resource", () => ({ useResource: vi.fn() }));
vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  post: vi.fn(),
}));
vi.mock("../identity/frame", async () => {
  const { createContext } = await import("react");
  return {
    AuthorizedIdentity: createContext({ session: { user: { role: "owner" } } }),
  };
});
let current: Content;
beforeEach(() => {
  // jsdom has no modal dialog.
  Object.assign(HTMLDialogElement.prototype, {
    showModal(this: HTMLDialogElement) {
      this.setAttribute("open", "");
    },
    close(this: HTMLDialogElement) {
      this.removeAttribute("open");
    },
  });
  vi.clearAllMocks();
  current = {
    kind: "home",
    version: 1,
    release_id: "",
    label: "",
    data: defaultHome,
    updated_at: "2026-09-28T00:00:00Z",
  };
  vi.mocked(useResource).mockImplementation((path) => ({
    data: path.includes("history") ? { releases: [], next: "" } : current,
    error: null,
    loading: false,
    reload: vi.fn(),
  }));
});
function setup(path = "/admin/content?kind=home") {
  const router = createMemoryRouter(
    [
      { path: "/admin/content", element: <ContentEditor /> },
      { path: "/admin", element: <h1>Operations</h1> },
    ],
    { initialEntries: [path] },
  );
  render(
    <PageTitleProvider>
      <PageHeader title="Site content" afterSlot />
      <RouterProvider router={router} />
    </PageTitleProvider>,
  );
  return router;
}
it("preserves a dirty content draft across preview and prompts before changing kind", async () => {
  setup();
  fireEvent.change(screen.getByLabelText("Headline", { exact: true }), {
    target: { value: "Unsent headline" },
  });
  fireEvent.click(screen.getByRole("link", { name: "Preview & publish" }));
  await screen.findByText(
    "Unsaved changes are not in this preview. Return to Write and save them first.",
  );
  expect(
    screen.getByRole("button", { name: "Publish reviewed content" }),
  ).toBeDisabled();
  fireEvent.click(screen.getByRole("link", { name: "Write" }));
  expect(await screen.findByLabelText("Headline", { exact: true })).toHaveValue(
    "Unsent headline",
  );
  // R-084: the editor is a segmented button group.
  const editors = screen.getByRole("group", { name: "Editor" });
  expect(
    within(editors).getByRole("button", { name: "Homepage" }),
  ).toHaveAttribute("aria-pressed", "true");
  fireEvent.click(
    within(editors).getByRole("button", {
      name: "Deletion retention policy (owner)",
    }),
  );
  await screen.findByText("Keep your content draft?");
  fireEvent.click(screen.getByRole("button", { name: "Keep editing content" }));
  expect(screen.getByLabelText("Headline", { exact: true })).toHaveValue(
    "Unsent headline",
  );
});
it("says when the page closes instead of promising the draft while the connection is lost (#907)", () => {
  vi.mocked(useResource).mockImplementation((path) => ({
    data: path.includes("history") ? { releases: [], next: "" } : current,
    error: new TypeError("Failed to fetch"),
    loading: false,
    reload: vi.fn(),
  }));
  setup();
  expect(screen.getByText(/ordinary draft is preserved/)).toBeVisible();
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
    "Site content",
  );
  // One notice, beside the card: a phone hides the whole card (#919).
  expect(screen.getAllByRole("alert")).toHaveLength(1);
  expect(screen.getByRole("alert").closest("[data-editor-region]")).toBeNull();
  const retry = vi.fn();
  act(() => {
    setConnection({
      phase: "lost",
      trying: false,
      tries: 0,
      closesAt: new Date(2026, 11, 23, 14, 5).getTime(),
      entry: false,
      retry,
      dismiss: vi.fn(),
    });
  });
  expect(screen.queryByText(/ordinary draft is preserved/)).toBeNull();
  expect(screen.getByText(/Reconnect by 14:05/)).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(retry).toHaveBeenCalledTimes(1);
  act(() => {
    setConnection(null);
  });
});
it("keeps ordinary edits on version conflict and requires explicit latest-draft discard", async () => {
  setup();
  fireEvent.change(screen.getByLabelText("Headline", { exact: true }), {
    target: { value: "Unsent headline" },
  });
  vi.mocked(post).mockRejectedValue(new APIError("A newer revision exists."));
  fireEvent.click(screen.getByRole("button", { name: "Save private draft" }));
  await screen.findByText("A newer revision exists.");
  expect(screen.getByLabelText("Headline", { exact: true })).toHaveValue(
    "Unsent headline",
  );
  current = {
    ...current,
    version: 2,
    data: { ...defaultHome, headline: "Server headline" },
  };
  fireEvent.click(screen.getByRole("link", { name: "Preview & publish" }));
  fireEvent.click(await screen.findByRole("link", { name: "Write" }));
  await screen.findByText(/A newer saved revision is available/);
  fireEvent.click(
    screen.getByRole("button", {
      name: "Discard local changes and load latest draft",
    }),
  );
  expect(screen.getByLabelText("Headline", { exact: true })).toHaveValue(
    "Server headline",
  );
});
it("publishes only the reviewed saved revision and resets approval afterward", async () => {
  setup();
  fireEvent.click(screen.getByRole("link", { name: "Preview & publish" }));
  await screen.findByRole("heading", { name: "Review saved revision" });
  fireEvent.change(screen.getByLabelText("Unique published version"), {
    target: { value: "reviewed-fixture" },
  });
  // Without the tick nothing is sent, and the tick says why.
  fireEvent.click(
    screen.getByRole("button", { name: "Publish reviewed content" }),
  );
  expect(await screen.findByText("Tick this box to continue.")).toBeVisible();
  expect(post).not.toHaveBeenCalled();
  fireEvent.click(
    screen.getByLabelText(
      "I reviewed the complete content and approve publication.",
    ),
  );
  vi.mocked(post).mockResolvedValue({
    ...current,
    version: 2,
    label: "reviewed-fixture",
  });
  fireEvent.click(
    screen.getByRole("button", { name: "Publish reviewed content" }),
  );
  await waitFor(() => {
    expect(post).toHaveBeenCalledWith(
      "/admin/site/home",
      {
        version: 1,
        label: "reviewed-fixture",
        data: defaultHome,
        publish: true,
      },
      expect.anything(),
    );
  });
  await screen.findByText("Reviewed content published.");
  expect(
    screen.getByLabelText(
      "I reviewed the complete content and approve publication.",
    ),
  ).not.toBeChecked();
});
it("associates FAQ authoring errors with the visible fields and retains the draft", async () => {
  setup();
  fireEvent.click(screen.getByRole("button", { name: "FAQs" }));
  fireEvent.click(screen.getByRole("button", { name: "Add question" }));
  const questions = screen.getAllByLabelText("Question");
  const question = questions.at(-1);
  if (!question) throw new Error("Question control missing");
  fireEvent.change(question, { target: { value: "Retained question" } });
  fireEvent.click(screen.getByRole("button", { name: "Save private draft" }));
  const answers = screen.getAllByLabelText("Answer");
  await waitFor(() =>
    expect(answers.at(-1)).toHaveAttribute("aria-invalid", "true"),
  );
  expect(question).toHaveValue("Retained question");
  expect(
    screen.getByRole("link", { name: /Answer: Use 1–2000/ }),
  ).toBeVisible();
  expect(post).not.toHaveBeenCalled();
});

it("changes homepage sections without dirtying a saved revision or invalidating publication review", async () => {
  setup();
  fireEvent.click(screen.getByRole("link", { name: "Preview & publish" }));
  fireEvent.change(await screen.findByLabelText("Unique published version"), {
    target: { value: "reviewed-home" },
  });
  fireEvent.click(
    screen.getByLabelText(
      "I reviewed the complete content and approve publication.",
    ),
  );
  fireEvent.click(screen.getByRole("link", { name: "Write" }));
  fireEvent.click(
    await screen.findByRole("button", { name: "Story & artwork" }),
  );
  fireEvent.click(screen.getByRole("button", { name: "Contact" }));
  expect(
    screen.queryByText(/Unsaved changes are not in this preview/),
  ).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("link", { name: "Preview & publish" }));
  expect(
    await screen.findByRole("button", { name: "Publish reviewed content" }),
  ).toBeEnabled();
  expect(
    screen.getByLabelText(
      "I reviewed the complete content and approve publication.",
    ),
  ).toBeChecked();
  expect(post).not.toHaveBeenCalled();
});
it("keeps values mounted across groups and saves one whole-home object without editor-only row identifiers", async () => {
  setup();
  fireEvent.change(screen.getByLabelText("Headline", { exact: true }), {
    target: { value: "Retained headline" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Contact" }));
  fireEvent.change(screen.getByLabelText("Support hours and timezone"), {
    target: { value: "Reviewed UTC hours" },
  });
  fireEvent.click(screen.getByRole("button", { name: "FAQs" }));
  fireEvent.click(screen.getByRole("button", { name: "Introduction" }));
  expect(screen.getByLabelText("Headline", { exact: true })).toHaveValue(
    "Retained headline",
  );
  vi.mocked(post).mockResolvedValue({
    ...current,
    version: 2,
    data: {
      ...defaultHome,
      headline: "Retained headline",
      support_hours: "Reviewed UTC hours",
    },
  });
  fireEvent.click(screen.getByRole("button", { name: "Save private draft" }));
  await waitFor(() => {
    expect(post).toHaveBeenCalledWith(
      "/admin/site/home",
      {
        version: 1,
        label: "",
        publish: false,
        data: {
          ...defaultHome,
          headline: "Retained headline",
          support_hours: "Reviewed UTC hours",
        },
      },
      expect.anything(),
    );
  });
});
it("reveals a hidden invalid group and nested row without posting or losing its sibling draft", async () => {
  setup();
  fireEvent.click(screen.getByRole("button", { name: "FAQs" }));
  fireEvent.click(screen.getByRole("button", { name: "Add question" }));
  const answer = screen.getAllByLabelText("Answer").at(-1);
  const question = screen.getAllByLabelText("Question").at(-1);
  if (!answer || !question) throw new Error("New FAQ fields missing");
  fireEvent.change(question, { target: { value: "Preserved question" } });
  const details = answer.closest(".disclosure");
  const summary = details?.querySelector(".disclosure-trigger");
  if (!summary) throw new Error("FAQ disclosure missing");
  fireEvent.click(summary);
  fireEvent.click(screen.getByRole("button", { name: "Introduction" }));
  fireEvent.click(screen.getByRole("button", { name: "Save private draft" }));
  await waitFor(() => {
    expect(answer).toHaveFocus();
  });
  expect(summary).toHaveAttribute("aria-expanded", "true");
  expect(question).toHaveValue("Preserved question");
  expect(screen.getByRole("region", { name: "FAQs" })).toBeVisible();
  expect(post).not.toHaveBeenCalled();
});

it("retains both service and statistics edits across sections in the same saved home revision", async () => {
  const introductions = ["boost", "accounts", "shop", "payment", "news"].map(
    (kind) => ({
      kind,
      title: `Reviewed ${kind}`,
      description: `Approved ${kind} description.`,
    }),
  );
  const metrics = {
    window_days: 30,
    minimum_sample: 20,
    maximum_age_seconds: 300,
  };
  const initial = { ...defaultHome, introductions, metrics };
  current = { ...current, data: initial };
  setup();
  fireEvent.click(
    screen.getByRole("button", { name: "Service introductions" }),
  );
  const boostSummary = screen
    .getByLabelText("boost section title")
    .closest(".disclosure")
    ?.querySelector(".disclosure-trigger");
  if (!boostSummary) throw new Error("Boost service disclosure missing");
  fireEvent.click(boostSummary);
  fireEvent.change(screen.getByLabelText("boost section title"), {
    target: { value: "Updated boost introduction" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Public statistics" }));
  fireEvent.change(screen.getByLabelText("Minimum eligible records"), {
    target: { value: "50" },
  });
  fireEvent.click(
    screen.getByRole("button", { name: "Service introductions" }),
  );
  expect(screen.getByLabelText("boost section title")).toHaveValue(
    "Updated boost introduction",
  );
  fireEvent.click(screen.getByLabelText("Use reviewed service introductions"));
  fireEvent.click(screen.getByLabelText("Use reviewed service introductions"));
  expect(screen.getByLabelText("boost section title")).toHaveValue(
    "Updated boost introduction",
  );
  fireEvent.click(screen.getByRole("button", { name: "Introduction" }));
  const expected = {
    ...initial,
    introductions: introductions.map((row) =>
      row.kind === "boost"
        ? { ...row, title: "Updated boost introduction" }
        : row,
    ),
    metrics: { ...metrics, minimum_sample: 50 },
  };
  vi.mocked(post).mockResolvedValue({ ...current, version: 2, data: expected });
  fireEvent.click(screen.getByRole("button", { name: "Save private draft" }));
  await waitFor(() => {
    expect(post).toHaveBeenCalledWith(
      "/admin/site/home",
      { version: 1, label: "", publish: false, data: expected },
      expect.anything(),
    );
  });
});
it("keeps a remaining FAQ draft and its disclosure attached to the same row after an earlier row is removed", () => {
  setup();
  fireEvent.click(screen.getByRole("button", { name: "FAQs" }));
  const questions = screen.getAllByLabelText("Question");
  const first = questions[0]?.closest(".disclosure");
  const retained = questions[1];
  const second = retained?.closest(".disclosure");
  const firstSummary = first?.querySelector(".disclosure-trigger");
  const secondSummary = second?.querySelector(".disclosure-trigger");
  if (!firstSummary || !secondSummary || !retained || !second)
    throw new Error("Two FAQ rows required");
  fireEvent.click(firstSummary);
  fireEvent.click(secondSummary);
  fireEvent.change(retained, {
    target: { value: "Keep this edited question" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Remove question 1" }));
  expect(screen.getAllByLabelText("Question")[0]).toBe(retained);
  expect(retained).toHaveValue("Keep this edited question");
  expect(second).toHaveAttribute("data-open");
  expect(secondSummary).toHaveAttribute("aria-expanded", "true");
  expect(post).not.toHaveBeenCalled();
});

it("reveals a closed service disclosure and hidden homepage section for validation and revisited error links", async () => {
  const introductions = ["boost", "accounts", "shop", "payment", "news"].map(
    (kind) => ({
      kind,
      title: `Reviewed ${kind}`,
      description: `Approved ${kind} description.`,
    }),
  );
  current = { ...current, data: { ...defaultHome, introductions } };
  const { container } = render(
    <RouterProvider
      router={createMemoryRouter(
        [{ path: "/admin/content", element: <ContentEditor /> }],
        { initialEntries: ["/admin/content?kind=home"] },
      )}
    />,
  );
  fireEvent.click(
    screen.getByRole("button", { name: "Service introductions" }),
  );
  const rows = container.querySelectorAll<HTMLElement>(
    ".home-service-disclosure",
  );
  const open = (item: HTMLElement) => item.hasAttribute("data-open");
  expect(rows).toHaveLength(5);
  expect([...rows].every((row) => !open(row))).toBe(true);
  const title = screen.getByLabelText("shop section title");
  const description = screen.getByLabelText("shop section description");
  const row = title.closest<HTMLElement>(".disclosure");
  const summary = row?.querySelector(".disclosure-trigger");
  if (!row || !summary) throw new Error("Shop service disclosure missing");
  fireEvent.click(summary);
  fireEvent.change(title, { target: { value: "" } });
  fireEvent.change(description, {
    target: { value: "Retained reviewed shop description." },
  });
  fireEvent.click(summary);
  fireEvent.click(screen.getByRole("button", { name: "Introduction" }));
  fireEvent.click(screen.getByRole("button", { name: "Save private draft" }));
  await waitFor(() => {
    expect(title).toHaveFocus();
  });
  expect(open(row)).toBe(true);
  expect(summary).toHaveAttribute("aria-expanded", "true");
  expect(title).toBeVisible();
  expect(description).toHaveValue("Retained reviewed shop description.");
  expect([...rows].filter(open)).toEqual([row]);
  fireEvent.click(summary);
  fireEvent.click(screen.getByRole("button", { name: "Introduction" }));
  fireEvent.click(screen.getByRole("link", { name: /^shop section title:/ }));
  await waitFor(() => {
    expect(title).toHaveFocus();
  });
  expect(title).toBeVisible();
  expect(open(row)).toBe(true);
  expect(description).toHaveValue("Retained reviewed shop description.");
  expect(post).not.toHaveBeenCalled();
});

it("keeps focus on Save private draft through its save and the reload after it (#637)", async () => {
  let settle: () => void = () => undefined;
  vi.mocked(useResource).mockImplementation((path) => {
    const [loading, setLoading] = useState(false);
    if (!path.includes("history"))
      settle = () => {
        setLoading(false);
      };
    return {
      data: path.includes("history") ? { releases: [], next: "" } : current,
      error: null,
      loading,
      reload: () => {
        setLoading(true);
      },
    };
  });
  setup();
  let finish: (value: unknown) => void = () => undefined;
  vi.mocked(post).mockImplementation(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  const save = screen.getByRole("button", { name: "Save private draft" });
  save.focus();
  fireEvent.click(save);
  await waitFor(() => {
    expect(save).toHaveAttribute("aria-busy", "true");
  });
  expect(save).not.toBeDisabled();
  expect(save).toHaveFocus();
  // The save returns and starts a reload: the Form stays usable and focused.
  await act(async () => {
    current = { ...current, version: 2 };
    finish(current);
    await Promise.resolve();
  });
  await waitFor(() => {
    expect(save).not.toHaveAttribute("aria-busy");
  });
  expect(save).not.toBeDisabled();
  expect(save).toHaveFocus();
  // A second press during that reload posts nothing and shows no error.
  fireEvent.click(save);
  await waitFor(() => {
    expect(save).not.toHaveAttribute("aria-busy");
  });
  expect(post).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole("alert")).toBeNull();
  expect(screen.getByText("Draft saved")).toBeVisible();
  act(() => {
    settle();
  });
  expect(save).toHaveFocus();
});

it("names who published each version in the history", async () => {
  vi.mocked(useResource).mockImplementation((path) => ({
    data: path.includes("history")
      ? {
          releases: [
            { ...current, release_id: "r1", label: "v1", by: "Sample Owner" },
          ],
          next: "",
        }
      : current,
    error: null,
    loading: false,
    reload: vi.fn(),
  }));
  const router = setup();
  await act(() => router.navigate("?kind=home&section=history"));
  expect(screen.getByText("Sample Owner").closest("li")).toHaveTextContent(
    "v1",
  );
});

it("starts without approval for content that was never saved", () => {
  current = { ...current, version: 0 };
  setup("/admin/content?kind=home&section=preview");
  const tick = screen.getByRole("checkbox", {
    name: "I reviewed the complete content and approve publication.",
  });
  expect(tick).not.toBeChecked();
  fireEvent.click(tick);
  expect(tick).toBeChecked();
  fireEvent.click(tick);
  expect(tick).not.toBeChecked();
});

it("keeps the leave prompt outside the card a phone hides", async () => {
  const router = setup();
  fireEvent.change(screen.getByLabelText("Headline", { exact: true }), {
    target: { value: "Unsent headline" },
  });
  act(() => {
    void router.navigate("/admin");
  });
  const prompt = await screen.findByRole("alertdialog");
  expect(prompt.closest("[data-editor-region]")).toBeNull();
});
