import { localizedText } from "../i18n/message";
import { Trans } from "react-i18next";
import { useI18n } from "../i18n/provider";
import { useRefreshOnReturn } from "../ui/refresh-on-return";
import { Disclosure } from "../ui/primitives/disclosure";
import { PhoneEditNote } from "../ui/editor-lock";
import { Note } from "../ui/note";
import { ConsentCheckbox } from "../ui/consent-checkbox";
import { consentMissing } from "../orders/consent-issue";
import { useEffect, useRef, useState } from "react";
import { Action, ErrorNotice, Issues, Select, Text } from "../catalog/controls";
import { Link } from "../portal-router";
import { APIError, post } from "../identity/api";
import { useResource } from "../orders/resource";
import {
  refundApprovalReviewSchema,
  transferSchema,
  transfersSchema,
  type Transfer,
} from "./cases-model";
import { historySchema } from "./model";

import { CreditFundingPanel } from "./credit-funding";
import TransferHistory from "./transfer-history";
import { ManualPayoutEvidence } from "./manual-payout";
import { maximumMinor } from "../resale/market-price";
import "./workspace.css";
import { FieldValidation, type FieldIssue } from "../ui/form-validation";
import { boundedTextIssue, useEditorValidation } from "../ui/editor-validation";
import { refundProposalIssues } from "./transfer-validation";
import { SellerSettlementReview } from "../resale/seller-settlement";
import { walletAmount } from "./amount";
import { separator } from "../ui/separators";
import { WorkspaceDialog } from "../ui/detail-dialog";
import { useRecordDraft } from "../ui/record-drafts";
import { denied } from "../support/chat-state";

export type TransferReviewState = { dirty: boolean; busy: boolean };

/** A missing tick is named at its box alone, not in the summary (DESIGN §6.9). */
const besidesTick = (issues: readonly FieldIssue[]) =>
  issues.filter(({ path }) => path !== "accept");

