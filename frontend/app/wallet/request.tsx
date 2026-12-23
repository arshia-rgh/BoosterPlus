import { Trans } from "react-i18next";
import {
  localizedText,
  resolveLocalizedText,
  type LocalizedText,
} from "../i18n/message";
import { topupLabel, withdrawalLabel } from "./labels";
import { useI18n } from "../i18n/provider";
import { Fragment, useEffect, useEffectEvent, useRef, useState } from "react";
import { Icon } from "../ui/icon";
import { Note } from "../ui/note";
import MoneyInput from "../catalog/money-input";
import { Action, Text } from "../catalog/controls";
import { APIError, errorMessage, post } from "../identity/api";
import { useSearchParams } from "../portal-router";
import { ActionFields } from "../ui/action-fields";
import { focusValidationTarget } from "../ui/form-validation";
import { useRecoverFocus } from "../ui/recover-focus";
import { ConsentCheckbox } from "../ui/consent-checkbox";
import { consentIssue } from "../orders/consent-issue";
import {
  refreshWallet,
  topupSchema,
  withdrawalSchema,
  usd,
  type Wallet,
} from "./model";

/** Refusals the server gives once it has looked for the request's key. */
const lookedUp = new Set([
  "payment_invalid",
  "payment_conflict",
  "wallet_insufficient",
  "wallet_frozen",
]);

