// Synthetic DISCOUNT178 staff review. Every API call stays in this in-memory fixture.
// ?lang=ar (any supported locale) translates (#1050).
// Same stylesheet order as the app roots: tokens.css declares the cascade
// layer order, so it loads before any component stylesheet.
import "../../../app/ui/tokens.css";
import "../../../app/ui/base.css";
import "../../../app/ui/controls.css";
// Every app root loads the site chrome, which holds the global icon sizes.
import "../../../app/ui/site-chrome.css";
import { createRoot } from "react-dom/client";
import { createBrowserRouter, Outlet, RouterProvider } from "react-router";
import AdminShell from "../../../app/admin/shell";
import { PageHeader } from "../../../app/ui/page-header";
import { AuthorizedIdentity } from "../../../app/identity/frame";
import type { Session } from "../../../app/identity/api";
import {
  DiscountsList,
  NewDiscountLink,
} from "../../../app/discounts/admin-list";
import type { ReactNode } from "react";
import { DiscountRecord, NewDiscount } from "../../../app/discounts/record";
import { SellerRequestReview } from "../../../app/discounts/seller-requests";
import { DiscountRow } from "../../../app/discounts/discount-row";
import { RecordDraftBoundary } from "../../../app/ui/record-drafts";
import type {
  Definition,
  Discount,
  Revision,
  SellerDiscount,
} from "../../../app/discounts/admin-model";
import { I18nProvider } from "../../../app/i18n/provider";
import { loadResources } from "../../../app/i18n/runtime";
import {
  SUPPORTED_LOCALES,
  localeDirection,
  type Locale,
} from "../../../app/i18n/locale";
import "../../../app/styles.css";
import "../../../app/ui/design-system.css";
import "../../../app/ui/champagne.css";
import "../../../app/ui/workspace.css";
import "../../../app/admin/admin.css";

const params = new URLSearchParams(location.search);
const requested = params.get("lang") ?? "en";
const locale = (
  SUPPORTED_LOCALES.includes(requested as Locale) ? requested : "en"
) as Locale;
document.documentElement.lang = locale;
document.documentElement.dir = localeDirection(locale);
const scenario = params.get("case") ?? "";
let listReads = 0;
let previewReads = 0;
const role = params.get("role") === "owner" ? "owner" : "administrator";
const session = {
  portal: "admin",
  user: {
    id: "synthetic-staff",
    portal: "admin",
    email: "staff@example.invalid",
    display_name: "Sara",
    role,
    staff_alias: "Sara",
    suspended: false,
    mfa_enabled: true,
    notify_updates: false,
  },
  csrf_token: "x".repeat(64),
  google_enabled: false,
  google_linked: false,
  mfa_required: false,
  capabilities: ["admin"],
  terms_version: "fixture",
  terms_url: "/terms",
} as Session;
document.body.dataset.portal = "admin";

const game = "11111111-1111-4111-8111-111111111111";
const uuid = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const day = 86_400_000;
const at = (days: number) =>
  new Date(Math.floor(Date.now() / 1000) * 1000 + days * day).toISOString();
const products = [
  ["Weekly Diamond Pass", "200", ""],
  ["Starlight Membership", "1000", "supplier_cost"],
  ["Twilight Pass bundle", "4500", ""],
  ["Diamonds · Türkiye", "1250", ""],
] as const;
const shopTargets = products.map(([title, amount], index) => ({
  target: { kind: "shop_product" as const, id: uuid(100 + index) },
  ref: uuid(100 + index),
  title:
    scenario === "long"
      ? `${title} · Limited regional collection with additional rewards`
      : title,
  game_id: game,
  game_name: "Mobile Legends",
  currency: "USD",
  amount_minor: amount,
  disabled: false,
}));
const accountTargets = [
  { title: "Mythical Glory · 132 heroes", disabled: false },
  { title: "Mythic · 110 heroes", disabled: true },
].map((item, index) => ({
  target: { kind: "account_listing" as const, id: uuid(200 + index) },
  ref: uuid(200 + index),
  title: item.title,
  game_id: game,
  game_name: "Mobile Legends",
  currency: "USD",
  amount_minor: "21000",
  disabled: item.disabled,
  ...(item.disabled ? { reason: "seller_owned" } : {}),
}));

