import { z } from "../validation";
import { answerSchema, answersSchema } from "../catalog/model";
export const forecastSchema = z.object({
  calculated_at: z.string(),
  rule: z.string(),
  zone: z.string(),
  start_earliest: z.string(),
  start_latest: z.string(),
  finish_earliest: z.string(),
  finish_latest: z.string(),
});
export const forecastPreviewSchema = z.object({
  status: z.enum(["ready", "needs_review"]),
  reason: z.string(),
  basis: z.string(),
  forecast: forecastSchema.nullable(),
});
export type Forecast = z.infer<typeof forecastSchema>;
const sharedFieldSchema = z.object({
  key: z.string(),
  label: z.string(),
  value: answerSchema,
  // What a person reads. Empty when unanswered; never a raw key.
  display: z.string().default(""),
  type: z.string().default("short_text"),
  group: z.enum(["goal", "player", "options", "notes"]).default("options"),
});
const lastChangeSchema = z.object({
  action: z.string(),
  from_state: z.string().optional(),
  to_state: z.string().optional(),
  note: z.string(),
  by_kind: z.enum(["customer", "booster", "support", "system"]),
  by_label: z.string(),
  at: z.string(),
});
const nextStepSchema = z.object({
  code: z.enum([
    "add_details",
    "complete_access_form",
    "await_access_form",
    "propose_session",
    "session_proposed",
    "team_working",
    "none",
  ]),
  form_id: z.string().optional(),
  fields: z.array(z.string()).optional(),
  case_open: z.boolean().optional(),
});
/**
 * H3 (round 10): an order's climb from its shared answers (backend-fields.md
 * "Rank route"). `rank` is the option key for the emblem, `label` the public
 * name; absent when either end isn't shared.
 */
const rankRouteEndSchema = z.object({
  rank: z.string(),
  label: z.string(),
  units: z
    .string()
    .regex(/^[0-9]{1,6}$/)
    .optional(),
  units_display: z.string().optional(),
});
export const rankRouteSchema = z.object({
  from: rankRouteEndSchema,
  to: rankRouteEndSchema,
});
export type RankRoute = z.infer<typeof rankRouteSchema>;

export const workSchema = z.object({
  earnings_id: z.string().optional(),
  pay_agreement_state: z.string().optional(),
  pay_net_minor: z.string().regex(/^\d+$/).optional(),
  legacy_pay: z.boolean().optional(),
  // Staff only. Customers never receive pay facts.
  pay_released: z.boolean().optional(),
  next_session: z
    .object({
      id: z.string(),
      order_id: z.string(),
      game: z.string(),
      starts_at: z.string(),
      ends_at: z.string(),
      timezone: z.string(),
      state: z.literal("confirmed"),
    })
    .optional(),
  coordination_id: z.string(),
  coordination_shared: z.boolean(),
  order_id: z.string(),
  order_version: z.number().int(),
  access_version: z.number().int(),
  version: z.number().int(),
  game: z.string(),
  // Card #567: the game key colours the game tag; old reads have none.
  game_slug: z.string().optional().catch(undefined),
  service: z.string(),
  // H3: the public service name and the climb (booster and admin reads).
  // J1 (round 11): a malformed optional field is dropped, never fatal.
  service_name: z.string().optional().catch(undefined),
  rank_route: rankRouteSchema.optional().catch(undefined),
  state: z.string(),
  mode: z.enum(["account", "together"]),
  secret_hours: z.number().int(),
  assigned_id: z.string().optional(),
  alias: z.string(),
  progress: z.number().int(),
  completion_pending: z.boolean(),
  note: z.string(),
  estimated_start: z.string().nullable(),
  estimated_finish: z.string().nullable(),
  forecast: forecastSchema.optional(),
  forecast_review: z.boolean(),
  handoff: answersSchema.optional(),
  shared: z.array(sharedFieldSchema),
  updated_at: z.string(),
  last_change: lastChangeSchema.optional(),
  next: nextStepSchema.optional(),
});
export type Work = z.infer<typeof workSchema>;
export type SharedField = z.infer<typeof sharedFieldSchema>;
export type LastChange = z.infer<typeof lastChangeSchema>;
export type NextStep = z.infer<typeof nextStepSchema>;
const blockerSchema = z.object({
  requirement: z.enum([
    "pay_agreement",
    "service_hold",
    "details",
    "game_access",
    "confirmed_session",
  ]),
  // A sub-state this client does not know reads like no sub-state at all.
  state: z.string().optional(),
  fields: z.array(z.string()).optional(),
  reason: z.string().optional(),
  form_id: z.string().optional(),
});
export type Blocker = z.infer<typeof blockerSchema>;
export const readinessSchema = z.object({
  ready: z.boolean(),
  requirement: z.string(),
  checked_at: z.string(),
  blockers: z.array(blockerSchema).default([]),
});
export type Readiness = z.infer<typeof readinessSchema>;
export const listingSchema = z.object({
  items: z.array(workSchema),
  next: z.string(),
});
export const staffSchema = z.object({
  staff: z.array(
    z.object({ id: z.string(), alias: z.string(), role: z.string() }),
  ),
});
export const secretSchema = z.object({
  version: z.number().int(),
  state: z.string(),
  expires_at: z.string().nullable(),
});
export const revealSchema = z.object({ value: z.string() });
export const active = (work: Work) =>
  ["queued", "in_progress", "on_hold"].includes(work.state);
