import { APIError, get, post } from "../identity/api";
import { money } from "../ui/price";
import type { FieldIssue } from "../ui/form-validation";
import { z } from "../validation";
import { priceViewSchema } from "./price-model";

/** Staff discount manager contract. Every price, percent and outcome is server-computed. */
const minor = z.string().regex(/^[1-9][0-9]{0,11}$/);
export const targetKinds = [
  "package",
  "boost_service",
  "shop_product",
  "account_listing",
] as const;
export type TargetKind = (typeof targetKinds)[number];
export const targetSchema = z.object({
  kind: z.enum(targetKinds),
  game_id: z.string().optional(),
  key: z.string().optional(),
  id: z.string().optional(),
});
export type Target = z.infer<typeof targetSchema>;
export const definitionSchema = z.object({
  name: z.string(),
  percent: z.number().int(),
  scope: z.string(),
  category: z.string().optional(),
  games: z.array(z.string()).nullish(),
  items: z.array(targetSchema).nullish(),
  exclusions: z.array(targetSchema).nullish(),
  starts_at: z.string(),
  ends_at: z.string().nullish(),
  show_end_date: z.boolean().optional(),
});
export type Definition = z.infer<typeof definitionSchema>;
export const statuses = [
  "draft",
  "active",
  "paused",
  "ended",
  "archived",
] as const;
export const discountSchema = z.object({
  id: z.string(),
  version: z.number().int(),
  status: z.enum(statuses),
  phase: z.enum(["scheduled", "live", "expired"]),
  definition: definitionSchema,
  created_at: z.string(),
  updated_at: z.string(),
  updated_by: z.string(),
  updated_by_name: z.string(),
});
export type Discount = z.infer<typeof discountSchema>;
export const discountListSchema = z.object({
  items: z.array(discountSchema),
  next: z.string(),
  seller_requests: z.number().int(),
});
export const revisionSchema = z.object({
  version: z.number().int(),
  status: z.enum(statuses),
  action: z.string(),
  definition: definitionSchema,
  actor_id: z.string(),
  actor_name: z.string(),
  created_at: z.string(),
});
export type Revision = z.infer<typeof revisionSchema>;
export const historySchema = z.object({ revisions: z.array(revisionSchema) });
export const targetViewSchema = z.object({
  target: targetSchema,
  ref: z.string(),
  title: z.string(),
  game_id: z.string(),
  game_name: z.string(),
  currency: z.string().optional(),
  amount_minor: minor.optional(),
  disabled: z.boolean(),
  reason: z.string().optional(),
});
export type TargetView = z.infer<typeof targetViewSchema>;
export const outcomes = [
  "discounted",
  "limited",
  "better",
  "excluded",
] as const;
export const previewItemSchema = targetViewSchema.extend({
  with_minor: minor.optional(),
  percent_off: z.number().int(),
  outcome: z.enum(outcomes),
  floor_reason: z
    .enum(["supplier_cost", "purchase_cost", "minimum_total"])
    .optional(),
  floor_minor: minor.optional(),
  better_id: z.string().optional(),
  better_name: z.string().optional(),
  better_percent_off: z.number().int().optional(),
});
export type PreviewItem = z.infer<typeof previewItemSchema>;
export const overlapSchema = z.object({
  discount_id: z.string(),
  name: z.string(),
  percent: z.number().int(),
  phase: z.enum(["scheduled", "live", "expired"]),
  items: z.number().int(),
});
export const previewSchema = z.object({
  preview_hash: z.string(),
  counts: z.object({
    boost: z.number().int(),
    shop: z.number().int(),
    accounts: z.number().int(),
    by_outcome: z.record(z.string(), z.number().int()),
  }),
  overlaps: z.array(overlapSchema),
  items: z.array(previewItemSchema),
  next: z.string(),
  truncated: z.boolean(),
});
export type Preview = z.infer<typeof previewSchema>;
export const effectiveSchema = z.object({
  target: targetViewSchema,
  price: z.union([
    priceViewSchema,
    z.object({ currency: z.literal(""), amount_minor: z.literal("") }),
  ]),
  discount: discountSchema.optional(),
  floor_reason: z
    .enum(["supplier_cost", "purchase_cost", "minimum_total"])
    .optional(),
  configured_percent: z.number().int().optional(),
});
export type Effective = z.infer<typeof effectiveSchema>;
export const targetsSchema = z.object({
  items: z.array(targetViewSchema),
  next: z.string(),
});
const figuresSchema = z.object({
  buyer_total_minor: z.string(),
  base_minor: z.string(),
  buyer_fee_minor: z.string(),
  seller_fee_minor: z.string(),
  net_minor: z.string(),
  net_amount: z.string(),
  commission_minor: z.string().optional(),
});
export type Figures = z.infer<typeof figuresSchema>;
export const sellerViews = [
  "pending",
  "on_hold",
  "approved",
  "live",
  "ended",
  "rejected",
  "withdrawn",
  "removed",
  "closed",
  "expired",
] as const;
export const sellerDiscountSchema = z.object({
  id: z.string(),
  version: z.number().int(),
  listing_id: z.string(),
  submission_id: z.string().optional(),
  title: z.string().optional(),
  game: z.string().optional(),
  state: z.enum([
    "pending",
    "approved",
    "rejected",
    "withdrawn",
    "removed",
    "closed",
    "expired",
  ]),
  view: z.enum(sellerViews),
  percent: z.number().int(),
  ends_at: z.string().optional(),
  expires_at: z.string().optional(),
  reservation_state: z.enum(["none", "reserved", "sold"]),
  decision_note: z.string().optional(),
  consented_at: z.string(),
  decided_at: z.string().optional(),
  removed_at: z.string().optional(),
  created_at: z.string(),
  figures: z.object({
    percent: z.number().int(),
    percent_off: z.number().int(),
    ends_at: z.string().optional(),
    now: figuresSchema,
    current: figuresSchema.optional(),
    if_approved: figuresSchema,
    currency: z.string(),
    network: z.string(),
    asset_label: z.string().optional(),
    consent_text: z.string(),
    preview_hash: z.string(),
  }),
});
export type SellerDiscount = z.infer<typeof sellerDiscountSchema>;
export const sellerQueueSchema = z.object({
  items: z.array(sellerDiscountSchema),
  pending_count: z.number().int(),
  next: z.string(),
});
export const gamesSchema = z.object({
  games: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      archived: z.boolean().optional(),
    }),
  ),
  next: z.string(),
});
export type Game = { id: string; name: string };

