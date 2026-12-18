import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { AuthorizedIdentity } from "../identity/frame";
import { APIError, post, type Session } from "../identity/api";
import { PurchasingControl } from "./purchasing";
import { type Connection } from "./model";
import { supplierConnection } from "../../tests/fixtures/suppliers/data";
import { fixtureSession } from "../../tests/fixtures/seller-offer/data";
vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  post: vi.fn(),
}));
afterEach(() => vi.clearAllMocks());
function mount(overrides: Partial<Connection> = {}, role = "owner") {
  const connection = {
    ...supplierConnection("nexus-production"),
    configured: true,
    ...overrides,
  };
  const changed = vi.fn();
  const session = {
    ...fixtureSession,
    user: { ...fixtureSession.user, role },
  } as Session;
  render(
    <AuthorizedIdentity value={{ session, refresh: async () => {} }}>
      <PurchasingControl connection={connection} changed={changed} />
    </AuthorizedIdentity>,
  );
  return { connection, changed };
}
it("keeps FazerCards trial catalog read-only without Nexus funding instructions", () => {
  mount({ id: "fazercards-production" });
  expect(screen.getByText("Live purchasing disabled")).toBeVisible();
  expect(
    screen.getByText(/Trial access uses the live environment/),
  ).toBeVisible();
  expect(
    screen.queryByRole("button", { name: /Enable/ }),
  ).not.toBeInTheDocument();
  expect(screen.queryByText(/Fund Nexus/)).not.toBeInTheDocument();
  expect(post).not.toHaveBeenCalled();
});
it("lets the owner enable live purchases with an explicit funding notice and exact revision", async () => {
  vi.mocked(post).mockResolvedValue({});
  const { changed } = mount();
  expect(screen.getByText("New live purchases paused")).toBeVisible();
  expect(
    screen.getByText(/Live purchases spend your Nexus balance/),
  ).toBeVisible();
  fireEvent.click(
    screen.getByRole("button", { name: "Enable live purchases" }),
  );
  await waitFor(() => {
    expect(changed).toHaveBeenCalledOnce();
  });
  expect(post).toHaveBeenCalledWith(
    "/admin/shop/suppliers/nexus-production/purchasing",
    { version: 1, enabled: true },
    expect.anything(),
    "admin",
    expect.any(Function),
  );
});
it("offers FazerCards activation only when the deployment permits qualified top-ups", async () => {
  vi.mocked(post).mockResolvedValue({});
  const { changed } = mount({
    id: "fazercards-production",
    purchase_allowed: true,
  });
  expect(screen.getByText(/Player-ID top-ups only/)).toBeVisible();
  expect(
    screen.getByText(/Digital codes are not enabled for purchase/),
  ).toBeVisible();
  fireEvent.click(
    screen.getByRole("button", { name: "Enable live purchases" }),
  );
  await waitFor(() => {
    expect(changed).toHaveBeenCalledOnce();
  });
  expect(post).toHaveBeenCalledWith(
    "/admin/shop/suppliers/fazercards-production/purchasing",
    { version: 1, enabled: true },
    expect.anything(),
    "admin",
    expect.any(Function),
  );
});
it("blocks activation when runtime permission is false but keeps stopping live purchases available", () => {
  mount({ id: "nexus-production", purchase_allowed: false });
  expect(
    screen.getByRole("button", { name: "Enable live purchases" }),
  ).toBeDisabled();
  expect(post).not.toHaveBeenCalled();
});
it("keeps FazerCards pause available after runtime permission is removed", async () => {
  vi.mocked(post).mockResolvedValue({});
  const { changed } = mount({
    id: "fazercards-production",
    purchase_allowed: false,
    purchases_enabled: true,
  });
  // Secondary: Import private catalog is the page's one primary.
  expect(
    screen.getByRole("button", { name: "Pause new live purchases" }),
  ).toHaveAttribute("data-variant", "secondary");
  fireEvent.click(
    screen.getByRole("button", { name: "Pause new live purchases" }),
  );
  await waitFor(() => {
    expect(changed).toHaveBeenCalledOnce();
  });
  expect(post).toHaveBeenCalledWith(
    "/admin/shop/suppliers/fazercards-production/purchasing",
    { version: 1, enabled: false },
    expect.anything(),
    "admin",
    expect.any(Function),
  );
});
it("keeps pause available if the credentials or catalog later become unavailable", async () => {
  vi.mocked(post).mockResolvedValue({});
  const { changed } = mount({
    purchases_enabled: true,
    configured: false,
    current_import: "",
  });
  const button = screen.getByRole("button", {
    name: "Pause new live purchases",
  });
  expect(button).toBeEnabled();
  fireEvent.click(button);
  await waitFor(() => {
    expect(changed).toHaveBeenCalledOnce();
  });
  expect(post).toHaveBeenCalledWith(
    expect.any(String),
    { version: 1, enabled: false },
    expect.anything(),
    "admin",
    expect.any(Function),
  );
});
it.each([{ configured: false }, { current_import: "" }])(
  "requires setup before enabling: %j",
  (overrides) => {
    mount(overrides);
    expect(
      screen.getByRole("button", { name: "Enable live purchases" }),
    ).toBeDisabled();
  },
);
it("keeps administrators read-only and labels Sandbox separately", () => {
  mount(
    { id: "nexus-sandbox", testing: true, purchases_enabled: true },
    "administrator",
  );
  expect(screen.getByText("Sandbox purchasing enabled")).toBeVisible();
  expect(screen.queryByRole("button")).not.toBeInTheDocument();
  expect(post).not.toHaveBeenCalled();
});
it("does not present deferred providers as available purchase controls", () => {
  mount({ id: "vendoria-production" });
  expect(screen.queryByRole("button")).not.toBeInTheDocument();
});
it("keeps the saved state on denial and prevents duplicate submissions", async () => {
  let reject: (error: unknown) => void = () => {};
  vi.mocked(post).mockReturnValue(
    new Promise((_, no) => {
      reject = no;
    }),
  );
  const { changed } = mount();
  const button = screen.getByRole("button", { name: "Enable live purchases" });
  fireEvent.click(button);
  fireEvent.click(button);
  expect(post).toHaveBeenCalledOnce();
  await act(async () => {
    reject(
      new APIError("Supplier purchasing is paused by server configuration."),
    );
    await Promise.resolve();
  });
  expect(changed).not.toHaveBeenCalled();
  expect(screen.getByText("New live purchases paused")).toBeVisible();
  expect(button).toBeEnabled();
});
