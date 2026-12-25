import { useEffect, useId, useRef, useState, type RefObject } from "react";
import { Trans } from "react-i18next";
import { CardHead } from "../admin/staff-page";
import { Check, ErrorNotice, Text } from "../catalog/controls";
import { APIError, post } from "../identity/api";
import { useI18n } from "../i18n/provider";
import { localizedText } from "../i18n/message";
import type { Translator } from "../i18n/runtime";
import type { Locale } from "../i18n/locale";
import { useResource } from "../orders/resource";
import { paymentStateLabel } from "../payments/labels";
import { networkLabel } from "../payments/routes";
import { Link } from "../portal-router";
import { useActionValidation } from "../ui/action-validation";
import { RegionError } from "../ui/feedback";
import { FieldValidation, type FieldIssue } from "../ui/form-validation";
import { LocalTime } from "../ui/local-time";
import { isAmount } from "../ui/money";
import { Note } from "../ui/note";
import { Button } from "../ui/primitives";
import { canReceiveFocus, Dialog } from "../ui/primitives/dialog";
import { z } from "../validation";
import {
  depositsSchema,
  topupKind,
  usd,
  type Deposit,
  type TopupPayment,
} from "./model";
import { moneyText } from "./presentation";
import "../payments/finance.css";

const refunded = (payment: TopupPayment) =>
  payment.kind === "refunded" || payment.kind === "refunded_unpaid";
/** Money nobody has decided on yet. */
const waiting = (payment: TopupPayment) =>
  !payment.credit && !refunded(payment) && payment.kind !== "too_small";
/** A credited top-up with uncredited money is in Finance review too. */
export const depositState = (item: Deposit) =>
  item.payments.some(waiting) ? "review" : item.state;

/** One whole sentence per case, so every language can word it freely. */
const lines: Record<z.infer<typeof topupKind>, [open: string, done: string]> = {
  partial: [
    "Partly paid: {{value}} of {{amount}}",
    "{{value}} of {{amount}} credited",
  ],
  late: ["Paid late: {{value}}", "Late payment of {{value}} credited"],
  overpaid: ["Paid too much: {{value}} extra", "Extra {{value}} credited"],
  extra_partial: [
    "Extra payment, partial: {{value}}",
    "Extra payment of {{value}} credited",
  ],
  extra_full: [
    "Extra payment, full: {{value}}",
    "Extra payment of {{value}} credited",
  ],
  full: ["Paid in full: {{value}}", "Payment of {{value}} credited"],
  unknown: ["Amount received is not known", ""],
  refunded: ["Refunded at NOWPayments: {{value}}", ""],
  refunded_unpaid: ["Refunded at NOWPayments before it was credited", ""],
  too_small: ["Less than one cent arrived", ""],
};
const reasons: Record<z.infer<typeof topupKind>, string> = {
  partial:
    "Partly paid. The customer sent less than the top-up asked for. Nothing was credited yet.",
  late: "Paid late. The money arrived after the payment link expired. Nothing was credited yet.",
  overpaid:
    "Paid too much. The top-up was credited. The extra {{value}} was not.",
  extra_partial:
    "Extra payment, partial. Another payment already credited this top-up. This one was only partly paid and was not credited.",
  extra_full:
    "Extra payment, full. Another payment already credited this top-up. This one was paid in full and was not credited.",
  full: "Paid in full, but not credited automatically. Nothing was credited yet.",
  unknown:
    "NOWPayments did not report a usable amount, so it can't be credited yet.",
  refunded:
    "NOWPayments reports this payment as refunded after it was credited. There is nothing to credit. {{name}}'s wallet is paused.",
  refunded_unpaid:
    "NOWPayments reports this payment as refunded before it was credited. There is nothing to credit.",
  too_small:
    "Less than one cent arrived with this payment, so there is nothing to credit.",
};

const value = (payment: TopupPayment, locale: Locale) =>
  usd(payment.value_minor || "0", locale);
const customerName = (item: Deposit) =>
  item.person.display_name || item.person.email || item.user_id.slice(0, 8);

function paymentLine(
  item: Deposit,
  payment: TopupPayment,
  t: Translator,
  locale: Locale,
) {
  const done = payment.credit && !refunded(payment);
  return t(
    `wallet:paymentReview.${done ? "creditedLine" : "line"}.${payment.kind}`,
    {
      defaultValue: lines[payment.kind][done ? 1 : 0],
      // Plain text here (the Amount column is the money), but a figure stays whole.
      value: value(payment, locale).replaceAll(" ", "\u00a0"),
      amount: usd(item.amount_minor, locale).replaceAll(" ", "\u00a0"),
    },
  );
}

