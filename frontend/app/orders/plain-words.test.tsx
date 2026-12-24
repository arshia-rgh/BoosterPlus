import { render, screen, waitFor, within } from "@testing-library/react";
import {
  createMemoryRouter,
  MemoryRouter,
  Route,
  RouterProvider,
  Routes,
} from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { emptyConfiguration } from "../catalog/model";
import { get, type Session } from "../identity/api";
import { detailSchema, type Detail } from "./model";
import AdminOrderWorkspace from "./admin-workspace";
import CustomerWorkspace from "./customer-workspace";
import { BoosterOrder } from "../fulfillment/booster-workspace";
import type { Work } from "../fulfillment/model";
import ts from "typescript";

vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  get: vi.fn(),
}));
// These belong to the chat agent's scope and have their own wording checks.
vi.mock("../support/order-messages", () => ({ default: () => null }));
vi.mock("../support/thread", () => ({ default: () => null }));
vi.mock("../payments/checkout", () => ({ default: () => null }));
vi.mock("../payments/cases", () => ({ default: () => null }));
vi.mock("../reviews/order-card", () => ({ default: () => null }));
afterEach(() => vi.resetAllMocks());

const forbidden = /fulfil+ment|handoff|coordination|readiness/i;

function visibleText(root: HTMLElement) {
  const named = [...root.querySelectorAll("[aria-label], legend, summary")].map(
    (element) => element.getAttribute("aria-label") ?? element.textContent,
  );
  return [root.textContent, ...named].join("\n");
}

const price = {
  quote_id: "quote",
  revision: 1,
  currency: "USD",
  subtotal_minor: "2000",
  amount_minor: "2000",
  lines: [],
  scope: "Reviewed scope",
  reason: "Reviewed",
  delivery_min_hours: 1,
  delivery_max_hours: 24,
  expires_at: "2099-01-01T00:00:00Z",
  terms_version: "terms-v1",
};
const detail = (state: Detail["order"]["state"]): Detail =>
  detailSchema.parse({
    order: {
      id: "order",
      version: 2,
      kind: "custom",
      state,
      slug: "mlbb",
      service: "boost",
      package: "",
      variant: "",
      game_name: "MLBB",
      created_at: "2026-11-06T00:00:00Z",
      updated_at: "2026-11-06T00:00:00Z",
    },
    offer: {
      id: "release",
      game_id: "game",
      slug: "mlbb",
      version: 1,
      paused: false,
      created_at: "2026-11-06T00:00:00Z",
      configuration: emptyConfiguration("MLBB"),
    },
    answers: {},
    coupon_code: "",
    estimate: {
      release_id: "release",
      version: 1,
      evaluator: "manual-review-v1",
      expires_at: "2099-01-01T00:00:00Z",
      outcome: "manual_review",
      currency: "",
      amount_minor: "0",
      answers: {},
      lines: [],
      issues: [],
    },
    contract: { id: "contract", payment_state: "settled", data: price },
  });
