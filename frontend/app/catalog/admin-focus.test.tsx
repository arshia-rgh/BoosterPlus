import { useLayoutEffect } from "react";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { createMemoryRouter, RouterProvider, useLocation } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { APIError, get, post } from "../identity/api";
import { useResource } from "../orders/resource";
import CatalogAdmin from "./admin";
import { emptyConfiguration, type Draft } from "./model";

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

it("keeps the draft and section identity when the narrow catalog selector changes", async () => {
  const router = mount();
  fireEvent.change(await screen.findByLabelText("Game name"), {
    target: { value: "Retained catalog draft" },
  });
  fireEvent.change(screen.getByLabelText("Catalog section"), {
    target: { value: "catalog-faq" },
  });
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
  fireEvent.change(screen.getByLabelText("Catalog section"), {
    target: { value: "catalog-publish" },
  });
  expect(
    screen.getByRole("button", { name: "Publish catalog" }),
  ).toBeDisabled();
  expect(
    screen.queryByRole("button", { name: "Save draft" }),
  ).not.toBeInTheDocument();
  const maintenance = screen.getByRole("button", { name: /^Maintenance/ });
  expect(maintenance.closest(".catalog-maintenance")).not.toBeNull();
  expect(maintenance).toHaveAttribute("aria-expanded", "false");
  expect(screen.getByText(/Ordering paused/, { selector: "p" })).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Preview saved draft" }));
  await waitFor(() =>
    expect(
      screen.getByRole("button", { name: "Publish catalog" }),
    ).toBeEnabled(),
  );
  fireEvent.change(screen.getByLabelText("Catalog section"), {
    target: { value: "catalog-basics" },
  });
  fireEvent.change(screen.getByLabelText("Game description"), {
    target: { value: "An unsent change" },
  });
  fireEvent.change(screen.getByLabelText("Catalog section"), {
    target: { value: "catalog-publish" },
  });
  expect(
    screen.getByRole("button", { name: "Publish catalog" }),
  ).toBeDisabled();
  expect(post).not.toHaveBeenCalled();
});