type Stored = Omit<Discount, "phase">;
let created = 0;
const revisions = new Map<string, Revision[]>();
const rules: Stored[] = [
  {
    id: uuid(1),
    version: 3,
    status: "active",
    definition: {
      name: "Autumn boost sale",
      percent: 15,
      scope: "category",
      category: "boost",
      games: [],
      items: [],
      exclusions: [],
      starts_at: at(-3),
      ends_at: at(8),
      show_end_date: true,
    },
    created_at: at(-4),
    updated_at: at(-1),
    updated_by: "synthetic-staff",
    updated_by_name: "Sara",
  },
  {
    id: uuid(2),
    version: 1,
    status: "draft",
    definition: {
      name: "Account week",
      percent: 20,
      scope: "category",
      category: "accounts",
      games: [],
      items: [],
      exclusions: [],
      starts_at: at(1),
      show_end_date: false,
    },
    created_at: at(-1),
    updated_at: at(-1),
    updated_by: "synthetic-staff",
    updated_by_name: "Sara",
  },
];
function phase(rule: Stored): Discount["phase"] {
  const now = Date.now();
  if (new Date(rule.definition.starts_at).getTime() > now) return "scheduled";
  if (
    rule.definition.ends_at &&
    new Date(rule.definition.ends_at).getTime() <= now
  )
    return "expired";
  return "live";
}
const view = (rule: Stored): Discount => ({ ...rule, phase: phase(rule) });
function record(rule: Stored, action: string) {
  const list = revisions.get(rule.id) ?? [];
  revisions.set(rule.id, [
    {
      version: rule.version,
      status: rule.status,
      action,
      definition: rule.definition,
      actor_id: "synthetic-staff",
      actor_name: "Sara",
      created_at: new Date().toISOString(),
    },
    ...list,
  ]);
}
for (const rule of rules) record(rule, "created");

const hash = (definition: Definition, id = "", version = 0) =>
  `h:${id}:${String(version)}:${JSON.stringify({ ...definition, name: definition.name.trim() })}`;
function previewOf(definition: Definition, id = "", version = 0) {
  const accounts = definition.category === "accounts";
  const targets =
    definition.scope === "items"
      ? [...shopTargets, ...accountTargets].filter((item) =>
          (definition.items ?? []).some(
            (target) => target.id === item.target.id,
          ),
        )
      : accounts
        ? accountTargets
        : shopTargets;
  const items = targets.map((item, index) => {
    if (item.disabled)
      return { ...item, percent_off: 0, outcome: "excluded" as const };
    const base = BigInt(item.amount_minor);
    if (scenario === "tiny")
      return {
        ...item,
        with_minor: String(base - 1n),
        percent_off: 0,
        outcome: "limited" as const,
        floor_reason: "supplier_cost" as const,
        floor_minor: String(base - 1n),
      };
    if (scenario === "below-floor")
      return {
        ...item,
        title: "Bought-first account needing price review",
        amount_minor: "525",
        with_minor: "525",
        percent_off: 0,
        outcome: "limited" as const,
        floor_reason: "purchase_cost" as const,
        floor_minor: "1057",
      };
    if (scenario === "no-effect")
      return {
        ...item,
        with_minor: item.amount_minor,
        percent_off: 0,
        outcome: "limited" as const,
        floor_reason: "supplier_cost" as const,
        floor_minor: item.amount_minor,
      };
    const off = (base * BigInt(definition.percent)) / 100n;
    if (products[index]?.[2] === "supplier_cost")
      return {
        ...item,
        with_minor: String(base - base / 16n),
        percent_off: 6,
        outcome: "limited" as const,
        floor_reason: "supplier_cost" as const,
        floor_minor: String(base - base / 16n),
      };
    if (index === 2 && !accounts)
      return {
        ...item,
        with_minor: String(base - (base * 25n) / 100n),
        percent_off: 25,
        outcome: "better" as const,
        better_id: uuid(9),
        better_name: "Weekend shop",
        better_percent_off: 25,
      };
    return {
      ...item,
      with_minor: String(base - off),
      percent_off: definition.percent,
      outcome: "discounted" as const,
    };
  });
  const byOutcome: Record<string, number> = {};
  for (const item of items)
    byOutcome[item.outcome] = (byOutcome[item.outcome] ?? 0) + 1;
  return {
    preview_hash: hash(definition, id, version),
    counts: {
      boost: 0,
      shop: items.length,
      accounts: 0,
      by_outcome: byOutcome,
    },
    overlaps: accounts
      ? []
      : [
          {
            discount_id: uuid(9),
            name: "Weekend shop",
            percent: 25,
            phase: "live",
            items: 1,
          },
        ],
    items,
    next: "",
    truncated: false,
  };
}

