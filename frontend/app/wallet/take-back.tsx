import { Fragment, useState, type RefObject } from "react";
import { Trans } from "react-i18next";
import { post } from "../identity/api";
import { useI18n } from "../i18n/provider";
import { financeViewPath } from "../payments/finance-views";
import { Link } from "../portal-router";
import { LocalTime } from "../ui/local-time";
import { Note } from "../ui/note";
import { z } from "../validation";
import { DecisionDialog } from "./decision-dialog";
import {
  balanceSchema,
  staffRefundSchema,
  usd,
  type StaffRefund,
  type WalletBalance,
} from "./model";
import { moneyText } from "./presentation";

const takenSchema = z.object({
  balance: balanceSchema,
  refunds: z.array(staffRefundSchema),
  activity: z.object({
    entries: z.array(
      z.object({
        kind: z.string(),
        reference_id: z.string(),
        actor_name: z.string().default(""),
        reason: z.string().default(""),
        created_at: z.string(),
      }),
    ),
  }),
});
type Taking = { refund: StaffRefund; then: "resumes" | "open" | "paused" };
export type Answer = z.infer<typeof takenSchema>;
type Taken = Answer["activity"]["entries"][number];

const doneWords = new Map([
  [
    "resumed",
    "<money>{{value}}</money> taken back from available cash on <date/>. Spending and withdrawals resumed.",
  ],
  [
    "open",
    "<money>{{value}}</money> taken back from available cash on <date/>. The wallet stays paused, because another refunded top-up is still open.",
  ],
  [
    "paused",
    "<money>{{value}}</money> taken back from available cash on <date/>. The wallet stays paused for Finance review.",
  ],
]);
const aboutWords = new Map([
  [
    "resumes",
    "This can't be undone. The money comes out of {{name}}'s available cash, and the wallet resumes right away. {{name}} sees it in the wallet history.",
  ],
  [
    "open",
    "This can't be undone. The money comes out of {{name}}'s available cash. The wallet stays paused, because another refunded top-up is still open. {{name}} sees it in the wallet history.",
  ],
  [
    "paused",
    "This can't be undone. The money comes out of {{name}}'s available cash. The wallet stays paused for Finance review. {{name}} sees it in the wallet history.",
  ],
]);

