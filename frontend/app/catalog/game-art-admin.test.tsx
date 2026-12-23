import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { get, post } from "../identity/api";
import { useResource } from "../orders/resource";
import CatalogAdmin from "./admin";
import { emptyConfiguration, type Draft } from "./model";

vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  get: vi.fn(),
  post: vi.fn(),
}));
vi.mock("../orders/resource", () => ({ useResource: vi.fn() }));
afterEach(() => {
  vi.clearAllMocks();
});

function mount(draft: Draft) {
  vi.mocked(useResource).mockReturnValue({
    data: { next: "", games: [] },
    loading: false,
    error: null,
    reload: vi.fn(),
  });
  vi.mocked(get).mockResolvedValue(draft);
  const router = createMemoryRouter(
    [{ path: "/admin/catalog", element: <CatalogAdmin /> }],
    {
      initialEntries: [
        `/admin/catalog?game=${draft.id}&section=catalog-basics`,
      ],
    },
  );
  render(<RouterProvider router={router} />);
}
const draft = (slug: string, art_approved: boolean): Draft => ({
  id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
  slug,
  revision: 4,
  published: true,
  paused: false,
  archived: false,
  current_release: "release",
  display_order: 100,
  art_approved,
  configuration: emptyConfiguration(slug),
});

it("approves a game's art at once, without publishing (#374)", async () => {
  const mlbb = draft("mobile-legends", false);
  let answer: (value: Draft) => void = () => undefined;
  vi.mocked(post).mockReturnValue(
    new Promise((resolve) => {
      answer = resolve;
    }),
  );
  mount(mlbb);
  expect(
    await screen.findByText("Not approved: visitors see no art for this game."),
  ).toBeInTheDocument();
  const approve = screen.getByRole("button", { name: "Approve art" });
  approve.focus();
  fireEvent.click(approve);
  await waitFor(() => {
    expect(post).toHaveBeenCalledWith(
      `/admin/catalog/games/${mlbb.id}/art`,
      expect.objectContaining({ revision: 4, art_approved: true }),
      expect.anything(),
    );
  });
  // A browser drops focus when the busy editor's fieldset disables the
  // button; jsdom does not, so do it here.
  approve.blur();
  answer({ ...mlbb, revision: 5, art_approved: true });
  expect(await screen.findByText("Art approved.")).toBeInTheDocument();
  // Announced through a live region that was mounted before the result.
  expect(
    screen.getByText("Art approved.").closest(".ui-note")?.parentElement,
  ).toHaveAttribute("role", "status");
  await waitFor(() => {
    expect(
      screen.getByRole("button", { name: "Withdraw art approval" }),
    ).toHaveFocus();
  });
  // #865: with Enter still held, the next repeat would withdraw it again.
  expect(fireEvent.keyDown(approve, { key: "Enter", repeat: true })).toBe(
    false,
  );
});

it("moves focus to the error, not the button, when approval fails (#374)", async () => {
  let fail: (cause: Error) => void = () => undefined;
  vi.mocked(post).mockReturnValue(
    new Promise((_, reject) => {
      fail = reject;
    }),
  );
  mount(draft("mobile-legends", false));
  const approve = await screen.findByRole("button", { name: "Approve art" });
  approve.focus();
  fireEvent.click(approve);
  await waitFor(() => {
    expect(post).toHaveBeenCalled();
  });
  approve.blur();
  fail(new Error("offline"));
  await waitFor(() => {
    expect(
      screen.getByRole("group", { name: "Catalog action result" }),
    ).toHaveFocus();
  });
});

it("keeps approval shut for a game whose files have not shipped (#374)", async () => {
  mount(draft("pubg-mobile", false));
  const approve = await screen.findByRole("button", { name: "Approve art" });
  expect(approve).toBeDisabled();
  expect(approve).toHaveAccessibleDescription(
    expect.stringContaining(
      "This build has no art files for this game. Approval opens once they ship.",
    ),
  );
});

it("lists the kit files a game ships and withdraws its approval (#374)", async () => {
  const mlbb = draft("mobile-legends", true);
  vi.mocked(post).mockResolvedValue({
    ...mlbb,
    revision: 5,
    art_approved: false,
  });
  mount(mlbb);
  expect(
    await screen.findByText(
      /^Art files in this build: thumbnail and hub banner\. The artwork under Game & ranks is separate/,
    ),
  ).toBeInTheDocument();
  fireEvent.click(
    screen.getByRole("button", { name: "Withdraw art approval" }),
  );
  await waitFor(() => {
    expect(post).toHaveBeenCalledWith(
      `/admin/catalog/games/${mlbb.id}/art`,
      expect.objectContaining({ art_approved: false }),
      expect.anything(),
    );
  });
  expect(
    await screen.findByText("Art approval withdrawn."),
  ).toBeInTheDocument();
  expect(
    screen.getByText("Not approved: visitors see no art for this game."),
  ).toBeInTheDocument();
});
