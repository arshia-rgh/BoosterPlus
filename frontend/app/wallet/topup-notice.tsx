import { useI18n } from "../i18n/provider";
import { Link } from "../portal-router";
import { ListPill } from "../ui/list-rows";
import { usd, type Topup } from "./model";
import { moneyText } from "./presentation";

type Notice = NonNullable<Topup["notice"]>;
/** Both kinds of extra payment read the same to the customer. */
const kindOf = (notice: Notice) =>
  notice.kind.startsWith("extra_") ? "extra" : notice.kind;

/** What happened, then what comes next: whole sentences, one per case. */
const waiting = new Map<string, [why: string, next: string]>(
  Object.entries({
    partial: [
      "You sent less than this top-up asked for.",
      "We're checking it. Then we add what arrived to your available cash. Don't send the rest.",
    ],
    late: [
      "Your payment arrived after the payment link expired.",
      "We're checking it. Then we add what arrived to your available cash. Don't use the old link again.",
    ],
    overpaid: [
      "We credited this top-up. You sent more than it asked for.",
      "We're checking the extra money. Then we add it to your available cash.",
    ],
    extra: [
      "We credited this top-up. You paid for it again.",
      "We're checking the second payment. Then we add it to your available cash.",
    ],
    full: [
      "Your payment arrived, but it wasn't added automatically.",
      "We're checking it. Then we add what arrived to your available cash.",
    ],
    unknown: [
      "We can't see yet how much arrived.",
      "We're checking it with NOWPayments. Don't pay again for this top-up.",
    ],
    refunded: [
      "NOWPayments reports this payment as refunded.",
      "Your wallet is paused while we check it. You don't need to do anything now.",
    ],
    refunded_unpaid: [
      "NOWPayments reports this payment as refunded.",
      "We didn't add it to your wallet. If the money hasn't come back to you, message us.",
    ],
  }),
);
const credited = new Map(
  Object.entries({
    partial: "You sent less than this top-up asked for. We added what arrived.",
    late: "Your payment arrived late. We added it to your available cash.",
    overpaid: "We added the extra money to your available cash.",
    extra: "We added the extra money to your available cash.",
    full: "We added this payment to your available cash.",
  }),
);
const amounts = new Map<string, [waiting: string, credited: string]>(
  Object.entries({
    partial: ["{{amount}} received", "{{amount}} added"],
    late: ["{{amount}} received", "{{amount}} added"],
    overpaid: ["{{amount}} extra received", "{{amount}} extra added"],
    extra: ["{{amount}} received again", "{{amount}} extra added"],
    full: ["{{amount}} received", "{{amount}} added"],
  }),
);

/** The status cell of a top-up whose money did not match what it asked for. */
export function TopupNotice({ notice }: { notice: Notice }) {
  const { t } = useI18n("wallet");
  const kind = kindOf(notice);
  const [why, next] = notice.credited
    ? [credited.get(kind), ""]
    : (waiting.get(kind) ?? ["", ""]);
  const group = notice.credited ? "credited" : "waiting";
  return (
    <div className="wl-notice">
      <ListPill tone={notice.credited ? "done" : "action"}>
        {notice.credited
          ? t("canvas.pillCredited", { defaultValue: "Credited" })
          : t("topupStates.review", { defaultValue: "Under review" })}
      </ListPill>
      {why && (
        <span>{t(`topupNotice.${group}.${kind}`, { defaultValue: why })}</span>
      )}
      {next && (
        <span className="wl-muted">
          {t(`topupNotice.next.${kind}`, { defaultValue: next })}
        </span>
      )}
      {["unknown", "refunded_unpaid"].includes(kind) && (
        <Link
          to="/support"
          className="btn"
          data-variant="secondary"
          data-size="sm"
        >
          {t("topupNotice.message", { defaultValue: "Message PLAYORA" })}
        </Link>
      )}
    </div>
  );
}

/** The money that arrived, under the amount the top-up asked for. */
export function TopupNoticeAmount({ notice }: { notice: Notice }) {
  const { t, locale } = useI18n("wallet");
  const kind = kindOf(notice);
  const words = amounts.get(kind);
  if (!words || !notice.amount_minor) return null;
  return (
    <span className="wl-subtle">
      {moneyText(
        t(
          `topupNotice.${notice.credited ? "amountAdded" : "amountReceived"}.${kind}`,
          {
            defaultValue: words[notice.credited ? 1 : 0],
            amount: usd(notice.amount_minor, locale),
          },
        ),
      )}
    </span>
  );
}