const figures = (buyer: number, base: number, net: number) => ({
  buyer_total_minor: String(buyer),
  base_minor: String(base),
  buyer_fee_minor: String(buyer - base),
  seller_fee_minor: String(base - net),
  net_minor: String(net),
  net_amount: (net / 100).toFixed(6),
  commission_minor: String(buyer - net),
});
const requests: SellerDiscount[] = [
  {
    id: uuid(300),
    version: 1,
    listing_id: uuid(201),
    title: "Mythical Glory · 132 heroes",
    game: "MLBB",
    state: "pending",
    view: "pending",
    percent: 10,
    expires_at: new Date(Date.now() + 51 * 3_600_000).toISOString(),
    reservation_state: "none",
    consented_at: at(-1),
    created_at: at(-1),
    figures: {
      percent: 10,
      percent_off: 10,
      now: figures(21000, 20000, 18000),
      if_approved: figures(18900, 18000, 16200),
      currency: "usdtbsc",
      network: "BNB Smart Chain",
      asset_label: "USDT on BNB Smart Chain (BEP20)",
      current: figures(21000, 20000, 18000),
      consent_text:
        "I agree to sell this account for USD 180.00 (buyers pay USD 189.00) and receive USD 162.00 (162.000000 USDT on BNB Smart Chain (BEP20)) after commission if PLAYORA approves.",
      preview_hash: "seller",
    },
  },
  {
    id: uuid(301),
    version: 1,
    listing_id: uuid(202),
    title: "Legend V · 64 heroes",
    game: "MLBB",
    state: "pending",
    view: "pending",
    percent: 20,
    expires_at: new Date(Date.now() + 20 * 3_600_000).toISOString(),
    reservation_state: "none",
    consented_at: at(-2),
    created_at: at(-2),
    figures: {
      percent: 20,
      percent_off: 20,
      now: figures(8400, 8000, 7200),
      if_approved: figures(6720, 6400, 5760),
      currency: "usdtbsc",
      network: "BNB Smart Chain",
      asset_label: "USDT on BNB Smart Chain (BEP20)",
      current: figures(8400, 8000, 7200),
      consent_text:
        "I agree to sell this account for USD 64.00 (buyers pay USD 67.20) and receive USD 57.60 (57.600000 USDT on BNB Smart Chain (BEP20)) after commission if PLAYORA approves.",
      preview_hash: "seller",
    },
  },
];
if (scenario === "held" && requests[0])
  Object.assign(requests[0], {
    view: "on_hold",
    reservation_state: "reserved",
  });
if (scenario === "replacement" && requests[0])
  requests[0].figures.current = figures(19950, 19000, 17100);

const rowEffects = new Map<string, unknown>([
  [
    "package",
    {
      target: shopTargets[2],
      price: {
        currency: "USD",
        amount_minor: "3825",
        original_minor: "4500",
        discount: { percent_off: 15, amount_off_minor: "675", token: "t" },
      },
      discount: view(rules[0] as Stored),
      configured_percent: 15,
    },
  ],
  [
    "shop_product",
    {
      target: shopTargets[0],
      price: {
        currency: "USD",
        amount_minor: "188",
        original_minor: "200",
        discount: { percent_off: 6, amount_off_minor: "12", token: "t" },
      },
      discount: view({
        ...(rules[0] as Stored),
        definition: { ...(rules[0] as Stored).definition, name: "Shop week" },
      }),
      floor_reason: "supplier_cost",
      configured_percent: 15,
    },
  ],
  [
    "account_listing",
    {
      target: accountTargets[0],
      price: { currency: "USD", amount_minor: "21000" },
    },
  ],
]);