// ---- API -------------------------------------------------------------------

export function previewDiscount(input: {
  definition: Definition;
  discount_id?: string | undefined;
  version?: number | undefined;
  after?: string | undefined;
}) {
  return post("/admin/discounts/preview", input, previewSchema);
}
export function createDiscount(input: {
  request_key: string;
  definition: Definition;
  preview_hash?: string | undefined;
  activate: boolean;
}) {
  return post("/admin/discounts", input, discountSchema);
}
export function saveDiscount(
  id: string,
  input: { version: number; definition: Definition; preview_hash?: string },
) {
  return post(
    `/admin/discounts/${encodeURIComponent(id)}/save`,
    input,
    discountSchema,
  );
}
export type RuleAction = "activate" | "pause" | "resume" | "end" | "archive";
export function changeDiscount(
  id: string,
  action: RuleAction,
  input: { version: number; preview_hash?: string },
) {
  return post(
    `/admin/discounts/${encodeURIComponent(id)}/${action}`,
    input,
    discountSchema,
  );
}
export function decideSellerDiscount(
  id: string,
  action: "approve" | "reject",
  input: { version: number; note: string },
) {
  return post(
    `/admin/seller-discounts/${encodeURIComponent(id)}/${action}`,
    input,
    sellerDiscountSchema,
  );
}
export function loadTargets(
  kind: TargetKind,
  search: string,
  after = "",
  game = "",
) {
  const query = new URLSearchParams({ kind });
  if (game) query.set("game", game);
  if (search.trim()) query.set("search", search.trim().slice(0, 80));
  if (after) query.set("after", after);
  return get(`/admin/discounts/targets?${query.toString()}`, targetsSchema);
}
export function effectivePath(kind: TargetKind, ref: string) {
  return `/admin/discounts/effective?${new URLSearchParams({ kind, ref }).toString()}`;
}

// ---- Errors ----------------------------------------------------------------