const work: Work = {
  coordination_id: "",
  coordination_shared: false,
  order_id: "order",
  order_version: 2,
  access_version: 1,
  version: 1,
  game: "MLBB",
  service: "Rank boost",
  state: "on_hold",
  mode: "account",
  secret_hours: 1,
  alias: "Alex",
  progress: 10,
  completion_pending: false,
  note: "Paused for a moment.",
  estimated_start: null,
  estimated_finish: null,
  forecast_review: false,
  shared: [],
  updated_at: "2026-11-06T00:00:00Z",
  next: { code: "await_access_form" },
  last_change: {
    action: "hold",
    from_state: "in_progress",
    to_state: "on_hold",
    note: "Paused for a moment.",
    by_kind: "support",
    by_label: "PLAYORA support",
    at: "2026-11-06T00:00:00Z",
  },
};
const readiness = {
  ready: false,
  requirement: "game_access",
  checked_at: "2026-11-06T00:00:00Z",
  blockers: [
    { requirement: "details", fields: ["Zone ID"] },
    { requirement: "game_access", state: "no_form" },
  ],
};
const session = {
  portal: "customer",
  terms_version: "terms-v1",
} as Session;
function serve(
  paid: Detail,
  caseRead = () =>
    Promise.resolve<{ cases: { state: string }[] }>({ cases: [] }),
  currentWork = work,
) {
  vi.mocked(get).mockImplementation((path) => {
    if (path.endsWith("/cases")) return caseRead();
    if (path.includes("/readiness")) return Promise.resolve(readiness);
    if (path.includes("/events"))
      return Promise.resolve({
        events: [
          {
            id: "one",
            version: 1,
            action: "handoff_updated",
            message: "Details updated: Zone ID.",
            actor_role: "customer",
            actor_kind: "customer",
            actor_label: "Customer",
            created_at: "2026-11-06T00:00:00Z",
          },
        ],
      });
    if (path.includes("/quotes")) return Promise.resolve({ quotes: [] });
    if (path.includes("/fulfillment/staff"))
      return Promise.resolve({ staff: [] });
    if (path.includes("/slots"))
      return Promise.resolve({ items: [], next: "" });
    if (path.includes("/fulfillment/")) return Promise.resolve(currentWork);
    return Promise.resolve(paid);
  });
}

