import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useResource } from "../orders/resource";
import { EditorLockContext } from "../ui/editor-lock";
import { APIError, post, sessionSchema } from "../identity/api";
import { AuthorizedIdentity } from "../identity/frame";
import { I18nProvider } from "../i18n/provider";
import { loadResources } from "../i18n/runtime";
import { fixtureSession } from "../../tests/fixtures/seller-offer/data";
import { PageHeader, PageTitleProvider } from "../ui/page-header";
import { SupplierLibrary } from "./library";
import "../../tests/dialog";
import { OfferEditor } from "./editor";
import { connections, type Library } from "./model";
import {
  supplierConnection,
  supplierLibrary,
  gameID,
  importID,
} from "../../tests/fixtures/suppliers/data";
vi.mock("../orders/resource", () => ({ useResource: vi.fn() }));
vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  post: vi.fn(),
  get: vi.fn(),
}));
let data: Library;
const reload = vi.fn();
const games = {
  games: [{ id: gameID, name: "Mobile Legends", archived: false }],
  next: "",
};
let source: { items: ReturnType<typeof supplierConnection>[] };
beforeEach(() => {
  data = supplierLibrary();
  source = { items: connections.map(([id]) => supplierConnection(id)) };
  vi.mocked(useResource).mockImplementation((path) => ({
    data:
      path === "/admin/shop/automation"
        ? { rules: [] }
        : path.startsWith("/admin/catalog")
          ? games
          : path.endsWith("/suppliers")
            ? source
            : data,
    error: null,
    loading: false,
    reload,
  }));
});
afterEach(() => vi.clearAllMocks());
function mount(locked = false) {
  return render(
    <RouterProvider
      router={createMemoryRouter(
        [
          {
            path: "/admin/shop/suppliers",
            element: (
              <EditorLockContext value={locked}>
                <PageTitleProvider>
                  <PageHeader title="Suppliers" afterSlot />
                  <SupplierLibrary />
                </PageTitleProvider>
              </EditorLockContext>
            ),
          },
          {
            path: "/admin/shop",
            element: <h1>Shop products destination</h1>,
          },
        ],
        { initialEntries: ["/admin/shop/suppliers"] },
      )}
    />,
  );
}
it("keeps the library, filters and saved markup readable while write actions are locked", () => {
  mount(true);
  expect(screen.getByText("2 imported products · 2 offers")).toBeVisible();
  expect(screen.getByLabelText("Supplier environment")).toBeEnabled();
  expect(screen.getByLabelText("Search supplier products")).toBeEnabled();
  expect(
    screen.getByRole("region", { name: "Connection settings" }),
  ).toHaveTextContent("15.00% default markup");
  expect(
    screen.getByText("Reload saved settings", { selector: "button" }),
  ).toBeEnabled();
  expect(
    screen.queryByText(
      /^Default markup:|^Review |^Refresh draft|^Prepare listing/,
      { selector: "button" },
    ),
  ).toBeNull();
  expect(
    screen
      .getByText("Import private catalog", { selector: "button" })
      .closest("[data-edit-entry]"),
  ).not.toBeNull();
});
it("separates environments, private imports and manual products without a purchase action", () => {
  mount();
  expect(screen.getByRole("link", { name: "Shop products" })).toHaveAttribute(
    "href",
    "/admin/shop",
  );
  expect(screen.getByText("New Sandbox purchases paused")).toBeVisible();
  expect(screen.getByText("2 imported products · 2 offers")).toBeVisible();
  expect(
    screen.getByRole("button", { name: "Import private catalog" }),
  ).toBeEnabled();
  expect(
    screen.queryByRole("button", { name: /publish|purchase|buy now/i }),
  ).not.toBeInTheDocument();
});
it("limits the supplier search to the 120 characters the API accepts", () => {
  mount();
  expect(screen.getByLabelText("Search supplier products")).toHaveAttribute(
    "maxLength",
    "120",
  );
});
it("offers Clear filters inside the empty block of a filtered import", () => {
  data.items = [];
  mount();
  fireEvent.click(
    within(screen.getByRole("group", { name: "PLAYORA drafts" })).getByRole(
      "button",
      { name: "Not added to drafts" },
    ),
  );
  expect(
    screen
      .getByRole("button", { name: "Clear filters" })
      .closest(".staff-empty"),
  ).not.toBeNull();
});
it("applies a typed search with a game choice and clears both together (#640)", () => {
  mount();
  const last = () =>
    vi
      .mocked(useResource)
      .mock.calls.filter(([url]) =>
        url.startsWith("/admin/shop/suppliers/nexus-sandbox/library"),
      )
      .at(-1)?.[0];
  fireEvent.change(screen.getByLabelText("Search supplier products"), {
    target: { value: "gems" },
  });
  fireEvent.change(screen.getByLabelText("Supplier game"), {
    target: { value: "mlbb" },
  });
  // The typed search and the game reach the request together.
  expect(last()).toBe(
    "/admin/shop/suppliers/nexus-sandbox/library?q=gems&game=mlbb",
  );
  expect(screen.getByLabelText("Search supplier products")).toHaveValue("gems");
  expect(screen.getByLabelText("Supplier game")).toHaveValue("mlbb");
  data.items = [];
  fireEvent.click(
    within(screen.getByRole("group", { name: "PLAYORA drafts" })).getByRole(
      "button",
      { name: "Not added to drafts" },
    ),
  );
  fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
  // No choice is left showing over an unfiltered list.
  expect(last()?.split("?")[1] ?? "").toBe("");
  expect(screen.getByLabelText("Search supplier products")).toHaveValue("");
  expect(screen.getByLabelText("Supplier game")).toHaveValue("");
});
it("filters the entire import by draft status and resets pinned pagination", () => {
  data.next = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
  mount();
  const drafts = () =>
    within(screen.getByRole("group", { name: "PLAYORA drafts" }));
  fireEvent.click(
    drafts().getByRole("button", { name: "Not added to drafts" }),
  );
  expect(useResource).toHaveBeenCalledWith(
    "/admin/shop/suppliers/nexus-sandbox/library?listing=not_added",
    expect.anything(),
  );
  fireEvent.click(screen.getByRole("button", { name: "Next products" }));
  expect(useResource).toHaveBeenCalledWith(
    `/admin/shop/suppliers/nexus-sandbox/library?listing=not_added&after=${data.next}&import=${importID}`,
    expect.anything(),
  );
  fireEvent.click(drafts().getByRole("button", { name: "Already added" }));
  expect(
    vi
      .mocked(useResource)
      .mock.calls.filter(([url]) =>
        url.startsWith("/admin/shop/suppliers/nexus-sandbox/library?"),
      )
      .at(-1),
  ).toEqual([
    "/admin/shop/suppliers/nexus-sandbox/library?listing=added",
    expect.anything(),
  ]);
  expect(post).not.toHaveBeenCalled();
});
it("shows exact adjacent previews, persistent field errors and ordinary fixed-price input", async () => {
  mount();
  fireEvent.click(screen.getByRole("button", { name: "Review Player ID" }));
  expect(screen.getByText("Nexus · Sandbox · Private offer")).toBeVisible();
  expect(screen.getByText("USD 11.50")).toBeVisible();
  fireEvent.change(screen.getByLabelText("Price rule"), {
    target: { value: "fixed" },
  });
  fireEvent.change(screen.getByLabelText("Fixed unit selling price (USD)"), {
    target: { value: "12.345" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Save private offer" }));
  await waitFor(() =>
    expect(
      screen.getByLabelText("Fixed unit selling price (USD)"),
    ).toHaveFocus(),
  );
  expect(post).not.toHaveBeenCalled();
  expect(
    screen.getByText(
      "Enter a positive USD price with at most two decimal places.",
    ),
  ).toBeVisible();
  fireEvent.change(screen.getByLabelText("Fixed unit selling price (USD)"), {
    target: { value: "12.50" },
  });
  expect(screen.getByText("USD 12.50")).toBeVisible();
  expect(
    screen.queryByText("Check the highlighted fields before continuing."),
  ).not.toBeInTheDocument();
  vi.mocked(post).mockResolvedValue(data.items[0]?.offers[0]?.pricing);
  fireEvent.click(screen.getByRole("button", { name: "Save private offer" }));
  await screen.findByText("Private offer saved. Nothing was published.");
  expect(post).toHaveBeenCalledWith(
    "/admin/shop/suppliers/nexus-sandbox/prices",
    expect.objectContaining({
      settings: expect.objectContaining({
        override_minor: "1250",
        markup_bps: null,
        import_id: importID,
        version: 0,
      }) as unknown,
    }),
    expect.anything(),
  );
});
it("keeps unsaved edits after conflict and guards return to the library", async () => {
  mount();
  fireEvent.click(screen.getByRole("button", { name: "Review Player ID" }));
  fireEvent.change(screen.getByLabelText("Reviewed account region"), {
    target: { value: "Global" },
  });
  vi.mocked(post).mockRejectedValue(
    new APIError("The catalog changed. Refresh and review."),
  );
  fireEvent.click(screen.getByRole("button", { name: "Save private offer" }));
  expect(
    await screen.findByText("The catalog changed. Refresh and review."),
  ).toBeVisible();
  expect(screen.getByLabelText("Reviewed account region")).toHaveValue(
    "Global",
  );
  fireEvent.click(screen.getByRole("button", { name: "Back to products" }));
  expect(
    await screen.findByRole("heading", {
      name: "Discard these offer changes?",
    }),
  ).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Keep editing" }));
  expect(screen.getByLabelText("Reviewed account region")).toHaveValue(
    "Global",
  );
  fireEvent.click(screen.getByRole("button", { name: "Back to products" }));
  fireEvent.click(screen.getByRole("button", { name: "Discard changes" }));
  expect(reload).toHaveBeenCalledTimes(1);
  fireEvent.click(
    screen.getByRole("button", { name: "Reload saved settings" }),
  );
  expect(reload).toHaveBeenCalledTimes(2);
  expect(post).toHaveBeenCalledTimes(1);
});
it("clears corrected default-markup feedback and reloads saved settings after discard", async () => {
  mount();
  fireEvent.click(
    screen.getByRole("button", { name: "Default markup: 15.00%" }),
  );
  fireEvent.change(screen.getByLabelText("Default markup (%)"), {
    target: { value: "1001" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Save default markup" }));
  await screen.findByText("Check the highlighted fields before continuing.");
  fireEvent.change(screen.getByLabelText("Default markup (%)"), {
    target: { value: "20" },
  });
  expect(
    screen.queryByText("Check the highlighted fields before continuing."),
  ).not.toBeInTheDocument();
  fireEvent.click(
    screen.getByRole("button", { name: "Discard markup change" }),
  );
  expect(reload).toHaveBeenCalledTimes(1);
  expect(post).not.toHaveBeenCalled();
});
it("clears costs and unsaved drafts when the admin session changes", () => {
  mount();
  fireEvent.click(
    screen.getByRole("button", { name: "Review Account sign-in" }),
  );
  act(() => {
    window.dispatchEvent(
      new CustomEvent("boosterplus:session-changed", {
        detail: { portal: "admin" },
      }),
    );
  });
  expect(
    screen.getByRole("heading", { name: "Admin access changed" }),
  ).toBeVisible();
  expect(screen.queryByText("Supplier unit cost")).not.toBeInTheDocument();
  expect(
    screen.queryByRole("button", { name: "Save private offer" }),
  ).not.toBeInTheDocument();
});
it("reuses the import request identity after a lost response", async () => {
  mount();
  vi.mocked(post).mockRejectedValue(new APIError("Connection lost"));
  fireEvent.click(
    screen.getByRole("button", { name: "Import private catalog" }),
  );
  await screen.findByText("Connection lost");
  fireEvent.click(
    screen.getByRole("button", { name: "Retry same import request" }),
  );
  await waitFor(() => {
    expect(post).toHaveBeenCalledTimes(2);
  });
  expect(vi.mocked(post).mock.calls[1]?.[1]).toEqual(
    vi.mocked(post).mock.calls[0]?.[1],
  );
});
it("saves with the reviewed import identity instead of silently accepting a replacement snapshot", async () => {
  mount();
  fireEvent.click(screen.getByRole("button", { name: "Review Player ID" }));
  const previous = data.import;
  if (!previous) throw new Error("Missing fixture import");
  data = {
    ...data,
    import: { ...previous, id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc" },
  };
  fireEvent.change(screen.getByLabelText("Reviewed account region"), {
    target: { value: "Global" },
  });
  vi.mocked(post).mockResolvedValue(data.items[0]?.offers[0]?.pricing);
  fireEvent.click(screen.getByRole("button", { name: "Save private offer" }));
  await screen.findByText("Private offer saved. Nothing was published.");
  expect(post).toHaveBeenCalledWith(
    expect.anything(),
    expect.objectContaining({
      settings: expect.objectContaining({ import_id: importID }) as unknown,
    }),
    expect.anything(),
  );
});
it("sends offer-specific markup as basis points and keeps delivery mapping explicit", async () => {
  const product = data.items[0],
    offer = product?.offers[0],
    close = vi.fn();
  if (!product || !offer) throw new Error("Missing synthetic offer");
  render(
    <OfferEditor
      product={product}
      offer={offer}
      connection={data.connection}
      importID={importID}
      close={close}
      accessLost={vi.fn()}
    />,
  );
  fireEvent.change(screen.getByLabelText("Price rule"), {
    target: { value: "markup" },
  });
  fireEvent.change(screen.getByLabelText("Offer markup (%)"), {
    target: { value: "20.25" },
  });
  fireEvent.change(screen.getByLabelText("PLAYORA game"), {
    target: { value: gameID },
  });
  fireEvent.change(screen.getByLabelText("Reviewed account region"), {
    target: { value: "Global" },
  });
  fireEvent.change(screen.getByLabelText("Reviewed delivery method"), {
    target: { value: "id" },
  });
  expect(screen.getByText("USD 12.03")).toBeVisible();
  vi.mocked(post).mockResolvedValue(offer.pricing);
  fireEvent.click(screen.getByRole("button", { name: "Save private offer" }));
  await waitFor(() => {
    expect(close).toHaveBeenCalledWith(true);
  });
  expect(post).toHaveBeenCalledWith(
    expect.anything(),
    expect.objectContaining({
      settings: expect.objectContaining({
        markup_bps: 2025,
        game_id: gameID,
        region: "Global",
        delivery_method: "id",
        override_minor: "",
      }) as unknown,
    }),
    expect.anything(),
  );
});

it("localizes the supplier’s enabled customer actions and exact quantity limits", async () => {
  const product = data.items[1];
  const original = product?.offers[0];
  if (!product || !original) throw new Error("Missing synthetic offer");
  const resources = await loadResources("fr", ["suppliers", "ui", "shop"]);
  const instruction = "Use the player ID shown on the profile.";
  const component = (locale: "en" | "fr", allActions: boolean) => (
    <I18nProvider locale={locale} resources={resources}>
      <OfferEditor
        product={product}
        offer={{
          ...original,
          instruction,
          code_request: allActions,
          game_exit: allActions,
          quantity: {
            kind: "multiple",
            min: "1.250",
            max: allActions ? "0" : "100.500",
            step: "0.125",
          },
        }}
        connection={data.connection}
        importID={importID}
        close={vi.fn()}
        accessLost={vi.fn()}
      />
    </I18nProvider>
  );
  const view = render(component("en", false));
  fireEvent.click(
    screen.getByRole("button", {
      name: "Supplier requirements and review notes",
    }),
  );
  view.rerender(component("fr", false));
  expect(
    screen.getByText(
      "Pendant la livraison, le client peut avoir à répondre à une invite Google.",
    ),
  ).toBeVisible();
  expect(
    screen.getByText("De 1,250 à 100,500, par pas de 0,125."),
  ).toBeVisible();
  view.rerender(component("fr", true));
  expect(
    screen.getByText(
      "Pendant la livraison, le client peut avoir à fournir un code de vérification, répondre à une invite Google et quitter le jeu.",
    ),
  ).toBeVisible();
  expect(
    screen.getByText(
      "À partir de 1,250, par pas de 0,125. Le fournisseur n’a pas indiqué de maximum.",
    ),
  ).toBeVisible();
  expect(screen.getByText(instruction)).toBeVisible();
  expect(
    screen.queryByText(
      /leave the game|verification code|no supplier maximum provided/i,
    ),
  ).not.toBeInTheDocument();
  expect(post).not.toHaveBeenCalled();
});

it("preserves an automation draft across connection changes and transient refresh failure, but clears it after access loss", () => {
  let connectionError: unknown = null;
  const rule = {
    game_id: "mlbb",
    game: "Mobile Legends",
    supported: true,
    version: 3,
    enabled: false,
    markup_bps: 1500,
    templates: {},
    updated_at: "2026-11-03T12:00:00Z",
    issue: "",
  };
  vi.mocked(useResource).mockImplementation((path) => ({
    data:
      path === "/admin/shop/suppliers"
        ? connectionError
          ? null
          : source
        : path === "/admin/shop/automation"
          ? { rules: [rule] }
          : path.startsWith("/admin/catalog")
            ? games
            : data,
    loading: false,
    error: path === "/admin/shop/suppliers" ? connectionError : null,
    reload,
  }));
  const session = sessionSchema.parse({
    ...fixtureSession,
    portal: "admin",
    user: { ...fixtureSession.user, portal: "admin", role: "owner" },
    capabilities: ["admin", "owner"],
  });
  const router = createMemoryRouter(
    [{ path: "/admin/shop/suppliers", element: <SupplierLibrary /> }],
    { initialEntries: ["/admin/shop/suppliers"] },
  );
  const view = () => (
    <AuthorizedIdentity.Provider value={{ session, refresh: async () => {} }}>
      <RouterProvider router={router} />
    </AuthorizedIdentity.Provider>
  );
  const rendered = render(view());
  fireEvent.click(screen.getByRole("button", { name: /Shop automation/ }));
  fireEvent.click(screen.getByRole("button", { name: "Manage automation" }));
  fireEvent.change(screen.getByLabelText("Default markup (%)"), {
    target: { value: "22.50" },
  });
  data = { ...data, connection: supplierConnection("nexus-production") };
  fireEvent.change(screen.getByLabelText("Supplier environment"), {
    target: { value: "nexus-production" },
  });
  expect(screen.getByLabelText("Default markup (%)")).toHaveValue("22.50");
  connectionError = new Error("Temporary connection-list failure");
  rendered.rerender(view());
  expect(
    screen.getByText(/Supplier connections could not be loaded/),
  ).toBeVisible();
  expect(screen.getByRole("button", { name: "Try again" })).toBeVisible();
  expect(screen.getByLabelText("Default markup (%)")).toHaveValue("22.50");
  const forbidden = new APIError("Access revoked");
  forbidden.status = 403;
  connectionError = forbidden;
  rendered.rerender(view());
  expect(screen.queryByLabelText("Default markup (%)")).not.toBeInTheDocument();
  expect(
    screen.getByRole("heading", { name: "Admin access changed" }),
  ).toBeVisible();
});
it("reveals the summary, automation and library together once both reads answer, then keeps automation (Y2)", () => {
  let library: Library | null = null;
  let rules: { rules: unknown[] } | null = null;
  const rule = {
    game_id: "mlbb",
    game: "Mobile Legends",
    supported: true,
    version: 3,
    enabled: false,
    markup_bps: 1500,
    templates: {},
    updated_at: "2026-11-03T12:00:00Z",
    issue: "",
  };
  vi.mocked(useResource).mockImplementation((path) => ({
    data:
      path === "/admin/shop/automation"
        ? rules
        : path.startsWith("/admin/catalog")
          ? games
          : path.endsWith("/suppliers")
            ? source
            : library,
    error: null,
    loading:
      !path.endsWith("/suppliers") && path.includes("/library") && !library,
    reload,
  }));
  const session = sessionSchema.parse({
    ...fixtureSession,
    portal: "admin",
    user: { ...fixtureSession.user, portal: "admin", role: "owner" },
    capabilities: ["admin", "owner"],
  });
  const owner = () =>
    render(
      <AuthorizedIdentity.Provider value={{ session, refresh: async () => {} }}>
        <RouterProvider
          router={createMemoryRouter(
            [{ path: "/admin/shop/suppliers", element: <SupplierLibrary /> }],
            { initialEntries: ["/admin/shop/suppliers"] },
          )}
        />
      </AuthorizedIdentity.Provider>,
    );
  const rendered = owner();
  // Pending: only the loader, nothing below it to push down.
  expect(
    screen.getByText("Loading private supplier catalog…"),
  ).toBeInTheDocument();
  expect(
    screen.queryByRole("button", { name: /Shop automation/ }),
  ).not.toBeInTheDocument();
  rendered.unmount();
  // The library has answered but automation has not: still nothing revealed,
  // since automation opening itself later would push the library down.
  library = data;
  const waiting = owner();
  expect(
    screen.queryByRole("region", { name: "Catalog status" }),
  ).not.toBeInTheDocument();
  expect(
    screen.queryByRole("button", { name: /Shop automation/ }),
  ).not.toBeInTheDocument();
  waiting.unmount();
  rules = { rules: [rule] };
  const again = owner();
  expect(screen.getByRole("region", { name: "Catalog status" })).toBeVisible();
  expect(screen.getByRole("button", { name: /Shop automation/ })).toBeVisible();
  // A new connection or filter clears the data while it loads; automation stays.
  library = null;
  fireEvent.change(screen.getByLabelText("Supplier environment"), {
    target: { value: "nexus-production" },
  });
  expect(screen.getByRole("button", { name: /Shop automation/ })).toBeVisible();
  again.unmount();
});
it("gives supplier amounts the money style and keeps fallbacks and rules neutral (AA1)", () => {
  const [first, second] = data.items.flatMap((product) => product.offers);
  if (!first || !second) throw new Error("fixture needs two offers");
  second.pricing.cost_usd = "";
  second.pricing.preview_amount_minor = "";
  mount();
  const amount = (label: string) => [
    ...document.querySelectorAll<HTMLElement>(`td[data-label="${label}"]`),
  ];
  const [cost, missingCost] = amount("Supplier unit cost");
  const [preview, missingPreview] = amount("Customer price");
  expect(cost?.querySelector(".money")).toHaveTextContent(/^USD 10$/);
  expect(preview?.querySelector(".money")).toHaveTextContent(/^USD 11\.50$/);
  expect(missingCost).toHaveTextContent("Unavailable");
  expect(missingPreview).toHaveTextContent("Needs review");
  expect(missingCost?.querySelector(".money")).toBeNull();
  expect(missingPreview?.querySelector(".money")).toBeNull();
  for (const rule of document.querySelectorAll(".supplier-price-rule"))
    expect(rule.querySelector(".money")).toBeNull();
});
it("names the default and offer markup rules in complete messages", () => {
  const [, second] = data.items.flatMap((product) => product.offers);
  if (!second) throw new Error("fixture needs two offers");
  second.pricing.markup_bps = 2025;
  second.pricing.effective_markup_bps = 2025;
  mount();
  expect(
    [...document.querySelectorAll('td[data-label="Pricing"]')].map(
      (cell) => cell.textContent,
    ),
  ).toEqual(["15.00% default markup", "20.25% offer markup"]);
});
it("names an unavailable supplier game in a complete message", () => {
  data.games = [
    ...data.games,
    { id: "closed-game", name: "Closed game", closed: true },
  ];
  mount();
  expect(
    [...screen.getByLabelText("Supplier game").querySelectorAll("option")].map(
      (option) => option.textContent,
    ),
  ).toContain("Closed game · unavailable");
});
it("keeps a non-numeric supplier value plain text, not money (AA1)", () => {
  const [first] = data.items.flatMap((product) => product.offers);
  if (!first) throw new Error("fixture needs an offer");
  first.pricing.cost_usd = "Ready";
  mount();
  const cost = document.querySelector('td[data-label="Supplier unit cost"]');
  expect(cost).toHaveTextContent(/^USD Ready$/);
  expect(cost?.querySelector(".money")).toBeNull();
});

it("spaces Open listing draft and Refresh draft as one row of buttons", () => {
  const first = data.items[0];
  const offer = first?.offers[0];
  if (!offer) throw new Error("fixture has no offer");
  offer.pricing.shop_product_id = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
  mount();
  const open = screen.getByRole("link", { name: "Open listing draft" });
  const refresh = screen.getByRole("button", {
    name: "Refresh draft from supplier settings",
  });
  // The cell's row gap does not reach inside PrepareListing: its own row does.
  expect(open.parentElement).toHaveClass("staff-row-buttons");
  expect(refresh.parentElement).toBe(open.parentElement);
});
it("lets phones hide the Actions cell only when it holds no listing link", () => {
  const offer = data.items[0]?.offers[0];
  if (!offer) throw new Error("fixture has no offer");
  mount();
  // Unlinked: every action is an edit entry, so the whole cell is one.
  const prepare = screen.getAllByRole("button", {
    name: /Prepare listing draft/,
  })[0];
  expect(prepare?.closest("td")).toHaveAttribute("data-edit-entry");
  cleanup();
  offer.pricing.shop_product_id = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
  mount();
  expect(
    screen.getByRole("link", { name: "Open listing draft" }).closest("td"),
  ).not.toHaveAttribute("data-edit-entry");
});