export function isConflict(error: unknown) {
  return error instanceof APIError && error.status === 409;
}
/** Discount problem codes are not in the shared identity message map. */
export function discountError(error: unknown): string | undefined {
  if (!(error instanceof APIError)) return undefined;
  if (error.code === "verification_cancelled") return error.message;
  if (error.code === "discount_invalid")
    return error.issues.length
      ? "Check the highlighted fields."
      : "This discount couldn't be saved. Check the fields and try again.";
  if (error.code === "discount_not_found")
    return "This discount no longer exists.";
  return undefined;
}

// ---- Presentation helpers --------------------------------------------------

export function targetRef(target: Target) {
  return target.kind === "package" || target.kind === "boost_service"
    ? `${target.game_id ?? ""}/${target.key ?? ""}`
    : (target.id ?? "");
}
/** Parse an editor/effective reference back into a target. */
export function targetFromRef(kind: TargetKind, ref: string): Target | null {
  if (kind === "package" || kind === "boost_service") {
    const [game, key, extra] = ref.split("/");
    if (!game || !key || extra !== undefined) return null;
    return { kind, game_id: game, key };
  }
  return ref && !ref.includes("/") ? { kind, id: ref } : null;
}
export function kindLabel(kind: TargetKind, many = false) {
  switch (kind) {
    case "package":
      return many ? "Boost packages" : "Boost package";
    case "boost_service":
      return many ? "Custom services" : "Custom service";
    case "shop_product":
      return many ? "Shop products" : "Shop product";
    default:
      return many ? "PLAYORA-owned accounts" : "Account";
  }
}
export function categoryLabel(category: string | undefined) {
  switch (category) {
    case "boost":
      return "Boost services";
    case "shop":
      return "Shop";
    case "accounts":
      return "Accounts";
    default:
      return "A category";
  }
}
export function categoryHint(category: string) {
  switch (category) {
    case "boost":
      return "Boost services: fixed packages and custom estimates.";
    case "shop":
      return "Shop: manual and supplier shop products.";
    case "accounts":
      return "Accounts: PLAYORA-owned accounts only. Seller accounts use their own discounts.";
    default:
      return undefined;
  }
}
export function kindsFor(scope: string, category: string): TargetKind[] {
  if (scope === "category")
    return category === "boost"
      ? ["package", "boost_service"]
      : category === "shop"
        ? ["shop_product"]
        : category === "accounts"
          ? ["account_listing"]
          : [];
  return [...targetKinds];
}
function plural(count: number, one: string, many = `${one}s`) {
  return `${String(count)} ${count === 1 ? one : many}`;
}
export function gamesLabel(games: readonly string[] | null | undefined) {
  return games?.length ? plural(games.length, "game") : "All games";
}
/** "Applies to" summary for lists and record headers. */
export function scopeSummary(d: Definition): [string, string] {
  const exclusions = d.exclusions?.length
    ? ` · ${String(d.exclusions.length)} excluded`
    : "";
  if (d.scope === "items") {
    const items = d.items ?? [];
    const kind = items[0]?.kind;
    return [
      items.length === 1 ? "One item" : plural(items.length, "item"),
      kind ? kindLabel(kind, items.length !== 1) : "",
    ];
  }
  if (d.scope === "category")
    return [
      categoryLabel(d.category),
      `${gamesLabel(d.games)}${d.category === "boost" ? " · packages and custom estimates" : d.category === "accounts" ? " · PLAYORA-owned" : ""}${exclusions}`,
    ];
  return ["Everything", `${gamesLabel(d.games)}${exclusions}`];
}
export function ruleStatus(rule: Pick<Discount, "status" | "phase">): {
  label: string;
  tone: "neutral" | "positive" | "warning" | "danger" | "info";
} {
  switch (rule.status) {
    case "draft":
      return { label: "Draft", tone: "neutral" };
    case "paused":
      return { label: "Paused", tone: "warning" };
    case "ended":
      return { label: "Ended", tone: "neutral" };
    case "archived":
      return { label: "Archived", tone: "neutral" };
    default:
      return rule.phase === "scheduled"
        ? { label: "Scheduled", tone: "info" }
        : rule.phase === "expired"
          ? { label: "Ended automatically", tone: "neutral" }
          : { label: "Active", tone: "positive" };
  }
}
const dayFormat: Intl.DateTimeFormatOptions = {
  day: "numeric",
  month: "short",
};
export function shortDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? ""
    : date.toLocaleDateString("en-GB", dayFormat);
}
export function dateTime(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? ""
    : date.toLocaleString("en-GB", {
        ...dayFormat,
        hour: "2-digit",
        minute: "2-digit",
      });
}
const day = 86_400_000;
export function runsSummary(
  d: Definition,
  rule: Pick<Discount, "status" | "phase">,
  now = Date.now(),
): [string, string] {
  const range = `${shortDate(d.starts_at)} – ${d.ends_at ? shortDate(d.ends_at) : "No end date"}`;
  if (rule.status === "active" && rule.phase === "scheduled")
    return [range, `Starts ${dateTime(d.starts_at)}`];
  if (rule.status === "active" && rule.phase === "expired")
    return [range, "Ended automatically"];
  if (d.ends_at && rule.status === "active") {
    const left = new Date(d.ends_at).getTime() - now;
    if (left > 0 && left <= 14 * day) {
      const days = Math.ceil(left / day);
      return [
        range,
        days <= 1 ? "Ends within a day" : `Ends in ${String(days)} days`,
      ];
    }
  }
  return [range, ""];
}
export type FloorReason = "supplier_cost" | "purchase_cost" | "minimum_total";
/** Staff-only floor names; `short` reads inside a sentence. */
export function floorLabel(reason: FloorReason, short = false) {
  const name =
    reason === "supplier_cost"
      ? "supplier cost"
      : reason === "purchase_cost"
        ? "purchase cost"
        : short
          ? "the minimum payable amount"
          : "Minimum payable amount";
  return short
    ? name
    : reason === "minimum_total"
      ? name
      : `Limited by ${name}`;
}
export function excludedLabel(reason: string | undefined) {
  switch (reason) {
    case "seller_owned":
      return "Seller account";
    case "excluded_by_rule":
      return "Excluded";
    default:
      return "Item unavailable";
  }
}
export function disabledReason(reason: string | undefined) {
  return reason === "seller_owned"
    ? "Seller account — seller approval required"
    : "Item unavailable";
}
export function priceText(currency: string | undefined, value?: string) {
  return currency && value ? money(currency, value) : "";
}
export function timeZoneHint(now = new Date()) {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const offset = -now.getTimezoneOffset();
  const sign = offset < 0 ? "−" : "+";
  const hours = String(Math.floor(Math.abs(offset) / 60)).padStart(2, "0");
  const minutes = String(Math.abs(offset) % 60).padStart(2, "0");
  return `Your time zone: ${zone} (UTC${sign}${hours}:${minutes}).`;
}