/** The table's second line and button for a top-up with money to look at. */
export function PaymentStatus({
  item,
  review,
}: {
  item: Deposit;
  review: () => void;
}) {
  const { t, locale } = useI18n("wallet");
  const first = item.payments[0];
  if (!first) return null;
  const undecided = item.payments.filter(waiting);
  return (
    <>
      {(undecided.length ? undecided : [first]).map((payment) => (
        <span key={payment.record_id} className="staff-small">
          {paymentLine(item, payment, t, locale)}
        </span>
      ))}
      <button
        type="button"
        className="btn"
        data-variant="secondary"
        data-size="sm"
        aria-describedby={`topup-ref-${item.id}`}
        onClick={review}
      >
        {first.credit && !refunded(first)
          ? t("paymentReview.view", { defaultValue: "View payment" })
          : t("paymentReview.review", { defaultValue: "Review payment" })}
      </button>
    </>
  );
}

/** The opened payments of one top-up, always read fresh for that top-up. */
export function PaymentReview({
  id,
  topup,
  asked,
  close,
  changed,
}: {
  id: string;
  topup: string;
  /** Counts the presses of "Review payment"; every one comes back here. */
  asked: number;
  close: () => void;
  changed: () => void;
}) {
  const { t } = useI18n("wallet");
  const resource = useResource(
    `/admin/finance/deposits?topup=${topup}`,
    depositsSchema,
  );
  const region = useRef<HTMLElement>(null);
  // The window keeps the payment it was opened with. It lives here, because the
  // payment itself can go away while the section reads it again.
  const [crediting, setCrediting] = useState<{
    payment: TopupPayment;
    name: string;
  } | null>(null);
  const reload = () => {
    resource.reload();
    changed();
  };
  useEffect(() => {
    // "Review payment" moves the view and the focus to this section.
    region.current?.scrollIntoView({ block: "start" });
    region.current?.focus({ preventScroll: true });
  }, [asked]);
  const loaded = !!resource.data || !!resource.error;
  useEffect(() => {
    // The page can only scroll this far once the payment has its full height.
    if (loaded) region.current?.scrollIntoView({ block: "start" });
  }, [loaded]);
  const item = resource.data?.topups[0];
  const done = !!item?.payments[0]?.credit && !item.payments.some(refunded);
  return (
    <section
      id={id}
      ref={region}
      tabIndex={-1}
      className="ui-card finance-card finance-review"
      aria-labelledby={`${id}-heading`}
    >
      <CardHead
        id={`${id}-heading`}
        title={
          done
            ? t("paymentReview.creditedTitle", {
                defaultValue: "Payment credited",
              })
            : t("paymentReview.title", { defaultValue: "Payment to review" })
        }
        note={
          <>
            {t("staffHistory.topUpLabel", { defaultValue: "Top-up" })}{" "}
            <bdi dir="ltr" className="staff-mono">
              {topup.slice(0, 8)}
            </bdi>
          </>
        }
      >
        <button
          type="button"
          className="btn"
          data-variant="quiet"
          data-size="sm"
          onClick={close}
        >
          {t("paymentReview.close", { defaultValue: "Close payment review" })}
        </button>
      </CardHead>
      {resource.error ? (
        <RegionError
          error={resource.error}
          message={t("paymentReview.couldNotLoad", {
            defaultValue: "We couldn't load this payment.",
          })}
          retry={resource.reload}
          busy={resource.loading}
        />
      ) : item?.payments.length ? (
        item.payments.map((payment) => (
          <Payment
            key={payment.record_id}
            item={item}
            payment={payment}
            loading={resource.loading}
            reload={reload}
            credit={() => {
              setCrediting({ payment, name: customerName(item) });
            }}
          />
        ))
      ) : resource.data ? (
        <p className="staff-panel-line" role="status">
          {t("paymentReview.nothingLeft", {
            defaultValue: "This top-up has no payment to review any more.",
          })}
        </p>
      ) : (
        <p className="staff-panel-line" role="status">
          {t("paymentReview.loading", { defaultValue: "Loading payment…" })}
        </p>
      )}
      {crediting && (
        <CreditDialog
          topup={topup}
          payment={crediting.payment}
          name={crediting.name}
          section={region}
          reload={reload}
          close={() => {
            setCrediting(null);
          }}
        />
      )}
    </section>
  );
}

