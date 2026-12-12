import type { Translator } from "../i18n/runtime";
import { z } from "../validation";
/** Capture the generated subject and idempotency key together on the first attempt. */
export function orderConversationRequest(
  id: string,
  name: string,
  t: Translator,
) {
  return {
    request_key: crypto.randomUUID(),
    kind: "order",
    order_id: id,
    subject: t("support:new.orderSubject", {
      defaultValue: "{{name}} order support",
      name,
    }),
    slug: "",
  };
}

export const conversationSchema = z.object({
  id: z.string(),
  booster_shared: z.boolean(),
  kind: z.enum(["order", "presales", "fulfillment", "submission"]),
  submission_id: z.string().optional(),
  order_id: z.string(),
  linked_order_id: z.string(),
  subject: z.string(),
  slug: z.string(),
  state: z.enum(["open", "waiting", "resolved"]),
  assigned_to: z.string().optional(),
  // Card #150: staff lists only.
  assigned_name: z.string().optional(),
  state_changed_at: z.string().optional(),
  /** Staff views only (#527); the name comes with a single thread. */
  customer_id: z.string().optional(),
  customer_name: z.string().optional(),
  version: z.number().int(),
  sequence: z.number().int(),
  unread: z.number().int(),
  first_unread_sequence: z.number().int().min(0).optional(),
  updated_at: z.string(),
  created_at: z.string(),
});
export const messageSchema = z.object({
  purpose: z.enum(["message", "proof", "form", "form_reply"]),
  form_id: z.string().optional(),
  id: z.string(),
  sequence: z.number().int(),
  sender_label: z.string(),
  sender_role: z.string(),
  sender_id: z.string().optional(),
  // Right side means "I sent it". A row without these reads as someone else's.
  mine: z.boolean().default(false),
  sender_kind: z.enum(["customer", "booster", "support"]).optional(),
  visibility: z.enum(["public", "internal"]),
  body: z.string(),
  attachments: z.array(z.string()).optional(),
  created_at: z.string(),
});
export const messagesSchema = z.object({
  messages: z.array(messageSchema),
  next: z.number().int(),
  latest: z.number().int(),
});
export const conversationsSchema = z.object({
  conversations: z.array(conversationSchema),
  next: z.string(),
});
export const notificationsSchema = z.object({
  notifications: z.array(
    z.object({
      id: z.string(),
      kind: z.string(),
      href: z.string().startsWith("/"),
      read: z.boolean(),
      created_at: z.string(),
    }),
  ),
  next: z.string(),
});
export type Conversation = z.infer<typeof conversationSchema>;