// ---- Editor form -----------------------------------------------------------

export type Picked = { target: Target; title: string };
export type Form = {
  name: string;
  percent: string;
  scope: "" | "items" | "category" | "all";
  category: "" | "boost" | "shop" | "accounts";
  itemKind: TargetKind;
  items: Picked[];
  exclusions: Picked[];
  /** "" means all games; "keep" retains a multi-game restriction set elsewhere. */
  game: string;
  keptGames: string[];
  startMode: "now" | "later";
  startsAt: string;
  /** A rule that already started keeps its recorded start under "Now". */
  startedAt: string;
  endMode: "none" | "date";
  endsAt: string;
  showEndDate: boolean;
};
export function emptyForm(): Form {
  return {
    name: "",
    percent: "",
    scope: "",
    category: "",
    itemKind: "package",
    items: [],
    exclusions: [],
    game: "",
    keptGames: [],
    startMode: "now",
    startsAt: "",
    startedAt: "",
    endMode: "none",
    endsAt: "",
    showEndDate: false,
  };
}
/** datetime-local value in the staff member's own time zone. */
export function localInput(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${String(date.getFullYear())}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}
function iso(local: string) {
  const date = new Date(local);
  return Number.isNaN(date.getTime()) ? "" : date.toISOString();
}
export function fallbackTitle(target: Target) {
  return target.kind === "package" || target.kind === "boost_service"
    ? `${kindLabel(target.kind)} ${target.key ?? ""}`
    : `${kindLabel(target.kind)} ${(target.id ?? "").slice(0, 8)}`;
}
export function formFrom(
  d: Definition,
  labels: ReadonlyMap<string, string> = new Map(),
  now = Date.now(),
): Form {
  const picked = (target: Target) => ({
    target,
    title: labels.get(targetRef(target)) ?? fallbackTitle(target),
  });
  const games = d.games ?? [];
  const items = (d.items ?? []).map(picked);
  const started = new Date(d.starts_at).getTime() <= now;
  return {
    name: d.name,
    percent: String(d.percent),
    scope:
      d.scope === "items" || d.scope === "category" || d.scope === "all"
        ? d.scope
        : "",
    category:
      d.category === "boost" ||
      d.category === "shop" ||
      d.category === "accounts"
        ? d.category
        : "",
    itemKind: items[0]?.target.kind ?? "package",
    items,
    exclusions: (d.exclusions ?? []).map(picked),
    game: games.length === 1 ? (games[0] ?? "") : games.length ? "keep" : "",
    keptGames: games.length > 1 ? games : [],
    startMode: started ? "now" : "later",
    startsAt: started ? "" : localInput(d.starts_at),
    startedAt: started ? d.starts_at : "",
    endMode: d.ends_at ? "date" : "none",
    endsAt: d.ends_at ? localInput(d.ends_at) : "",
    showEndDate: !!d.show_end_date && !!d.ends_at,
  };
}
export function maxPercent(owner: boolean) {
  return owner ? 90 : 50;
}
/** Mirrors the server's validation so staff see issues before a request. */
export function formIssues(
  form: Form,
  owner: boolean,
  now = Date.now(),
): FieldIssue[] {
  const issues: FieldIssue[] = [];
  const name = form.name.trim();
  if (!name || Array.from(name).length > 100)
    issues.push({ path: "name", message: "Enter a name." });
  const max = maxPercent(owner);
  const percent = /^\d{1,3}$/.test(form.percent.trim())
    ? Number(form.percent.trim())
    : Number.NaN;
  if (!Number.isInteger(percent) || percent < 1 || percent > 90)
    issues.push({
      path: "percent",
      message: `Enter a whole number from 1 to ${String(max)}.`,
    });
  else if (percent > max)
    issues.push({
      path: "percent",
      message: "Discounts above 50% need the owner. Enter 50 or less.",
    });
  if (!form.scope)
    issues.push({
      path: "scope",
      message: "Choose what this discount applies to.",
    });
  if (form.scope === "category" && !form.category)
    issues.push({ path: "category", message: "Choose a category." });
  if (form.scope === "items" && !form.items.length)
    issues.push({ path: "items", message: "Choose at least one item." });
  let start = now;
  if (form.startMode === "later") {
    start = new Date(form.startsAt).getTime();
    if (!form.startsAt || Number.isNaN(start))
      issues.push({ path: "starts_at", message: "Choose a start time." });
  } else if (form.startedAt) start = new Date(form.startedAt).getTime();
  if (form.endMode === "date") {
    const end = new Date(form.endsAt).getTime();
    if (!form.endsAt || Number.isNaN(end))
      issues.push({ path: "ends_at", message: "Choose an end date." });
    else if (end <= now)
      issues.push({ path: "ends_at", message: "Choose an end in the future." });
    else if (!Number.isNaN(start) && end <= start)
      issues.push({
        path: "ends_at",
        message: "Choose an end after the start.",
      });
  }
  return issues;
}
/** The exact definition sent to the server. "Now" binds to the given instant. */
export function buildDefinition(form: Form, now = Date.now()): Definition {
  const stamp = new Date(Math.floor(now / 1000) * 1000).toISOString();
  const broad = form.scope !== "items";
  const ends = form.endMode === "date" ? iso(form.endsAt) : "";
  return {
    name: form.name.trim(),
    percent: Number(form.percent.trim()),
    scope: form.scope,
    ...(form.scope === "category" ? { category: form.category } : {}),
    games: !broad
      ? []
      : form.game === "keep"
        ? form.keptGames
        : form.game
          ? [form.game]
          : [],
    items: broad ? [] : form.items.map((item) => item.target),
    exclusions: broad ? form.exclusions.map((item) => item.target) : [],
    starts_at:
      form.startMode === "later" ? iso(form.startsAt) : form.startedAt || stamp,
    ...(ends ? { ends_at: ends } : {}),
    show_end_date: !!ends && form.showEndDate,
  };
}
/** Identity of a form for preview reuse; "Now" ignores the moving instant. */
export function formKey(form: Form) {
  const definition = buildDefinition(form, 0);
  return JSON.stringify({
    ...definition,
    starts_at:
      form.startMode === "now" && !form.startedAt
        ? "now"
        : definition.starts_at,
  });
}
