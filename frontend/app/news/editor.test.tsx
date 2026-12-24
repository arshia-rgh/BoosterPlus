import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { readFileSync } from "node:fs";
import { createMemoryRouter, RouterProvider } from "react-router";
import { beforeEach, afterEach, expect, it, vi } from "vitest";
import { APIError, post, sessionSchema } from "../identity/api";
import { useResource } from "../orders/resource";
import AdminShell from "../admin/shell";
import { ArticleEditor } from "./editor";
import { emptyDefinition, type Draft } from "./model";
vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  post: vi.fn(),
}));
vi.mock("../orders/resource", () => ({ useResource: vi.fn() }));
// As in the route: the page header's slots hold the lead and the actions.
const { PageHeader, PageTitleProvider } = await import("../ui/page-header");
const id = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
  reload = vi.fn();
const staff = sessionSchema.parse({
  user: {
    id: "synthetic",
    portal: "admin",
    email: "staff@example.test",
    display_name: "Test staff",
    staff_alias: "Guide",
    role: "administrator",
    suspended: false,
    mfa_enabled: true,
    notify_updates: true,
  },
  portal: "admin",
  csrf_token: "a".repeat(64),
  google_enabled: false,
  google_linked: false,
  mfa_required: false,
  capabilities: ["admin"],
  terms_version: "test",
  terms_url: "/terms",
});
let previewFindings: { path: string; message: string }[] = [];
let row: Draft,
  error: unknown = null;
beforeEach(() => {
  row = {
    id,
    game_id: "game",
    game_name: "Fixture game",
    schedule_state: "",
    version: 1,
    state: "draft",
    revision_id: "first",
    current_revision: "",
    scheduled_revision: "",
    scheduled_at: null,
    published_at: null,
    updated_at: "2026-09-28T00:00:00Z",
    definition: {
      ...emptyDefinition,
      title: "Fixture article",
      slug: "fixture-article",
      reviewed: true,
    },
  };
  error = null;
  previewFindings = [];
  HTMLElement.prototype.scrollIntoView = vi.fn();
  // jsdom has no modal dialog.
  Object.assign(HTMLDialogElement.prototype, {
    showModal(this: HTMLDialogElement) {
      this.setAttribute("open", "");
    },
    close(this: HTMLDialogElement) {
      this.removeAttribute("open");
    },
  });
  vi.mocked(useResource).mockImplementation((path) => ({
    data: error
      ? null
      : path.includes("/preview?")
        ? { definition: row.definition, issues: previewFindings }
        : path.includes("/history?")
          ? { items: [], next: 0 }
          : row,
    error,
    loading: false,
    reload,
  }));
});
afterEach(() => vi.clearAllMocks());
function mount(section = "editor", shell = false) {
  const router = createMemoryRouter(
    [
      {
        path: "/admin/news/:id",
        element: shell ? (
          <AdminShell session={staff} title="Article editor">
            <ArticleEditor />
          </AdminShell>
        ) : (
          <PageTitleProvider>
            <PageHeader title="Article editor" afterSlot />
            <ArticleEditor />
          </PageTitleProvider>
        ),
      },
      { path: "/admin/news", element: <h1>Article list destination</h1> },
    ],
    {
      initialEntries: [
        {
          pathname: `/admin/news/${id}`,
          search: `?section=${section}`,
          state: { newsSearch: "state=draft&q=fixture" },
        },
      ],
    },
  );
  return { ...render(<RouterProvider router={router} />), router };
}
/** The header and the form both say "Save draft"; the form's own is last. */
function formSave() {
  const saves = screen.getAllByRole("button", { name: "Save draft" });
  expect(saves).toHaveLength(2);
  return saves[1] as HTMLElement;
}
const consent =
  "I previewed and approve this exact saved revision and publication change";