function Payment({
  item,
  payment,
  loading,
  reload,
  credit: openCredit,
}: {
  item: Deposit;
  payment: TopupPayment;
  loading: boolean;
  reload: () => void;
  credit: () => void;
}) {
  const { t, i18n, locale, formatDecimal } = useI18n("wallet");
  const name = customerName(item);
  const wallet = `/admin/finance/wallets/${item.user_id}`;
  const openWallet = (
    <Link to={wallet} className="btn" data-variant="secondary" data-size="sm">
      {t("paymentReview.openWallet", { defaultValue: "Open wallet" })}
    </Link>
  );
  const amount = value(payment, locale);
  const why = t(`paymentReview.why.${payment.kind}`, {
    defaultValue: reasons[payment.kind],
    value: amount,
    name,
  });
  const coin = (raw: string) => (
    <bdi dir="ltr" className="staff-mono">
      {isAmount(raw) ? formatDecimal(raw) : raw}{" "}
      {payment.currency.toUpperCase()}
    </bdi>
  );
  const reported = isAmount(payment.received) && Number(payment.received) > 0;
  const { credit } = payment;
  return (
    <div className="finance-review-payment">
      {credit && !refunded(payment) ? (
        <Note tone="success" action={openWallet}>
          <Trans
            i18n={i18n}
            t={t}
            i18nKey="paymentReview.creditedOn"
            defaults="<money>{{value}}</money> credited to {{name}} as cash on <date/>."
            values={{ value: amount, name }}
            components={{
              money: <span className="money" />,
              date: <LocalTime value={credit.created_at} />,
            }}
          />
        </Note>
      ) : payment.kind === "unknown" ? (
        <UnknownAmount payment={payment} why={why} reload={reload} />
      ) : (
        <Note
          tone={refunded(payment) ? "warning" : "info"}
          action={refunded(payment) ? openWallet : undefined}
        >
          {moneyText(why)}
        </Note>
      )}
      <dl className="finance-facts finance-review-facts">
        <div>
          <dt>
            {t("staffHistory.customerColumn", { defaultValue: "Customer" })}
          </dt>
          <dd>
            <Link to={wallet}>
              <bdi>{name}</bdi>
            </Link>
          </dd>
        </div>
        <div>
          <dt>
            {t("paymentReview.askedFor", { defaultValue: "Top-up asked for" })}
          </dt>
          <dd className="staff-money">{usd(item.amount_minor, locale)}</dd>
        </div>
        <div>
          <dt>
            {credit
              ? t("paymentReview.creditedTotal", {
                  defaultValue: "Credited in total",
                })
              : t("paymentReview.alreadyCredited", {
                  defaultValue: "Already credited",
                })}
          </dt>
          <dd className="staff-money">{usd(item.credited_minor, locale)}</dd>
        </div>
        <div>
          <dt>{t("paymentReview.payment", { defaultValue: "Payment" })}</dt>
          <dd>
            <bdi dir="ltr" className="staff-mono">
              {payment.payment_id}
            </bdi>
            {payment.arrived_at && (
              <span className="finance-review-arrived staff-small staff-subtle">
                <Trans
                  i18n={i18n}
                  t={t}
                  i18nKey="paymentReview.arrived"
                  defaults="Arrived <date/>"
                  components={{
                    date: <LocalTime value={payment.arrived_at} />,
                  }}
                />
              </span>
            )}
          </dd>
        </div>
        <div>
          <dt>{t("paymentReview.received", { defaultValue: "Received" })}</dt>
          <dd>
            {reported ? (
              <Trans
                i18n={i18n}
                t={t}
                i18nKey="paymentReview.receivedOn"
                defaults="<coin/> on {{network}}"
                values={{ network: networkLabel(payment.network) }}
                components={{ coin: coin(payment.received) }}
              />
            ) : (
              <span className="staff-subtle">
                {t("paymentReview.notReported", {
                  defaultValue: "Not reported",
                })}
              </span>
            )}
          </dd>
        </div>
        <div>
          <dt>
            {payment.kind === "overpaid"
              ? t("paymentReview.extraInUsd", { defaultValue: "Extra, in USD" })
              : t("paymentReview.receivedInUsd", {
                  defaultValue: "Received, in USD",
                })}
          </dt>
          <dd>
            {payment.value_minor ? (
              <span className="staff-money">{amount}</span>
            ) : (
              <span className="staff-subtle">
                {t("paymentReview.notKnown", { defaultValue: "Not known" })}
              </span>
            )}
          </dd>
        </div>
        <div>
          <dt>{t("paymentReview.expected", { defaultValue: "Expected" })}</dt>
          <dd>{coin(payment.expected)}</dd>
        </div>
        <div>
          <dt>
            {t("paymentReview.providerStatus", {
              defaultValue: "Status at NOWPayments",
            })}
          </dt>
          <dd>{paymentStateLabel(payment.status, t)}</dd>
        </div>
      </dl>
      {payment.creditable && (
        <div className="finance-review-credit">
          <p className="staff-small">
            {payment.unanswered
              ? t("paymentReview.checkFirstOld", {
                  defaultValue:
                    "NOWPayments didn't answer our last check, so these figures may be old. Check the payment there first. The customer can spend or withdraw this cash.",
                })
              : t("paymentReview.checkFirst", {
                  defaultValue:
                    "Check the payment at NOWPayments first. The customer can spend or withdraw this cash.",
                })}
          </p>
          <Button
            className="btn"
            // Never offered on an amount that is still being read again.
            busy={loading}
            busyLabel={t("paymentReview.checking", {
              defaultValue: "Checking…",
            })}
            onClick={openCredit}
          >
            {t("paymentReview.creditAsCash", {
              defaultValue: "Credit {{value}} as cash",
              value: amount,
            })}
          </Button>
        </div>
      )}
      {credit && (
        <div className="finance-panel finance-review-record">
          <strong className="staff-small">
            {t("paymentReview.creditedBy", {
              defaultValue: "Credited by {{name}}",
              name:
                credit.staff ||
                t("paymentReview.staff", { defaultValue: "PLAYORA staff" }),
            })}
          </strong>
          <p className="staff-small">
            <bdi>{credit.reason}</bdi>
          </p>
          <span className="staff-small staff-subtle">
            <LocalTime value={credit.created_at} />
          </span>
        </div>
      )}
    </div>
  );
}