export function TransferRecord({
  record,
  orderVersion,
  admin,
  owner,
  eligible = true,
  reload,
  approved,
  refreshing,
  compactReview = false,
  visible = true,
  onReviewChange,
}: {
  record: Transfer;
  orderVersion?: number | undefined;
  admin: boolean;
  owner: boolean;
  /** Whether a seller payout meets its conditions; the queue knows it. */
  eligible?: boolean;
  reload: () => void;
  /** The paid record, for a list that drops it on the next read. */
  approved?: (record: Transfer) => void;
  refreshing: boolean;
  compactReview?: boolean;
  visible?: boolean;
  onReviewChange?: (state: TransferReviewState) => void;
}) {
  const { t, i18n, formatMinor, locale } = useI18n("payments");
  const [reason, setReason] = useState("");
  const [reviewed, setReviewed] = useState(false);
  const [usd, setUSD] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [history, setHistory] = useState(false);
  const [settlementState, setSettlementState] = useState<TransferReviewState>({
    dirty: false,
    busy: false,
  });
  const draft = !!reason || reviewed || !!usd || settlementState.dirty;
  const pendingAction = busy || settlementState.busy;
  useRecordDraft(!!onReviewChange && draft, !!onReviewChange && pendingAction);
  useEffect(() => {
    onReviewChange?.({ dirty: draft, busy: pendingAction });
  }, [draft, pendingAction, onReviewChange]);
  useEffect(
    () => () => {
      onReviewChange?.({ dirty: false, busy: false });
    },
    [onReviewChange],
  );
  const lock = useRef(false);
  const validation = useEditorValidation();
  const wallet =
    record.network === "wallet" && record.currency.toLowerCase() === "usd";
  const pending = ["recipient_pending", "verified"].includes(record.state);
  const seller = record.kind === "seller_payout";
  const conversion = record.wallet_conversion;
  const converted = !!conversion?.accepted_at;
  const settlement = record.seller_settlement;
  // Spending credit paid for the buyer's order, so only the owner can turn the
  // seller's proceeds into cash; the server refuses it too (#1076).
  const funding = admin && seller ? record.credit_funding : undefined;
  const creditsWallet = !!funding && (wallet || converted);
  const fullyCredit = funding?.cash_minor === "0";
  const credit = record.wallet_credit
    ? formatMinor(record.wallet_credit.amount_minor)
    : (wallet || converted) && settlement?.decision_id
      ? formatMinor(settlement.payable_minor)
      : wallet
        ? walletAmount(record.amount, locale)
        : conversion
          ? formatMinor(conversion.amount_minor)
          : "";
  const needsOwner = fullyCredit
    ? t("creditFunding.fullyNeedsYou", {
        defaultValue:
          "The buyer paid fully with spending credit, so the seller's USD {{credit}} needs your approval.",
        credit,
      })
    : t("creditFunding.partlyNeedsYou", {
        defaultValue:
          "The buyer paid partly with spending credit, so the seller's USD {{credit}} needs your approval.",
        credit,
      });
  const credited = t("refunds.creditedToWalletUSD", {
    defaultValue: "Credited to wallet · USD {{credit}}",
    credit,
  });
  const creditTick = {
    credit,
    value:
      record.beneficiary_id ??
      t("refunds.walletShownInRecord", {
        defaultValue: "shown in this record",
      }),
  };
  const noun = seller
    ? t("refunds.sellerProceeds", { defaultValue: "Seller proceeds" })
    : t("refunds.refund", { defaultValue: "Refund" });
  // The seller's own page: the same words as its payout card.
  const ownPayout = seller && wallet && !admin;
  const destination = ownPayout
    ? t("submissions:sellerRecord.yourUSDWallet", {
        defaultValue: "Your USD wallet",
      })
    : wallet || converted
      ? t("refunds.pLAYORAWallet", { defaultValue: "PLAYORA wallet" })
      : t("refunds.historicalAgreement", {
          defaultValue: "Historical agreement",
        });
  async function act(action: "offer" | "accept" | "approve" | "cancel") {
    if (lock.current || refreshing) return;
    const amount = maximumMinor(usd);
    const issues =
      action === "accept"
        ? []
        : boundedTextIssue(
            "reason",
            reason,
            action === "offer" ? 20 : 10,
            2000,
            localizedText,
          );
    if (action === "offer" && (!amount || amount === "0"))
      issues.push({
        path: "usd",
        message: localizedText(
          "payments:refunds.enterAPositiveUSDAmountWithUp",
          {
            defaultValue:
              "Enter a positive USD amount with up to two decimal places.",
          },
        ),
      });
    if ((action === "accept" || action === "approve") && !reviewed)
      issues.push({
        path: "accept",
        message: consentMissing(),
      });
    if (!validation.check(issues)) return;
    lock.current = true;
    setBusy(true);
    setError(null);
    try {
      const endpoint = seller ? "payouts" : "refunds";
      if (action === "offer")
        await post(
          `/admin/transfers/${record.id}/wallet-conversion`,
          { version: record.version, amount_minor: amount, terms: reason },
          transferSchema,
        );
      else if (action === "accept" && conversion)
        await post(
          `/transfers/${record.id}/wallet-conversion`,
          {
            version: record.version,
            quote_version: conversion.version,
            amount_minor: conversion.amount_minor,
            accept: true,
          },
          transferSchema,
        );
      else {
        const next = await post(
          `/admin/${endpoint}/${record.id}/${action}`,
          {
            version: record.version,
            reason,
            code: "",
            ...(seller && settlement?.decision_id
              ? {
                  settlement_id: settlement.decision_id,
                  payable_minor: settlement.payable_minor,
                }
              : {}),
          },
          transferSchema,
        );
        if (action === "approve") approved?.(next);
      }
      setReviewed(false);
      reload();
    } catch (cause) {
      setError(cause);
      if (cause instanceof APIError) validation.check(cause.issues);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  if (compactReview && pending && admin && wallet && !seller) {
    return (
      <article className="finance-review-summary finance-wallet-refund">
        <div className="order-section-heading">
          <h3>
            {t("refunds.refund", { defaultValue: "Refund" })}
            {separator}
            <span className="money">
              USD {walletAmount(record.amount, locale)}
            </span>
          </h3>
          <strong className="order-state-label">
            {t("refunds.awaitingApproval", {
              defaultValue: "Awaiting approval",
            })}
          </strong>
        </div>
        <WalletRefundApproval
          record={record}
          orderVersion={orderVersion}
          owner={owner}
          reload={reload}
          refreshing={refreshing}
          compact
          visible={visible}
        />
        <Disclosure
          className="order-detail-disclosure"
          summary={t("refunds.refundTermsAndTransferHistory", {
            defaultValue: "Refund terms and transfer history",
          })}
        >
          <p>{record.terms}</p>
          <p>
            {t("refunds.awaitingStaffApprovalForWalletCredit", {
              defaultValue: "Awaiting staff approval for wallet credit.",
            })}
          </p>
          <Action
            onClick={() => {
              setHistory(!history);
            }}
          >
            {history
              ? t("refunds.hideTransferHistory", {
                  defaultValue: "Hide transfer history",
                })
              : t("refunds.reviewTransferHistory", {
                  defaultValue: "Review transfer history",
                })}
          </Action>
          {history && (
            <TransferHistory
              record={record}
              admin={admin}
              orderVersion={orderVersion}
              refreshing={refreshing}
              visible={visible}
            />
          )}
        </Disclosure>
      </article>
    );
  }
  return (
    <FieldValidation value={validation.validation}>
      <article className="catalog-section transfer-record">
        <h3>
          {/* Z3: no wrapped line starts with "·". */}
          {noun}
          {separator}
          <span className="money">
            {wallet
              ? ["USD", walletAmount(record.amount, locale)].join("\u00a0")
              : `${record.amount} ${record.currency.toUpperCase()}`}
          </span>
          {separator}
          {destination}
        </h3>
        {compactReview ? (
          <Disclosure
            className="order-detail-disclosure"
            summary={t("refunds.refundProposalTerms", {
              defaultValue: "Refund proposal terms",
            })}
          >
            <p>{record.terms}</p>
          </Disclosure>
        ) : (
          <p>{record.terms}</p>
        )}
        {admin && record.beneficiary_id && (
          <p>
            <Trans
              i18n={i18n}
              t={t}
              i18nKey="refunds.beneficiary"
              defaults="Beneficiary: <link/>"
              values={{}}
              components={{
                link: (
                  <Link to={`/admin/finance/wallets/${record.beneficiary_id}`}>
                    {t("refunds.wallet", {
                      defaultValue: "Wallet {{beneficiaryId}}",
                      beneficiaryId: record.beneficiary_id,
                    })}
                  </Link>
                ),
              }}
            />
          </p>
        )}
        {seller && settlement?.decision_id && (
          <p>
            <Trans
              i18n={i18n}
              t={t}
              i18nKey="refunds.acceptedWalletAmountUSDReviewedSettlement"
              defaults={
                "Accepted wallet amount: <money>USD\u00a0{{amount}}</money>. Reviewed settlement: <money>USD\u00a0{{amount1}}</money>{{value}}"
              }
              values={{
                amount: formatMinor(settlement.original_minor),
                amount1: formatMinor(settlement.payable_minor),
                value:
                  settlement.decision === "cancel"
                    ? t("refunds.cancelledAfterReview", {
                        defaultValue: " · Cancelled after review.",
                      })
                    : ".",
              }}
              components={{ money: <span className="money" /> }}
            />
          </p>
        )}
        {seller && settlement?.required && (
          <p role="status">
            {t("refunds.sellerSettlementNeedsASeparateStaffReview", {
              defaultValue:
                "Seller settlement needs a separate staff review before proceeds can be released. Buyer refunds are handled independently.",
            })}
          </p>
        )}
        {admin && record.seller_agreement && (
          <dl className="finance-facts">
            <div>
              <dt>
                {t("resale:agreement.paymentArrangement", {
                  defaultValue: "Payment arrangement",
                })}
              </dt>
              <dd>
                {record.seller_agreement.terms.model === "buy_first"
                  ? t("resale:offers.paySellerBeforePublishingForResale", {
                      defaultValue: "Pay seller before publishing for resale",
                    })
                  : t(
                      "resale:offers.payAfterBuyerDeliveryAndInitialInspection",
                      {
                        defaultValue:
                          "Pay after buyer delivery and initial inspection",
                      },
                    )}
              </dd>
            </div>
          </dl>
        )}
        {record.seller_agreement && (
          <Disclosure
            summary={t("refunds.acceptedSellerAgreement", {
              defaultValue: "Accepted seller agreement",
            })}
          >
            <p>{record.seller_agreement.terms.proceeds_basis}</p>
            <p>{record.seller_agreement.terms.fees}</p>
            <p>{record.seller_agreement.terms.dispute_terms}</p>
          </Disclosure>
        )}
        {record.manual_receipt && <ManualPayoutEvidence record={record} />}
        {record.state === "confirmed" ? (
          wallet || converted ? (
            <>
              {!(admin && seller) && <p role="status">{credited}</p>}
              {!seller && record.wallet_credit && (
                <p>
                  {t("refunds.cashRestoredUSDRestrictedSpendingCredit", {
                    defaultValue:
                      "Cash restored: USD {{amount}} · Restricted spending credit restored: USD {{amount1}}. Spending credit keeps its original category restrictions.",
                    amount: formatMinor(record.wallet_credit.cash_minor),
                    amount1: formatMinor(record.wallet_credit.promo_minor),
                  })}
                </p>
              )}
              {!admin && (
                <Link
                  to={
                    record.wallet_credit?.entry_id
                      ? `/account/wallet?entry=${encodeURIComponent(record.wallet_credit.entry_id)}`
                      : "/account/wallet"
                  }
                >
                  {t("refunds.viewWalletCredit", {
                    defaultValue: "View wallet credit",
                  })}
                </Link>
              )}
            </>
          ) : (
            <p role="status">
              {t("refunds.historicalTransferCompleted", {
                defaultValue: "Historical transfer completed.",
              })}
            </p>
          )
        ) : record.state === "cancelled" ? (
          <p role="status">
            {t("refunds.thisProposalWasCancelled", {
              defaultValue: "This proposal was cancelled.",
            })}
          </p>
        ) : pending && creditsWallet && eligible ? null : (
          <p role="status">
            {pending
              ? wallet
                ? t("refunds.awaitingStaffApprovalForWalletCredit", {
                    defaultValue: "Awaiting staff approval for wallet credit.",
                  })
                : t("refunds.staffReviewThisHistoricalObligationUnderIts", {
                    defaultValue:
                      "Staff review this historical obligation under its accepted terms.",
                  })
              : t("refunds.staffAreReviewingEarlierExternalPaymentEvidence", {
                  defaultValue:
                    "Staff are reviewing earlier external payment evidence.",
                })}
          </p>
        )}
        {conversion && (
          <section>
            <h4>
              {/* Round 14 (S5): money is champagne (D1); value unchanged. */}
              <Trans
                i18n={i18n}
                t={t}
                i18nKey="payments:refunds.proposedWalletCreditRich"
                defaults="Proposed wallet credit · <amount/>"
                values={{}}
                components={{
                  amount: (
                    <span className="money">
                      {["USD", formatMinor(conversion.amount_minor)].join(
                        "\u00a0",
                      )}
                    </span>
                  ),
                }}
              />
            </h4>
            <p>{conversion.terms}</p>
            <p>
              {converted
                ? t("refunds.beneficiaryAcceptedThisAmount", {
                    defaultValue: "Beneficiary accepted this amount.",
                  })
                : t("refunds.theBeneficiaryMustAcceptThisExactAmount", {
                    defaultValue:
                      "The beneficiary must accept this exact amount before staff can credit the wallet.",
                  })}
            </p>
          </section>
        )}
        <ErrorNotice error={error} hideIssues />
        <Issues issues={besidesTick(validation.issues)} />
        {funding && <CreditFundingPanel funding={funding} />}
        {admin && seller && settlement && (
          <SellerSettlementReview
            transfer={record}
            reload={reload}
            refreshing={refreshing}
            visible={visible}
            onStateChange={setSettlementState}
          />
        )}
        {pending && admin && wallet && !seller && (
          <WalletRefundApproval
            record={record}
            orderVersion={orderVersion}
            owner={owner}
            reload={reload}
            refreshing={refreshing}
            compact={compactReview}
            visible={visible}
          />
        )}
        {record.state === "confirmed" &&
          admin &&
          seller &&
          (wallet || converted) && (
            <section className="finance-panel credit-funding">
              <h4>
                {t("refunds.reviewWalletCredit", {
                  defaultValue: "Review wallet credit",
                })}
              </h4>
              <Note tone="success">{credited}</Note>
            </section>
          )}
        {pending &&
          creditsWallet &&
          !owner &&
          eligible &&
          !settlement?.required && (
            <section className="finance-panel credit-funding">
              <h4>
                {t("refunds.reviewWalletCredit", {
                  defaultValue: "Review wallet credit",
                })}
              </h4>
              <Note tone="warning">
                {fullyCredit
                  ? t("creditFunding.fullyWaitsForOwner", {
                      defaultValue:
                        "Waiting for the owner. The buyer paid fully with spending credit, so only the owner can approve the seller's USD {{credit}}.",
                      credit,
                    })
                  : t("creditFunding.partlyWaitsForOwner", {
                      defaultValue:
                        "Waiting for the owner. The buyer paid partly with spending credit, so only the owner can approve the seller's USD {{credit}}.",
                      credit,
                    })}
              </Note>
            </section>
          )}
        {pending &&
          admin &&
          !(creditsWallet && !(owner && eligible)) &&
          !(wallet && !seller) &&
          !settlement?.required &&
          (wallet || converted || record.may_convert || (owner && !seller)) && (
            <>
              {/* Phones hide the form, not what the payout waits for. */}
              {creditsWallet && <p data-phone-only>{needsOwner}</p>}
              <PhoneEditNote />
              <fieldset disabled={refreshing || busy} data-edit-entry>
                <legend>
                  {wallet || converted
                    ? t("refunds.reviewWalletCredit", {
                        defaultValue: "Review wallet credit",
                      })
                    : t("refunds.reviewHistoricalObligation", {
                        defaultValue: "Review historical obligation",
                      })}
                </legend>
                {creditsWallet && <p>{needsOwner}</p>}
                {!wallet && !converted && record.may_convert && (
                  <Text
                    name="usd"
                    label={t("refunds.proposedWalletCreditUSD", {
                      defaultValue: "Proposed wallet credit (USD)",
                    })}
                    value={usd}
                    change={setUSD}
                    help={t("refunds.quoteTheExactAmountToCreditIn", {
                      defaultValue:
                        "Quote the exact amount to credit in place of the original obligation.",
                    })}
                  />
                )}
                <Text
                  name="reason"
                  label={
                    wallet || converted
                      ? funding
                        ? t("creditFunding.whyYouApproveIt", {
                            defaultValue: "Why you approve it",
                          })
                        : t("refunds.approvalReason", {
                            defaultValue: "Approval reason",
                          })
                      : t("refunds.termsAndValuation", {
                          defaultValue: "Terms and valuation",
                        })
                  }
                  multiline
                  value={reason}
                  change={setReason}
                  help={
                    creditsWallet
                      ? t("creditFunding.onlyStaffSeeThis", {
                          defaultValue:
                            "Only staff see this. At least 10 characters.",
                        })
                      : ""
                  }
                />
                {wallet || converted ? (
                  <>
                    <ConsentCheckbox
                      name="accept"
                      label={t(
                        "refunds.iReviewedTheEligibilityAndExactCredit",
                        {
                          defaultValue:
                            "I reviewed the eligibility and exact credit of USD {{credit}} to wallet {{value}}",
                          ...creditTick,
                        },
                      )}
                      display={
                        <Trans
                          i18n={i18n}
                          t={t}
                          i18nKey="refunds.iReviewedTheEligibilityAndExactCreditRich"
                          defaults={
                            "I reviewed the eligibility and exact credit of <money>USD\u00a0{{credit}}</money> to wallet {{value}}"
                          }
                          values={creditTick}
                          components={{ money: <span className="money" /> }}
                        />
                      }
                      checked={reviewed}
                      onChange={setReviewed}
                    />
                    <Action
                      variant="primary"
                      onClick={() => void act("approve")}
                    >
                      {seller
                        ? funding
                          ? t("creditFunding.approveAndPaySeller", {
                              defaultValue: "Approve and pay seller",
                            })
                          : t("refunds.creditSellerWallet", {
                              defaultValue: "Credit seller wallet",
                            })
                        : t("refunds.creditCustomerWallet", {
                            defaultValue: "Credit customer wallet",
                          })}
                    </Action>
                  </>
                ) : (
                  record.may_convert && (
                    <Action variant="primary" onClick={() => void act("offer")}>
                      {t("refunds.offerUSDWalletCredit", {
                        defaultValue: "Offer USD wallet credit",
                      })}
                    </Action>
                  )
                )}
                {!seller && owner && (
                  <Action onClick={() => void act("cancel")}>
                    {t("refunds.cancelRefundProposal", {
                      defaultValue: "Cancel refund proposal",
                    })}
                  </Action>
                )}
              </fieldset>
            </>
          )}
        {pending &&
          !admin &&
          conversion &&
          record.may_convert &&
          !converted && (
            <fieldset disabled={busy || refreshing}>
              <legend>
                {t("refunds.reviewTheProposedWalletCredit", {
                  defaultValue: "Review the proposed wallet credit",
                })}
              </legend>
              <ConsentCheckbox
                name="accept"
                label={t("refunds.iAgreeToReceiveUSDInMy", {
                  defaultValue:
                    "I agree to receive USD {{credit}} in my PLAYORA wallet for the original {{amount}} {{value}} obligation",
                  credit: credit,
                  amount: record.amount,
                  value: record.currency.toUpperCase(),
                })}
                checked={reviewed}
                onChange={setReviewed}
              />
              <Action variant="primary" onClick={() => void act("accept")}>
                {t("refunds.acceptExactWalletCredit", {
                  defaultValue: "Accept exact wallet credit",
                })}
              </Action>
              <p>
                {t("refunds.youCanLeaveThisProposalUnacceptedAnd", {
                  defaultValue:
                    "You can leave this proposal unaccepted and contact support about your original agreement.",
                })}
              </p>
            </fieldset>
          )}
        <Action
          onClick={() => {
            setHistory(!history);
          }}
        >
          {history
            ? t("refunds.hideTransferHistory", {
                defaultValue: "Hide transfer history",
              })
            : t("refunds.reviewTransferHistory", {
                defaultValue: "Review transfer history",
              })}
        </Action>
        {history && (
          <TransferHistory
            record={record}
            admin={admin}
            orderVersion={orderVersion}
            refreshing={refreshing}
            visible={visible}
          />
        )}
      </article>
    </FieldValidation>
  );
}

function WalletRefundApproval({
  record,
  orderVersion,
  owner,
  reload,
  refreshing,
  compact = false,
  visible = true,
}: {
  record: Transfer;
  orderVersion?: number | undefined;
  owner: boolean;
  reload: () => void;
  refreshing: boolean;
  compact?: boolean;
  visible?: boolean;
}) {
  const { t, i18n, formatMinor } = useI18n("payments");
  const review = useResource(
    `/admin/refunds/${record.id}/wallet-review`,
    refundApprovalReviewSchema,
  );
  const reloadReview = review.reload;
  useEffect(() => {
    if (orderVersion !== undefined && visible && !refreshing) reloadReview();
  }, [orderVersion, visible, refreshing, reloadReview]);
  const [reason, setReason] = useState("");
  const [reviewedToken, setReviewedToken] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const lock = useRef(false);
  const validation = useEditorValidation();
  const [open, setOpen] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const accessDenied = denied(review.error) || denied(error);
  const quote = !review.error && !accessDenied ? review.data : null;
  useRecordDraft(compact && !!reason, compact && busy);
  if (open && (!visible || accessDenied)) setOpen(false);
  if (accessDenied && (reason || reviewedToken)) {
    setReason("");
    setReviewedToken("");
  }
  const confirmed = !!quote && reviewedToken === quote.review_token;
  const stale =
    !quote ||
    quote.transfer_id !== record.id ||
    quote.version !== record.version;
  async function act(action: "approve" | "cancel") {
    if (
      lock.current ||
      refreshing ||
      review.loading ||
      !visible ||
      accessDenied
    )
      return;
    const issues = boundedTextIssue("reason", reason, 10, 2000, localizedText);
    if (action === "approve" && (!quote?.eligible || stale))
      issues.push({
        path: "accept",
        message: localizedText(
          "payments:refunds.refreshAndReviewTheExactCashAnd",
          {
            defaultValue:
              "Refresh and review the exact cash and spending-credit restoration first.",
          },
        ),
      });
    else if (action === "approve" && !confirmed)
      issues.push({ path: "accept", message: consentMissing() });
    if (!validation.check(issues)) return;
    lock.current = true;
    setBusy(true);
    setError(null);
    try {
      await post(
        `/admin/refunds/${record.id}/${action}`,
        {
          version: record.version,
          reason,
          code: "",
          ...(action === "approve" && quote
            ? {
                refund_review_token: quote.review_token,
                refund_beneficiary_id: quote.beneficiary.id,
                refund_amount_minor: quote.amount_minor,
                refund_cash_minor: quote.cash_minor,
                refund_promo_minor: quote.promo_minor,
              }
            : {}),
        },
        transferSchema,
      );
      setReviewedToken("");
      setReason("");
      setOpen(false);
      reload();
    } catch (cause) {
      setError(cause);
      setReviewedToken("");
      if (cause instanceof APIError) {
        validation.check(cause.issues);
        if (cause.status === 409) {
          review.reload();
          reload();
        }
      }
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  const approvalForm = (
    <fieldset
      disabled={
        refreshing || busy || review.loading || !visible || accessDenied
      }
    >
      <legend>
        {t("refunds.approveTheReviewedRefund", {
          defaultValue: "Approve the reviewed refund",
        })}
      </legend>
      {busy && (
        <p role="status">
          {t("refunds.submittingTheRefundDecisionWaitForThe", {
            defaultValue:
              "Submitting the refund decision… Wait for the result before leaving this review.",
          })}
        </p>
      )}
      <Text
        name="reason"
        label={t("refunds.approvalReason", { defaultValue: "Approval reason" })}
        multiline
        value={reason}
        change={setReason}
      />
      {quote && (
        <ConsentCheckbox
          name="accept"
          label={t("refunds.iReviewedUSDCashAndUSDSpending", {
            defaultValue:
              "I reviewed USD {{value}} cash and USD {{value1}} spending credit for {{value2}} (wallet {{id}})",
            value: formatMinor(quote.cash_minor),
            value1: formatMinor(quote.promo_minor),
            value2:
              quote.beneficiary.display_name ||
              t("refunds.thisCustomer", { defaultValue: "this customer" }),
            id: quote.beneficiary.id,
          })}
          checked={confirmed}
          onChange={(value) => {
            setReviewedToken(value ? quote.review_token : "");
          }}
        />
      )}
      <Issues issues={besidesTick(validation.issues)} />
      <ErrorNotice error={error} hideIssues />
      <Action
        variant="primary"
        disabled={!quote?.eligible || stale}
        onClick={() => void act("approve")}
      >
        {t("refunds.creditCustomerWallet", {
          defaultValue: "Credit customer wallet",
        })}
      </Action>
      {owner && (
        <Action onClick={() => void act("cancel")}>
          {t("refunds.cancelRefundProposal", {
            defaultValue: "Cancel refund proposal",
          })}
        </Action>
      )}
    </fieldset>
  );
  return (
    <FieldValidation value={validation.validation}>
      <section
        className={compact ? "finance-refund-sources" : "catalog-section"}
        aria-label={t("refunds.reviewRefundSources", {
          defaultValue: "Review refund sources",
        })}
      >
        <h4
          ref={heading}
          tabIndex={-1}
          className={compact ? "sr-only" : undefined}
        >
          {compact
            ? t("refunds.refundSources", { defaultValue: "Refund sources" })
            : t("refunds.reviewWalletRefund", {
                defaultValue: "Review wallet refund",
              })}
        </h4>
        {review.loading && (
          <p role="status">
            {t("refunds.checkingTheExactRefundSources", {
              defaultValue: "Checking the exact refund sources…",
            })}
          </p>
        )}
        <ErrorNotice error={review.error} />
        {compact && !open && <ErrorNotice error={error} hideIssues />}
        {(!compact || !!review.error || accessDenied) && (
          <Action
            variant="secondary"
            onClick={() => {
              setReviewedToken("");
              setError(null);
              review.reload();
            }}
            disabled={review.loading || busy || refreshing}
          >
            {t("refunds.refreshRefundReview", {
              defaultValue: "Refresh refund review",
            })}
          </Action>
        )}
        {quote && (
          <>
            <p>
              <Trans
                i18n={i18n}
                t={t}
                i18nKey="refunds.beneficiary"
                defaults="Beneficiary: <link/>"
                values={{}}
                components={{
                  link: (
                    <Link to={`/admin/finance/wallets/${quote.beneficiary.id}`}>
                      {t("refunds.wallet2", {
                        defaultValue: "{{value}} · Wallet {{id}}",
                        value:
                          quote.beneficiary.display_name ||
                          t("refunds.customer", { defaultValue: "Customer" }),
                        id: quote.beneficiary.id,
                      })}
                    </Link>
                  ),
                }}
              />
            </p>
            <p>
              <Trans
                i18n={i18n}
                t={t}
                i18nKey="refunds.totalRefundUSDCashRestoredUSD"
                defaults={
                  "Total refund: <money>USD\u00a0{{amount}}</money> · Cash restored: <money>USD\u00a0{{amount1}}</money> · Spending credit restored: <money>USD\u00a0{{amount2}}</money>."
                }
                values={{
                  amount: formatMinor(quote.amount_minor),
                  amount1: formatMinor(quote.cash_minor),
                  amount2: formatMinor(quote.promo_minor),
                }}
                components={{ money: <span className="money" /> }}
              />
            </p>
            <p>
              {compact
                ? t(
                    "refunds.spendingCreditKeepsItsOriginalCategoryRestrictions2",
                    {
                      defaultValue:
                        "Spending credit keeps its original category restrictions and cannot be withdrawn.",
                    },
                  )
                : t(
                    "refunds.spendingCreditKeepsItsOriginalCategoryRestrictions",
                    {
                      defaultValue:
                        "Spending credit keeps its original category restrictions and cannot be withdrawn. The amount and sources are checked again when you approve.",
                    },
                  )}
            </p>
            {!quote.eligible && (
              <p role="status">
                {t("refunds.decideTheActiveServiceCaseBeforeApproving", {
                  defaultValue:
                    "Decide the active service case before approving this refund.",
                })}
              </p>
            )}
            {stale && (
              <p role="status">
                {t("refunds.thisRefundChangedRefreshTheOrderBefore", {
                  defaultValue:
                    "This refund changed. Refresh the order before approving.",
                })}
              </p>
            )}
          </>
        )}
        {compact ? (
          <>
            <button
              data-edit-entry
              className="button"
              type="button"
              aria-haspopup="dialog"
              disabled={
                refreshing || review.loading || !visible || accessDenied
              }
              onClick={() => {
                if (orderVersion !== undefined) review.reload();
                setOpen(true);
              }}
            >
              {t("refunds.reviewWalletRefund", {
                defaultValue: "Review wallet refund",
              })}
            </button>
            <WorkspaceDialog
              money
              open={open && visible && !accessDenied}
              title={t("refunds.approveWalletRefund", {
                defaultValue: "Approve wallet refund",
              })}
              busy={busy}
              onClose={() => {
                setOpen(false);
              }}
              fallbackFocus={heading}
            >
              {review.loading && (
                <p role="status">
                  {t("refunds.checkingTheExactRefundSources", {
                    defaultValue: "Checking the exact refund sources…",
                  })}
                </p>
              )}
              <ErrorNotice error={review.error} />
              <Action
                variant="secondary"
                disabled={review.loading || busy || refreshing}
                onClick={() => {
                  setReviewedToken("");
                  setError(null);
                  review.reload();
                }}
              >
                {t("refunds.refreshRefundReview", {
                  defaultValue: "Refresh refund review",
                })}
              </Action>
              {quote && (
                <>
                  <p>
                    {t("refunds.beneficiaryWallet", {
                      defaultValue: "Beneficiary: {{value}} · Wallet {{id}}",
                      value:
                        quote.beneficiary.display_name ||
                        t("refunds.customer", { defaultValue: "Customer" }),
                      id: quote.beneficiary.id,
                    })}
                  </p>
                  <dl className="payment-facts">
                    <div>
                      <dt>
                        {t("refunds.totalRefund", {
                          defaultValue: "Total refund",
                        })}
                      </dt>
                      <dd>
                        {t("refunds.uSD", {
                          defaultValue: "USD {{amount}}",
                          amount: formatMinor(quote.amount_minor),
                        })}
                      </dd>
                    </div>
                    <div>
                      <dt>
                        {t("refunds.cashRestored", {
                          defaultValue: "Cash restored",
                        })}
                      </dt>
                      <dd>
                        {t("refunds.uSD", {
                          defaultValue: "USD {{amount}}",
                          amount: formatMinor(quote.cash_minor),
                        })}
                      </dd>
                    </div>
                    <div>
                      <dt>
                        {t("refunds.spendingCreditRestored", {
                          defaultValue: "Spending credit restored",
                        })}
                      </dt>
                      <dd>
                        {t("refunds.uSD", {
                          defaultValue: "USD {{amount}}",
                          amount: formatMinor(quote.promo_minor),
                        })}
                      </dd>
                    </div>
                  </dl>
                  <p>
                    {t(
                      "refunds.spendingCreditKeepsItsOriginalCategoryRestrictions",
                      {
                        defaultValue:
                          "Spending credit keeps its original category restrictions and cannot be withdrawn. The amount and sources are checked again when you approve.",
                      },
                    )}
                  </p>
                  {!quote.eligible && (
                    <p role="status">
                      {t("refunds.decideTheActiveServiceCaseBeforeApproving", {
                        defaultValue:
                          "Decide the active service case before approving this refund.",
                      })}
                    </p>
                  )}
                  {stale && (
                    <p role="status">
                      {t("refunds.thisRefundChangedRefreshTheOrderBefore", {
                        defaultValue:
                          "This refund changed. Refresh the order before approving.",
                      })}
                    </p>
                  )}
                </>
              )}
              {approvalForm}
            </WorkspaceDialog>
          </>
        ) : (
          approvalForm
        )}
      </section>
    </FieldValidation>
  );
}

function Proposal({
  orderID,
  orderVersion,
  caseID,
  reload,
  disabled = false,
}: {
  orderID: string;
  orderVersion?: number | undefined;
  caseID: string;
  reload: () => void;
  disabled?: boolean;
}) {
  const { t, i18n } = useI18n("payments");
  const history = useResource(
    `/admin/orders/${orderID}/payments`,
    historySchema,
  );
  const reloadHistory = history.reload;
  useEffect(() => {
    if (orderVersion !== undefined && !disabled) reloadHistory();
  }, [orderVersion, disabled, reloadHistory]);
  const [receipt, setReceipt] = useState(""),
    [amount, setAmount] = useState(""),
    [terms, setTerms] = useState(""),
    [key, setKey] = useState(() => crypto.randomUUID()),
    [busy, setBusy] = useState(false),
    [pending, setPending] = useState(false),
    [error, setError] = useState<unknown>(null);
  const [boundCase, setBoundCase] = useState(caseID);
  const caseChanged = boundCase !== caseID;
  if (!pending && !receipt && !amount && !terms && caseChanged)
    setBoundCase(caseID);
  const lock = useRef(false);
  const fields = useEditorValidation();
  useRecordDraft(!!receipt || !!amount || !!terms, busy || pending);
  async function propose() {
    if (
      lock.current ||
      disabled ||
      history.loading ||
      !history.data ||
      !boundCase ||
      (caseChanged && !pending)
    )
      return;
    if (
      !fields.check(
        refundProposalIssues(
          history.data.receipts.some(
            (value) => value.id === receipt && value.state === "confirmed",
          ),
          amount,
          terms,
          localizedText,
        ),
      )
    )
      return;
    lock.current = true;
    setBusy(true);
    setPending(true);
    setError(null);
    try {
      await post(
        `/admin/cases/${boundCase}/refunds`,
        { request_key: key, receipt_id: receipt, amount, terms },
        transferSchema,
      );
      setKey(crypto.randomUUID());
      setPending(false);
      setReceipt("");
      setAmount("");
      setTerms("");
      history.reload();
      reload();
    } catch (cause) {
      if (cause instanceof APIError && cause.status === 422) setPending(false);
      setError(cause);
      if (cause instanceof APIError) fields.check(cause.issues);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <FieldValidation value={fields.validation}>
      <section
        aria-label={t("refunds.refundProposal", {
          defaultValue: "Refund proposal",
        })}
      >
        <ErrorNotice error={history.error ?? error} hideIssues />
        <Issues issues={fields.issues} />
        <Action
          variant="secondary"
          disabled={busy || history.loading}
          onClick={history.reload}
        >
          {t("refunds.refreshRefundSourceEvidence", {
            defaultValue: "Refresh refund source evidence",
          })}
        </Action>
        {history.loading && (
          <p role="status">
            {t("refunds.checkingRefundableReceipts", {
              defaultValue: "Checking refundable receipts…",
            })}
          </p>
        )}
        {caseChanged && (
          <p role="status">
            <Trans
              i18n={i18n}
              t={t}
              i18nKey="refunds.thisProposalBelongsToCase"
              defaults="This proposal belongs to case <code/>. {{value}}"
              values={{
                value: pending
                  ? t("refunds.retryKeepsThatOriginalCaseReceiptAmount", {
                      defaultValue:
                        "Retry keeps that original case, receipt, amount and request identity.",
                    })
                  : t("refunds.theActiveCaseChangedDiscardThisDraft", {
                      defaultValue:
                        "The active case changed. Discard this draft before starting a proposal for another case.",
                    }),
              }}
              components={{ code: <code dir="ltr">{boundCase}</code> }}
            />
          </p>
        )}
        {!caseID && !pending && (
          <p>
            {t("refunds.noActiveServiceCaseIsAvailableFor", {
              defaultValue:
                "No active service case is available for a new refund proposal.",
            })}
          </p>
        )}
        {caseChanged && !pending && (
          <Action
            disabled={busy}
            onClick={() => {
              setReceipt("");
              setAmount("");
              setTerms("");
              setBoundCase(caseID);
              setKey(crypto.randomUUID());
              setError(null);
              fields.check([]);
            }}
          >
            {t("refunds.discardRefundDraft", {
              defaultValue: "Discard refund draft",
            })}
          </Action>
        )}
        <fieldset
          disabled={
            disabled ||
            busy ||
            history.loading ||
            !history.data ||
            (!pending && (!boundCase || caseChanged))
          }
        >
          <legend>
            {t("refunds.proposeARefundFromReceivedFunds", {
              defaultValue: "Propose a refund from received funds",
            })}
          </legend>
          <p>
            {t("refunds.selectThePaidReceiptAndEnterThe", {
              defaultValue:
                "Select the paid receipt and enter the exact amount in its currency. For wallet purchases, a separate staff approval credits the customer’s USD wallet. The combined refunds cannot exceed the paid amount.",
            })}
          </p>
          {pending && (
            <p role="status">
              {t("refunds.checkingThisExactRefundProposalItsAmount", {
                defaultValue:
                  "Checking this exact refund proposal. Its amount, receipt and terms stay locked while the response is uncertain. Retry sends the same request; refresh refund history to inspect a recorded proposal.",
              })}
            </p>
          )}
          <fieldset disabled={pending}>
            <legend>
              {t("refunds.exactProposalDetails", {
                defaultValue: "Exact proposal details",
              })}
            </legend>
            <Select
              name="receipt_id"
              label={t("refunds.refundSourceReceipt", {
                defaultValue: "Refund source receipt",
              })}
              value={receipt}
              change={(value) => {
                setReceipt(value);
                setKey(crypto.randomUUID());
              }}
              options={[
                [
                  "",
                  t("refunds.chooseAConfirmedReceipt", {
                    defaultValue: "Choose a confirmed receipt",
                  }),
                ],
                ...(history.data?.receipts
                  .filter((value) => value.state === "confirmed")
                  .map(
                    (value) =>
                      [
                        value.id,
                        `${value.amount} ${value.currency.toUpperCase()} · ${value.network}`,
                      ] as const,
                  ) ?? []),
              ]}
            />
            {receipt && (
              <p role="status">
                {t("refunds.remainingRefundableAmountThisReadIs", {
                  defaultValue:
                    "Remaining refundable amount: {{value}}. This amount may change. We’ll check reservations again when you save.",
                  value:
                    history.data?.receipts.find((value) => value.id === receipt)
                      ?.refundable_amount ??
                    t(
                      "refunds.unavailableRefreshPaymentEvidenceBeforeProceeding",
                      {
                        defaultValue:
                          "Unavailable; refresh payment evidence before proceeding",
                      },
                    ),
                })}
              </p>
            )}
            <Text
              name="amount"
              label={t("refunds.exactRefundAmount", {
                defaultValue: "Exact refund amount",
              })}
              value={amount}
              change={(value) => {
                setAmount(value);
                setKey(crypto.randomUUID());
              }}
            />
            <Text
              name="terms"
              label={t("refunds.refundProposalTerms", {
                defaultValue: "Refund proposal terms",
              })}
              multiline
              value={terms}
              change={(value) => {
                setTerms(value);
                setKey(crypto.randomUUID());
              }}
            />
          </fieldset>
          <Action variant="primary" onClick={() => void propose()}>
            {pending
              ? t("refunds.retryExactRefundProposal", {
                  defaultValue: "Retry exact refund proposal",
                })
              : t("refunds.proposeRefund", { defaultValue: "Propose refund" })}
          </Action>
        </fieldset>
      </section>
    </FieldValidation>
  );
}
export default function Refunds({
  orderID,
  orderVersion,
  caseID,
  admin,
  owner,
  compact = false,
  layered = false,
  visible = true,
  disabled = false,
}: {
  orderID: string;
  orderVersion?: number;
  caseID: string;
  admin: boolean;
  owner: boolean;
  compact?: boolean;
  layered?: boolean;
  visible?: boolean;
  disabled?: boolean;
}) {
  const { t } = useI18n("payments");
  const [hadCase, setHadCase] = useState(!!caseID);
  if (caseID && !hadCase) setHadCase(true);
  const resource = useResource(
    `${admin ? "/admin" : ""}/orders/${orderID}/refunds`,
    transfersSchema,
  );
  useRefreshOnReturn(resource.reload);
  const reloadRefunds = resource.reload;
  useEffect(() => {
    // The order workspace keeps proposal drafts mounted across refreshes.
    if (orderVersion !== undefined && visible && !disabled) reloadRefunds();
  }, [orderVersion, caseID, visible, disabled, reloadRefunds]);
  const [snapshot, setSnapshot] = useState<{
    orderID: string;
    data: ReturnType<typeof transfersSchema.parse>;
  } | null>(null);
  const sourceDenied = denied(resource.error);
  if (sourceDenied && snapshot) setSnapshot(null);
  else if (
    !sourceDenied &&
    layered &&
    admin &&
    resource.data &&
    (snapshot?.orderID !== orderID || snapshot.data !== resource.data)
  )
    setSnapshot({ orderID, data: resource.data });
  if (layered && admin) {
    const data = sourceDenied
      ? null
      : (resource.data ??
        (snapshot?.orderID === orderID ? snapshot.data : null));
    const blocked = resource.loading || disabled || !!resource.error;
    const transfers = data?.transfers ?? [];
    const pending = transfers.filter(
      (record) => !["confirmed", "cancelled"].includes(record.state),
    );
    const past = transfers.filter((record) =>
      ["confirmed", "cancelled"].includes(record.state),
    );
    return (
      <section
        className="finance-refund-review"
        aria-label={t("refunds.refundHistory", {
          defaultValue: "Refund history",
        })}
        id={`order-refunds-${orderID}`}
      >
        <div className="order-section-heading">
          <h3 tabIndex={-1}>
            {t("refunds.refunds", { defaultValue: "Refunds" })}
          </h3>
          {/* The section's quiet Refresh reloads refunds; retry only on failure. */}
          {!!resource.error && (
            <Action
              variant="secondary"
              disabled={resource.loading || disabled}
              onClick={resource.reload}
            >
              {t("refunds.refreshRefunds", { defaultValue: "Refresh refunds" })}
            </Action>
          )}
        </div>
        <ErrorNotice error={resource.error} />
        {resource.loading && (
          <p role="status">
            {t("refunds.checkingRefunds", {
              defaultValue: "Checking refunds…",
            })}
          </p>
        )}
        {!!resource.error && data && (
          <p role="status">
            {t("refunds.yourRefundDraftIsKeptRefreshRefunds", {
              defaultValue:
                "Your refund draft is kept. Refresh refunds before approving or submitting.",
            })}
          </p>
        )}
        {data && (
          <>
            {pending.length === 0 && (
              <p>
                {t("refunds.noPendingRefundProposals", {
                  defaultValue: "No pending refund proposals.",
                })}
              </p>
            )}
            {pending.map((record) => (
              <TransferRecord
                key={`${record.id}:${String(record.version)}`}
                record={record}
                orderVersion={orderVersion}
                refreshing={blocked}
                admin
                owner={owner}
                reload={resource.reload}
                compactReview
                visible={visible}
              />
            ))}
            {hadCase && (
              <>
                <PhoneEditNote />
                <Disclosure
                  className="order-detail-disclosure"
                  id={`refund-proposal-${orderID}`}
                  summary={t("refunds.proposeAnotherRefund", {
                    defaultValue: "Propose another refund",
                  })}
                  data-edit-entry
                >
                  <Proposal
                    orderID={orderID}
                    orderVersion={orderVersion}
                    caseID={caseID}
                    reload={resource.reload}
                    disabled={blocked || !visible}
                  />
                </Disclosure>
              </>
            )}
            <Disclosure
              className="order-detail-disclosure"
              summary={t("refunds.historyCount", {
                defaultValue: "Refund history · {{count, number}} records",
                defaultValue_one: "Refund history · {{count, number}} record",
                count: past.length,
              })}
            >
              {past.length === 0 && (
                <p>
                  {t("refunds.noCompletedOrCancelledRefundProposalsRecorded", {
                    defaultValue:
                      "No completed or cancelled refund proposals recorded.",
                  })}
                </p>
              )}
              {past.map((record) => (
                <TransferRecord
                  key={`${record.id}:${String(record.version)}`}
                  record={record}
                  orderVersion={orderVersion}
                  refreshing={blocked}
                  admin
                  owner={owner}
                  reload={resource.reload}
                  visible={visible}
                />
              ))}
            </Disclosure>
          </>
        )}
      </section>
    );
  }
  const contents = (
    <section
      aria-label={t("refunds.refundHistory", {
        defaultValue: "Refund history",
      })}
    >
      {!compact && (
        <h3>
          {t("refunds.refundHistory", { defaultValue: "Refund history" })}
        </h3>
      )}
      <ErrorNotice error={resource.error} />
      {/* R-013: no standing Refresh; a retry only after a failed read. The
          history re-reads when the visitor returns to the page. */}
      {!!resource.error && (
        <Action
          variant="secondary"
          disabled={resource.loading}
          onClick={resource.reload}
        >
          {t("refunds.refreshRefunds", { defaultValue: "Refresh refunds" })}
        </Action>
      )}
      {!resource.data ? (
        resource.loading ? (
          <p role="status">
            {t("refunds.loadingRefunds", { defaultValue: "Loading refunds…" })}
          </p>
        ) : null
      ) : (
        <>
          {resource.data.transfers.length === 0 && (
            <p>
              {t("refunds.noRefundProposalsOrOutgoingPaymentsRecorded", {
                defaultValue:
                  "No refund proposals or outgoing payments recorded.",
              })}
            </p>
          )}
          {resource.data.transfers.map((record) => (
            <TransferRecord
              key={`${record.id}:${String(record.version)}`}
              record={record}
              orderVersion={orderVersion}
              refreshing={
                resource.loading ||
                (orderVersion !== undefined && (disabled || !!resource.error))
              }
              admin={admin}
              owner={owner}
              reload={resource.reload}
              visible={visible}
            />
          ))}
          {admin && caseID && (
            <Proposal
              orderID={orderID}
              orderVersion={orderVersion}
              caseID={caseID}
              reload={resource.reload}
              disabled={
                orderVersion !== undefined &&
                (resource.loading || disabled || !!resource.error || !visible)
              }
            />
          )}
        </>
      )}
    </section>
  );
  if (!compact || admin) return contents;
  const pending =
    resource.data?.transfers.filter(
      (record) => !["confirmed", "cancelled"].includes(record.state),
    ).length ?? 0;
  return (
    <div className="order-refund-summary">
      {pending > 0 && (
        <p role="status">
          {t("refunds.stillOpen", {
            count: pending,
            defaultValue_one:
              "{{count, number}} refund is still open. Open Refund history for the status and any wallet credit offered to you.",
            defaultValue_other:
              "{{count, number}} refunds are still open. Open Refund history for the status and any wallet credit offered to you.",
          })}
        </p>
      )}
      {!!resource.error && <ErrorNotice error={resource.error} />}
      <Disclosure
        className="order-detail-disclosure"
        summary={
          resource.data
            ? t("refunds.historyCount", {
                defaultValue: "Refund history · {{count, number}} records",
                defaultValue_one: "Refund history · {{count, number}} record",
                count: resource.data.transfers.length,
              })
            : t("refunds.historyTitle", { defaultValue: "Refund history" })
        }
      >
        {contents}
      </Disclosure>
    </div>
  );
}