async function openPreviewAndReturn() {
  fireEvent.click(screen.getByRole("link", { name: "Preview" }));
  await screen.findByText(/no publication validation issues/);
  fireEvent.click(screen.getByRole("link", { name: "Publication" }));
  await screen.findByRole("heading", { name: "Before publishing" });
}
it("retains article drafts across sections and returns to the filtered list only after discard", async () => {
  const { router } = mount();
  fireEvent.change(screen.getByLabelText("Title"), {
    target: { value: "Private edits" },
  });
  fireEvent.click(screen.getByRole("link", { name: "Publication" }));
  await screen.findByText(
    "Save your draft before making a publication change.",
  );
  fireEvent.click(screen.getByRole("link", { name: "Write" }));
  expect(await screen.findByLabelText("Title")).toHaveValue("Private edits");
  fireEvent.click(screen.getByRole("link", { name: /Back to articles/ }));
  expect(
    await screen.findByRole("heading", { name: "Leave this article?" }),
  ).toHaveFocus();
  fireEvent.click(screen.getByRole("button", { name: "Discard and leave" }));
  await screen.findByText("Article list destination");
  expect(router.state.location.search).toBe("?state=draft&q=fixture");
});

it('leaves through the phone\'s "News" with the same question and filters (#962)', async () => {
  const { router } = mount("editor", true);
  fireEvent.change(screen.getByLabelText("Title"), {
    target: { value: "Private edits" },
  });
  const news = document.querySelector<HTMLElement>(".admin-breadcrumb-parent");
  expect(news).toHaveTextContent("News");
  fireEvent.click(news as HTMLElement);
  await screen.findByRole("heading", { name: "Leave this article?" });
  fireEvent.click(screen.getByRole("button", { name: "Keep editing" }));
  expect(await screen.findByLabelText("Title")).toHaveValue("Private edits");
  fireEvent.click(news as HTMLElement);
  await screen.findByRole("heading", { name: "Leave this article?" });
  fireEvent.click(screen.getByRole("button", { name: "Discard and leave" }));
  await screen.findByText("Article list destination");
  expect(router.state.location.search).toBe("?state=draft&q=fixture");
});