function UnknownAmount({
  payment,
  why,
  reload,
}: {
  payment: TopupPayment;
  why: string;
  reload: () => void;
}) {
  const { t, i18n } = useI18n("wallet");
  // The answer before the check; a later one means the check has finished.
  const [asked, setAsked] = useState("");
  const [tries, setTries] = useState(0);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const answered = !!asked && payment.checked_at !== asked;
  const busy = sending || (!!asked && !answered && tries > 0);
  // The check failed at NOWPayments, or nothing came back in time.
  const silent = answered ? payment.unanswered : !!asked && !busy && !error;
  const latest = useRef(reload);
  useEffect(() => {
    latest.current = reload;
  }, [reload]);
  useEffect(() => {
    // The worker asks NOWPayments; read the record until its answer is there.
    if (sending || !asked || answered || tries <= 0) return;
    const timer = window.setTimeout(() => {
      setTries((left) => left - 1);
      latest.current();
    }, 2000);
    return () => {
      window.clearTimeout(timer);
    };
  }, [sending, asked, answered, tries]);
  async function again() {
    if (busy) return;
    setSending(true);
    setError(null);
    try {
      await post(
        "/admin/finance/reconcile",
        {
          payment_id: payment.payment_id,
          reason: "Checked again from Wallet deposits.",
        },
        z.object({ queued: z.boolean() }),
      );
      setAsked(payment.checked_at);
      setTries(15);
    } catch (cause) {
      setError(cause);
    } finally {
      setSending(false);
    }
  }
  return (
    <>
      <Note
        tone="warning"
        action={
          <Button
            className="btn"
            variant="secondary"
            data-size="sm"
            busy={busy}
            busyLabel={t("paymentReview.checking", {
              defaultValue: "Checking…",
            })}
            onClick={() => void again()}
          >
            {t("paymentReview.checkAgain", {
              defaultValue: "Check payment again",
            })}
          </Button>
        }
      >
        {silent ? (
          t("paymentReview.noAnswer", {
            defaultValue:
              "NOWPayments didn't answer. Try again in a few minutes.",
          })
        ) : answered ? (
          <Trans
            i18n={i18n}
            t={t}
            i18nKey="paymentReview.checkedAgain"
            defaults="Checked again on <date/>. NOWPayments still reports no usable amount, so it can't be credited yet."
            components={{ date: <LocalTime value={payment.checked_at} /> }}
          />
        ) : (
          why
        )}
      </Note>
      <ErrorNotice error={error} />
    </>
  );
}