export function WalletRequest({
  wallet,
  kind,
  complete,
  reload,
  preparing,
  user,
  withdrawing,
  cancel,
  endpoint = "/wallet",
}: {
  wallet: Wallet;
  kind: "topup" | "withdraw";
  complete: (id: string, fresh: boolean) => void;
  preparing: (active: boolean) => void;
  withdrawing: (active: boolean) => void;
  /** Closes the dialog without a request (Cancel / Close). */
  cancel: () => void;
  user: string;
  reload: () => void;
  endpoint?: string;
}) {
  const { t, i18n, locale, formatMinor, formatNumber } = useI18n("wallet");
  const withdraw = kind === "withdraw";
  const booster = endpoint !== "/wallet";
  const [params] = useSearchParams();
  // An order's shortfall opens the top-up prefilled with it (04 §9.2), raised
  // to the minimum top-up when that is higher.
  const [requested] = useState(() => {
    const value = withdraw ? "" : (params.get("amount") ?? "");
    return /^[1-9][0-9]{0,11}$/.test(value) ? value : "";
  });
  const raisedToMinimum =
    !!requested && BigInt(requested) < BigInt(wallet.settings.min_topup_minor);
  const [amount, setAmount] = useState(() =>
    raisedToMinimum ? wallet.settings.min_topup_minor : requested,
  );
  const [fundingAccepted, setFundingAccepted] = useState("");
  const [consentMissing, setConsentMissing] = useState<APIError | null>(null);
  const [address, setAddress] = useState("");
  const [stage, setStage] = useState<"amount" | "address" | "review">("amount");
  const [issue, setIssue] = useState<LocalizedText>("");
  // A field's own error sits under it (DESIGN §6.3); `issue` is for the request.
  type Field = "amount" | "address";
  const [fieldIssues, setFieldIssues] = useState(
    () => new Map<Field, LocalizedText>(),
  );
  const form = useRef<HTMLElement>(null);
  // The dialog opens before the terms load; the amount takes focus once it exists (§6.4).
  useEffect(() => {
    form.current?.querySelector<HTMLInputElement>('[name="amount"]')?.focus();
  }, []);
  // After a failed step, focus the first wrong field (§8.1); typing never moves focus.
  const focusField = useRef<Field | null>(null);
  useEffect(() => {
    if (!focusField.current) return;
    form.current
      ?.querySelector<HTMLInputElement>(`[name="${focusField.current}"]`)
      ?.focus();
    focusField.current = null;
  });
  const [busy, setBusy] = useState(false);
  const [uncertain, setUncertain] = useState(false);
  const [code, setCode] = useState("");
  // The terms or an earlier request changed: this form can't be sent again.
  const changed = code === "payment_conflict";
  // A sent withdrawal stays in the dialog with its receipt note (boards).
  const [done, setDone] = useState(false);
  // The submit button leaves with the form; the received note takes focus.
  const received = useRef<HTMLElement>(null);
  useEffect(() => {
    if (done) received.current?.focus();
  }, [done]);
  const [version] = useState(wallet.settings.version);
  const [policy] = useState(wallet.funding_policy);
  const storageKey = user
    ? `playora.wallet.request.${endpoint === "/wallet" ? "" : "booster."}${user}.${kind}`
    : "";
  const [key] = useState(() => {
    try {
      const prior = storageKey && sessionStorage.getItem(storageKey);
      return prior || crypto.randomUUID();
    } catch {
      return crypto.randomUUID();
    }
  });
  const earlier = (withdraw ? wallet.withdrawals : wallet.topups).find(
    (v) => v.request_key === key,
  );
  function track(start: boolean) {
    try {
      if (!storageKey) return;
      if (start) sessionStorage.setItem(storageKey, key);
      else if (sessionStorage.getItem(storageKey) === key)
        sessionStorage.removeItem(storageKey);
    } catch {
      /* The server still enforces idempotency when storage is unavailable. */
    }
  }
  const lock = useRef(false);
  const min = withdraw
    ? wallet.settings.min_withdraw_minor
    : wallet.settings.min_topup_minor;
  const stale =
    version !== wallet.settings.version ||
    (!withdraw && policy?.id !== wallet.funding_policy?.id);
  // What came of the request takes the focus: the request found after all, the
  // refusal above the buttons, or the note that says it instead.
  const answer = () =>
    received.current ??
    [
      ...(form.current?.querySelectorAll<HTMLElement>('[role="alert"]') ?? []),
    ].at(-1);
  useRecoverFocus(earlier ? "earlier" : stale || wallet.frozen, answer);
  const route = wallet.routes.find(
    (r) => r.code === "usdtbsc" && r.network === "bsc",
  );
  // The funding tick belongs to these exact terms and this amount.
  const fundingKey = JSON.stringify([policy?.id, version, amount]);
  const fundingAgreed = fundingAccepted === fundingKey;
  if (fundingAccepted && !fundingAgreed) setFundingAccepted("");
  const amountIssue =
    !amount || BigInt(amount) < BigInt(min) || amount === "0"
      ? t("request.enterAtLeast", {
          defaultValue: "Enter at least {{amount}}.",
          amount: usd(min, locale),
        })
      : withdraw && BigInt(amount) > BigInt(wallet.available_minor)
        ? t("request.youCanWithdrawUpTo", {
            defaultValue: "You can withdraw up to {{amount}}.",
            amount: usd(wallet.available_minor, locale),
          })
        : "";
  // The pressed button was off while the request was sent, so the answer takes
  // the focus. A frame later: a top-up's dialog has to open again first.
  const answered = useRef(false);
  const focusAnswer = useEffectEvent(() => {
    const element = answer();
    // Not from a control outside the fields that the person moved to meanwhile.
    // A top-up's dialog has just opened again, so there it was not the person.
    const active = document.activeElement;
    const moved =
      withdraw &&
      active instanceof HTMLElement &&
      active.tabIndex >= 0 &&
      !active.closest("fieldset");
    if (!element || moved) return;
    element.tabIndex = -1;
    focusValidationTarget(element);
  });
  useEffect(() => {
    if (busy || !answered.current) return;
    answered.current = false;
    const frame = requestAnimationFrame(focusAnswer);
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [busy, issue]);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (!heading.current) return;
    const title = heading.current;
    // Amount and address steps open on their field (also on Back / Edit request); review opens on its heading.
    const field =
      stage === "review"
        ? null
        : form.current?.querySelector<HTMLInputElement>(`[name="${stage}"]`);
    (field ?? title).focus({ preventScroll: true });
    title.closest("dialog")?.scrollTo({ top: 0, behavior: "instant" });
  }, [stage]);
  function next(value: typeof stage) {
    setStage(value);
    setIssue("");
    setFieldIssues(new Map());
  }
  /** Marks every wrong field of this step; returns whether any was wrong. */
  const flag = (issues: [Field, LocalizedText | false][]) => {
    const wrong = new Map(
      issues.filter((issue): issue is [Field, LocalizedText] => !!issue[1]),
    );
    const [first] = wrong.keys();
    if (!first) return false;
    setIssue("");
    setFieldIssues(wrong);
    focusField.current = first;
    return true;
  };
  const fieldError = (field: Field) => {
    const text = fieldIssues.get(field);
    return text ? resolveLocalizedText(text, t, locale) : undefined;
  };
  const amountWrong = !uncertain && amountIssue;
  async function submit() {
    if (
      lock.current ||
      stale ||
      changed ||
      (withdraw && (!route || wallet.frozen))
    )
      return;
    if (!uncertain && amountIssue) {
      if (stage === "review") setIssue(amountIssue);
      else flag([["amount", amountIssue]]);
      return;
    }
    // Continue stays pressable; a missing tick is named on the checkbox.
    if (!withdraw && !uncertain && !fundingAgreed) {
      setConsentMissing(consentIssue("accept_funding"));
      return;
    }
    setIssue("");
    lock.current = true;
    setBusy(true);
    const base = {
      request_key: key,
      amount_minor: amount,
      settings_version: version,
    };
    track(true);
    if (!withdraw) preparing(true);
    else withdrawing(true);
    try {
      const result = withdraw
        ? await post(
            endpoint + "/withdrawals",
            { ...base, currency: "usdtbsc", network: "bsc", address, memo: "" },
            withdrawalSchema,
          )
        : await post(
            endpoint + "/topups",
            { ...base, policy_id: policy?.id },
            topupSchema,
          );
      track(false);
      refreshWallet();
      if (withdraw) {
        withdrawing(false);
        setDone(true);
      } else complete(result.id, true);
    } catch (cause) {
      if (!withdraw) preparing(false);
      else withdrawing(false);
      const code = cause instanceof APIError ? cause.code : "";
      // An unknown result stays unknown until the server has looked for the
      // request: any other refusal says nothing about an earlier send.
      const unknown =
        !(cause instanceof APIError) ||
        cause.status >= 500 ||
        (uncertain && !lookedUp.has(code));
      setUncertain(unknown);
      setCode(code);
      answered.current = true;
      // The key stays saved after a refusal: an earlier send may have been
      // recorded, and the server knows a repeat only by this key (#848).
      setIssue(
        unknown
          ? localizedText(
              "wallet:request.weCouldntConfirmWhetherThisWentThrough",
              {
                defaultValue:
                  "We couldn’t confirm whether this went through. Check your wallet activity, or check this same request again.",
              },
            )
          : code === "payment_invalid"
            ? // The server found no such request, so nothing was recorded.
              withdraw
              ? localizedText("wallet:request.yourWithdrawalWasNotRequested", {
                  defaultValue:
                    "Your withdrawal was not requested. Check the amount and the address, then try again.",
                })
              : localizedText("wallet:request.yourTopUpWasNotStarted", {
                  defaultValue:
                    "Your top-up was not started. Check the amount, then try again.",
                })
            : code === "payment_conflict"
              ? // An earlier request may be recorded, so this says neither.
                localizedText("wallet:request.somethingChangedCloseThisForm", {
                  defaultValue:
                    "Something changed since you opened this form. Close it and check your wallet activity before you start again.",
                })
              : code === "wallet_insufficient"
                ? localizedText(
                    "wallet:request.yourAvailableBalanceChangedReviewTheAmount",
                    {
                      defaultValue:
                        "Your available balance changed. Review the amount and try again.",
                    },
                  )
                : errorMessage(cause, t, locale),
      );
      reload();
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  if (done)
    return (
      <section
        ref={received}
        tabIndex={-1}
        className="wallet-form"
        aria-label={t("request.yourRequestWasReceived", {
          defaultValue: "Your request was received",
        })}
      >
        <Note
          tone="info"
          title={
            booster
              ? t("request.yourRequestWasReceived", {
                  defaultValue: "Your request was received",
                })
              : undefined
          }
        >
          {booster
            ? t("canvas.proWithdrawalReceived", {
                defaultValue:
                  "Staff send it manually as USDT on BNB Smart Chain and attach proof to the request.",
              })
            : t("canvas.withdrawalReceived", {
                defaultValue:
                  "Your withdrawal request was received. Track it under Withdrawal requests.",
              })}
        </Note>
        <div className="wl-dialog-foot">
          <button
            type="button"
            className="btn"
            data-variant="quiet"
            onClick={cancel}
          >
            {t("requestDialog.close", { defaultValue: "Close" })}
          </button>
        </div>
      </section>
    );
  if (earlier)
    return (
      <section
        ref={received}
        tabIndex={-1}
        className="account-panel"
        aria-label={t("request.previousRequest", {
          defaultValue: "Previous request",
        })}
      >
        <h2>
          {t("request.yourRequestWasReceived", {
            defaultValue: "Your request was received",
          })}
        </h2>
        <p>
          {usd(earlier.amount_minor, locale)} ·{" "}
          {withdraw
            ? withdrawalLabel(earlier.state, t)
            : topupLabel(earlier.state, t)}
        </p>
        <Action
          onClick={() => {
            track(false);
            complete(earlier.id, false);
          }}
        >
          {t("request.viewThisRequest", { defaultValue: "View this request" })}
        </Action>
      </section>
    );
  const addressIssue =
    !/^0x[0-9a-fA-F]{40}$/.test(address) || /^0x0{40}$/i.test(address)
      ? localizedText("wallet:request.enterAValid42CharacterBNBSmartChain", {
          defaultValue:
            "Enter a valid 42-character BNB Smart Chain address beginning with 0x.",
        })
      : "";
  const amountField = (
    <fieldset disabled={uncertain || changed}>
      <MoneyInput
        name="amount"
        label={
          withdraw
            ? t("request.amountToWithdraw", {
                defaultValue: "Amount to withdraw",
              })
            : t("request.amountToAdd", { defaultValue: "Amount to add" })
        }
        currency="USD"
        value={amount}
        precision={2}
        change={(v) => {
          setAmount(v);
          setIssue("");
          setFieldIssues((old) => {
            const kept = new Map(old);
            kept.delete("amount");
            return kept;
          });
        }}
        error={fieldError("amount")}
        help={
          !withdraw
            ? t("canvas.topupHint", {
                defaultValue: "Minimum and fees are shown before you pay.",
              })
            : booster
              ? t("canvas.withdrawRange", {
                  defaultValue:
                    "Minimum {{minimum}}. You can withdraw up to {{amount}}.",
                  minimum: usd(min, locale),
                  amount: usd(wallet.available_minor, locale),
                })
              : t("canvas.withdrawHint", {
                  defaultValue:
                    "Minimum {{minimum}}, from available cash. Spending credit can’t be withdrawn.",
                  minimum: usd(min, locale),
                })
        }
      />
    </fieldset>
  );
  const addressField = (
    <Text
      name="address"
      dir="ltr"
      label={t("request.bNBSmartChainReceivingAddress", {
        defaultValue: "BNB Smart Chain receiving address",
      })}
      value={address}
      autoComplete="off"
      change={(v) => {
        setAddress(v);
        setIssue("");
        setFieldIssues((old) => {
          const kept = new Map(old);
          kept.delete("address");
          return kept;
        });
      }}
      error={fieldError("address")}
      help={
        booster
          ? // The error says the same thing, so it takes the hint's place.
            fieldError("address")
            ? ""
            : t("request.enterAValid42CharacterBNBSmartChain", {
                defaultValue:
                  "Enter a valid 42-character BNB Smart Chain address beginning with 0x.",
              })
          : t("canvas.addressHint", {
              defaultValue:
                "USDT on BNB Smart Chain only. A wrong network loses the funds.",
            })
      }
    />
  );
  const availableAfter = (
    <div>
      <dt>
        {t("request.availableAfterRequest", {
          defaultValue: "Available after request",
        })}
      </dt>
      <dd className={amountIssue ? undefined : "money"}>
        {amountIssue
          ? t("request.checkYourBalance", {
              defaultValue: "Check your balance",
            })
          : usd(
              (BigInt(wallet.available_minor) - BigInt(amount)).toString(),
              locale,
            )}
      </dd>
    </div>
  );
  const submitLabel = busy
    ? t("request.checking", { defaultValue: "Checking…" })
    : uncertain
      ? withdraw
        ? t("request.checkSameWithdrawal", {
            defaultValue: "Check same withdrawal",
          })
        : t("request.checkSameTopUp", { defaultValue: "Check same top-up" })
      : withdraw
        ? t("request.withdraw", {
            defaultValue: "Withdraw {{amount}}",
            amount: usd(amount, locale),
          })
        : t("request.continueToNOWPayments", {
            defaultValue: "Continue to NOWPayments",
          });
  // A blocked form keeps one working Close outside the disabled fieldset.
  const blocked = stale || (withdraw && (!route || wallet.frozen));
  const cancelButton = (
    <button
      type="button"
      className="btn"
      data-variant="quiet"
      disabled={busy}
      onClick={cancel}
    >
      {booster || changed || blocked || uncertain
        ? t("requestDialog.close", { defaultValue: "Close" })
        : t("canvas.cancel", { defaultValue: "Cancel" })}
    </button>
  );
  const editLabel = t("request.editRequest", { defaultValue: "Edit request" });
  const edit = () => {
    next("amount");
  };
  const inlineCancel = blocked ? null : cancelButton;
  // One message, unless the result is unknown: the notes about new terms and a
  // paused wallet say it all, but never that a request may have gone through.
  const noted =
    stale || (withdraw && wallet.frozen && code === "wallet_frozen");
  const refused = issue && (uncertain || !noted) && (
    <Note tone="danger">{resolveLocalizedText(issue, t, locale)}</Note>
  );
  const steps = [
    ["amount", t("canvas.stepAmount", { defaultValue: "Amount" })],
    ["address", t("canvas.stepAddress", { defaultValue: "Address" })],
    ["review", t("canvas.stepReview", { defaultValue: "Review" })],
  ] as const;
  const current = steps.findIndex(([value]) => value === stage);
  return (
    <section
      ref={form}
      className="wallet-form"
      aria-label={
        withdraw
          ? t("request.withdrawFunds", { defaultValue: "Withdraw funds" })
          : t("request.topUpFunds", { defaultValue: "Top up funds" })
      }
    >
      {withdraw && booster && (
        <ol
          className="wl-steps"
          aria-label={t("canvas.steps", { defaultValue: "Steps" })}
        >
          {steps.map(([value, name], index) => (
            <Fragment key={value}>
              {index > 0 && <li aria-hidden="true" className="wl-step-sep" />}
              <li
                className="wl-step"
                data-state={
                  index < current
                    ? "done"
                    : index === current
                      ? "on"
                      : undefined
                }
                aria-current={index === current ? "step" : undefined}
              >
                <span className="wl-step-dot" aria-hidden="true">
                  {formatNumber(index + 1)}
                </span>
                <span className="wl-step-name">{name}</span>
              </li>
            </Fragment>
          ))}
        </ol>
      )}
      {/* Focus lands here on each step; only ProWallet's review shows it. */}
      <h3
        tabIndex={-1}
        ref={heading}
        className={
          withdraw && booster && stage === "review"
            ? "wl-step-title"
            : "ui-visually-hidden"
        }
      >
        {withdraw
          ? stage === "review"
            ? t("request.reviewYourWithdrawal", {
                defaultValue: "Review your withdrawal",
              })
            : stage === "address"
              ? t("request.withdrawalAddress", {
                  defaultValue: "Withdrawal address",
                })
              : t("request.withdrawalAmount", {
                  defaultValue: "Withdrawal amount",
                })
          : t("request.amountToAdd", { defaultValue: "Amount to add" })}
      </h3>
      {stale && (
        <Note tone="danger">
          {t("request.theOwnerUpdatedTheWalletSettingsClose", {
            defaultValue:
              "PLAYORA updated the wallet terms. Close this form and start again to see the current terms.",
          })}
        </Note>
      )}
      {withdraw && (!route || wallet.frozen) && (
        <Note tone="danger">
          {wallet.frozen
            ? t("request.withdrawalsArePausedWhileFinanceReviewsYour", {
                defaultValue:
                  "Withdrawals are paused while our team reviews your wallet.",
              })
            : t("request.withdrawalsAreUnavailableTryAgainLater", {
                defaultValue: "Withdrawals are unavailable. Try again later.",
              })}
        </Note>
      )}
      <fieldset disabled={busy || blocked}>
        {!withdraw && (
          <>
            {amountField}
            {requested && (
              <p className="wallet-prefill">
                {raisedToMinimum
                  ? t("request.yourOrderNeedsTheMinimumTopUp", {
                      defaultValue:
                        "Your order needs {{amount}}. The minimum top-up is {{amount1}}, so the amount is set to that.",
                      amount: usd(requested, locale),
                      amount1: usd(min, locale),
                    })
                  : t("request.setToTheYourOrderNeeds", {
                      defaultValue: "Set to the {{amount}} your order needs.",
                      amount: usd(requested, locale),
                    })}
              </p>
            )}
            {/* The real terms only: the API gives the minimum and how the
                fee and rate work, never a fee figure or quote length. */}
            <dl className="wl-panel ui-card" data-tight>
              <div>
                <dt>
                  {t("canvas.minimumTopup", { defaultValue: "Minimum top-up" })}
                </dt>
                <dd className="money">{usd(min, locale)}</dd>
              </div>
              <div>
                <dt>
                  {t("canvas.providerFee", { defaultValue: "Provider fee" })}
                </dt>
                <dd>
                  {wallet.settings.fee_mode === "customer"
                    ? t("canvas.feeOnQuote", {
                        defaultValue: "Added to your NOWPayments quote",
                      })
                    : t("request.paidByPLAYORA", {
                        defaultValue: "Paid by PLAYORA",
                      })}
                </dd>
              </div>
              <div>
                <dt>{t("canvas.columnRate", { defaultValue: "Rate" })}</dt>
                <dd>
                  {wallet.settings.rate_mode === "fixed"
                    ? t("canvas.rateFixed", {
                        defaultValue: "Fixed until the quote expires",
                      })
                    : t("canvas.rateFloating", {
                        defaultValue: "May change while the payment processes",
                      })}
                </dd>
              </div>
              {!!amount && !amountIssue && (
                <div>
                  <dt>
                    {t("canvas.creditAfterVerification", {
                      defaultValue: "Wallet credit after verification",
                    })}
                  </dt>
                  <dd className="money">{usd(amount, locale)}</dd>
                </div>
              )}
            </dl>
            {policy && (
              // The funding terms being accepted, never in a disclosure (§6.9).
              <ActionFields error={consentMissing} busy={busy}>
                <ConsentCheckbox
                  name="accept_funding"
                  label={t("request.iAcceptTheFundingTermsForThis", {
                    defaultValue: "I accept the funding terms for this top-up.",
                  })}
                  terms={
                    <p className="consent-terms-text" dir="auto">
                      {policy.text}
                    </p>
                  }
                  termsTitle={policy.label}
                  binding={fundingKey}
                  changedMessage={t(
                    "request.theAmountOrTermsChangedPleaseReview",
                    {
                      defaultValue:
                        "The amount or terms changed. Please review and accept again.",
                    },
                  )}
                  disabled={uncertain || changed}
                  checked={fundingAgreed}
                  onChange={(checked) => {
                    setFundingAccepted(checked ? fundingKey : "");
                    setConsentMissing(null);
                  }}
                />
              </ActionFields>
            )}
            {refused}
            <div className="wl-dialog-foot">
              {inlineCancel}
              <Action
                variant="primary"
                disabled={busy || changed}
                onClick={() => {
                  if (!flag([["amount", amountWrong]])) void submit();
                }}
              >
                {submitLabel}
                {!busy && !uncertain && <Icon name="arrow-right" directional />}
              </Action>
            </div>
          </>
        )}
        {withdraw && stage !== "review" && (
          <>
            {(stage === "amount" || !booster) && amountField}
            {(stage === "address" || !booster) && addressField}
            {booster ? (
              <div className="wl-actions">
                {stage === "address" && (
                  <Action
                    onClick={() => {
                      next("amount");
                    }}
                  >
                    {t("request.back", { defaultValue: "Back" })}
                  </Action>
                )}
                <Action
                  variant="primary"
                  onClick={() => {
                    if (stage === "amount") {
                      if (!flag([["amount", amountWrong]])) next("address");
                    } else if (!flag([["address", addressIssue]]))
                      next("review");
                  }}
                >
                  {stage === "amount"
                    ? t("canvas.continue", { defaultValue: "Continue" })
                    : t("request.reviewYourWithdrawal", {
                        defaultValue: "Review your withdrawal",
                      })}
                </Action>
              </div>
            ) : (
              <div className="wl-dialog-foot">
                {inlineCancel}
                <Action
                  variant="primary"
                  onClick={() => {
                    // Both fields are on this step: each wrong one shows its own message.
                    if (
                      !flag([
                        ["amount", amountWrong],
                        ["address", addressIssue],
                      ])
                    )
                      next("review");
                  }}
                >
                  {t("request.reviewRequest", {
                    defaultValue: "Review request",
                  })}
                </Action>
              </div>
            )}
          </>
        )}
        {withdraw && stage === "review" && (
          <>
            {booster ? (
              <>
                <dl className="wl-facts" data-columns="2">
                  <div>
                    <dt>
                      {t("request.amountHeldOnRequest", {
                        defaultValue: "Amount held on request",
                      })}
                    </dt>
                    <dd className="money">{usd(amount, locale)}</dd>
                  </div>
                  <div>
                    <dt>
                      {t("request.youReceive", { defaultValue: "You receive" })}
                    </dt>
                    <dd>
                      <Trans
                        i18n={i18n}
                        t={t}
                        i18nKey="canvas.receiveUsdt"
                        defaults="<money>USDT {{value}}</money> on <net>BNB Smart Chain</net>"
                        values={{ value: formatMinor(amount) }}
                        components={{
                          money: <span className="money" />,
                          net: <span className="wl-nowrap" />,
                        }}
                      />
                    </dd>
                  </div>
                  <div>
                    <dt>
                      {t("request.networkFee", { defaultValue: "Network fee" })}
                    </dt>
                    <dd>
                      {t("request.paidByPLAYORA", {
                        defaultValue: "Paid by PLAYORA",
                      })}
                    </dd>
                  </div>
                  {availableAfter}
                </dl>
                <p className="wl-panel ui-card wl-mono" data-tight>
                  <span dir="ltr">{address}</span>
                </p>
              </>
            ) : (
              <>
                <dl className="wl-panel ui-card" data-tight>
                  <div>
                    <dt>
                      {t("request.amountHeldOnRequest", {
                        defaultValue: "Amount held on request",
                      })}
                    </dt>
                    <dd className="money">{usd(amount, locale)}</dd>
                  </div>
                  <div>
                    <dt>
                      {t("request.youReceive", { defaultValue: "You receive" })}
                    </dt>
                    <dd className="money">
                      {t("canvas.usdt", {
                        defaultValue: "USDT {{value}}",
                        value: formatMinor(amount),
                      })}
                    </dd>
                  </div>
                  <div data-wide>
                    <dt>{t("canvas.to", { defaultValue: "To" })}</dt>
                    <dd className="wl-mono">
                      <span dir="ltr">{address}</span>
                    </dd>
                  </div>
                  {availableAfter}
                </dl>
                <Note tone="info">
                  {t("canvas.manualReview", {
                    defaultValue:
                      "Withdrawals are reviewed and paid manually, with proof on the request.",
                  })}
                </Note>
              </>
            )}
            {refused}
            <div className={booster ? "wl-actions" : "wl-dialog-foot"}>
              {booster
                ? !changed && (
                    <Action disabled={uncertain} onClick={edit}>
                      {editLabel}
                    </Action>
                  )
                : uncertain || changed
                  ? inlineCancel
                  : !blocked && (
                      <button
                        type="button"
                        className="btn"
                        data-variant="quiet"
                        disabled={busy}
                        onClick={edit}
                      >
                        {editLabel}
                      </button>
                    )}
              <Action
                variant="primary"
                disabled={busy || changed}
                onClick={() => void submit()}
              >
                {submitLabel}
              </Action>
            </div>
          </>
        )}
      </fieldset>
      {((withdraw && booster) || blocked) && (
        <div className="wl-dialog-foot">{cancelButton}</div>
      )}
    </section>
  );
}
