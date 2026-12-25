import { useI18n } from "../i18n/provider";
import { Link } from "../portal-router";
import { ListPill } from "../ui/list-rows";
import { Note } from "../ui/note";
import { usd, type Topup, type Wallet } from "./model";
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
      "NOWPayments sent this payment back to you after we added it.",
      "We'll take the money from your available cash. You don't need to do anything.",
    ],
    taken_back: [
      "NOWPayments sent this payment back to you. We took the money from your available cash.",
      "",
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
    refunded: ["{{amount}} to take back", ""],
    taken_back: ["{{amount}} taken back", ""],
  }),
);

/** The status cell of a top-up whose money did not match what it asked for. */
export function TopupNotice({ notice }: { notice: Notice }) {
  const { t } = useI18n("wallet");
  const kind = kindOf(notice);
  const taken = kind === "taken_back";
  const [why, next] = notice.credited
    ? [credited.get(kind), ""]
    : (waiting.get(kind) ?? ["", ""]);
  const group = notice.credited ? "credited" : "waiting";
  return (
    <div className="wl-notice">
      <ListPill tone={taken ? "closed" : notice.credited ? "done" : "action"}>
        {taken
          ? t("topupStates.taken_back", { defaultValue: "Refunded" })
          : notice.credited
            ? t("canvas.pillCredited", { defaultValue: "Credited" })
            : t("topupStates.review", { defaultValue: "Under review" })}
      </ListPill>
      {why && (
        <span>{t(`topupNotice.${group}.${kind}`, { defaultValue: why })}</span>
      )}
      {next && (
        <span className="wl-muted">
          {kind === "refunded" && notice.short
            ? t("topupNotice.next.refunded_short", {
                defaultValue: "Your available cash doesn't cover it yet.",
              })
            : t(`topupNotice.next.${kind}`, { defaultValue: next })}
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

const refundWords = new Map<string, [enough: string, short: string]>(
  Object.entries({
    one: [
      "NOWPayments sent the money for one of your top-ups back to you after we added it. We'll take {{first}} from your available cash. Then you can spend and withdraw again.",
      "NOWPayments sent the money for one of your top-ups back to you after we added it. We need to take {{first}} from your available cash. Once you've topped up enough, our team takes it and you can spend and withdraw again.",
    ],
    two: [
      "NOWPayments sent the money for two of your top-ups back to you after we added it. We'll take {{first}} and {{second}} from your available cash. After both, you can spend and withdraw again.",
      "NOWPayments sent the money for two of your top-ups back to you after we added it. We need to take {{first}} and {{second}} from your available cash. Once you've topped up enough, our team takes it and you can spend and withdraw again.",
    ],
    several: [
      "NOWPayments sent the money for several of your top-ups back to you after we added it. We'll take {{total}} in total from your available cash. After that, you can spend and withdraw again.",
      "NOWPayments sent the money for several of your top-ups back to you after we added it. We need to take {{total}} in total from your available cash. Once you've topped up enough, our team takes it and you can spend and withdraw again.",
    ],
  }),
);

/** Why the wallet is paused, and what happens next for refunded top-ups. */
export function PausedNote({ refunds }: { refunds: Wallet["refunds"] }) {
  const { t, locale } = useI18n("wallet");
  const message = (
    <Link className="btn" data-variant="secondary" data-size="sm" to="/support">
      {t("topupNotice.message", { defaultValue: "Message PLAYORA" })}
    </Link>
  );
  if (!refunds)
    return (
      <Note tone="warning" action={message}>
        {t("canvas.paused", {
          defaultValue:
            "Spending and withdrawals are paused while our team reviews a payment.",
        })}
      </Note>
    );
  const { amounts_minor: owed, missing_minor: missing } = refunds;
  const short = missing !== "0";
  const count =
    owed.length === 1 ? "one" : owed.length === 2 ? "two" : "several";
  const total = owed.reduce((sum, item) => sum + BigInt(item), 0n).toString();
  return (
    <Note
      tone="warning"
      title={moneyText(
        short
          ? t("pausedRefund.titleShort", {
              defaultValue:
                "Spending and withdrawals are paused. You need {{missing}} more in available cash.",
              missing: usd(missing, locale),
            })
          : t("pausedRefund.title", {
              defaultValue: "Spending and withdrawals are paused.",
            }),
      )}
      action={message}
    >
      {moneyText(
        t(`pausedRefund.${short ? "short" : "enough"}.${count}`, {
          defaultValue: refundWords.get(count)?.[short ? 1 : 0],
          first: usd(owed[0] ?? "0", locale),
          second: usd(owed[1] ?? "0", locale),
          total: usd(total, locale),
        }),
      )}
    </Note>
  );
}