const originalFetch = window.fetch.bind(window);
window.fetch = async (input, init) => {
  const url = new URL(
    typeof input === "string"
      ? input
      : input instanceof URL
        ? input.href
        : input.url,
    location.href,
  );
  if (!url.pathname.startsWith("/api/v1/")) return originalFetch(input, init);
  const method = init?.method ?? "GET";
  const send = (value: unknown, status = 200) =>
    new Response(JSON.stringify(value), {
      status,
      headers: { "Content-Type": "application/json" },
    });
  await new Promise((resolve) => setTimeout(resolve, 120));
  const path = url.pathname.slice("/api/v1".length);
  const query = url.searchParams;
  if (path.endsWith("/session")) return send(session);
  if (path === "/admin/catalog/games")
    return send({ games: [{ id: game, name: "Mobile Legends" }], next: "" });
  if (path === "/admin/discounts/targets")
    return send({
      items: (query.get("kind") === "account_listing"
        ? accountTargets
        : shopTargets
      ).filter((item) =>
        item.title
          .toLowerCase()
          .includes((query.get("search") ?? "").toLowerCase()),
      ),
      next: "",
    });
  if (path === "/admin/discounts/effective") {
    const value = rowEffects.get(query.get("kind") ?? "");
    return value ? send(value) : send({ code: "discount_not_found" }, 404);
  }
  if (path === "/admin/seller-discounts" && method === "GET")
    return send({
      items: requests.filter((item) => item.state === "pending"),
      pending_count: requests.filter((item) => item.state === "pending").length,
      next: "",
    });
  const body = JSON.parse(
    typeof init?.body === "string" ? init.body : "{}",
  ) as {
    definition?: Definition;
    discount_id?: string;
    version?: number;
    preview_hash?: string;
    activate?: boolean;
    note?: string;
  };
  const seller =
    /^\/admin\/seller-discounts\/([^/]+)(?:\/(approve|reject))?$/.exec(path);
  if (seller) {
    const item = requests.find((value) => value.id === seller[1]);
    if (!item) return send({ code: "not_found" }, 404);
    if (!seller[2]) return send(item);
    if (body.version !== item.version || item.state !== "pending")
      return send({ code: "resale_conflict" }, 409);
    item.version++;
    item.decided_at = new Date().toISOString();
    if (seller[2] === "approve")
      Object.assign(item, { state: "approved", view: "live" });
    else
      Object.assign(item, {
        state: "rejected",
        view: "rejected",
        decision_note: (body.note ?? "").trim(),
      });
    return send(item);
  }
  if (path === "/admin/discounts" && method === "GET") {
    if (scenario === "list-error" && listReads++ === 0)
      return send(
        { code: "temporarily_unavailable", message: "Please retry." },
        503,
      );
    const tab = query.get("tab") ?? "active";
    const items = rules
      .map(view)
      .filter((rule) =>
        tab === "active"
          ? rule.status === "active" && rule.phase === "live"
          : tab === "scheduled"
            ? rule.status === "active" && rule.phase === "scheduled"
            : tab === "ended"
              ? rule.status === "ended" ||
                (rule.status === "active" && rule.phase === "expired")
              : rule.status === tab,
      );
    return send({
      items,
      next: "",
      seller_requests: requests.filter((item) => item.state === "pending")
        .length,
    });
  }
  if (path === "/admin/discounts/preview" && body.definition) {
    if (scenario === "preview-error" && previewReads++ === 0)
      return send(
        {
          code: "temporarily_unavailable",
          message: "Price preview is unavailable.",
        },
        503,
      );
    const current = rules.find((rule) => rule.id === body.discount_id);
    if (current && current.version !== body.version)
      return send({ code: "discount_conflict" }, 409);
    return send(previewOf(body.definition, body.discount_id, body.version));
  }
  if (path === "/admin/discounts" && method === "POST" && body.definition) {
    if (body.definition.percent > (role === "owner" ? 90 : 50))
      return send(
        {
          code: "discount_invalid",
          issues: [
            {
              path: "percent",
              message: "Discounts above 50% need the owner. Enter 50 or less.",
            },
          ],
        },
        422,
      );
    if (body.activate && body.preview_hash !== hash(body.definition))
      return send({ code: "discount_conflict" }, 409);
    created++;
    const rule: Stored = {
      id: uuid(50 + created),
      version: 1,
      status: body.activate ? "active" : "draft",
      definition: body.definition,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      updated_by: "synthetic-staff",
      updated_by_name: "Sara",
    };
    rules.unshift(rule);
    record(rule, body.activate ? "activated" : "created");
    return send(view(rule));
  }
  const match =
    /^\/admin\/discounts\/([^/]+)(?:\/(history|save|activate|pause|resume|end|archive))?$/.exec(
      path,
    );
  if (match) {
    const rule = rules.find((value) => value.id === match[1]);
    if (!rule) return send({ code: "discount_not_found" }, 404);
    const action = match[2];
    if (!action) return send(view(rule));
    if (action === "history")
      return send({ revisions: revisions.get(rule.id) ?? [] });
    if (body.version !== rule.version)
      return send({ code: "discount_conflict" }, 409);
    if (action === "save" && body.definition) {
      if (
        rule.status === "active" &&
        body.preview_hash !== hash(body.definition, rule.id, rule.version)
      )
        return send({ code: "discount_conflict" }, 409);
      rule.definition = body.definition;
      rule.version++;
      record(rule, "updated");
      return send(view(rule));
    }
    if (
      (action === "activate" || action === "resume") &&
      body.preview_hash !== hash(rule.definition, rule.id, rule.version)
    )
      return send({ code: "discount_conflict" }, 409);
    rule.status =
      action === "activate" || action === "resume"
        ? "active"
        : action === "pause"
          ? "paused"
          : action === "end"
            ? "ended"
            : "archived";
    if (action === "activate" && phase(rule) === "scheduled")
      rule.definition = {
        ...rule.definition,
        starts_at: new Date(Math.floor(Date.now() / 1000) * 1000).toISOString(),
      };
    rule.version++;
    rule.updated_at = new Date().toISOString();
    record(
      rule,
      {
        activate: "activated",
        pause: "paused",
        resume: "resumed",
        end: "ended",
        archive: "archived",
      }[action] ?? action,
    );
    return send(view(rule));
  }
  return send({ code: "not_found" }, 404);
};

