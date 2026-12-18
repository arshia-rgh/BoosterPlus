import {
  localizedText,
  resolveLocalizedText,
  type LocalizedText,
} from "../i18n/message";
import { topupLabel, withdrawalLabel } from "./labels";
import { Trans } from "react-i18next";
import { useI18n } from "../i18n/provider";
import { useEffect, useRef, useState } from "react";
import MoneyInput from "../catalog/money-input";
import { Action, Text } from "../catalog/controls";
import { APIError, errorMessage, post } from "../identity/api";
import { useSearchParams } from "../portal-router";
import { ActionFields } from "../ui/action-fields";
import { ConsentCheckbox } from "../ui/consent-checkbox";
import { consentIssue } from "../orders/consent-issue";
import {
  refreshWallet,
  topupSchema,
  withdrawalSchema,
  usd,
  type Wallet,
} from "./model";

export function WalletRequest({
  wallet,
  kind,
  complete,
  reload,
  preparing,
  user,
  withdrawing,
  endpoint = "/wallet",
}: {
  wallet: Wallet;
  kind: "topup" | "withdraw";
  complete: (id: string, fresh: boolean) => void;
  preparing: (active: boolean) => void;
  withdrawing: (active: boolean) => void;
  user: string;
  reload: () => void;
  endpoint?: string;
}) {
  const { t, locale, i18n, formatMinor } = useI18n("wallet");
  const withdraw = kind === "withdraw";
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
  const [busy, setBusy] = useState(false);
  const [uncertain, setUncertain] = useState(false);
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
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (stage === "amount" || !heading.current) return;
    const title = heading.current;
    title.focus({ preventScroll: true });
    title.closest("dialog")?.scrollTo({ top: 0, behavior: "instant" });
  }, [stage]);
  function next(value: typeof stage) {
    setStage(value);
    setIssue("");
  }
  async function submit() {
    if (lock.current || stale || (withdraw && (!route || wallet.frozen)))
      return;
    if (!uncertain && amountIssue) {
      setIssue(amountIssue);
      return;
    }
    // Continue stays pressable; a missing tick is named on the checkbox.
    if (!withdraw && !uncertain && !fundingAgreed) {
      setConsentMissing(
        consentIssue(
          "accept_funding",
          localizedText("wallet:request.tickThisToAcceptTheFundingTerms", {
            defaultValue:
              "Tick this to accept the funding terms before you continue.",
          }),
        ),
      );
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
      complete(result.id, true);
    } catch (cause) {
      if (!withdraw) preparing(false);
      else withdrawing(false);
      const unknown = !(cause instanceof APIError) || cause.status >= 500;
      setUncertain(unknown);
      if (!unknown) track(false);
      setIssue(
        unknown
          ? localizedText(
              "wallet:request.weCouldntConfirmWhetherThisWentThrough",
              {
                defaultValue:
                  "We couldn’t confirm whether this went through. Check your wallet activity, or check this same request again.",
              },
            )
          : cause instanceof APIError && cause.code === "wallet_insufficient"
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
  if (earlier)
    return (
      <section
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
  return (
    <section
      className="account-panel wallet-form"
      aria-label={
        withdraw
          ? t("request.withdrawFunds", { defaultValue: "Withdraw funds" })
          : t("request.topUpFunds", { defaultValue: "Top up funds" })
      }
    >
      <h3 tabIndex={-1} ref={heading}>
        {withdraw
          ? stage === "amount"
            ? t("request.withdrawalAmount", {
                defaultValue: "Withdrawal amount",
              })
            : stage === "address"
              ? t("request.withdrawalAddress", {
                  defaultValue: "Withdrawal address",
                })
              : t("request.reviewYourWithdrawal", {
                  defaultValue: "Review your withdrawal",
                })
          : t("request.amountToAdd", { defaultValue: "Amount to add" })}
      </h3>
      {stale && (
        <p role="alert">
          {t("request.theOwnerUpdatedTheWalletSettingsClose", {
            defaultValue:
              "PLAYORA updated the wallet terms. Close this form and start again to see the current terms.",
          })}
        </p>
      )}
      {withdraw && (!route || wallet.frozen) && (
        <p role="alert">
          {wallet.frozen
            ? t("request.withdrawalsArePausedWhileFinanceReviewsYour", {
                defaultValue:
                  "Withdrawals are paused while our team reviews your wallet.",
              })
            : t("request.withdrawalsAreUnavailableTryAgainLater", {
                defaultValue: "Withdrawals are unavailable. Try again later.",
              })}
        </p>
      )}
      <fieldset
        disabled={busy || stale || (withdraw && (!route || wallet.frozen))}
      >
        {stage === "amount" && (
          <>
            <fieldset disabled={uncertain}>
              <MoneyInput
                name="amount"
                label={
                  withdraw
                    ? t("request.amountToWithdraw", {
                        defaultValue: "Amount to withdraw",
                      })
                    : t("request.amountToAdd", {
                        defaultValue: "Amount to add",
                      })
                }
                currency="USD"
                value={amount}
                precision={2}
                change={(v) => {
                  setAmount(v);
                  setIssue("");
                }}
              />
            </fieldset>
            <p>
              <Trans
                i18n={i18n}
                t={t}
                i18nKey="request.minimum"
                defaults="Minimum <money>{{amount}}</money>"
                values={{ amount: usd(min, locale) }}
                components={{ money: <span className="money" /> }}
              />
              {withdraw && (
                <>
                  {" "}
                  <Trans
                    i18n={i18n}
                    t={t}
                    i18nKey="request.availableAmount"
                    defaults="· Available <money>{{amount}}</money>"
                    values={{ amount: usd(wallet.available_minor, locale) }}
                    components={{ money: <span className="money" /> }}
                  />
                </>
              )}
            </p>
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
            {withdraw ? (
              <p>
                {t("request.receive1USDTForEachUSDWithdrawn", {
                  defaultValue:
                    "Receive 1 USDT for each USD withdrawn on BNB Smart Chain. PLAYORA pays the network fee.",
                })}
              </p>
            ) : (
              <p>
                {t("request.yourWalletIsCreditedAfterPayment", {
                  defaultValue:
                    "{{value}} {{value1}} Your wallet is credited after payment verification.",
                  value:
                    wallet.settings.fee_mode === "customer"
                      ? t(
                          "request.yourNOWPaymentsQuoteIncludesTheProcessingFee",
                          {
                            defaultValue:
                              "Your NOWPayments quote includes the processing fee on top of the amount you add.",
                          },
                        )
                      : t("request.pLAYORAPaysTheNOWPaymentsProcessingFee", {
                          defaultValue:
                            "PLAYORA pays the NOWPayments processing fee.",
                        }),
                  value1:
                    wallet.settings.rate_mode === "fixed"
                      ? t("request.theCryptoQuoteIsFixedUntilIt", {
                          defaultValue:
                            "The crypto quote is fixed until it expires.",
                        })
                      : t("request.theExchangeRateMayChangeWhileThe", {
                          defaultValue:
                            "The exchange rate may change while the payment is processed.",
                        }),
                })}
              </p>
            )}
            {!!amount && !amountIssue && !withdraw && (
              <p>
                <Trans
                  i18n={i18n}
                  t={t}
                  i18nKey="request.walletCreditAfterVerification"
                  defaults="Wallet credit after verification <amount/>"
                  values={{}}
                  components={{
                    amount: <strong>{usd(amount, locale)}</strong>,
                  }}
                />
              </p>
            )}
            {!withdraw && policy && (
              // The funding terms being accepted, never in a disclosure (§6.9).
              <ActionFields error={consentMissing} busy={busy}>
                <ConsentCheckbox
                  name="accept_funding"
                  label={t("request.iAcceptTheFundingTermsForThis", {
                    defaultValue: "I accept the funding terms for this top-up.",
                  })}
                  terms={<p className="consent-terms-text">{policy.text}</p>}
                  termsTitle={policy.label}
                  binding={fundingKey}
                  changedMessage={t(
                    "request.theAmountOrTermsChangedPleaseReview",
                    {
                      defaultValue:
                        "The amount or terms changed. Please review and accept again.",
                    },
                  )}
                  disabled={uncertain}
                  checked={fundingAgreed}
                  onChange={(checked) => {
                    setFundingAccepted(checked ? fundingKey : "");
                    setConsentMissing(null);
                  }}
                />
              </ActionFields>
            )}
            <Action
              variant="primary"
              disabled={busy}
              onClick={() => {
                if (amountIssue && !uncertain) setIssue(amountIssue);
                else if (withdraw) next("address");
                else void submit();
              }}
            >
              {busy
                ? t("request.checking", { defaultValue: "Checking…" })
                : uncertain
                  ? t("request.checkSameTopUp", {
                      defaultValue: "Check same top-up",
                    })
                  : withdraw
                    ? t("request.next", { defaultValue: "Next" })
                    : t("request.continueToNOWPayments", {
                        defaultValue: "Continue to NOWPayments",
                      })}
            </Action>
          </>
        )}
        {stage === "address" && (
          <>
            <p>
              <Trans
                i18n={i18n}
                t={t}
                i18nKey="request.receiveOnUseAReceivingAddress"
                defaults="Receive <amount/> on <amount1/>. Use a receiving address that supports USDT on this network."
                values={{}}
                components={{
                  amount: (
                    <strong>
                      {t("request.uSDT", {
                        defaultValue: "{{value}} USDT",
                        value: formatMinor(amount),
                      })}
                    </strong>
                  ),
                  amount1: (
                    <strong>
                      {t("request.bNBSmartChainBEP20", {
                        defaultValue: "BNB Smart Chain (BEP-20)",
                      })}
                    </strong>
                  ),
                }}
              />
            </p>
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
              }}
              help={t("request.enterTheComplete0xAddressFromThe", {
                defaultValue:
                  "Enter the complete 0x address from the destination wallet.",
              })}
            />
            <div className="wallet-actions">
              <Action
                variant="secondary"
                onClick={() => {
                  next("amount");
                }}
              >
                {t("request.back", { defaultValue: "Back" })}
              </Action>
              <Action
                variant="primary"
                onClick={() => {
                  if (
                    !/^0x[0-9a-fA-F]{40}$/.test(address) ||
                    /^0x0{40}$/i.test(address)
                  )
                    setIssue(
                      localizedText(
                        "wallet:request.enterAValid42CharacterBNBSmartChain",
                        {
                          defaultValue:
                            "Enter a valid 42-character BNB Smart Chain address beginning with 0x.",
                        },
                      ),
                    );
                  else next("review");
                }}
              >
                {t("request.reviewRequest", { defaultValue: "Review request" })}
              </Action>
            </div>
          </>
        )}
        {stage === "review" && (
          <>
            <dl className="wallet-facts">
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
                  {t("request.uSDTOnBNBSmartChain", {
                    defaultValue: "{{value}} USDT on BNB Smart Chain",
                    value: formatMinor(amount),
                  })}
                </dd>
              </div>
              <div>
                <dt>
                  {t("request.receivingAddress", {
                    defaultValue: "Receiving address",
                  })}
                </dt>
                <dd>
                  <code dir="ltr">{address}</code>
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
              <div>
                <dt>
                  {t("request.availableAfterRequest", {
                    defaultValue: "Available after request",
                  })}
                </dt>
                <dd>
                  {amountIssue
                    ? t("request.checkYourBalance", {
                        defaultValue: "Check your balance",
                      })
                    : usd(
                        (
                          BigInt(wallet.available_minor) - BigInt(amount)
                        ).toString(),
                        locale,
                      )}
                </dd>
              </div>
            </dl>
            <p>
              {t("request.ourTeamReviewsAndSendsThisWithdrawalByHand", {
                defaultValue:
                  "Our team reviews and sends this withdrawal by hand. Until it is sent or released, the amount is held and you can’t spend it. If the withdrawal fails, the amount goes back to your available cash.",
              })}
            </p>
            <div className="wallet-actions">
              <Action
                variant="secondary"
                disabled={uncertain}
                onClick={() => {
                  next("address");
                }}
              >
                {t("request.editRequest", { defaultValue: "Edit request" })}
              </Action>
              <Action
                variant="primary"
                disabled={busy}
                onClick={() => void submit()}
              >
                {busy
                  ? t("request.checking", { defaultValue: "Checking…" })
                  : uncertain
                    ? t("request.checkSameWithdrawal", {
                        defaultValue: "Check same withdrawal",
                      })
                    : t("request.withdraw", {
                        defaultValue: "Withdraw {{amount}}",
                        amount: usd(amount, locale),
                      })}
              </Action>
            </div>
          </>
        )}
        {issue && <p role="alert">{resolveLocalizedText(issue, t, locale)}</p>}
      </fieldset>
    </section>
  );
}
