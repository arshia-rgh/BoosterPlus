import { useLayoutEffect } from "react";
import {
  act,
  configure,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { createMemoryRouter, RouterProvider, useLocation } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { APIError, get, post } from "../identity/api";
import { useResource } from "../orders/resource";
import CatalogAdmin from "./admin";
import { emptyConfiguration, type Draft } from "./model";
// These tests render the whole catalog page; under a parallel build one took
// 1531 ms, past the 1 s default for finds and waits.
configure({ asyncUtilTimeout: 3000 });

vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  get: vi.fn(),
  post: vi.fn(),
}));
vi.mock("../orders/resource", () => ({ useResource: vi.fn() }));

const id = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const frames = new Map<number, FrameRequestCallback>();
let sequence = 0;

beforeEach(() => {
  const draft: Draft = {
    id,
    slug: "synthetic-game",
    revision: 1,
    published: false,
    paused: false,
    archived: false,
    current_release: "",
    configuration: emptyConfiguration("Synthetic game"),
  };
  vi.mocked(get).mockResolvedValue(draft);
  vi.mocked(useResource).mockReturnValue({
    data: { games: [], next: "" },
    loading: false,
    error: null,
    reload: vi.fn(),
  });
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
    frames.set(++sequence, callback);
    return sequence;
  });
  vi.stubGlobal("cancelAnimationFrame", (frame: number) => {
    frames.delete(frame);
  });
});
afterEach(() => {
  frames.clear();
  sequence = 0;
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

function BeforeSectionEffects() {
  const location = useLocation();
  useLayoutEffect(() => {
    // Reproduce the observed browser ordering: the invalid field has focus when
    // React's passive section effect starts. Keep animation frames controlled so
    // a later callback cannot repair stolen focus and conceal the regression.
    const invalid = document.querySelector<HTMLInputElement>(
      'input[name="name"][aria-invalid="true"]',
    );
    if (invalid && !invalid.closest("[hidden]")) invalid.focus();
  }, [location]);
  return <CatalogAdmin />;
}

function mount() {
  const router = createMemoryRouter(
    [{ path: "/admin/catalog", element: <BeforeSectionEffects /> }],
    { initialEntries: [`/admin/catalog?game=${id}`] },
  );
  render(<RouterProvider router={router} />);
  return router;
}

it("retains validation field focus when the section effect runs after the reveal frame", async () => {
  vi.mocked(post).mockRejectedValue(
    Object.assign(new APIError("Check the highlighted catalog issues."), {
      status: 422,
      issues: [{ path: "name", message: "Enter a game name." }],
    }),
  );
  const router = mount();
  const name = await screen.findByLabelText("Game name");
  fireEvent.change(name, { target: { value: "" } });
  fireEvent.change(screen.getByLabelText("Game description"), {
    target: { value: "Keep this unsaved description." },
  });
  fireEvent.click(screen.getByRole("link", { name: "FAQ" }));
  await waitFor(() => expect(name).not.toBeVisible());
  fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
  await waitFor(() => {
    expect(router.state.location.search).toContain("section=catalog-basics");
    expect(name).toBeVisible();
    expect(name).toHaveFocus();
    expect(name).toHaveAttribute("aria-invalid", "true");
    expect(name).toHaveAccessibleDescription("Enter a game name.");
  });
  // The field can briefly have focus while the later passive effect is pending.
  // Check again after React settles, not only at the first matching instant.
  await act(async () => {
    await Promise.resolve();
  });
  expect(name).toHaveFocus();
  expect(screen.getByLabelText("Game description")).toHaveValue(
    "Keep this unsaved description.",
  );
  expect(post).toHaveBeenCalledOnce();
  expect(frames.size).toBeGreaterThan(0);
});

it("focuses the newly selected section during ordinary catalog navigation", async () => {
  mount();
  const name = await screen.findByLabelText("Game name");
  name.focus();
  fireEvent.click(screen.getByRole("link", { name: "FAQ" }));
  await waitFor(() => {
    expect(name).not.toBeVisible();
    expect(document.getElementById("catalog-faq")).toHaveFocus();
  });
  fireEvent.click(screen.getByRole("link", { name: "Game & ranks" }));
  await waitFor(() => {
    expect(name).toBeVisible();
    expect(
      screen.getByRole("region", { name: "Game and rank references" }),
    ).toHaveFocus();
  });
  expect(post).not.toHaveBeenCalled();
});

it("keeps invalid preview on the field instead of switching to publication", async () => {
  const draft: Draft = {
    id,
    slug: "synthetic-game",
    revision: 1,
    published: false,
    paused: false,
    archived: false,
    current_release: "",
    configuration: emptyConfiguration(""),
  };
  vi.mocked(get).mockImplementation((path) =>
    Promise.resolve(
      path.endsWith("/preview")
        ? { draft, issues: [{ path: "name", message: "Enter a game name." }] }
        : draft,
    ),
  );
  const router = mount();
  const name = await screen.findByLabelText("Game name");
  fireEvent.click(screen.getByRole("link", { name: "FAQ" }));
  await waitFor(() => expect(name).not.toBeVisible());
  fireEvent.click(screen.getByRole("button", { name: "Preview saved draft" }));
  await waitFor(() => {
    expect(router.state.location.search).toContain("section=catalog-basics");
    expect(name).toBeVisible();
    expect(name).toHaveFocus();
    expect(name).toHaveAccessibleDescription("Enter a game name.");
  });
  expect(post).not.toHaveBeenCalled();
});

it("finishes validation focus on section commit without relying on animation-frame retries", async () => {
  const draft: Draft = {
    id,
    slug: "synthetic-game",
    revision: 1,
    published: false,
    paused: false,
    archived: false,
    current_release: "",
    configuration: emptyConfiguration(""),
  };
  vi.mocked(get).mockImplementation((path) =>
    Promise.resolve(
      path.endsWith("/preview")
        ? { draft, issues: [{ path: "name", message: "Enter a game name." }] }
        : draft,
    ),
  );
  const router = createMemoryRouter(
    [{ path: "/admin/catalog", element: <CatalogAdmin /> }],
    { initialEntries: [`/admin/catalog?game=${id}&section=catalog-faq`] },
  );
  render(<RouterProvider router={router} />);
  const name = await screen.findByLabelText("Game name");
  expect(name).not.toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Preview saved draft" }));
  // The shared animation-frame callbacks are deliberately never run. The
  // committed destination must own focus even if those retries already ended.
  await waitFor(() => {
    expect(name).toBeVisible();
    expect(name).toHaveFocus();
    expect(name).toHaveAccessibleDescription("Enter a game name.");
  });
  fireEvent.click(screen.getByRole("link", { name: "FAQ" }));
  await waitFor(() => {
    expect(document.getElementById("catalog-faq")).toHaveFocus();
    expect(name).not.toBeVisible();
  });
  expect(post).not.toHaveBeenCalled();
});

it("focuses a failed save result while retaining the exact section and draft", async () => {
  vi.mocked(post).mockRejectedValue(
    Object.assign(new APIError("Save is unavailable. Please retry."), {
      status: 503,
    }),
  );
  const router = mount();
  fireEvent.change(await screen.findByLabelText("Game name"), {
    target: { value: "Retain this draft" },
  });
  fireEvent.click(screen.getByRole("link", { name: "Price estimation" }));
  const save = screen.getByRole("button", { name: "Save changes" });
  save.focus();
  fireEvent.click(save);
  await waitFor(() => {
    expect(
      screen.getByRole("group", { name: "Catalog action result" }),
    ).toHaveFocus();
    expect(screen.getByRole("alert")).toHaveTextContent("Save is unavailable");
  });
  expect(router.state.location.search).toContain("section=catalog-pricing");
  expect(screen.getByLabelText("Game name")).toHaveValue("Retain this draft");
  expect(screen.getByText("Unsaved draft changes")).toBeVisible();
  expect(save).toBeEnabled();
  expect(post).toHaveBeenCalledOnce();
});

it("does not pull focus away from later navigation when a save fails", async () => {
  let reject: (error: Error) => void = () => {};
  vi.mocked(post).mockReturnValue(
    new Promise((_, fail) => {
      reject = fail;
    }),
  );
  mount();
  await screen.findByLabelText("Game name");
  const save = screen.getByRole("button", { name: "Save changes" });
  save.focus();
  fireEvent.click(save);
  fireEvent.click(screen.getByRole("link", { name: "FAQ" }));
  await waitFor(() =>
    expect(document.getElementById("catalog-faq")).toHaveFocus(),
  );
  await act(async () => {
    reject(new APIError("Unavailable"));
    await Promise.resolve();
  });
  expect(document.getElementById("catalog-faq")).toHaveFocus();
  expect(screen.getByRole("alert")).toHaveTextContent("Unavailable");
});

it("keeps the draft and section identity when the catalog section tab changes", async () => {
  const router = mount();
  fireEvent.change(await screen.findByLabelText("Game name"), {
    target: { value: "Retained catalog draft" },
  });
  fireEvent.click(screen.getByRole("link", { name: "FAQ" }));
  await waitFor(() => {
    expect(router.state.location.search).toContain("section=catalog-faq");
  });
  expect(screen.getByLabelText("Game name")).toHaveValue(
    "Retained catalog draft",
  );
  expect(screen.getByRole("button", { name: "Save changes" })).toBeEnabled();
  expect(
    screen.getByRole("button", { name: "Preview saved draft" }),
  ).toBeDisabled();
  expect(post).not.toHaveBeenCalled();
});

it("retains exact saved-preview publish guards and keeps maintenance separate", async () => {
  const draft: Draft = {
    id,
    slug: "synthetic-game",
    revision: 4,
    published: false,
    paused: true,
    archived: false,
    current_release: "",
    configuration: { ...emptyConfiguration("Synthetic game"), reviewed: true },
  };
  vi.mocked(get).mockImplementation((path) =>
    Promise.resolve(path.endsWith("/preview") ? { draft, issues: [] } : draft),
  );
  mount();
  await screen.findByLabelText("Game name");
  // Maintenance is its own card beside the game fields, not in the publish step.
  const maintenance = screen.getByRole("region", { name: "Maintenance" });
  expect(maintenance.closest("#catalog-basics")).not.toBeNull();
  expect(
    within(maintenance).getByRole("button", { name: "Resume ordering" }),
  ).toBeVisible();
  fireEvent.click(screen.getByRole("link", { name: "Review & publish" }));
  expect(
    screen.getByRole("button", { name: "Publish catalog" }),
  ).toBeDisabled();
  expect(
    screen.queryByRole("button", { name: "Save draft" }),
  ).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Preview saved draft" }));
  await waitFor(() =>
    expect(
      screen.getByRole("button", { name: "Publish catalog" }),
    ).toBeEnabled(),
  );
  fireEvent.click(screen.getByRole("link", { name: "Game & ranks" }));
  fireEvent.change(screen.getByLabelText("Game description"), {
    target: { value: "An unsent change" },
  });
  fireEvent.click(screen.getByRole("link", { name: "Review & publish" }));
  expect(
    screen.getByRole("button", { name: "Publish catalog" }),
  ).toBeDisabled();
  expect(post).not.toHaveBeenCalled();
});

it("scrolls a newly opened draft into view once, then keeps the scroll on tab changes", async () => {
  const focus = vi.spyOn(HTMLElement.prototype, "focus");
  mount();
  await screen.findByLabelText("Game name");
  // The editor opens under the game list: its first section focus scrolls.
  await waitFor(() => {
    const calls = focus.mock.calls.map(([options], index) => ({
      id: (focus.mock.contexts.at(index) as HTMLElement).id,
      preventScroll: options?.preventScroll,
    }));
    expect(calls).toContainEqual({
      id: "catalog-basics",
      preventScroll: false,
    });
  });
  focus.mockClear();
  fireEvent.click(screen.getByRole("link", { name: "FAQ" }));
  await waitFor(() => {
    expect(document.getElementById("catalog-faq")).toHaveFocus();
  });
  const faqCall = focus.mock.contexts.findIndex(
    (element) => (element as HTMLElement).id === "catalog-faq",
  );
  expect(focus.mock.calls.at(faqCall)?.[0]).toEqual({ preventScroll: true });
});

it("loads earlier releases once even when the button is pressed twice", async () => {
  const draft: Draft = {
    id,
    slug: "synthetic-game",
    revision: 1,
    published: false,
    paused: false,
    archived: false,
    current_release: "",
    configuration: emptyConfiguration("Synthetic game"),
  };
  const releases = Array.from({ length: 20 }, (_, index) => ({
    id: `release-${String(index)}`,
    game_id: id,
    slug: draft.slug,
    version: 20 - index,
    paused: false,
    created_at: "2026-12-01T10:00:00Z",
    configuration: draft.configuration,
  }));
  vi.mocked(get).mockImplementation((path: string) =>
    path.includes("/history?before=")
      ? new Promise(() => {})
      : Promise.resolve(path.includes("/history") ? { releases } : draft),
  );
  const router = createMemoryRouter(
    [{ path: "/admin/catalog", element: <CatalogAdmin /> }],
    { initialEntries: [`/admin/catalog?game=${id}&section=catalog-publish`] },
  );
  render(<RouterProvider router={router} />);
  fireEvent.click(
    await screen.findByRole("button", { name: "View release history" }),
  );
  const earlier = await screen.findByRole("button", {
    name: "Earlier releases",
  });
  earlier.focus();
  fireEvent.click(earlier);
  fireEvent.click(earlier);
  // Busy keeps focus on the button (#637) and ignores the second press.
  expect(earlier).not.toBeDisabled();
  expect(earlier).toHaveAttribute("aria-disabled", "true");
  expect(earlier).toHaveAttribute("aria-busy", "true");
  expect(earlier).toHaveFocus();
  expect(
    vi.mocked(get).mock.calls.filter(([path]) => path.includes("before=")),
  ).toHaveLength(1);
});

it("stops offering earlier releases once an earlier page comes back empty", async () => {
  const draft: Draft = {
    id,
    slug: "synthetic-game",
    revision: 1,
    published: false,
    paused: false,
    archived: false,
    current_release: "",
    configuration: emptyConfiguration("Synthetic game"),
  };
  const releases = Array.from({ length: 20 }, (_, index) => ({
    id: `release-${String(index)}`,
    game_id: id,
    slug: draft.slug,
    version: 20 - index,
    paused: false,
    created_at: "2026-12-01T10:00:00Z",
    configuration: draft.configuration,
  }));
  vi.mocked(get).mockImplementation((path: string) =>
    Promise.resolve(
      path.includes("/history?before=")
        ? { releases: [] }
        : path.includes("/history")
          ? { releases }
          : draft,
    ),
  );
  const router = createMemoryRouter(
    [{ path: "/admin/catalog", element: <CatalogAdmin /> }],
    { initialEntries: [`/admin/catalog?game=${id}&section=catalog-publish`] },
  );
  render(<RouterProvider router={router} />);
  fireEvent.click(
    await screen.findByRole("button", { name: "View release history" }),
  );
  // A real click focuses the button it presses.
  const earlier = await screen.findByRole("button", {
    name: "Earlier releases",
  });
  earlier.focus();
  fireEvent.click(earlier);
  await waitFor(() => {
    expect(
      screen.queryByRole("button", { name: "Earlier releases" }),
    ).toBeNull();
  });
  expect(screen.getAllByText(/^Release \d+ ·/)).toHaveLength(20);
  // The pressed button is gone: focus stays in the list, not on <body>.
  await waitFor(() => {
    expect(document.querySelector(".catalog-history ul")).toHaveFocus();
  });
});

it("does not move focus later for an earlier-releases request that failed", async () => {
  const draft: Draft = {
    id,
    slug: "synthetic-game",
    revision: 1,
    published: false,
    paused: false,
    archived: false,
    current_release: "",
    configuration: emptyConfiguration("Synthetic game"),
  };
  const release = (version: number) => ({
    id: `release-${String(version)}`,
    game_id: id,
    slug: draft.slug,
    version,
    paused: false,
    created_at: "2026-12-01T10:00:00Z",
    configuration: draft.configuration,
  });
  let firstHistory = true;
  vi.mocked(get).mockImplementation((path: string) => {
    if (path.includes("/history?before="))
      return Promise.reject(new APIError("Temporary outage"));
    if (path.includes("/history")) {
      const releases = firstHistory
        ? Array.from({ length: 20 }, (_, index) => release(20 - index))
        : [release(2), release(1)];
      firstHistory = false;
      return Promise.resolve({ releases });
    }
    return Promise.resolve(draft);
  });
  const router = createMemoryRouter(
    [{ path: "/admin/catalog", element: <CatalogAdmin /> }],
    { initialEntries: [`/admin/catalog?game=${id}&section=catalog-publish`] },
  );
  render(<RouterProvider router={router} />);
  const view = await screen.findByRole("button", {
    name: "View release history",
  });
  fireEvent.click(view);
  fireEvent.click(
    await screen.findByRole("button", { name: "Earlier releases" }),
  );
  expect(await screen.findByText("Temporary outage")).toBeInTheDocument();
  view.focus();
  fireEvent.click(view);
  await waitFor(() => {
    expect(screen.getAllByText(/^Release \d+ ·/)).toHaveLength(2);
  });
  expect(document.querySelector(".catalog-history ul")).not.toHaveFocus();
});

it("scrolls the section row so the current section's tab is visible", async () => {
  const draft: Draft = {
    id,
    slug: "synthetic-game",
    revision: 1,
    published: false,
    paused: false,
    archived: false,
    current_release: "",
    configuration: emptyConfiguration("Synthetic game"),
  };
  vi.mocked(get).mockResolvedValue(draft);
  const box = (left: number, right: number) =>
    ({
      left,
      right,
      top: 0,
      bottom: 48,
      width: right - left,
      height: 48,
    }) as DOMRect;
  const rects = vi
    .spyOn(HTMLElement.prototype, "getBoundingClientRect")
    .mockImplementation(function (this: HTMLElement) {
      if (this.classList.contains("catalog-section-nav")) return box(0, 300);
      if (this.matches('.catalog-section-nav [aria-current="page"]'))
        return box(500, 600);
      return box(0, 0);
    });
  const scrolled = vi.spyOn(Element.prototype, "scrollLeft", "set");
  try {
    const router = createMemoryRouter(
      [{ path: "/admin/catalog", element: <CatalogAdmin /> }],
      {
        initialEntries: [`/admin/catalog?game=${id}&section=catalog-publish`],
      },
    );
    render(<RouterProvider router={router} />);
    await screen.findByRole("navigation", { name: "Catalog sections" });
    // 600 − (300 − 40 px end fade) = 340 px to bring it clear of the fade.
    await waitFor(() => {
      expect(scrolled).toHaveBeenCalledWith(340);
    });
  } finally {
    rects.mockRestore();
    scrolled.mockRestore();
  }
});

it("focuses the next failure after a press made while the last failure's effects were pending (#682)", async () => {
  let reject: (error: Error) => void = () => {};
  vi.mocked(post)
    .mockRejectedValueOnce(new APIError("First failure"))
    .mockReturnValueOnce(
      new Promise((_, fail) => {
        reject = fail;
      }),
    );
  mount();
  await screen.findByLabelText("Game name");
  const save = screen.getByRole("button", { name: "Save changes" });
  // The first failure commits outside act, so its passive effects wait for a
  // later task. A mutation observer runs right after that commit and presses
  // Save again before they run, as a quick second click can.
  let pressed = false;
  const observer = new MutationObserver(() => {
    if (pressed || !screen.queryByText("First failure")) return;
    pressed = true;
    observer.disconnect();
    save.focus();
    save.click();
  });
  observer.observe(document.body, { childList: true, subtree: true });
  save.focus();
  fireEvent.click(save);
  await waitFor(() => {
    expect(post).toHaveBeenCalledTimes(2);
  });
  // Save is disabled while busy, so focus rests on the page, not on an older
  // result a stale effect might have moved it to.
  (document.activeElement as HTMLElement | null)?.blur();
  await act(async () => {
    reject(new APIError("Second failure"));
    await Promise.resolve();
  });
  await waitFor(() => {
    expect(screen.getByRole("alert")).toHaveTextContent("Second failure");
  });
  expect(
    screen.getByRole("group", { name: "Catalog action result" }),
  ).toHaveFocus();
});

it.each([
  // The editor's buttons are disabled while busy, so a section link.
  ["a section link", () => screen.getByRole("link", { name: "FAQ" })],
  // Inside History itself: a release's disclosure.
  [
    "a listed release",
    () => screen.getByRole("button", { name: /^Release 20 ·/ }),
  ],
])(
  "leaves focus on %s when the last history page arrives (#682)",
  async (_, target) => {
    const release = (version: number) => ({
      id: `release-${String(version)}`,
      game_id: id,
      slug: "synthetic-game",
      version,
      paused: false,
      created_at: "2026-12-01T10:00:00Z",
      configuration: emptyConfiguration("Synthetic game"),
    });
    let land: () => void = () => {};
    vi.mocked(get).mockImplementation((path: string) => {
      if (path.includes("/history?before="))
        return new Promise((resolve) => {
          land = () => {
            resolve({ releases: [release(1)] });
          };
        });
      if (path.includes("/history"))
        return Promise.resolve({
          releases: Array.from({ length: 20 }, (_, index) =>
            release(21 - index),
          ),
        });
      return Promise.resolve({
        id,
        slug: "synthetic-game",
        revision: 1,
        published: false,
        paused: false,
        archived: false,
        current_release: "",
        configuration: emptyConfiguration("Synthetic game"),
      });
    });
    const router = createMemoryRouter(
      [{ path: "/admin/catalog", element: <CatalogAdmin /> }],
      { initialEntries: [`/admin/catalog?game=${id}&section=catalog-publish`] },
    );
    render(<RouterProvider router={router} />);
    const view = await screen.findByRole("button", {
      name: "View release history",
    });
    fireEvent.click(view);
    const earlier = await screen.findByRole("button", {
      name: "Earlier releases",
    });
    earlier.focus();
    fireEvent.click(earlier);
    // Staff move on while the page loads.
    const moved = target();
    moved.focus();
    await act(async () => {
      land();
      await Promise.resolve();
    });
    await waitFor(() => {
      expect(screen.getAllByText(/^Release \d+ ·/)).toHaveLength(21);
    });
    expect(moved).toHaveFocus();
  },
);
