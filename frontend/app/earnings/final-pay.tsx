import { moneyValue, localizedText } from "../i18n/message";
import { Trans } from "react-i18next";
import { createTranslator, type Translator } from "../i18n/runtime";
import { useI18n } from "../i18n/provider";
import { LocalTime } from "../ui/local-time";
import {
  useCallback,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import { Action, ErrorNotice, Text } from "../catalog/controls";
import MoneyInput from "../catalog/money-input";
import { APIError, post } from "../identity/api";
import { Link } from "../portal-router";
import { FormDialog } from "../support/forms/dialog";
import { ActionFields, rejectInvalidFields } from "../ui/action-fields";
import { FieldValidation, fieldError } from "../ui/form-validation";
import { separator } from "../ui/separators";
import { textLimitIssues } from "../ui/text-limits";
import { refreshWallet, type CreditFunding } from "../wallet/model";
import {
  earningsSchema,
  refundPending,
  releaseBlockLabel,
  type Earnings,
} from "./model";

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

/** What the customer paid with, in the owner's approval windows (#1076). */
export function CreditPaidFacts({ funding }: { funding: CreditFunding }) {
  const { t, formatMoney } = useI18n("earnings");
  return (
    <dl className="finance-facts">
      <div>
        <dt>
          {t("credit.paidWithSpendingCredit", {
            defaultValue: "Customer paid with spending credit",
          })}
        </dt>
        <dd>
          <span className="staff-money">
            {formatMoney(funding.credit_minor)}
          </span>
        </dd>
      </div>
      <div>
        <dt>
          {t("credit.paidWithCash", {
            defaultValue: "Customer paid with cash",
          })}
        </dt>
        <dd>
          <span className="staff-money">{formatMoney(funding.cash_minor)}</span>
        </dd>
      </div>
    </dl>
  );
}

/**
 * Staff set the booster's final pay alone, then pay it out in the same step.
 * When spending credit paid for the order, only the owner's step pays (#1076).
 */
export function FinalPayPanel({
  item,
  owner = false,
  mode = "set",
  back,
  reload,
}: {
  item: Earnings;
  owner?: boolean;
  /** "change" replaces a final pay that still counts, "again" one that a later refund ended. */
  mode?: "set" | "change" | "again";
  back?: () => void;
  reload: () => void;
}) {
  const { t, i18n, formatMoney } = useI18n("earnings");
  // Not an earlier final amount; the server caps a new one the same way.
  const agreed = (item.final && item.final_from_minor) || agreedPay(item);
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
  const heading = useRef<HTMLHeadingElement>(null);
  // "Change final pay" opened this form in the button's place.
  useEffect(() => {
    if (mode === "change") heading.current?.focus();
  }, [mode]);
  const now = item.agreement.net_minor;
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
  const title =
    mode === "change"
      ? t("finalPay.changeFinalPay", { defaultValue: "Change final pay" })
      : mode === "again"
        ? t("finalPay.setFinalPayAgain", {
            defaultValue: "Set final pay again",
          })
        : t("finalPay.setFinalPay", { defaultValue: "Set final pay" });
  function check() {
    const partValid = /^\d+$/.test(part);
    // After another refund, keeping the amount is a new decision.
    const same = mode === "change" && amount === now;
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
        ...(same
          ? [
              {
                path: choice === "part" ? "net_minor" : "final_choice",
                message: localizedText("earnings:finalPay.sameAmount", {
                  defaultValue:
                    "This is already the final pay. Choose another amount.",
                }),
              },
            ]
          : []),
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
          // The owner approves a changed amount in a step of its own.
          release: !waits,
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
  const credit = zero ? undefined : item.credit_funding;
  const waits = !!credit && (!owner || mode !== "set");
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
          ? credit
            ? t("earnings:credit.getsAfterRefundAndApproval", {
                defaultValue:
                  "{{name}} gets {{amount}} once the customer's refund finishes and the owner approves it.",
                name,
                amount: formatMoney(amount),
              })
            : t("earnings:sentences.getsOnceTheCustomerSRefundFinishes", {
                defaultValue:
                  "{{name}} gets {{amount}} once the customer's refund finishes.",
                name: name,
                amount: formatMoney(amount),
              })
          : waits
            ? t("earnings:credit.getsAfterApproval", {
                defaultValue:
                  "{{name}} gets {{amount}} once the owner approves it.",
                name,
                amount: formatMoney(amount),
              })
            : t("earnings:sentences.getsPaidToTheirWalletNow", {
                defaultValue:
                  "{{name}} gets {{amount}}, paid to their wallet now.",
                name: name,
                amount: formatMoney(amount),
              });
  // While a customer refund is still processing, or the pay needs the owner,
  // saving pays nothing yet.
  const later = !zero && (refundPending || waits);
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
          : credit
            ? t("earnings:credit.approveAndPayAmount", {
                defaultValue: "Approve and pay {{amount}}",
                amount: formatMoney(amount),
              })
            : t("earnings:sentences.pay", {
                defaultValue: "Pay {{amount}}",
                amount: formatMoney(amount),
              });
  const backButton = back && (
    <Action variant="secondary" onClick={back}>
      {t("finalPay.back", { defaultValue: "Back" })}
    </Action>
  );
  const fieldless = !(error instanceof APIError && error.issues.length);
  return (
    <ActionFields error={error} busy={busy}>
      <section className="final-pay" aria-labelledby="final-pay-heading">
        <h3 id="final-pay-heading" ref={heading} tabIndex={-1}>
          {title}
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
          {mode === "change" && (
            <>
              {separator}
              <Trans
                i18n={i18n}
                t={t}
                i18nKey="earnings:finalPay.nowAmount"
                defaults="Final pay now: <money>{{amount}}</money>"
                values={{ amount: formatMoney(now) }}
                components={{ money: <span className="money" /> }}
              />
            </>
          )}
        </p>
        {caseOpen ? (
          <p role="alert">
            {t("earnings:finalPay.closeCaseFirst", {
              defaultValue: "Close the open case on this order first.",
            })}{" "}
            <Link to={`/admin/orders/${item.order_id}?section=payment`}>
              {t("finalPay.openCase", { defaultValue: "Open case" })}
            </Link>{" "}
            {backButton}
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
            <div className="final-pay-row">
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
              {backButton}
            </div>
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
                  : credit
                    ? t("earnings:credit.approveAndPayTitle", {
                        defaultValue: "Approve and pay {{name}} {{amount}}?",
                        name,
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
                <dd className="money">{formatMoney(agreed)}</dd>
              </div>
              {mode === "change" && (
                <div>
                  <dt>
                    {t("finalPay.now", { defaultValue: "Final pay now" })}
                  </dt>
                  <dd className="money">{formatMoney(now)}</dd>
                </div>
              )}
              <div>
                <dt>
                  {mode === "set"
                    ? t("finalPay.final", { defaultValue: "Final" })
                    : t("finalPay.new", { defaultValue: "New final pay" })}
                </dt>
                <dd className="money">{formatMoney(amount)}</dd>
              </div>
              <div>
                <dt>{t("finalPay.why", { defaultValue: "Why" })}</dt>
                <dd>{reason}</dd>
              </div>
            </dl>
            {credit && !later && <CreditPaidFacts funding={credit} />}
            <p>
              {later
                ? credit
                  ? refundPending
                    ? t("earnings:credit.paidAfterRefundAndApproval", {
                        defaultValue:
                          "It's paid once the customer's refund finishes and the owner approves it. {{name}} is told the amount and why.",
                        name,
                      })
                    : t("earnings:credit.paidAfterApproval", {
                        defaultValue:
                          "It's paid once the owner approves it. {{name}} is told the amount and why.",
                        name,
                      })
                  : t(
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
                    : credit
                      ? t("credit.approveAndPay", {
                          defaultValue: "Approve and pay",
                        })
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
        ) : !refundPending(item) ? (
          releaseBlockLabel(item.release_blocks[0] ?? "", false, t)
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