/** Why this wallet is paused, and the one action that takes refunded money back. */
export function WalletPause({
  user,
  name,
  balance,
  refunds,
  answered,
  reload,
  heading,
}: {
  user: string;
  name: string;
  balance: WalletBalance;
  refunds: StaffRefund[];
  /** The wallet as the decision left it, before it is read again. */
  answered: (answer: Answer) => void;
  reload: () => void;
  heading: RefObject<HTMLElement | null>;
}) {
  const { t, i18n, locale } = useI18n("wallet");
  // The window keeps the refund it was opened with: the wallet is read again
  // behind it, and that refund may be gone by then.
  const [taking, setTaking] = useState<Taking | null>(null);
  const [taken, setTaken] = useState<{ amount: string; by: Taken } | null>(
    null,
  );
  // One the cash already covers comes first, else the oldest.
  const refund =
    refunds.find((item) => item.missing_minor === "0") ?? refunds[0];
  const others = refunds.filter((item) => item !== refund);
  const another = others[0];
  const otherPause = !!refund?.other_pause;
  const after = !balance.frozen
    ? "resumed"
    : another || refund
      ? "open"
      : "paused";
  const money = <span className="staff-money" />;
  const amount = usd(refund?.amount_minor ?? "0", locale);
  const then = another ? "open" : otherPause ? "paused" : "resumes";
  const paused = t("person.spendingAndWithdrawalsPausedForFinanceReview", {
    defaultValue: "Spending and withdrawals paused for Finance review.",
  });
  return (
    <>
      {taken && (
        <div className="finance-panel">
          <Note tone="success">
            <Trans
              i18n={i18n}
              t={t}
              i18nKey={`takeBack.done.${after}`}
              defaults={doneWords.get(after) ?? ""}
              values={{ value: usd(taken.amount, locale) }}
              components={{
                money,
                date: <LocalTime value={taken.by.created_at} />,
              }}
            />
          </Note>
          <TakenBack
            staff={taken.by.actor_name}
            reason={taken.by.reason}
            at={taken.by.created_at}
          />
        </div>
      )}
      {balance.frozen && !refund && <Note tone="warning">{paused}</Note>}
      {balance.frozen && refund && (
        <section className="finance-panel" aria-label={paused}>
          <Note tone="warning" title={paused}>
            {!another
              ? t("takeBack.why.one", {
                  defaultValue:
                    "NOWPayments refunded a top-up payment after it was credited.",
                })
              : others.length === 1
                ? t("takeBack.why.two", {
                    defaultValue:
                      "NOWPayments refunded two top-up payments after they were credited.",
                  })
                : t("takeBack.why.several", {
                    defaultValue:
                      "NOWPayments refunded several top-up payments after they were credited.",
                  })}
          </Note>
          <dl className="finance-facts finance-review-facts">
            <div>
              <dt>
                {t("takeBack.toTakeBack", { defaultValue: "To take back" })}
              </dt>
              <dd className="staff-money">{amount}</dd>
            </div>
            <div>
              <dt>
                {refund.missing_minor === "0"
                  ? t("takeBack.cashAfter", {
                      defaultValue: "Available cash after",
                    })
                  : t("takeBack.missing", { defaultValue: "Missing" })}
              </dt>
              <dd className="staff-money">
                {usd(
                  refund.missing_minor === "0"
                    ? (
                        BigInt(balance.available_minor) -
                        BigInt(refund.amount_minor)
                      ).toString()
                    : refund.missing_minor,
                  locale,
                )}
              </dd>
            </div>
            {refund.paused_at && (
              <div>
                <dt>{t("takeBack.pausedOn", { defaultValue: "Paused on" })}</dt>
                <dd>
                  <LocalTime value={refund.paused_at} />
                </dd>
              </div>
            )}
            <div>
              <dt>
                {t("staffHistory.topUpLabel", { defaultValue: "Top-up" })}
              </dt>
              <dd>
                <TopupLink id={refund.topup_id} />
              </dd>
            </div>
          </dl>
          {refund.missing_minor === "0" ? (
            <p className="staff-small">
              {t("takeBack.onlyCash", {
                defaultValue:
                  "The money comes out of available cash only. Spending credit and cash held for withdrawals stay as they are.",
              })}
            </p>
          ) : (
            <div className="finance-review-record finance-cell">
              <strong>
                {t("takeBack.notEnough", {
                  defaultValue: "Not enough available cash",
                })}
              </strong>
              <p className="staff-small">
                {moneyText(
                  then === "resumes"
                    ? t("takeBack.comeBack", {
                        defaultValue:
                          "The wallet stays paused. The customer sees what is missing and can still top up. When available cash covers {{value}}, come back here to take it back and resume the wallet.",
                        value: amount,
                      })
                    : t("takeBack.comeBackStays", {
                        defaultValue:
                          "The wallet stays paused. The customer can still top up. When available cash covers {{value}}, come back here to take it back.",
                        value: amount,
                      }),
                )}
              </p>
            </div>
          )}
          {(another ?? otherPause) && (
            <p className="staff-small">
              {others.map((item) => (
                <Fragment key={item.record_id}>
                  <Trans
                    i18n={i18n}
                    t={t}
                    i18nKey="takeBack.another"
                    defaults="Another refunded top-up is open: <money>{{value}}</money> for <topup/>."
                    values={{ value: usd(item.amount_minor, locale) }}
                    components={{
                      money,
                      topup: <TopupLink id={item.topup_id} />,
                    }}
                  />{" "}
                </Fragment>
              ))}
              {otherPause
                ? t("takeBack.otherPause", {
                    defaultValue:
                      "Taking the money back does not resume the wallet: Finance still reviews another top-up.",
                  })
                : others.length === 1
                  ? t("takeBack.resumesBoth", {
                      defaultValue:
                        "The wallet resumes when both are taken back.",
                    })
                  : t("takeBack.resumesAll", {
                      defaultValue:
                        "The wallet resumes when all are taken back.",
                    })}
            </p>
          )}
          {refund.missing_minor === "0" && (
            <div className="finance-actions">
              <button
                type="button"
                className="btn finance-wrap-action"
                data-variant="secondary"
                onClick={() => {
                  setTaking({ refund, then });
                }}
              >
                {then === "resumes"
                  ? t("takeBack.takeAndResume", {
                      defaultValue: "Take back {{value}} and resume wallet",
                      value: amount,
                    })
                  : t("takeBack.take", {
                      defaultValue: "Take back {{value}}",
                      value: amount,
                    })}
              </button>
            </div>
          )}
        </section>
      )}
      {taking && (
        <TakeBackDialog
          user={user}
          name={name}
          taking={taking}
          section={heading}
          reload={reload}
          done={(by, answer) => {
            setTaken({ amount: taking.refund.amount_minor, by });
            answered(answer);
          }}
          close={() => {
            setTaking(null);
          }}
        />
      )}
    </>
  );
}