it("shows one way back at every width (#962)", () => {
  mount();
  const back = screen.getByRole("link", { name: "Back to articles" });
  expect(back).toHaveClass("news-editor-back");
  // jsdom has no layout: this keeps the two rules at the same width.
  const strip = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, "");
  expect(strip(readFileSync("app/news/news-editor.css", "utf8"))).toMatch(
    /@media \(width < 768px\) \{\s*\.page-heading-actions:has\(\.news-editor-back\) \{\s*display: none;/,
  );
  expect(strip(readFileSync("app/admin/shell.css", "utf8"))).toMatch(
    /@media \(min-width: 768px\) \{\s*\.admin-small-screen,\s*\.admin-breadcrumb-parent \{\s*display: none;/,
  );
});

it("allows preview and history after a draft error, then returns to its field on a new save attempt", async () => {
  vi.mocked(post).mockRejectedValue(
    Object.assign(new APIError("Invalid article"), {
      status: 422,
      code: "article_invalid",
      issues: [{ path: "title", message: "Enter the article title." }],
    }),
  );
  const { router } = mount();
  fireEvent.change(screen.getByLabelText("Title"), { target: { value: "" } });
  fireEvent.click(formSave());
  await waitFor(() => expect(screen.getByLabelText("Title")).toHaveFocus());
  fireEvent.click(screen.getByRole("link", { name: "Preview" }));
  await screen.findAllByRole("heading", { name: "Fixture article" });
  expect(router.state.location.search).toContain("section=preview");
  fireEvent.click(screen.getByRole("link", { name: "History" }));
  await waitFor(() => {
    expect(router.state.location.search).toContain("section=history");
  });
  expect(screen.queryByLabelText("Title")).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("link", { name: "Write" }));
  expect(await screen.findByLabelText("Title")).toHaveValue("");
  fireEvent.click(formSave());
  await waitFor(() => expect(screen.getByLabelText("Title")).toHaveFocus());
  expect(screen.getByLabelText("Title")).toHaveAccessibleDescription(
    /Enter the article title/,
  );
});
it("refreshes a revision conflict without overwriting the working draft", async () => {
  vi.mocked(post).mockRejectedValue(
    Object.assign(new APIError("Changed"), {
      status: 409,
      code: "article_conflict",
    }),
  );
  mount();
  fireEvent.change(screen.getByLabelText("Title"), {
    target: { value: "Keep this edit" },
  });
  fireEvent.click(formSave());
  await waitFor(() => {
    expect(reload).toHaveBeenCalled();
  });
  expect(screen.getByLabelText("Title")).toHaveValue("Keep this edit");
  expect(
    screen.getByRole("button", { name: "Refresh current article" }),
  ).toBeVisible();
});
it("keeps the leave prompt accessible while a connection failure hides private content", async () => {
  const { router } = mount();
  fireEvent.change(screen.getByLabelText("Title"), {
    target: { value: "Keep this edit" },
  });
  error = Object.assign(new APIError("Unavailable"), { status: 503 });
  await act(async () => {
    await router.navigate("?section=publication");
  });
  // Only the title, the way back and one notice stay (#919).
  expect(
    screen.getByRole("heading", { level: 1, name: "Article editor" }),
  ).toBeVisible();
  expect(screen.getByRole("link", { name: "Back to articles" })).toBeVisible();
  expect(screen.getAllByRole("alert")).toHaveLength(1);
  expect(screen.getByRole("button", { name: "Try again" })).toBeVisible();
  expect(screen.queryByRole("button", { name: "Save draft" })).toBeNull();
  expect(screen.queryByText(/· Unsaved changes/)).toBeNull();
  await act(async () => {
    await router.navigate("/admin/news");
  });
  expect(
    screen.getByRole("heading", { name: "Leave this article?" }),
  ).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Discard and leave" }));
  await screen.findByText("Article list destination");
});
it("offers publishing only once every check is done and the saved revision was previewed", async () => {
  mount("publication");
  const checks = () =>
    screen.getByRole("region", { name: "Before publishing" });
  expect(checks()).toHaveTextContent("Preview the saved revisionTo do");
  expect(
    screen.getByRole("link", { name: "Preview the saved revision" }),
  ).toHaveAttribute("href", `/admin/news/${id}?section=preview`);
  expect(
    screen.queryByRole("button", { name: "Publish saved revision now" }),
  ).toBeNull();
  await openPreviewAndReturn();
  expect(checks()).not.toHaveTextContent("To do");
  // Without the tick nothing is sent, and the tick says why.
  fireEvent.click(
    screen.getByRole("button", { name: "Publish saved revision now" }),
  );
  const tick = screen.getByLabelText(consent);
  expect(tick).toHaveFocus();
  expect(tick).toHaveAccessibleDescription(/Tick this box to continue/);
  fireEvent.click(screen.getByRole("button", { name: "Archive article" }));
  expect(screen.queryByRole("alertdialog")).toBeNull();
  expect(post).not.toHaveBeenCalled();
  vi.mocked(post).mockResolvedValue({
    ...row,
    state: "published",
    current_revision: "first",
  });
  fireEvent.click(tick);
  expect(tick).not.toHaveAttribute("aria-invalid");
  fireEvent.click(
    screen.getByRole("button", { name: "Publish saved revision now" }),
  );
  expect(await screen.findByText("The article is published.")).toBeVisible();
  expect(tick).not.toBeChecked();
});
it("doesn't call the just-saved revision older while the reload is still running", async () => {
  mount();
  vi.mocked(post).mockResolvedValue({ ...row, version: 2 });
  fireEvent.change(screen.getByLabelText("Title"), {
    target: { value: "Edited" },
  });
  const save = formSave();
  save.focus();
  fireEvent.click(save);
  const done = await screen.findByText("Saved revision 2.");
  expect(done).toBeVisible();
  // Save is grey now, so the keyboard goes on from the message.
  await waitFor(() => {
    expect(document.activeElement).toContainElement(done);
  });
  expect(screen.queryByText(/A newer article version is available/)).toBeNull();
});
it("keeps Refresh usable when a header Save fails in Publication", async () => {
  mount();
  vi.mocked(post).mockRejectedValue(
    Object.assign(new APIError("Unavailable"), { status: 503 }),
  );
  fireEvent.change(screen.getByLabelText("Title"), {
    target: { value: "Edited" },
  });
  fireEvent.click(screen.getByRole("link", { name: "Publication" }));
  fireEvent.click(await screen.findByRole("button", { name: "Save draft" }));
  expect(
    await screen.findByRole("button", { name: "Refresh current article" }),
  ).toBeEnabled();
});
it("links an open check to the field the server refuses, and keeps publishing away", () => {
  previewFindings = [
    { path: "source_url", message: "Enter a full URL." },
    { path: "blocks.2.alt", message: "Describe this image." },
  ];
  mount("publication");
  expect(
    screen.getByRole("link", { name: "Author, sources and rights" }),
  ).toHaveAttribute(
    "href",
    `/admin/news/${id}?section=editor&field=source_url`,
  );
  expect(screen.getByRole("link", { name: "Article body" })).toHaveAttribute(
    "href",
    `/admin/news/${id}?section=editor&field=blocks.2.alt`,
  );
  expect(screen.queryByText("Publication choice")).toBeNull();
});
it("clears the tick when the publication choice changes", async () => {
  mount("publication");
  await openPreviewAndReturn();
  fireEvent.click(screen.getByLabelText(consent));
  fireEvent.click(screen.getByRole("button", { name: "Schedule" }));
  expect(screen.getByLabelText("Publish at · UTC")).toBeVisible();
  expect(screen.getByLabelText(consent)).not.toBeChecked();
  const send = screen.getByRole("button", { name: "Schedule saved revision" });
  fireEvent.click(screen.getByLabelText(consent));
  fireEvent.click(send);
  const time = screen.getByLabelText("Publish at · UTC");
  expect(time).toHaveFocus();
  expect(time).toHaveAccessibleDescription(/Choose a date and time\./u);
  fireEvent.change(time, { target: { value: "2027-01-05T12:00" } });
  expect(time).toBeValid();
});
it.each<[string, Partial<Draft>, string[]]>([
  ["a draft", {}, ["Archive article"]],
  [
    "a scheduled article",
    { state: "scheduled", scheduled_revision: "first" },
    ["Cancel scheduled publication", "Archive article"],
  ],
  [
    "a public article",
    { state: "published", current_revision: "first" },
    ["Unpublish article", "Archive and remove public article"],
  ],
  [
    "a public article with a scheduled revision",
    {
      state: "scheduled",
      current_revision: "older",
      scheduled_revision: "first",
    },
    [
      "Cancel scheduled publication",
      "Unpublish article",
      "Archive and remove public article",
    ],
  ],
  ["an archived article", { state: "archived" }, ["Restore as private draft"]],
])("shows only the lifecycle controls that fit %s", (_, change, names) => {
  row = { ...row, ...change };
  mount("publication");
  expect(
    screen
      .getAllByRole("button", { name: /article|publication$|private draft/i })
      .map((button) => button.textContent)
      .filter((name) => name !== "Refresh publication state"),
  ).toEqual(names);
});
it("asks again before unpublishing, then says it is done and takes focus there", async () => {
  row = { ...row, state: "published", current_revision: "first" };
  mount("publication");
  expect(
    screen.getByText(/^The published article is revision 1\./),
  ).toBeVisible();
  expect(screen.queryByText("Before publishing")).toBeNull();
  fireEvent.click(screen.getByLabelText(consent));
  fireEvent.click(screen.getByRole("button", { name: "Unpublish article" }));
  const dialog = screen.getByRole("alertdialog", {
    name: "Unpublish this article?",
  });
  fireEvent.click(
    within(dialog).getByRole("button", { name: "Keep published" }),
  );
  expect(screen.queryByRole("alertdialog")).toBeNull();
  expect(post).not.toHaveBeenCalled();
  vi.mocked(post).mockResolvedValue({
    ...row,
    state: "unpublished",
    current_revision: "",
  });
  fireEvent.click(screen.getByRole("button", { name: "Unpublish article" }));
  fireEvent.click(
    within(screen.getByRole("alertdialog")).getByRole("button", {
      name: "Unpublish article",
    }),
  );
  const done = await screen.findByText("The article is unpublished.");
  await waitFor(() => {
    expect(document.activeElement).toContainElement(done);
  });
  expect(post).toHaveBeenCalledOnce();
  expect(screen.getByLabelText(consent)).not.toBeChecked();
});
it("says a due article isn't published yet, in UTC, and not before its time has passed", () => {
  const at = (minutes: number) =>
    new Date(Date.now() + minutes * 60_000).toISOString();
  row = {
    ...row,
    state: "scheduled",
    scheduled_revision: "firstrevision",
    scheduled_at: at(60),
  };
  const later = mount("publication");
  expect(
    screen.getByText(/^Scheduled for .+ UTC · revision firstrev\./),
  ).toBeVisible();
  later.unmount();
  row = { ...row, scheduled_at: at(-5) };
  mount("publication");
  expect(
    screen.getByText(/^This article was due on .+ UTC and isn’t published yet/),
  ).toBeVisible();
  expect(screen.getByText("Overdue")).toBeVisible();
});
it.each([
  ["draft", "Private draft"],
  ["scheduled", "Scheduled"],
  ["published", "Published"],
  ["unpublished", "Unpublished"],
  ["archived", "Archived"],
])("names a %s article in the header", (state, name) => {
  row = { ...row, state };
  mount();
  expect(
    screen.getByText(
      (_, element) =>
        element?.tagName === "P" &&
        element.textContent === `${name} · Saved revision 1`,
    ),
  ).toBeVisible();
});
it("clears private editorial drafts on portal access loss", async () => {
  const { router } = mount();
  fireEvent.change(screen.getByLabelText("Title"), {
    target: { value: "Private text" },
  });
  error = Object.assign(new APIError("Denied"), { status: 403 });
  await act(async () => {
    await router.navigate("?section=history");
  });
  expect(screen.getByText(/Article access changed/)).toBeVisible();
  expect(screen.queryByDisplayValue("Private text")).not.toBeInTheDocument();
});

it("retains preview validation when its correction link returns to the named field", async () => {
  previewFindings = [
    { path: "title", message: "Title is required before publication." },
  ];
  mount("preview");
  const link = await screen.findByRole("link", {
    name: "Title: Title is required before publication.",
  });
  fireEvent.click(link);
  const input = await screen.findByLabelText("Title");
  await waitFor(() => {
    expect(input).toHaveFocus();
  });
  expect(input).toHaveAttribute("aria-invalid", "true");
  expect(
    screen.getAllByText("Title is required before publication.").length,
  ).toBeGreaterThan(0);
});

it("fills missing defaults as an unsaved reviewable change and preserves supplied values", () => {
  row.definition.slug = "";
  row.definition.author = "";
  mount();
  expect(screen.getByLabelText("Article URL slug")).toHaveValue(
    "fixture-article",
  );
  expect(screen.getByLabelText("Author attribution")).toHaveValue(
    "PLAYORA Editorial Team",
  );
  expect(formSave()).toBeEnabled();
  expect(
    screen.getByLabelText(
      "I reviewed accuracy, attribution and all media rights for this revision",
    ),
  ).not.toBeChecked();
  fireEvent.change(screen.getByLabelText("Title"), {
    target: { value: "A changed title" },
  });
  expect(screen.getByLabelText("Article URL slug")).toHaveValue(
    "fixture-article",
  );
});

it("clears only edited findings without moving focus or approving publication", async () => {
  previewFindings = [
    { path: "author", message: "Enter author attribution before publication." },
    { path: "source", message: "Enter sources and rights before publication." },
    {
      path: "asset_source",
      message: "Enter cover image attribution / rights before publication.",
    },
  ];
  mount("preview");
  const author = await screen.findByLabelText("Author attribution");
  await waitFor(() => expect(author).toHaveFocus());
  fireEvent.change(author, { target: { value: "Named editor" } });
  expect(author).toHaveFocus();
  expect(author).not.toHaveAttribute("aria-invalid");
  expect(screen.getByLabelText("Sources and rights")).toHaveAttribute(
    "aria-invalid",
    "true",
  );
  const rights = screen.getByLabelText("Cover image attribution / rights");
  rights.focus();
  fireEvent.change(rights, { target: { value: "Original image" } });
  expect(rights).toHaveFocus();
  expect(rights).not.toHaveAttribute("aria-invalid");
  fireEvent.click(screen.getByRole("link", { name: "Publication" }));
  await screen.findByRole("heading", { name: "Before publishing" });
  expect(
    screen.queryByRole("button", { name: "Publish saved revision now" }),
  ).toBeNull();
});

it("focuses a delayed save rejection without reviving corrected preview findings", async () => {
  previewFindings = [
    { path: "source", message: "Enter sources and rights before publication." },
  ];
  let rejectSave: ((error: unknown) => void) | undefined;
  vi.mocked(post).mockImplementation(
    () =>
      new Promise((_resolve, reject) => {
        rejectSave = reject;
      }),
  );
  mount("preview");
  const source = await screen.findByLabelText("Sources and rights");
  await waitFor(() => expect(source).toHaveFocus());
  fireEvent.change(source, { target: { value: "Original article." } });
  fireEvent.change(screen.getByLabelText("Author attribution"), {
    target: { value: "x".repeat(121) },
  });
  fireEvent.click(formSave());
  expect(source).not.toHaveAttribute("aria-invalid");
  act(() => {
    rejectSave?.(
      Object.assign(new APIError("Invalid article"), {
        status: 422,
        code: "article_invalid",
        issues: [
          {
            path: "author",
            message:
              "Author attribution must be 120 characters or fewer (currently 121).",
          },
        ],
      }),
    );
  });
  await waitFor(() =>
    expect(screen.getByLabelText("Author attribution")).toHaveFocus(),
  );
  expect(source).not.toHaveAttribute("aria-invalid");
  expect(screen.getByLabelText("Author attribution")).toHaveAttribute(
    "aria-invalid",
    "true",
  );
});

it("clears the cover's description and rights together with the cover", () => {
  row.definition.asset = "/assets/cover.webp";
  row.definition.asset_alt = "Old words";
  row.definition.asset_source = "Old rights";
  mount();
  fireEvent.click(screen.getByRole("button", { name: "Remove cover image" }));
  for (const label of [
    "Cover image path (optional)",
    "Cover image description",
    "Cover image attribution / rights",
  ])
    expect(screen.getByLabelText(label)).toHaveValue("");
});
it("goes to a refused cover field without losing other edits", async () => {
  mount();
  fireEvent.change(screen.getByLabelText("Title"), {
    target: { value: "Unsaved article" },
  });
  vi.mocked(post).mockRejectedValueOnce(
    Object.assign(new APIError("Missing cover rights"), {
      status: 422,
      code: "article_invalid",
      issues: [{ path: "asset_source", message: "Enter cover image rights." }],
    }),
  );
  fireEvent.click(formSave());
  await waitFor(() =>
    expect(
      screen.getByLabelText("Cover image attribution / rights"),
    ).toHaveFocus(),
  );
  expect(screen.getByLabelText("Title")).toHaveValue("Unsaved article");
});
it("says an article that no longer exists is unavailable, with the way back", () => {
  error = Object.assign(new APIError("Not found"), { status: 404 });
  mount();
  expect(screen.getByRole("alert")).toHaveTextContent(
    "This article is unavailable",
  );
  expect(
    screen.getByRole("link", { name: "Back to articles" }),
  ).toHaveAttribute("href", "/admin/news?state=draft&q=fixture");
});
it("draws the form's own Save as the editor's one primary (#636)", () => {
  mount();
  expect(
    screen
      .getAllByRole("button", { name: "Save draft" })
      .map((button) => button.dataset["variant"]),
  ).toEqual(["secondary", "primary"]);
});

it("names the staff member beside each history entry, or no one once they are gone", () => {
  vi.mocked(useResource).mockImplementation((path) => ({
    data: path.includes("/history?")
      ? {
          items: ["Sample Editor", ""].map((by, i) => ({
            version: 2 - i,
            action: "saved",
            revision_id: "",
            at: "2026-12-20T09:00:00Z",
            by,
          })),
          next: 0,
        }
      : row,
    error: null,
    loading: false,
    reload,
  }));
  mount("history");
  const [named, gone] = screen.getAllByText(/^Revision \d/);
  expect(named?.closest("li")).toHaveTextContent("Sample Editor");
  expect(gone?.closest("li")?.querySelector("bdi")).toBeNull();
  // Neither event has a revision to open.
  expect(screen.queryByRole("button", { name: /Preview revision/ })).toBeNull();
});
it("opens an old revision under the history and returns to its row, without counting as the preview", async () => {
  vi.mocked(useResource).mockImplementation((path) => ({
    data: path.includes("/history?")
      ? {
          items: [
            {
              version: 2,
              action: "saved",
              revision_id: "second",
              at: "2026-12-20T09:00:00Z",
              by: "Sample Editor",
            },
          ],
          next: 0,
        }
      : path.includes("/preview?")
        ? { definition: row.definition, issues: [] }
        : row,
    error: null,
    loading: false,
    reload,
  }));
  mount("history");
  const button = screen.getByRole("button", { name: "Preview revision 2" });
  fireEvent.click(button);
  expect(screen.getByRole("heading", { name: /^Revision 2 · / })).toHaveFocus();
  expect(
    screen.getByText(/doesn’t count as the check before publishing/),
  ).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Close preview" }));
  expect(button).toHaveFocus();
  fireEvent.click(screen.getByRole("link", { name: "Publication" }));
  expect(
    await screen.findByRole("region", { name: "Before publishing" }),
  ).toHaveTextContent("Preview the saved revisionTo do");
});
