import { useI18n } from "../i18n/provider";
import { metadataTranslator } from "../brand/public-metadata";
import type { PublicMetaArgs } from "../brand/public-metadata";
import { Link, Navigate, useParams } from "../portal-router";
import Identity from "../identity/identity";
import { Action, ErrorNotice } from "../catalog/controls";
import { useResource } from "../orders/resource";
import { conversationSchema } from "../support/model";
import { z } from "../validation";
function AssignmentConversation() {
  const { t } = useI18n("metadata");
  const { id = "" } = useParams();
  const thread = useResource(
    `/conversations/${encodeURIComponent(id)}`,
    conversationSchema,
  );
  const order = z.uuid().safeParse(thread.data?.order_id);
  if (
    thread.data?.kind === "fulfillment" &&
    thread.data.booster_shared &&
    order.success &&
    !thread.error
  )
    return (
      <Navigate replace to={`/booster/orders/${order.data}?section=messages`} />
    );
  return (
    <section
      aria-label={t("conversationBooster.assignmentConversationAccess", {
        defaultValue: "Assignment conversation access",
      })}
    >
      <ErrorNotice error={thread.error} />
      <p role="status">
        {thread.loading
          ? t("conversationBooster.findingAssignment", {
              defaultValue: "Finding the assignment for this conversation…",
            })
          : t("conversationBooster.unavailable", {
              defaultValue:
                "This conversation is unavailable to your current booster session.",
            })}
      </p>
      <Action
        variant="primary"
        disabled={thread.loading}
        onClick={thread.reload}
      >
        {t("conversationBooster.checkConversationAccess", {
          defaultValue: "Check conversation access",
        })}
      </Action>
      <Link to="/booster/orders">
        {t("conversationBooster.returnToAssignedWork", {
          defaultValue: "Return to assigned work",
        })}
      </Link>
    </section>
  );
}
export function meta(args: PublicMetaArgs = {}) {
  return [
    {
      title: metadataTranslator(args)("pages.conversationBooster", {
        defaultValue: "Order chat — PLAYORA",
      }),
    },
  ];
}
export default function Page() {
  const { t } = useI18n("metadata");
  return (
    <Identity
      title={t("conversationBooster.orderChat", { defaultValue: "Order chat" })}
      capability="booster"
    >
      <AssignmentConversation />
    </Identity>
  );
}
