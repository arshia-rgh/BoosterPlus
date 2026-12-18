import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { AuthorizedIdentity } from "../identity/frame";
import { get, post, type Session } from "../identity/api";
import { RoutingWorkspace } from "./routing-workspace";
import { routingCatalog } from "../../tests/fixtures/suppliers/routing";
vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  get: vi.fn(),
  post: vi.fn(),
}));
const changed = vi.fn(),
  accessLost = vi.fn(),
  draftChange = vi.fn();
let session: Session;
beforeEach(() => {
  session = {
    portal: "admin",
    user: {
      id: "owner-one",
      portal: "admin",
      email: "staff@example.test",
      display_name: "Staff",
      role: "owner",
      staff_alias: "Owner",
      suspended: false,
      mfa_enabled: true,
      notify_updates: true,
      email_verified: true,
      deleted: false,
    },
    csrf_token: "test",
    google_enabled: false,
    google_linked: false,
    mfa_required: false,
    capabilities: ["admin"],
    terms_version: "test",
    terms_url: "/terms",
  };
  vi.mocked(get).mockResolvedValue(routingCatalog());
  vi.mocked(post).mockResolvedValue({ ...routingCatalog(), version: 5 });
});
afterEach(() => vi.clearAllMocks());
function mount(version = 4, disabled = false) {
  return render(
    <AuthorizedIdentity.Provider value={{ session, refresh: async () => {} }}>
      <RoutingWorkspace
        id="product-86"
        game="Mobile Legends"
        version={version}
        visible
        disabled={disabled}
        changed={changed}
        accessLost={accessLost}
        draftChange={draftChange}
      />
    </AuthorizedIdentity.Provider>,
  );
}
it("keeps private source evidence outside customer and booster identities", () => {
  session = {
    ...session,
    portal: "customer",
    capabilities: [],
    user: session.user
      ? { ...session.user, portal: "customer", role: "customer" }
      : null,
  };
  const { container } = mount();
  expect(container).toBeEmptyDOMElement();
  expect(get).not.toHaveBeenCalled();
});
it("reports pending reads and releases the editor after a failed read", async () => {
  let fail: (cause: Error) => void = () => {};
  vi.mocked(get).mockImplementationOnce(
    () =>
      new Promise((_resolve, reject) => {
        fail = reject;
      }),
  );
  mount();
  expect(draftChange).toHaveBeenLastCalledWith("routing", false, true);
  await act(async () => {
    fail(new Error("read failed"));
    await Promise.resolve();
  });
  expect(draftChange).toHaveBeenLastCalledWith("routing", false, false);
  const retry = screen.getByRole("button", {
    name: "Reload current source review",
  });
  expect(retry).toBeEnabled();
  fireEvent.click(retry);
  await screen.findByRole("button", { name: "Review source" });
  expect(get).toHaveBeenCalledTimes(2);
});
it("requires explicit semantic and input review, then saves one versioned private candidate set", async () => {
  mount();
  await screen.findByRole("button", { name: "Review source" });
  expect(
    screen.getByRole("button", { name: "Save private supplier offer" }),
  ).toBeDisabled();
  fireEvent.click(screen.getByRole("button", { name: "Review source" }));
  fireEvent.change(screen.getByLabelText("PLAYORA product"), {
    target: { value: "product-86" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Continue" }));
  expect(screen.getAllByText("Check manually")).toHaveLength(7);
  for (const checkbox of screen.getAllByRole("checkbox", { name: /^Confirm / }))
    fireEvent.click(checkbox);
  fireEvent.change(screen.getByLabelText(/^Player ID/), {
    target: { value: "player_id" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Continue" }));
  fireEvent.click(
    screen.getByRole("checkbox", { name: /I reviewed this offer/ }),
  );
  fireEvent.click(
    screen.getByRole("button", { name: "Confirm source in this draft" }),
  );
  await waitFor(() => {
    expect(
      screen.getByRole("button", { name: "Save private supplier offer" }),
    ).toBeEnabled();
  });
  expect(post).not.toHaveBeenCalled();
  fireEvent.click(
    screen.getByRole("button", { name: "Save private supplier offer" }),
  );
  await waitFor(() => {
    expect(post).toHaveBeenCalledOnce();
  });
  expect(post).toHaveBeenCalledWith(
    "/admin/shop/products/product-86/routing",
    expect.objectContaining({
      version: 4,
      pricing: { markup_bps: 1500, override_minor: "" },
      sources: [
        expect.objectContaining({
          connection: "nexus-production",
          import_id: "import-one",
          inputs: [{ field_id: "player_id", provider_field_id: "player_id" }],
        }),
      ],
    }),
    expect.anything(),
  );
  expect(
    screen.queryByRole("button", { name: /^Publish|enable purchases/i }),
  ).not.toBeInTheDocument();
});
it("adopts only a saved exact version into the private draft after explicit confirmation", async () => {
  mount();
  const button = await screen.findByRole("button", {
    name: "Apply to private product draft",
  });
  expect(button).toBeDisabled();
  // #636: on a saved, clean offer Apply is the primary and Save is not.
  expect(button).not.toHaveClass("secondary");
  expect(
    screen.getByRole("button", { name: "Save private supplier offer" }),
  ).toHaveClass("secondary");
  expect(screen.getByText("Saved review")).toBeVisible();
  expect(screen.queryByText("Needs review")).not.toBeInTheDocument();
  fireEvent.click(
    screen.getByRole("checkbox", {
      name: "Apply these reviewed requirements and price to the private draft",
    }),
  );
  fireEvent.click(button);
  await waitFor(() => {
    expect(post).toHaveBeenCalledWith(
      "/admin/shop/products/product-86/routing/adopt",
      { version: 4, binding_id: "product-86" },
      expect.anything(),
    );
  });
});
it("marks changed local source reviews as unsaved and keeps FazerCards buying status visible", async () => {
  const value = routingCatalog();
  const source = value.sources[0];
  if (!source) throw new Error("Missing synthetic source");
  source.reference.connection = "fazercards-production";
  vi.mocked(get).mockResolvedValue(value);
  mount();
  await screen.findByText("Saved review");
  expect(
    screen.getByText(/Purchasing is managed in Supplier catalog/),
  ).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Remove offer" }));
  expect(screen.queryByText("Saved review")).not.toBeInTheDocument();
  expect(
    screen.getByRole("button", { name: "Apply to private product draft" }),
  ).toBeDisabled();
});
it("keeps changed imports out of adoption until their source review is saved again", async () => {
  const value = routingCatalog();
  if (value.sources[0]) value.sources[0].changed = true;
  vi.mocked(get).mockResolvedValue(value);
  mount();
  await screen.findByText("Import changed · review required");
  fireEvent.click(
    screen.getByRole("checkbox", {
      name: "Apply these reviewed requirements and price to the private draft",
    }),
  );
  expect(
    screen.getByRole("button", { name: "Apply to private product draft" }),
  ).toBeDisabled();
  expect(post).not.toHaveBeenCalled();
});
it("keeps the saved identity readable while other edits lock the form", async () => {
  mount(4, true);
  const identity = await screen.findByRole("button", {
    name: "Reviewed product identity",
  });
  expect(identity).toBeEnabled();
  fireEvent.click(identity);
  expect(identity).toHaveAttribute("aria-expanded", "true");
  expect(
    screen.getByRole("region", { name: "Reviewed product identity" }),
  ).toBeVisible();
  // Its fields and the review actions stay locked.
  expect(screen.getByRole("button", { name: "Review source" })).toBeDisabled();
});
