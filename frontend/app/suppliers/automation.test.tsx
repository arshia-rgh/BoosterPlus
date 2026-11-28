import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ShopAutomation } from "./automation";
import type { AutomationRule } from "./automation-model";
import { AuthorizedIdentity } from "../identity/frame";
import { EditorLockContext } from "../admin/editor-lock";
import { post, type Session } from "../identity/api";
import { useResource } from "../orders/resource";
import { fixtureSession } from "../../tests/fixtures/seller-offer/data";
vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  post: vi.fn(),
}));
vi.mock("../orders/resource", () => ({ useResource: vi.fn() }));
const reload = vi.fn(),
  accessLost = vi.fn();
const initial = (): AutomationRule => ({
  game_id: "mlbb",
  game: "Mobile Legends",
  supported: true,
  version: 3,
  enabled: false,
  markup_bps: 1500,
  templates: { diamonds: "diamond-template" },
  template_titles: { diamonds: "86 Diamonds · Global" },
  updated_at: "2026-10-28T12:00:00Z",
  last_run_at: "2026-10-28T12:00:00Z",
  summary: { published: 4, updated: 9, exceptions: 2, nexus_updated: 3 },
  issue: "",
});
let rule = initial();
function mount(compact = false, locked = false) {
  const session = {
    ...fixtureSession,
    portal: "admin",
    mfa_required: false,
    user: { ...fixtureSession.user, role: "owner" },
  } as Session;
  return render(
    <MemoryRouter>
      <AuthorizedIdentity value={{ session, refresh: async () => {} }}>
        <EditorLockContext value={locked}>
          <ShopAutomation accessLost={accessLost} compact={compact} />
        </EditorLockContext>
      </AuthorizedIdentity>
    </MemoryRouter>,
  );
}
beforeEach(() => {
  rule = initial();
  vi.mocked(useResource).mockImplementation(() => ({
    data: { rules: [rule] },
    loading: false,
    error: null,
    reload,
  }));
  vi.mocked(post).mockResolvedValue(rule);
});
afterEach(() => vi.clearAllMocks());
it("keeps the saved rule and catalog figures readable without editing or running automation under the phone lock", () => {
  rule = { ...rule, enabled: true };
  mount(false, true);
  expect(screen.getByText("Automatic updates on")).toBeVisible();
  expect(screen.getByText(/15.00% markup/)).toBeVisible();
  expect(
    screen.getByText("FazerCards published").nextElementSibling,
  ).toHaveTextContent("4");
  expect(screen.getByRole("link", { name: "View products" })).toBeVisible();
  expect(
    screen.getByRole("button", { name: "Refresh automation" }),
  ).toBeEnabled();
  expect(
    screen.queryByRole("button", { name: "Manage automation" }),
  ).toBeNull();
  expect(
    screen.queryByRole("button", { name: "Refresh catalog now" }),
  ).toBeNull();
});
it("shows concise run results without enabling purchasing", () => {
  mount();
  expect(
    screen.getByRole("heading", { name: "Shop automation" }),
  ).toBeVisible();
  expect(screen.getByText("Automation off")).toBeVisible();
  expect(screen.getByText("FazerCards published")).toBeVisible();
  expect(screen.getByText("Needs attention")).toBeVisible();
  expect(screen.getByText("Nexus listings updated")).toBeVisible();
  expect(
    screen.getByText(/Publishes FazerCards products automatically/),
  ).toBeVisible();
  expect(
    screen.getByRole("button", { name: "Refresh catalog now" }),
  ).toBeDisabled();
  expect(post).not.toHaveBeenCalled();
});
it("does not offer unsupported games a misleading enable or run action", () => {
  rule = {
    ...initial(),
    game: "Valorant",
    game_id: "valorant",
    supported: false,
  };
  mount();
  fireEvent.click(screen.getByText("Other games"));
  expect(
    screen.getByText(/Automatic matching is not available for this game yet/),
  ).toBeVisible();
  expect(
    screen.queryByRole("button", { name: "Manage automation" }),
  ).not.toBeInTheDocument();
  expect(
    screen.queryByRole("button", { name: "Refresh catalog now" }),
  ).not.toBeInTheDocument();
  expect(post).not.toHaveBeenCalled();
});
it("omits removed templates instead of sending an invalid empty product ID", async () => {
  mount();
  fireEvent.click(screen.getByRole("button", { name: "Manage automation" }));
  fireEvent.click(
    screen.getByRole("button", { name: "Remove diamonds template" }),
  );
  fireEvent.click(screen.getByRole("button", { name: "Save automation" }));
  await waitFor(() => {
    expect(reload).toHaveBeenCalledOnce();
  });
  expect(vi.mocked(post).mock.lastCall?.[1]).toEqual({
    version: 3,
    enabled: false,
    markup_bps: 1500,
    templates: {},
  });
});
it("saves exact markup and selected published templates after deliberate enabling", async () => {
  mount();
  fireEvent.click(screen.getByRole("button", { name: "Manage automation" }));
  expect(
    screen.getByRole("link", { name: "86 Diamonds · Global" }),
  ).toHaveAttribute("href", "/admin/shop/diamond-template");
  fireEvent.click(
    screen.getByLabelText(
      "Automatically publish matching products and update their prices",
    ),
  );
  fireEvent.change(screen.getByLabelText("Default markup (%)"), {
    target: { value: "17.50" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Save automation" }));
  await waitFor(() => {
    expect(reload).toHaveBeenCalledOnce();
  });
  expect(post).toHaveBeenCalledWith(
    "/admin/shop/automation/mlbb",
    {
      version: 3,
      enabled: true,
      markup_bps: 1750,
      templates: { diamonds: "diamond-template" },
    },
    expect.anything(),
    "admin",
    expect.any(Function),
  );
  expect(
    vi.mocked(post).mock.calls.some(([path]) => path.endsWith("/purchasing")),
  ).toBe(false);
});
it("keeps invalid markup and missing artwork templates visible with corrective focus", async () => {
  rule.templates = {};
  mount();
  fireEvent.click(screen.getByRole("button", { name: "Manage automation" }));
  fireEvent.click(
    screen.getByLabelText(
      "Automatically publish matching products and update their prices",
    ),
  );
  fireEvent.change(screen.getByLabelText("Default markup (%)"), {
    target: { value: "abc" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Save automation" }));
  await waitFor(() =>
    expect(screen.getByLabelText("Default markup (%)")).toHaveFocus(),
  );
  fireEvent.change(screen.getByLabelText("Default markup (%)"), {
    target: { value: "15" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Save automation" }));
  await screen.findAllByText(
    "Choose at least one published product template before enabling automation.",
  );
  expect(post).not.toHaveBeenCalled();
});
it("queues one refresh without repeating publication or purchasing requests", async () => {
  rule.enabled = true;
  let finish: (value: { queued: true }) => void = () => {};
  vi.mocked(post).mockImplementation(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  mount();
  const button = screen.getByRole("button", { name: "Refresh catalog now" });
  fireEvent.click(button);
  fireEvent.click(button);
  expect(post).toHaveBeenCalledOnce();
  expect(post).toHaveBeenCalledWith(
    "/admin/shop/automation/mlbb/run",
    { version: 3 },
    expect.anything(),
    "admin",
    expect.any(Function),
  );
  await act(async () => {
    finish({ queued: true });
    await Promise.resolve();
  });
  expect(screen.getByText(/Catalog refresh requested/)).toBeVisible();
});

it("keeps the automation disclosure open and restores its management control after cancel or save", async () => {
  rule = { ...initial(), summary: { published: 0, updated: 0, exceptions: 0 } };
  mount(true);
  const summary = screen.getByRole("button", { name: /Shop automation/ });
  fireEvent.click(summary);
  fireEvent.click(screen.getByRole("button", { name: "Manage automation" }));
  fireEvent.change(screen.getByLabelText("Default markup (%)"), {
    target: { value: "18.50" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
  expect(summary).toHaveAttribute("aria-expanded", "true");
  expect(
    screen.getByRole("button", { name: "Manage automation" }),
  ).toHaveFocus();
  expect(
    screen.queryByText(/Automation settings saved/),
  ).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Manage automation" }));
  fireEvent.click(screen.getByRole("button", { name: "Save automation" }));
  await waitFor(() => {
    expect(screen.getByText(/Automation settings saved/)).toBeVisible();
  });
  expect(summary).toHaveAttribute("aria-expanded", "true");
  expect(
    screen.getByRole("button", { name: "Manage automation" }),
  ).toHaveFocus();
});
