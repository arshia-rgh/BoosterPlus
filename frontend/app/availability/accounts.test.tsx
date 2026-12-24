import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { post } from "../identity/api";
import { useResource } from "../orders/resource";
import AccountAlerts from "./accounts";
import { destination } from "./model";
vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  post: vi.fn(),
}));
vi.mock("../orders/resource", () => ({ useResource: vi.fn() }));
afterEach(() => vi.clearAllMocks());
it("saves explicit account criteria with exact minor units and separate email consent", async () => {
  vi.mocked(useResource).mockReturnValue({
    data: { regions: ["EU"], ranks: [] },
    loading: false,
    error: null,
    reload: vi.fn(),
  });
  vi.mocked(post).mockResolvedValue({});
  const saved = vi.fn();
  render(
    <MemoryRouter>
      <AccountAlerts cancel="Cancel" slug="game" saved={saved} />
    </MemoryRouter>,
  );
  fireEvent.change(screen.getByLabelText("Account region"), {
    target: { value: "EU" },
  });
  fireEvent.change(screen.getByLabelText("Maximum price (USD)"), {
    target: { value: "19.01" },
  });
  fireEvent.click(screen.getByRole("checkbox"));
  fireEvent.click(screen.getByRole("button", { name: "Save account alert" }));
  await waitFor(() => {
    expect(saved).toHaveBeenCalledOnce();
  });
  expect(post).toHaveBeenCalledWith(
    "/availability",
    {
      slug: "game",
      package: "",
      variant: "",
      account: {
        listing_id: "",
        region: "EU",
        rank: "",
        currency: "USD",
        max_amount_minor: 1901,
      },
      accept: true,
      consent_version: "availability-v1",
    },
    expect.anything(),
  );
});
it("starts the rank and region again when another game is chosen", async () => {
  const game = (slug: string) => ({
    id: slug,
    slug,
    name: slug,
    published: true,
    archived: false,
  });
  vi.mocked(useResource).mockImplementation((path) => ({
    data: path.startsWith("/catalog")
      ? { games: [game("one"), game("two")] }
      : { regions: ["EU"], ranks: path.endsWith("one") ? ["Epic"] : [] },
    loading: false,
    error: null,
    reload: vi.fn(),
  }));
  vi.mocked(post).mockResolvedValue({});
  const saved = vi.fn();
  render(
    <MemoryRouter>
      <AccountAlerts cancel="Cancel" saved={saved} />
    </MemoryRouter>,
  );
  const choose = (label: string, value: string) => {
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
  };
  // Without a game the rank is typed.
  expect(screen.getByLabelText("Account rank").tagName).toBe("INPUT");
  choose("Game", "one");
  choose("Account rank", "Epic");
  choose("Account region", "EU");
  choose("Game", "two");
  expect(screen.getByLabelText("Account rank")).toHaveValue("");
  fireEvent.click(screen.getByRole("checkbox"));
  fireEvent.click(screen.getByRole("button", { name: "Save account alert" }));
  await waitFor(() => {
    expect(saved).toHaveBeenCalledOnce();
  });
  expect(vi.mocked(post).mock.calls[0]?.[1]).toMatchObject({
    slug: "two",
    account: { rank: "", region: "" },
  });
});
it("saves an alert about one account without any filter", async () => {
  vi.mocked(post).mockResolvedValue({});
  const saved = vi.fn();
  render(
    <MemoryRouter>
      <AccountAlerts
        cancel="Cancel"
        slug="game"
        listing={{ id: "public-id", title: "Epic account", facts: "Epic · EU" }}
        saved={saved}
      />
    </MemoryRouter>,
  );
  expect(screen.getByText("Epic account")).toBeVisible();
  expect(screen.queryByRole("combobox")).toBeNull();
  expect(screen.queryByRole("textbox")).toBeNull();
  fireEvent.click(
    screen.getByRole("checkbox", { name: /Email me about this account/ }),
  );
  fireEvent.click(screen.getByRole("button", { name: "Save account alert" }));
  await waitFor(() => {
    expect(saved).toHaveBeenCalledOnce();
  });
  expect(vi.mocked(post).mock.calls[0]?.[1]).toMatchObject({
    slug: "game",
    account: { listing_id: "public-id", currency: "", max_amount_minor: 0 },
  });
});
it("says each problem under its own field and sends nothing", async () => {
  vi.mocked(useResource).mockReturnValue({
    data: { games: [] },
    loading: false,
    error: null,
    reload: vi.fn(),
  });
  const saved = vi.fn();
  render(
    <MemoryRouter>
      <AccountAlerts cancel="Cancel" saved={saved} />
    </MemoryRouter>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Save account alert" }));
  expect(await screen.findByText("Select a game.")).toBeVisible();
  expect(screen.getByText("Tick this box to continue.")).toBeVisible();
  await waitFor(() => {
    expect(screen.getByLabelText("Game")).toHaveFocus();
  });
  // The fields say it; no list repeats it under the buttons.
  expect(
    screen.queryByText("Check the highlighted fields."),
  ).not.toBeInTheDocument();
  expect(post).not.toHaveBeenCalled();
  expect(saved).not.toHaveBeenCalled();
});
it("names a wrong price together with a missing tick, and goes to the first of them", async () => {
  render(
    <MemoryRouter>
      <AccountAlerts cancel="Cancel" slug="game" saved={vi.fn()} />
    </MemoryRouter>,
  );
  const save = screen.getByRole("button", { name: "Save account alert" });
  fireEvent.click(save);
  await waitFor(() => {
    expect(screen.getByRole("checkbox")).toHaveFocus();
  });
  // Typing in a field that had no problem must not keep the focus from it.
  const price = screen.getByLabelText("Maximum price (USD)");
  fireEvent.change(price, { target: { value: "1.234" } });
  save.focus();
  fireEvent.click(save);
  await waitFor(() => {
    expect(price).toHaveFocus();
  });
  expect(
    screen.getByText("Use a price with up to two decimal places."),
  ).toBeVisible();
  expect(screen.getByText("Tick this box to continue.")).toBeVisible();
  expect(post).not.toHaveBeenCalled();
});
it("says why it wasn't saved above the buttons, and takes the focus there", async () => {
  vi.mocked(post).mockRejectedValue(new Error("Unavailable"));
  render(
    <MemoryRouter>
      <AccountAlerts
        slug="game"
        saved={vi.fn()}
        cancel={<button type="button">Cancel</button>}
      />
    </MemoryRouter>,
  );
  fireEvent.click(screen.getByRole("checkbox"));
  fireEvent.click(screen.getByRole("button", { name: "Save account alert" }));
  const note = await screen.findByRole("alert");
  expect(note).toHaveClass("ui-note");
  expect(note.parentElement).toHaveFocus();
  expect(
    note.compareDocumentPosition(screen.getByText("Cancel")) &
      Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
});
it("routes saved account alerts to public inventory without private identifiers", () => {
  expect(
    destination({
      slug: "game",
      package: "account_inventory",
      variant: "opaque",
      account: {
        listing_id: "public-id",
        region: "EU",
        rank: "",
        currency: "USD",
        max_amount_minor: 2000,
      },
    }),
  ).toBe("/accounts/public-id");
  expect(
    destination({
      slug: "game",
      package: "account_inventory",
      variant: "opaque",
      account: {
        listing_id: "",
        region: "EU",
        rank: "Mythic",
        currency: "",
        max_amount_minor: 0,
      },
    }),
  ).toBe("/accounts?slug=game&region=EU&rank=Mythic");
});
