import { moneyValue, localizedText } from "../i18n/message";
import { Trans } from "react-i18next";
import { createTranslator, type Translator } from "../i18n/runtime";
import { useI18n } from "../i18n/provider";
import { LocalTime } from "../ui/local-time";
import { useCallback, useContext, useId, useRef, useState } from "react";
import { Action, ErrorNotice, Text } from "../catalog/controls";
import MoneyInput from "../catalog/money-input";
import { APIError, post } from "../identity/api";
import { Link } from "../portal-router";
import { FormDialog } from "../support/forms/dialog";
import { ActionFields, rejectInvalidFields } from "../ui/action-fields";
import { FieldValidation, fieldError } from "../ui/form-validation";
import { textLimitIssues } from "../ui/text-limits";
import { refreshWallet } from "../wallet/model";
import { earningsSchema, type Earnings } from "./model";

const ended = new Set(["cancelled", "rejected", "expired"]);

/** The accepted amount staff can lower, if the booster ever accepted one. */
export function agreedPay(item: Earnings) {
  if (item.agreement.state === "accepted") return item.agreement.net_minor;
  return item.accepted_agreement?.net_minor ?? "";
}

/** Why final pay applies here, or "" when the normal path does. */
export function finalPayCause(item: Earnings) {
  if (item.released) return "";
  if (ended.has(item.order_state)) return "cancelled";
  if (!item.current) return "replaced";
  // A running order's pay changes only through an offer the booster accepts.
  if (item.settlement_required && item.order_state === "completed")
    return "refunded";
  return "";
}

export const alias = (item: Earnings, t: Translator = createTranslator("en")) =>
  item.booster_name ||
  t("earnings:copy.theBooster", { defaultValue: "The booster" });

type Choice = "" | "full" | "part" | "none";

function ChoiceGroup({
  legend,
  value,
  change,
  options,
}: {
  legend: string;
  value: Choice;
  change: (value: Choice) => void;
  options: readonly (readonly [Choice, string])[];
}) {
  const { t, locale } = useI18n("ui");
  const id = useId();
  const validation = useContext(FieldValidation);
  const register = validation?.register;
  const first = useCallback(
    (input: HTMLInputElement | null) => {
      if (input && register)
        return register({ name: "final_choice", id: id + "-0", label: legend });
    },
    [id, legend, register],
  );
  const error = fieldError(validation, "final_choice", t, locale);
  return (
    <fieldset
      className="catalog-choices final-pay-choices"
      aria-describedby={error ? id + "-error" : undefined}
      aria-invalid={error ? true : undefined}
    >
      <legend>{legend}</legend>
      {options.map(([key, label], index) => (
        <label
          className="catalog-check"
          key={key}
          htmlFor={`${id}-${String(index)}`}
        >
          <input
            ref={index === 0 ? first : undefined}
            id={`${id}-${String(index)}`}
            type="radio"
            name={id}
            checked={value === key}
            onChange={() => {
              change(key);
              validation?.correct("final_choice");
            }}
          />
          {label}
        </label>
      ))}
      {error && (
        <p className="field-error" id={id + "-error"}>
          {error}
        </p>
      )}
    </fieldset>
  );
}

