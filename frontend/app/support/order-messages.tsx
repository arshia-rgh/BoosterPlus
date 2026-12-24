import { useI18n } from "../i18n/provider";
import type { Location } from "../portal-router";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { Link, useLocation } from "../portal-router";
import { sectionLocation } from "../ui/record-section";
import { Action, ErrorNotice } from "../catalog/controls";
import { APIError, post, sessionSchema } from "../identity/api";
import type { Detail } from "../orders/model";
import { useResource } from "../orders/resource";
import { workSchema } from "../fulfillment/model";
import { conversationSchema, orderConversationRequest } from "./model";
import Thread from "./thread";
import { deliverySchema } from "../shop/model";
import { CountBadge } from "../ui/primitives/surfaces";
import { tabRow } from "../ui/primitives/tabs";
function ShopProofThread({
  id,
  conversationID,
  visible,
  version,
}: {
  id: string;
  conversationID: string;
  visible: boolean;
  version: number;
}) {
  const { t } = useI18n("support");
  const delivery = useResource(`/admin/orders/${id}/shop`, deliverySchema),
    session = useResource("/auth/session", sessionSchema);
  const reload = delivery.reload;
  useEffect(() => {
    if (visible) reload();
  }, [visible, version, reload]);
  const allowed =
    !delivery.loading &&
    !delivery.error &&
    !session.error &&
    !session.loading &&
    delivery.data?.assigned_id === session.data?.user?.id &&
    delivery.data?.state === "processing" &&
    delivery.data.order_state === "in_progress";
  return (
    <>
      <ErrorNotice error={delivery.error} />
      {delivery.error && (
        <Action onClick={reload}>
          {t("orderMessages.retryDeliveryAuthority", {
            defaultValue: "Retry delivery authority",
          })}
        </Action>
      )}
      <Thread
        conversationID={conversationID}
        admin
        embedded
        visible={visible}
        shopProof={allowed}
      />
    </>
  );
}