describe.each(["overview", "progress", "fulfillment", "history", "payment"])(
  "the %s section",
  (section) => {
    it("uses plain words for the customer", async () => {
      serve(detail("on_hold"));
      const view = render(
        <MemoryRouter initialEntries={[`/orders/order?section=${section}`]}>
          <CustomerWorkspace
            detail={detail("on_hold")}
            session={session}
            refreshing={false}
            reload={vi.fn()}
          />
        </MemoryRouter>,
      );
      await screen.findByRole("region", { name: "Order status" });
      // Card #566: the status note under the steps says it.
      await waitFor(() => {
        expect(
          within(
            screen.getByRole("region", { name: "Order status" }),
          ).getByText(/sign-in/),
        ).toBeVisible();
      });
      expect(visibleText(view.container)).not.toMatch(forbidden);
    });
    it("uses plain words for the admin", async () => {
      serve(detail("on_hold"));
      const router = createMemoryRouter(
        [{ path: "/admin/orders/:id", element: <AdminOrderWorkspace /> }],
        { initialEntries: [`/admin/orders/order?section=${section}`] },
      );
      const view = render(<RouterProvider router={router} />);
      await screen.findByRole("region", { name: "Order status" });
      await screen.findByRole("heading", {
        level: 2,
        name: "The booster needs game sign-in.",
      });
      expect(visibleText(view.container)).not.toMatch(forbidden);
      expect(screen.getByRole("link", { name: "Work" })).toBeVisible();
    });
    it("uses plain words for the booster", async () => {
      serve(detail("on_hold"));
      const view = render(
        <MemoryRouter
          initialEntries={[`/booster/orders/order?section=${section}`]}
        >
          <Routes>
            <Route path="/booster/orders/:id" element={<BoosterOrder />} />
          </Routes>
        </MemoryRouter>,
      );
      // Card #567: the Pro order's status note, not the shared banner.
      await screen.findAllByText(/Can't resume yet: waiting for the customer/);
      expect(visibleText(view.container)).not.toMatch(forbidden);
    });
  },
);

/** Catches wording in branches a render can't reach. Paths and names are fine. */
describe("source text", () => {
  const sources = import.meta.glob<string>(
    ["../{orders,fulfillment,earnings}/*.{ts,tsx}", "!../**/*.test.{ts,tsx}"],
    { query: "?raw", import: "default", eager: true },
  );
  // Technical identifiers in the same strings as these words are not visible text.
  const technical =
    /^(\/|\.\.?\/)|[/_]|^[a-z0-9 ]*-[a-z0-9 -]*$|^fulfillment$|^coordination$|^[a-z][a-zA-Z0-9]*:[a-z][a-zA-Z0-9.]*$/;
  it.each(Object.entries(sources))("%s", (file, source) => {
    const strings: string[] = [];
    const parsed = ts.createSourceFile(
      file,
      source,
      ts.ScriptTarget.Latest,
      true,
      file.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
    );
    function visit(node: ts.Node) {
      if (
        ts.isStringLiteral(node) ||
        ts.isNoSubstitutionTemplateLiteral(node)
      ) {
        const parent = node.parent;
        const translationKey =
          ts.isCallExpression(parent) &&
          parent.arguments[0] === node &&
          /^(?:t|\w+T)$/.test(parent.expression.getText(parsed));
        if (!translationKey) strings.push(node.text);
      } else if (ts.isJsxText(node)) strings.push(node.text);
      else if (ts.isTemplateExpression(node))
        strings.push(
          node.head.text,
          ...node.templateSpans.map((span) => span.literal.text),
        );
      ts.forEachChild(node, visit);
    }
    visit(parsed);
    const offending = strings.filter(
      (text) => forbidden.test(text) && !technical.test(text.trim()),
    );
    expect(offending).toEqual([]);
  });
  const catalogs = import.meta.glob<{ default: unknown }>(
    "../i18n/locales/en/{orders,fulfillment,earnings}.json",
    { eager: true },
  );
  const messages = (value: unknown): string[] =>
    typeof value === "string"
      ? [value]
      : value && typeof value === "object"
        ? Object.values(value).flatMap(messages)
        : [];
  it.each(Object.entries(catalogs))(
    "keeps English catalog copy plain: %s",
    (_, catalog) => {
      expect(
        messages(catalog.default).filter((text) => forbidden.test(text)),
      ).toEqual([]);
    },
  );
});

it.each(["payment", "progress"])(
  "uses the current case read before offering game sign-in on %s",
  async (section) => {
    const order = detail("on_hold");
    const eligible: Work = { ...work, next: { code: "complete_access_form" } };
    type Cases = { cases: { state: string }[] };
    let finish!: (value: Cases) => void;
    let fail!: (error: Error) => void;
    serve(
      order,
      () =>
        new Promise<Cases>((resolve, reject) => {
          finish = resolve;
          fail = reject;
        }),
      eligible,
    );
    function workspace(version: number) {
      return (
        <MemoryRouter initialEntries={[`/orders/order/${section}`]}>
          <CustomerWorkspace
            detail={{ ...order, order: { ...order.order, version } }}
            session={session}
            refreshing={false}
            reload={vi.fn()}
          />
        </MemoryRouter>
      );
    }
    const view = render(workspace(1));
    await waitFor(() => {
      expect(get).toHaveBeenCalledWith(
        "/orders/order/cases",
        expect.anything(),
        "customer",
      );
    });
    expect(screen.getByText("Loading order…")).toBeVisible();
    expect(screen.queryByRole("link", { name: "Open form" })).toBeNull();
    finish({ cases: [] });
    expect(
      await screen.findByRole("link", { name: "Open form" }),
    ).toBeVisible();

    view.rerender(workspace(2));
    expect(screen.queryByRole("link", { name: "Open form" })).toBeNull();
    fail(new Error("temporarily unavailable"));
    expect(
      await screen.findByText(/help request status couldn.t load/i),
    ).toBeVisible();
    expect(screen.queryByText(/share your game sign-in/i)).toBeNull();

    view.rerender(workspace(3));
    finish({ cases: [{ state: "open" }] });
    expect(
      await screen.findByRole("link", { name: "Open Help" }),
    ).toBeVisible();

    view.rerender(workspace(4));
    finish({ cases: [{ state: "closed" }] });
    expect(
      await screen.findByRole("link", { name: "Open form" }),
    ).toBeVisible();
  },
);