/** Staff set the booster's final pay alone, then pay it out in the same step. */
export function FinalPayPanel({
  item,
  reload,
}: {
  item: Earnings;
  reload: () => void;
}) {
  const { t, i18n, formatMoney } = useI18n("earnings");
  const agreed = agreedPay(item);
  const name = alias(item, t);
  const [choice, setChoice] = useState<Choice>("");
  const [part, setPart] = useState("");
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [requestKey] = useState(() => crypto.randomUUID());
  const lock = useRef(false);
  const amount =
    choice === "full"
      ? agreed
      : choice === "none"
        ? "0"
        : choice === "part"
          ? part
          : "";
  const refundPending = item.release_blocks.includes(
    "financial_review_pending",
  );
  const caseOpen = item.release_blocks.includes("service_review_open");
  if (!agreed)
    return (
      <section className="final-pay" aria-labelledby="final-pay-heading">
        <h3 id="final-pay-heading">
          {t("finalPay.setFinalPay", { defaultValue: "Set final pay" })}
        </h3>
        <p>
          {t("earnings:finalPay.neverAccepted", {
            defaultValue:
              "{{name}} never accepted pay for this order, so there is nothing to pay. Withdraw the offer instead.",
            name: name,
          })}
        </p>
      </section>
    );
  const top = BigInt(agreed) - 1n;
  function check() {
    const partValid = /^\d+$/.test(part);
    rejectInvalidFields(
      [
        ...(choice
          ? []
          : [
              {
                path: "final_choice",
                message: localizedText("earnings:copy.chooseFullPartOrNone", {
                  defaultValue: "Choose Full, Part or None.",
                }),
              },
            ]),
        ...(choice === "part" && !partValid
          ? [
              {
                path: "net_minor",
                message: localizedText("earnings:copy.enterAnAmountSuchAs850", {
                  defaultValue: "Enter an amount, such as 8.50.",
                }),
              },
            ]
          : choice === "part" && BigInt(part) === 0n
            ? [
                {
                  path: "net_minor",
                  message: localizedText("earnings:copy.forNoPayChooseNone", {
                    defaultValue: "For no pay, choose None.",
                  }),
                },
              ]
            : choice === "part" && BigInt(part) >= BigInt(agreed)
              ? [
                  {
                    path: "net_minor",
                    message: localizedText(
                      "earnings:sentences.enterLessThanOrChooseFull",
                      {
                        defaultValue:
                          "Enter less than {{amount}}, or choose Full.",
                        amount: moneyValue(agreed),
                      },
                    ),
                  },
                ]
              : []),
        ...textLimitIssues("reason", reason, 2000, localizedText, {
          count: 10,
          message: localizedText("earnings:copy.writeAtLeast10Characters", {
            defaultValue: "Write at least 10 characters.",
          }),
        }),
        ...textLimitIssues("evidence", note, 2000, localizedText),
      ],
      t,
    );
  }
  async function send() {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError(null);
    try {
      await post(
        `/admin/finance/booster-earnings/${item.id}/final`,
        {
          version: item.version,
          agreement_id: item.agreement.id,
          refunds_digest: item.refunds_digest ?? "",
          request_key: requestKey,
          net_minor: amount,
          reason,
          evidence: note,
          release: true,
        },
        earningsSchema,
      );
      setConfirming(false);
      refreshWallet();
      reload();
    } catch (cause) {
      setConfirming(false);
      setError(cause);
      if (
        cause instanceof APIError &&
        ["pay_offer_changed", "pay_case_open"].includes(cause.code)
      )
        reload();
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  const zero = amount === "0";
  const summary = !choice
    ? ""
    : zero
      ? t("earnings:sentences.getsNothingTheirPayForThisOrderCloses", {
          defaultValue:
            "{{name}} gets nothing. Their pay for this order closes.",
          name: name,
        })
      : !/^\d+$/.test(amount)
        ? ""
        : refundPending
          ? t("earnings:sentences.getsOnceTheCustomerSRefundFinishes", {
              defaultValue:
                "{{name}} gets {{amount}} once the customer's refund finishes.",
              name: name,
              amount: formatMoney(amount),
            })
          : t("earnings:sentences.getsPaidToTheirWalletNow", {
              defaultValue:
                "{{name}} gets {{amount}}, paid to their wallet now.",
              name: name,
              amount: formatMoney(amount),
            });
  // While a customer refund is still processing, saving pays nothing yet.
  const later = refundPending && !zero;
  const button =
    !choice || (choice === "part" && !/^\d+$/.test(part))
      ? t("earnings:copy.setFinalPay", { defaultValue: "Set final pay" })
      : zero
        ? t("earnings:copy.closeWithNoPay", {
            defaultValue: "Close with no pay",
          })
        : later
          ? t("earnings:sentences.setFinalPayTo", {
              defaultValue: "Set final pay to {{amount}}",
              amount: formatMoney(amount),
            })
          : t("earnings:sentences.pay", {
              defaultValue: "Pay {{amount}}",
              amount: formatMoney(amount),
            });
  const fieldless = !(error instanceof APIError && error.issues.length);
  return (
    <ActionFields error={error} busy={busy}>
      <section className="final-pay" aria-labelledby="final-pay-heading">
        <h3 id="final-pay-heading">
          {t("finalPay.setFinalPay", { defaultValue: "Set final pay" })}
        </h3>
        <p className="final-pay-agreed">
          <Trans
            i18n={i18n}
            t={t}
            i18nKey="earnings:finalPay.agreedAmount"
            defaults="Agreed pay: <money>{{amount}}</money>"
            values={{ amount: formatMoney(agreed) }}
            components={{ money: <span className="money" /> }}
          />
        </p>
        {caseOpen ? (
          <p role="alert">
            {t("earnings:finalPay.closeCaseFirst", {
              defaultValue: "Close the open case on this order first.",
            })}{" "}
            <Link to={`/admin/orders/${item.order_id}?section=payment`}>
              {t("finalPay.openCase", { defaultValue: "Open case" })}
            </Link>
          </p>
        ) : (
          <fieldset disabled={busy}>
            <legend className="sr-only">
              {t("finalPay.finalPay", { defaultValue: "Final pay" })}
            </legend>
            <ChoiceGroup
              legend={t("earnings:sentences.howMuchDoesGet", {
                defaultValue: "How much does {{name}} get?",
                name: name,
              })}
              value={choice}
              change={setChoice}
              options={[
                [
                  "full",
                  t("earnings:finalPay.fullAmount", {
                    defaultValue: "Full, {{amount}}",
                    amount: formatMoney(agreed),
                  }),
                ],
                ["part", t("earnings:copy.part", { defaultValue: "Part" })],
                [
                  "none",
                  t("earnings:finalPay.noneAmount", {
                    defaultValue: "None, {{amount}}",
                    amount: formatMoney("0"),
                  }),
                ],
              ]}
            />
            {choice === "part" && (
              <div className="final-pay-part">
                <MoneyInput
                  name="net_minor"
                  label={t("finalPay.amount", { defaultValue: "Amount" })}
                  currency="USD"
                  precision={2}
                  value={part}
                  change={setPart}
                  help={t("earnings:sentences.fromTo", {
                    defaultValue: "From {{amount}} to {{amount2}}.",
                    amount: formatMoney("1"),
                    amount2: formatMoney(top.toString()),
                  })}
                />
              </div>
            )}
            <Text
              name="reason"
              label={t("finalPay.whyTheBoosterSeesThis", {
                defaultValue: "Why (the booster sees this)",
              })}
              multiline
              value={reason}
              change={setReason}
              help={t("finalPay.atLeast10Characters", {
                defaultValue: "At least 10 characters.",
              })}
            />
            <Text
              name="evidence"
              label={t("finalPay.staffNoteOptional", {
                defaultValue: "Staff note (optional)",
              })}
              multiline
              value={note}
              change={setNote}
              help={t("finalPay.onlyStaffSeeThis", {
                defaultValue: "Only staff see this.",
              })}
            />
            {summary && <p className="final-pay-summary">{summary}</p>}
            {fieldless && <ErrorNotice error={error} />}
            <Action
              variant="primary"
              onClick={() => {
                try {
                  check();
                  setError(null);
                  setConfirming(true);
                } catch (cause) {
                  setError(cause);
                }
              }}
            >
              {button}
            </Action>
          </fieldset>
        )}
        {confirming && (
          <FormDialog
            money
            title={
              zero
                ? t("earnings:sentences.closeSPayWithNothing", {
                    defaultValue: "Close {{name}}'s pay with nothing?",
                    name: name,
                  })
                : later
                  ? t("earnings:sentences.setSFinalPayTo", {
                      defaultValue: "Set {{name}}'s final pay to {{amount}}?",
                      name: name,
                      amount: formatMoney(amount),
                    })
                  : t("earnings:sentences.pay2", {
                      defaultValue: "Pay {{name}} {{amount}}?",
                      name: name,
                      amount: formatMoney(amount),
                    })
            }
            close={() => {
              if (!busy) setConfirming(false);
            }}
          >
            <dl className="final-pay-facts">
              <div>
                <dt>{t("finalPay.order", { defaultValue: "Order" })}</dt>
                <dd>{item.order_id.slice(0, 8)}</dd>
              </div>
              <div>
                <dt>{t("finalPay.agreed", { defaultValue: "Agreed" })}</dt>
                <dd>{formatMoney(agreed)}</dd>
              </div>
              <div>
                <dt>{t("finalPay.final", { defaultValue: "Final" })}</dt>
                <dd>{formatMoney(amount)}</dd>
              </div>
              <div>
                <dt>{t("finalPay.why", { defaultValue: "Why" })}</dt>
                <dd>{reason}</dd>
              </div>
            </dl>
            <p>
              {later
                ? t(
                    "earnings:sentences.itSPaidOnceTheCustomerSRefundFinishesIsToldTheAmountAndWhy",
                    {
                      defaultValue:
                        "It's paid once the customer's refund finishes. {{name}} is told the amount and why.",
                      name: name,
                    },
                  )
                : t(
                    "earnings:sentences.thisCanTBeUndoneIsToldTheAmountAndWhy",
                    {
                      defaultValue:
                        "This can't be undone. {{name}} is told the amount and why.",
                      name: name,
                    },
                  )}
            </p>
            <div className="catalog-actions">
              <Action
                variant="primary"
                onClick={() => void send()}
                busy={busy}
                busyLabel={t("earnings:copy.saving", {
                  defaultValue: "Saving…",
                })}
              >
                {zero
                  ? t("earnings:copy.closeWithNoPay", {
                      defaultValue: "Close with no pay",
                    })
                  : later
                    ? t("earnings:copy.save", { defaultValue: "Save" })
                    : t("earnings:copy.payNow", { defaultValue: "Pay now" })}
              </Action>
              <Action
                variant="secondary"
                disabled={busy}
                onClick={() => {
                  setConfirming(false);
                }}
              >
                {t("finalPay.back", { defaultValue: "Back" })}
              </Action>
            </div>
          </FormDialog>
        )}
      </section>
    </ActionFields>
  );
}

/** After final pay is set: the booster sees the amount, the agreed amount and why. */
export function FinalPayOutcome({ item }: { item: Earnings }) {
  const { t, i18n, formatMoney } = useI18n("earnings");
  const amount = item.agreement.net_minor;
  const reason = item.agreement.reason;
  return (
    <section className="final-pay-card" aria-labelledby="final-pay-card">
      <p className="status-chip">
        {t("finalPay.finalPay", { defaultValue: "Final pay" })}
      </p>
      <p className="wallet-figure" id="final-pay-card">
        {formatMoney(amount)}
      </p>
      {item.final_from_minor && (
        <p className="quiet">
          <Trans
            i18n={i18n}
            t={t}
            i18nKey="earnings:finalPay.agreedPrevious"
            defaults="Agreed: <money>{{amount}}</money>"
            values={{ amount: formatMoney(item.final_from_minor) }}
            components={{ money: <span className="money" /> }}
          />
        </p>
      )}
      <p>
        <strong>{t("finalPay.why2", { defaultValue: "Why:" })}</strong> {reason}
      </p>
      <p>
        {item.released ? (
          amount === "0" ? (
            t("earnings:copy.noPayForThisOrder", {
              defaultValue: "No pay for this order.",
            })
          ) : (
            <>
              <Trans
                i18n={i18n}
                t={t}
                i18nKey="earnings:finalPay.paidAt"
                defaults="Paid to your wallet on <time/>."
                components={{
                  time: (
                    <LocalTime
                      value={item.released.released_at}
                      style="date-time"
                    />
                  ),
                }}
              />{" "}
              <Link to="/booster/wallet">
                {t("finalPay.openWallet", { defaultValue: "Open wallet" })}
              </Link>
            </>
          )
        ) : (
          t("earnings:copy.notPaidYetWeLlPayItOnceTheCustomerSRefundFinishes", {
            defaultValue:
              "Not paid yet: we'll pay it once the customer's refund finishes.",
          })
        )}
      </p>
    </section>
  );
}