function PrivateOrderThread({
  detail,
  visible,
  admin = false,
}: {
  detail: Detail;
  visible: boolean;
  admin?: boolean;
}) {
  const { t } = useI18n("support");
  const [id, setID] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState<unknown>(null);
  const request = useRef<ReturnType<typeof orderConversationRequest> | null>(
    null,
  );
  const order = detail.order;
  const openThread = useEffectEvent(() => {
    request.current ??= orderConversationRequest(
      order.id,
      order.game_name.slice(0, 120),
      t,
    );
    return post(
      (admin ? "/admin" : "") + "/conversations",
      request.current,
      conversationSchema,
    );
  });
  useEffect(() => {
    if (!visible || id) return;
    let active = true;
    void openThread()
      .then((thread) => {
        if (active) setID(thread.id);
      })
      .catch((cause: unknown) => {
        if (active) setError(cause);
      });
    return () => {
      active = false;
    };
  }, [visible, id, attempt]);
  return (
    <>
      <p className="chat-audience-line">
        {admin
          ? t(
              "support:copy.privateTheCustomerAndPLAYORASupportInternalNotesStayStaffOnly",
              {
                defaultValue:
                  "Private: the customer and PLAYORA support. Internal notes stay staff-only.",
              },
            )
          : t("support:copy.privateOnlyYouAndPLAYORASupportCanReadThis", {
              defaultValue:
                "Private: only you and PLAYORA support can read this.",
            })}
      </p>
      {!id && (
        <>
          <ErrorNotice error={error} />
          {error ? (
            <Action
              onClick={() => {
                setError(null);
                setAttempt((v) => v + 1);
              }}
            >
              {t("orderMessages.retryOrderSupport", {
                defaultValue: "Retry order support",
              })}
            </Action>
          ) : (
            <p role="status">
              {t("orderMessages.openingThisOrderSSupportConversation", {
                defaultValue: "Opening this order’s support conversation…",
              })}
            </p>
          )}
        </>
      )}
      {id &&
        (admin && order.kind === "shop" ? (
          <ShopProofThread
            id={order.id}
            conversationID={id}
            visible={visible}
            version={order.version}
          />
        ) : (
          <Thread
            conversationID={id}
            admin={admin}
            embedded
            visible={visible}
          />
        ))}
    </>
  );
}
function CoordinationThread({
  id,
  visible,
  admin = false,
}: {
  id: string;
  visible: boolean;
  admin?: boolean;
}) {
  const { t } = useI18n("support");
  const work = useResource(
    `${admin ? "/admin" : ""}/fulfillment/${id}`,
    workSchema,
  );
  const [threadID, setThreadID] = useState("");
  const denied =
    work.error instanceof APIError &&
    [401, 403, 404].includes(work.error.status);
  const valid =
    work.data?.order_id === id ? work.data.coordination_id : undefined;
  const reload = work.reload;
  useEffect(() => {
    if (visible) reload();
  }, [visible, reload]);
  if ((denied || (work.data && !valid)) && threadID) setThreadID("");
  else if (!denied && valid && valid !== threadID) setThreadID(valid);
  // A background recheck keeps showing the open thread. Only a failed one hides it.
  const firstCheck = work.loading && !work.data;
  const checking = firstCheck || !!work.error;
  return (
    <>
      <p className="chat-audience-line">
        {admin
          ? t(
              "support:copy.sharedTheCustomerTheAssignedBoosterAndPLAYORASupportInternalNotesStayStaffOnly",
              {
                defaultValue:
                  "Shared: the customer, the assigned booster and PLAYORA support. Internal notes stay staff-only.",
              },
            )
          : t("support:copy.sharedYouYourAssignedBoosterAndPLAYORASupport", {
              defaultValue:
                "Shared: you, your assigned booster and PLAYORA support.",
            })}
      </p>
      <ErrorNotice error={work.error} />
      {work.error ? (
        <Action onClick={reload}>
          {t("orderMessages.retrySharedChat", {
            defaultValue: "Retry shared chat",
          })}
        </Action>
      ) : firstCheck ? (
        <p role="status">
          {t("orderMessages.checkingTheSharedChat", {
            defaultValue: "Checking the shared chat…",
          })}
        </p>
      ) : !valid ? (
        <p>
          {t("orderMessages.theSharedChatIsnTOpenForThis", {
            defaultValue: "The shared chat isn’t open for this order yet.",
          })}
        </p>
      ) : null}
      {threadID && !denied && (
        <div hidden={checking}>
          <Thread
            conversationID={threadID}
            admin={admin}
            embedded
            visible={visible && !checking}
          />
        </div>
      )}
    </>
  );
}
export default function OrderMessages({
  detail,
  visible: section,
  suspended = false,
  admin = false,
  snapshot = detail,
}: {
  detail: Detail;
  /** The page shows this section. */
  visible: boolean;
  /** The record's details are hidden for now (#970). */
  suspended?: boolean;
  admin?: boolean;
  /** The order read as loaded (stable between reads), for the unread counts. */
  snapshot?: unknown;
}) {
  const { t, formatNumber } = useI18n("support");
  const visible = section && !suspended;
  const location: Location<unknown> = useLocation();
  const query = new URLSearchParams(location.search);
  const allowed =
    detail.order.kind !== "account" &&
    detail.order.kind !== "shop" &&
    detail.contract?.payment_state === "settled";
  // Card #649: the record's count, split by channel (the customer's only).
  const total = admin ? 0 : (detail.order.unread_count ?? 0);
  const inShared = allowed
    ? Math.min(total, detail.order.unread_shared_count ?? 0)
    : 0;
  const inSupport = total - inShared;
  // With no channel asked for, Messages opens where the unread messages are.
  // It is decided while the section is hidden, so reading a channel never
  // switches it under the customer. A record that hides for a while and comes
  // back keeps its channel, with a form that was open in it.
  const lead = inSupport === 0 && inShared > 0;
  const [leadShared, setLeadShared] = useState(lead);
  if (!section && leadShared !== lead) setLeadShared(lead);
  const asked = query.get("channel");
  const shared =
    allowed && (asked === "coordination" || (!asked && leadShared));
  // A channel's count shows until it is read: the open channel marks its
  // messages read, so the order read that was current while it was open
  // carries an old count; the next read has the real one (as the record's
  // Messages tab does).
  const [seenFor, setSeenFor] = useState<{
    support?: unknown;
    coordination?: unknown;
  }>({});
  if (visible && !shared && seenFor.support !== snapshot)
    setSeenFor({ ...seenFor, support: snapshot });
  if (visible && shared && seenFor.coordination !== snapshot)
    setSeenFor({ ...seenFor, coordination: snapshot });
  const [visited, setVisited] = useState({
    support: !shared,
    coordination: shared,
  });
  if (shared && !visited.coordination)
    setVisited({ ...visited, coordination: true });
  if (!shared && !visited.support) setVisited({ ...visited, support: true });
  const link = (channel: "support" | "coordination", label: string) => {
    const [count, seenAt] =
      channel === "coordination"
        ? [inShared, seenFor.coordination]
        : [inSupport, seenFor.support];
    const next = new URLSearchParams(query);
    next.set("section", "messages");
    next.set("channel", channel);
    return (
      <Link
        state={location.state}
        preventScrollReset
        // Round 36: no ?section= on a customer order's path (round 8, F8).
        to={sectionLocation(
          location.pathname,
          "?" + next.toString(),
          "messages",
        )}
        // Build-38 run: the audience is a view inside the Messages section,
        // so it is the current item ("true"), not a second current page
        // beside the section tab.
        aria-current={(channel === "coordination") === shared || undefined}
      >
        {label}
        {count > 0 && seenAt !== snapshot && (
          <>
            {" "}
            <CountBadge
              count={formatNumber(count)}
              label={t("orders:customerWorkspace.unreadMessages", {
                count,
                countLabel: formatNumber(count),
                defaultValue_one: "{{countLabel}} unread message",
                defaultValue_other: "{{countLabel}} unread messages",
              })}
            />
          </>
        )}
      </Link>
    );
  };
  return (
    <section
      className="order-messages"
      aria-label={t("orderMessages.messagesForThisOrder", {
        defaultValue: "Messages for this order",
      })}
    >
      <h2>
        {t("orderMessages.messagesForThisOrder", {
          defaultValue: "Messages for this order",
        })}
      </h2>
      {allowed && (
        <nav
          ref={tabRow}
          aria-label={t("orderMessages.orderConversationAudience", {
            defaultValue: "Order conversation audience",
          })}
          className="record-sections"
        >
          {link(
            "support",
            t("support:copy.privateSupport", {
              defaultValue: "Private support",
            }),
          )}
          {link(
            "coordination",
            t("support:copy.sharedChat", { defaultValue: "Shared chat" }),
          )}
        </nav>
      )}
      {visited.support && (
        <div hidden={shared}>
          <PrivateOrderThread
            key={`${admin ? "admin" : "customer"}:${detail.order.id}`}
            detail={detail}
            admin={admin}
            visible={visible && !shared}
          />
        </div>
      )}
      {allowed && visited.coordination && (
        <div hidden={!shared}>
          <CoordinationThread
            id={detail.order.id}
            admin={admin}
            visible={visible && shared}
          />
        </div>
      )}
    </section>
  );
}