// The page's primary action sits in its header (DESIGN §7.4 admin page
// header), as the routes pass it to Identity.
function Frame({ title, action }: { title: string; action?: ReactNode }) {
  return (
    <AuthorizedIdentity value={{ session, refresh: async () => {} }}>
      <AdminShell session={session} title={title}>
        <main id="main" className="page identity-page" data-portal="admin">
          <PageHeader title={title} eyebrow="Admin workspace">
            {action}
          </PageHeader>
          <Outlet />
        </main>
      </AdminShell>
    </AuthorizedIdentity>
  );
}
function Rows() {
  return (
    <RecordDraftBoundary>
      <section className="discount-panel">
        <h2>Variants and prices</h2>
        <DiscountRow kind="package" itemRef={`${game}/mythic`} />
        <DiscountRow kind="shop_product" itemRef={uuid(100)} />
        <DiscountRow kind="account_listing" itemRef={uuid(200)} />
      </section>
    </RecordDraftBoundary>
  );
}
const root = document.getElementById("root");
if (!root) throw new Error("Missing fixture root");
const page = (
  path: string,
  title: string,
  element: ReactNode,
  action?: ReactNode,
) => ({
  element: <Frame title={title} action={action} />,
  children: [{ path, element }],
});
const resources = await loadResources(locale, [
  "admin",
  "discounts",
  "identity",
  "metadata",
  "server",
  "server-extra",
  "ui",
]);
createRoot(root).render(
  <I18nProvider locale={locale} resources={resources}>
    <RouterProvider
      router={createBrowserRouter([
        page(
          "/admin/discounts",
          "Discounts",
          <DiscountsList />,
          <NewDiscountLink />,
        ),
        page("/admin/discounts/new", "New discount", <NewDiscount />),
        page(
          "/admin/discounts/requests/:id",
          "Seller discount request",
          <SellerRequestReview />,
        ),
        page("/admin/discounts/:id", "Discount", <DiscountRecord />),
        page("/admin/discount-rows", "Shop product editor", <Rows />),
      ])}
    />
  </I18nProvider>,
);