function TopupLink({ id }: { id: string }) {
  return (
    <Link to={`${financeViewPath("deposits")}?topup=${id}`}>
      <bdi dir="ltr" className="staff-mono">
        {id.slice(0, 8)}
      </bdi>
    </Link>
  );
}

/** Who took refunded money back, why and when. */
export function TakenBack({
  staff,
  reason,
  at,
}: {
  staff: string;
  reason: string;
  at: string;
}) {
  const { t } = useI18n("wallet");
  return (
    <div className="finance-review-record finance-cell">
      <strong className="staff-small">
        {t("takeBack.by", {
          defaultValue: "Taken back by {{name}}",
          name:
            staff ||
            t("paymentReview.staff", { defaultValue: "PLAYORA staff" }),
        })}
      </strong>
      <p className="staff-small">
        <bdi>{reason}</bdi>
      </p>
      <span className="staff-small staff-subtle">
        <LocalTime value={at} />
      </span>
    </div>
  );
}

function TakeBackDialog({
  user,
  name,
  taking: { refund, then },
  section,
  reload,
  done,
  close,
}: {
  user: string;
  name: string;
  taking: Taking;
  section: RefObject<HTMLElement | null>;
  reload: () => void;
  done: (by: Taken, answer: Answer) => void;
  close: () => void;
}) {
  const { t, locale } = useI18n("wallet");
  return (
    <DecisionDialog
      title={t("takeBack.question", {
        defaultValue: "Take back {{value}} from {{name}}?",
        value: usd(refund.amount_minor, locale),
        name,
      })}
      about={t(`takeBack.about.${then}`, {
        defaultValue: aboutWords.get(then),
        name,
      })}
      reasonLabel={t("takeBack.reason", {
        defaultValue: "Why you take it back",
      })}
      checkLabel={t("takeBack.iChecked", {
        defaultValue: "I checked at NOWPayments that this payment was refunded",
      })}
      confirm={
        then === "resumes"
          ? t("takeBack.confirmResume", {
              defaultValue: "Take back and resume",
            })
          : t("takeBack.confirm", { defaultValue: "Take back" })
      }
      confirming={t("takeBack.taking", { defaultValue: "Taking back…" })}
      refusals={
        new Map([
          [
            "wallet_insufficient",
            t("takeBack.cashGone", {
              defaultValue:
                "There isn't enough available cash any more. Nothing was taken.",
            }),
          ],
          [
            "refund_taken_back",
            t("takeBack.already", {
              defaultValue:
                "Someone else already took this money back. Nothing was taken again.",
            }),
          ],
          [
            "topup_payment_changed",
            t("takeBack.changed", {
              defaultValue:
                "Something changed since you opened this window. Nothing was taken. Close it and check the wallet again.",
            }),
          ],
        ])
      }
      send={async (decision) => {
        const answer = await post(
          `/admin/finance/wallets/${user}/refunds/${refund.record_id}/take-back`,
          { ...decision, amount_minor: refund.amount_minor },
          takenSchema,
        );
        const by = answer.activity.entries.find(
          (entry) =>
            entry.kind === "topup_takeback" &&
            entry.reference_id === refund.record_id,
        );
        if (by) done(by, answer);
      }}
      section={section}
      reload={reload}
      close={close}
    />
  );
}
