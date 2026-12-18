import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { beforeEach, afterEach, expect, it, vi } from "vitest";
import { APIError, post } from "../identity/api";
import { useResource } from "../orders/resource";
import { ArticleEditor } from "./editor";
import { emptyDefinition, type Draft } from "./model";
vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  post: vi.fn(),
}));
vi.mock("../orders/resource", () => ({ useResource: vi.fn() }));
const id = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
  reload = vi.fn();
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
function mount(section = "editor") {
  const router = createMemoryRouter(
    [
      { path: "/admin/news/:id", element: <ArticleEditor /> },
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
  expect(await screen.findByRole("alert")).toHaveFocus();
  // #636: the choice that loses work is destructive; Keep editing is not jade.
  expect(
    screen.getByRole("button", { name: "Discard and leave" }),
  ).toHaveAttribute("data-variant", "destructive");
  expect(screen.getByRole("button", { name: "Keep editing" })).toHaveClass(
    "secondary",
  );
  fireEvent.click(screen.getByRole("button", { name: "Discard and leave" }));
  await screen.findByText("Article list destination");
  expect(router.state.location.search).toBe("?state=draft&q=fixture");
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
  fireEvent.click(screen.getByRole("button", { name: "Save draft" }));
  await waitFor(() => expect(screen.getByLabelText("Title")).toHaveFocus());
  fireEvent.click(screen.getByRole("link", { name: "Preview" }));
  await screen.findByRole("heading", { name: "Fixture article" });
  expect(router.state.location.search).toContain("section=preview");
  fireEvent.click(screen.getByRole("link", { name: "History" }));
  await waitFor(() => {
    expect(router.state.location.search).toContain("section=history");
  });
  expect(screen.queryByLabelText("Title")).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("link", { name: "Write" }));
  expect(await screen.findByLabelText("Title")).toHaveValue("");
  fireEvent.click(screen.getByRole("button", { name: "Save draft" }));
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
  fireEvent.click(screen.getByRole("button", { name: "Save draft" }));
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
  await act(async () => {
    await router.navigate("/admin/news");
  });
  expect(
    screen.getByRole("heading", { name: "Leave this article?" }),
  ).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Discard and leave" }));
  await screen.findByText("Article list destination");
});
it("requires a successful exact saved preview before publication", async () => {
  mount("publication");
  fireEvent.click(
    screen.getByLabelText(
      "I previewed and approve this exact saved revision and publication change",
    ),
  );
  expect(
    screen.getByRole("button", { name: "Publish saved revision now" }),
  ).toBeDisabled();
  fireEvent.click(screen.getByRole("link", { name: "Preview" }));
  await screen.findByRole("heading", { name: "Fixture article" });
  fireEvent.click(screen.getByRole("link", { name: "Publication" }));
  expect(
    await screen.findByRole("button", { name: "Publish saved revision now" }),
  ).toBeEnabled();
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
  expect(screen.getByRole("button", { name: "Save draft" })).toBeEnabled();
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
  expect(
    await screen.findByRole("button", { name: "Publish saved revision now" }),
  ).toBeDisabled();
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
  fireEvent.click(screen.getByRole("button", { name: "Save draft" }));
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

it("keeps article details mounted and opens cover errors without losing body edits", async () => {
  mount();
  const details = screen
    .getByText("Article details", { selector: "strong" })
    .closest(".disclosure");
  if (!details) throw new Error("Missing article details disclosure");
  expect(details).not.toHaveAttribute("data-open");
  fireEvent.change(screen.getByLabelText("Title"), {
    target: { value: "Unsaved body-first article" },
  });
  vi.mocked(post).mockRejectedValueOnce(
    Object.assign(new APIError("Missing cover rights"), {
      status: 422,
      code: "article_invalid",
      issues: [{ path: "asset_source", message: "Enter cover image rights." }],
    }),
  );
  fireEvent.click(screen.getByRole("button", { name: "Save draft" }));
  const rights = screen.getByLabelText("Cover image attribution / rights");
  await waitFor(() => expect(rights).toHaveFocus());
  expect(rights.closest(".disclosure")).toHaveAttribute("data-open");
  expect(screen.getByLabelText("Title")).toHaveValue(
    "Unsaved body-first article",
  );
});
it("requires the exact saved preview and consent for either publication choice", async () => {
  row.definition.author = "Editor";
  mount("publication");
  fireEvent.click(screen.getByLabelText("Schedule", { selector: "input" }));
  expect(screen.getByLabelText("Publish at · UTC")).toBeVisible();
  expect(
    screen.getByRole("button", { name: "Schedule saved revision" }),
  ).toBeDisabled();
  fireEvent.change(screen.getByLabelText("Publish at · UTC"), {
    target: { value: "2026-11-05T12:00" },
  });
  fireEvent.click(
    screen.getByLabelText(
      "I previewed and approve this exact saved revision and publication change",
    ),
  );
  expect(
    screen.getByRole("button", { name: "Schedule saved revision" }),
  ).toBeDisabled();
  fireEvent.click(screen.getByRole("link", { name: "Preview" }));
  await screen.findByText(/Private preview · saved revision/);
  fireEvent.click(screen.getByRole("link", { name: "Publication" }));
  expect(
    await screen.findByRole("button", { name: "Schedule saved revision" }),
  ).toBeEnabled();
  expect(post).not.toHaveBeenCalled();
});

it("draws the form's own Save as the editor's one primary (#636)", () => {
  mount();
  expect(
    screen.getByRole("button", { name: "Save article draft" }),
  ).not.toHaveClass("secondary");
  expect(screen.getByRole("button", { name: "Save draft" })).toHaveClass(
    "secondary",
  );
});