function CreditDialog({
  topup,
  payment,
  name,
  section,
  reload,
  close,
}: {
  topup: string;
  payment: TopupPayment;
  name: string;
  section: RefObject<HTMLElement | null>;
  reload: () => void;
  close: () => void;
}) {
  const { t, locale } = useI18n("wallet");
  // One key for this window: a repeat after a lost answer is the same credit.
  const [key] = useState(() => crypto.randomUUID());
  const [reason, setReason] = useState("");
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const lock = useRef(false);
  // Once decided, the button that opened this window goes away.
  const decided = useRef(false);
  const back = useRef<HTMLButtonElement>(null);
  const form = useActionValidation();
  const note = useId();
  const amount = value(payment, locale);
  const code = error instanceof APIError ? error.code : "";
  const ended =
    code === "topup_payment_credited" || code === "topup_payment_changed";
  useEffect(() => {
    // The credit button is gone; keep the focus inside the window.
    if (ended) back.current?.focus();
  }, [ended]);
  async function credit() {
    if (lock.current) return;
    const issues: FieldIssue[] = [];
    if (reason.trim().length < 10)
      issues.push({
        path: "reason",
        message: localizedText("wallet:paymentReview.shortReason", {
          defaultValue: "Write at least 10 characters.",
        }),
      });
    if (!checked)
      issues.push({
        path: "checked",
        message: localizedText("ui:consentCheckbox.tickThisBoxToContinue", {
          defaultValue: "Tick this box to continue.",
        }),
      });
    if (!form.check(issues)) return;
    lock.current = true;
    setBusy(true);
    setError(null);
    try {
      await post(
        `/admin/finance/deposits/${topup}/payments/${payment.record_id}/credit`,
        {
          request_key: key,
          amount_minor: payment.value_minor,
          reason: reason.trim(),
          checked: true,
        },
        depositsSchema,
      );
      decided.current = true;
      close();
      reload();
    } catch (cause) {
      setError(cause);
      // Read the new amount before the credit is offered again.
      if (
        cause instanceof APIError &&
        ["topup_payment_credited", "topup_payment_changed"].includes(cause.code)
      ) {
        decided.current = true;
        reload();
      }
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <Dialog
      size="md"
      money
      className="staff-dialog"
      title={t("paymentReview.creditQuestion", {
        defaultValue: "Credit {{value}} to {{name}}?",
        value: amount,
        name,
      })}
      closeLabel={t("ui:detailDialog.close", { defaultValue: "Close" })}
      closeDisabled={busy}
      initialFocus="heading"
      returnFocus={(opener) => {
        if (!decided.current && canReceiveFocus(opener)) opener.focus();
        else section.current?.focus({ preventScroll: true });
      }}
      onCancel={() => {
        if (!busy) close();
      }}
    >
      <p className="staff-muted" id={note}>
        {t("paymentReview.cannotBeUndone", {
          defaultValue:
            "This can't be undone. The money goes to {{name}}'s wallet as cash. This payment can't be credited again.",
          name,
        })}
      </p>
      <FieldValidation value={form.validation}>
        <fieldset
          className="finance-form"
          disabled={busy || ended}
          aria-describedby={note}
        >
          <Text
            name="reason"
            label={t("paymentReview.reason", {
              defaultValue: "Why you credit it",
            })}
            multiline
            value={reason}
            change={setReason}
            maxLength={2000}
            help={t("paymentReview.reasonHelp", {
              defaultValue: "Only staff see this. At least 10 characters.",
            })}
          />
          <Check
            name="checked"
            label={t("paymentReview.iChecked", {
              defaultValue:
                "I checked this payment and the amount at NOWPayments",
            })}
            value={checked}
            change={setChecked}
          />
        </fieldset>
      </FieldValidation>
      {code === "topup_payment_credited" ? (
        <Note tone="danger">
          {t("paymentReview.creditedMeanwhile", {
            defaultValue:
              "Someone else already credited this payment. Nothing was credited again.",
          })}
        </Note>
      ) : code === "topup_payment_changed" ? (
        <Note tone="danger">
          {t("paymentReview.changedMeanwhile", {
            defaultValue:
              "This payment changed since you opened it. Nothing was credited. Close this window and check the new amount.",
          })}
        </Note>
      ) : (
        <ErrorNotice error={error} />
      )}
      <div className="staff-dialog-foot">
        <button
          ref={back}
          type="button"
          className="btn"
          data-variant="quiet"
          disabled={busy}
          onClick={close}
        >
          {ended
            ? t("ui:detailDialog.close", { defaultValue: "Close" })
            : t("paymentReview.back", { defaultValue: "Back" })}
        </button>
        {!ended && (
          <Button
            className="btn"
            onClick={() => void credit()}
            busy={busy}
            busyLabel={t("paymentReview.crediting", {
              defaultValue: "Crediting…",
            })}
          >
            {t("paymentReview.credit", {
              defaultValue: "Credit {{value}}",
              value: amount,
            })}
          </Button>
        )}
      </div>
    </Dialog>
  );
}
