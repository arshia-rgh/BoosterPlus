import { localizedText } from "../i18n/message";
import { AccountTerm } from "./owned-terms";
import { resaleState } from "./labels";
import { Trans } from "react-i18next";
import { useI18n } from "../i18n/provider";
import type { Translator } from "../i18n/runtime";
import { separator } from "../ui/separators";
import { isAmount } from "../ui/money";
import { networkLabel } from "../payments/routes";
import { pillText } from "../ui/list-rows";
import { type useSellingProgress } from "../submissions/selling-progress";
import { LocalTime } from "../ui/local-time";
import { Loading } from "../ui/loading";
import { SellerPriceInput, SellerBreakdown } from "./commission-fields";
import {
  FieldValidation,
  ValidationSummary,
  focusValidationTarget,
  issueField,
} from "../ui/form-validation";
import { boundedTextIssue } from "../ui/editor-validation";
import { useActionValidation } from "../ui/action-validation";
import { sellerIssues } from "./validation";
import { Button } from "../ui/primitives";
import { useEffect, useRef, useState } from "react";
import { z } from "../validation";
import { Link, useLocation, type Location } from "../portal-router";
import {
  Action,
  Check,
  ErrorNotice,
  NumberInput,
  Select,
  Text,
} from "../catalog/controls";
import { APIError, post, sessionSchema } from "../identity/api";
import { useResource } from "../orders/resource";
import { TransferRecord } from "../payments/refunds";
import { transfersSchema } from "../payments/cases-model";
import {
  agreementDefaultsSchema,
  offerSchema,
  offersSchema,
  type Offer,
  type SellerTerms,
} from "./model";
import { denied } from "../support/chat-state";
import { Disclosure } from "../ui/primitives/disclosure";
import { PhoneEditNote } from "../ui/editor-lock";
import { ConsentCheckbox } from "../ui/consent-checkbox";

import "./marketplace.css";
/** The payout network's name, with PLAYORA's own wallet translated. */
function offerNetwork(network: string, t: Translator) {
  return network === "wallet"
    ? t("resale:offers.pLAYORAWallet", { defaultValue: "PLAYORA wallet" })
    : networkLabel(network);
}
function SellerOfferError({
  error,
  hideIssues = false,
  proposal = false,
}: {
  error: unknown;
  hideIssues?: boolean;
  proposal?: boolean;
}) {
  const { t } = useI18n("resale");
  return (
    <ErrorNotice
      error={error}
      hideIssues={hideIssues}
      message={
        error instanceof APIError && error.code === "resale_conflict"
          ? t("offers.thisSellerAgreementOrSubmissionChangedRefresh", {
              defaultValue:
                "This seller agreement or submission changed. Refresh seller agreements and review the current offer before deciding again.",
            })
          : proposal &&
              error instanceof APIError &&
              error.code === "resale_invalid" &&
              error.issues.length === 0
            ? t("offers.theSellerOfferWasNotSentReview", {
                defaultValue:
                  "The seller offer was not sent. Review the amount and commercial terms, then try again. Your entries are preserved.",
              })
            : undefined
      }
    />
  );
}
export const termFields = [
  ["proceeds_basis", "Seller proceeds basis"],
  ["fees", "Fees and deductions"],
  ["transfer_requirements", "Account handover requirements"],
  ["dispute_terms", "Seller dispute terms"],
  ["withdrawal_terms", "Seller withdrawal terms"],
] as const;
function sellerTerm(terms: SellerTerms, key: (typeof termFields)[number][0]) {
  switch (key) {
    case "proceeds_basis":
      return terms.proceeds_basis;
    case "fees":
      return terms.fees;
    case "transfer_requirements":
      return terms.transfer_requirements;
    case "dispute_terms":
      return terms.dispute_terms;
    case "withdrawal_terms":
      return terms.withdrawal_terms;
  }
}
function Proposal({
  id,
  version,
  changed,
}: {
  id: string;
  version: number;
  changed: () => void;
}) {
  const { t, formatDecimal } = useI18n("resale");
  const [terms, setTerms] = useState<SellerTerms>({
      model: "consignment",
      currency: "usd",
      network: "wallet",
      amount: "",
      proceeds_basis: "",
      fees: "",
      transfer_requirements: "",
      dispute_terms: "",
      withdrawal_terms: "",
      payout_delay_hours: 0,
      payout_deadline_hours: 48,
    }),
    [expires, setExpires] = useState(""),
    [key, setKey] = useState(() => crypto.randomUUID()),
    [error, setError] = useState<unknown>(null),
    [arrangementReviewed, setArrangementReviewed] = useState(true),
    [arrangementNeedsReview, setArrangementNeedsReview] = useState(false),
    [busy, setBusy] = useState(false);
  const validation = useActionValidation();
  const feedback = useRef<HTMLDivElement>(null);
  const hasFieldError =
    error instanceof APIError &&
    error.issues.some((issue) =>
      issueField(issue.path, validation.validation.fields),
    );
  useEffect(() => {
    if (!busy && error && !hasFieldError)
      focusValidationTarget(feedback.current);
  }, [busy, error, hasFieldError]);
  const defaults = useResource(
    "/admin/account-agreement-defaults",
    agreementDefaultsSchema,
  );
  function edit<K extends keyof SellerTerms>(field: K, value: SellerTerms[K]) {
    setTerms((v) => ({ ...v, [field]: value }));
    setKey(crypto.randomUUID());
  }
  function changeArrangement(model: SellerTerms["model"]) {
    const previous =
      terms.model === "buy_first"
        ? defaults.data?.seller_buy_first
        : defaults.data?.seller_consignment;
    const next =
      model === "buy_first"
        ? defaults.data?.seller_buy_first
        : defaults.data?.seller_consignment;
    const unchanged =
      previous &&
      next &&
      termFields.every(
        ([field]) => sellerTerm(terms, field) === sellerTerm(previous, field),
      );
    setTerms((value) => ({
      ...value,
      model,
      ...(unchanged
        ? Object.fromEntries(
            termFields.map(([field]) => [field, sellerTerm(next, field)]),
          )
        : {}),
    }));
    const needsReview =
      !unchanged && termFields.some(([field]) => !!sellerTerm(terms, field));
    setArrangementNeedsReview(needsReview);
    setArrangementReviewed(!needsReview);
    setKey(crypto.randomUUID());
  }
  async function propose() {
    const issues = sellerIssues(terms, expires, undefined, localizedText);
    if (!arrangementReviewed)
      issues.unshift({
        path: "arrangement_reviewed",
        message: localizedText(
          "resale:offers.reviewTheEditedWordingForThisArrangement",
          {
            defaultValue:
              "Review the edited wording for this arrangement, or apply its approved terms.",
          },
        ),
      });
    if (busy || !validation.check(issues)) return;
    setBusy(true);
    setError(null);
    try {
      await post(
        `/admin/submissions/${id}/offers`,
        {
          request_key: key,
          submission_version: version,
          terms,
          expires_at: new Date(expires).toISOString(),
        },
        offerSchema,
      );
      changed();
    } catch (cause) {
      validation.server(cause);
      setError(cause);
    } finally {
      setBusy(false);
    }
  }
  return (
    <FieldValidation value={validation.validation}>
      <fieldset disabled={busy}>
        <legend>
          {t("offers.proposeSellerAgreement", {
            defaultValue: "Propose seller agreement",
          })}
        </legend>
        <p>
          {t("offers.chooseWhenTheSellerEarnsTheirProceeds", {
            defaultValue:
              "Choose when the seller earns their proceeds and enter the USD base price. The seller reviews the net wallet credit and terms before accepting.",
          })}
        </p>
        <ValidationSummary
          issues={validation.validation.issues}
          fields={validation.validation.fields}
        />
        <Select
          name="terms.model"
          label={t("offers.sellerPaymentArrangement", {
            defaultValue: "Seller payment arrangement",
          })}
          value={terms.model}
          change={(v) => {
            changeArrangement(v === "buy_first" ? "buy_first" : "consignment");
          }}
          options={[
            [
              "consignment",
              t("offers.payAfterBuyerDeliveryAndInitialInspection", {
                defaultValue: "Pay after buyer delivery and initial inspection",
              }),
            ],
            [
              "buy_first",
              t("offers.paySellerBeforePublishingForResale", {
                defaultValue: "Pay seller before publishing for resale",
              }),
            ],
          ]}
        />
        <SellerPriceInput
          key={`${terms.currency}/${terms.network}`}
          price={terms.commission}
          asset={terms.currency}
          change={(commission) => {
            setTerms((v) => ({
              ...v,
              commission,
              amount: formatDecimal(commission.net_amount),
            }));
            setKey(crypto.randomUUID());
          }}
        />
        <Action
          disabled={!defaults.data || !!defaults.error}
          onClick={() => {
            if (!defaults.data) return;
            const standard =
              terms.model === "buy_first"
                ? defaults.data.seller_buy_first
                : defaults.data.seller_consignment;
            setTerms((v) => ({
              ...standard,
              currency: v.currency,
              network: v.network,
              commission: v.commission,
              amount: v.amount,
            }));
            setArrangementReviewed(true);
            setArrangementNeedsReview(false);
            const until = new Date(
              Date.now() + 7 * 24 * 60 * 60 * 1000 - 60000,
            );
            until.setMinutes(until.getMinutes() - until.getTimezoneOffset());
            setExpires(until.toISOString().slice(0, 16));
            setKey(crypto.randomUUID());
          }}
        >
          {terms.model === "buy_first"
            ? t("offers.useApprovedBuyFirstTerms", {
                defaultValue: "Use approved buy-first terms",
              })
            : t("offers.useApprovedConsignmentTerms", {
                defaultValue: "Use approved consignment terms",
              })}
        </Action>
        <ErrorNotice error={defaults.error} />
        {arrangementNeedsReview && (
          <Check
            name="arrangement_reviewed"
            label={t("offers.iReviewedTheCustomWordingForThe", {
              defaultValue:
                "I reviewed the custom wording for the selected payment arrangement",
            })}
            value={arrangementReviewed}
            change={setArrangementReviewed}
          />
        )}
        {termFields.map(([key, label]) => (
          <Text
            key={key}
            name={`terms.${key}`}
            label={t(`sellerTermFields.${key}`, { defaultValue: label })}
            multiline
            value={sellerTerm(terms, key)}
            change={(v) => {
              edit(key, v);
            }}
          />
        ))}
        <NumberInput
          name="terms.payout_delay_hours"
          label={t("offers.payoutDelayHoursAfterEligibility", {
            defaultValue: "Payout delay hours after eligibility",
          })}
          value={terms.payout_delay_hours}
          change={(v) => {
            edit("payout_delay_hours", v);
          }}
        />
        <NumberInput
          name="terms.payout_deadline_hours"
          label={t("offers.payoutInitiationTargetHoursAfterEligibility", {
            defaultValue: "Payout initiation target (hours after eligibility)",
          })}
          value={terms.payout_deadline_hours}
          change={(v) => {
            edit("payout_deadline_hours", v);
          }}
        />
        <Text
          name="expires_at"
          label={t("offers.sellerOfferExpires", {
            defaultValue: "Seller offer expires",
          })}
          type="datetime-local"
          value={expires}
          change={(v) => {
            setExpires(v);
            setKey(crypto.randomUUID());
          }}
        />
        <p>
          {t("offers.staffCanCreditTheAgreedNetProceeds", {
            defaultValue:
              "Staff can credit the agreed net proceeds to the seller’s wallet when the handover and eligibility conditions are met.",
          })}
        </p>
        <div ref={feedback} tabIndex={-1}>
          <SellerOfferError error={error} hideIssues proposal />
        </div>
        <Action
          variant="primary"
          disabled={busy}
          onClick={() => void propose()}
        >
          {t("offers.proposeExactSellerTerms", {
            defaultValue: "Propose exact seller terms",
          })}
        </Action>
      </fieldset>
    </FieldValidation>
  );
}
const offerHistorySchema = z.object({
  events: z.array(
    z.object({
      version: z.number().int(),
      action: z.string(),
      role: z.string(),
      note: z.string(),
      created_at: z.string(),
    }),
  ),
});
const historyActions = new Map([
  ["offer_proposed", "Offer proposed"],
  ["offer_accept", "Offer accepted"],
  ["offer_decline", "Offer declined"],
  ["offer_withdraw", "Offer withdrawn"],
]);
const historyRoles = new Map([
  ["staff", "Staff"],
  ["seller", "Seller"],
]);
const proposalNote =
  "Review and explicitly accept or decline these exact commercial terms.";

function OfferHistory({ id, admin }: { id: string; admin: boolean }) {
  const { t } = useI18n("resale");
  const [after, setAfter] = useState(0),
    resource = useResource(
      `${admin ? "/admin" : ""}/seller-offers/${id}/events?after=${String(after)}`,
      offerHistorySchema,
    );
  return (
    <section>
      <h4>
        {t("offers.agreementDecisionHistory", {
          defaultValue: "Agreement decision history",
        })}
      </h4>
      <ErrorNotice error={resource.error} />
      <ol>
        {resource.data?.events.map((event) => (
          <li key={event.version}>
            <p>
              {/* AB1: plain words, never a raw key. */}
              {historyActions.has(event.action)
                ? t(`offerHistory.${event.action}`, {
                    defaultValue:
                      historyActions.get(event.action) ?? event.action,
                  })
                : pillText(event.action)}
              {separator}
              {historyRoles.has(event.role)
                ? t(`offerHistory.${event.role}`, {
                    defaultValue: historyRoles.get(event.role) ?? event.role,
                  })
                : pillText(event.role)}
              {separator}
              <LocalTime value={event.created_at} />
            </p>
            <p className="payment-policy" dir="auto">
              {event.action === "offer_proposed" && event.note === proposalNote
                ? t("offerHistory.proposalNote", { defaultValue: proposalNote })
                : event.note}
            </p>
          </li>
        ))}
      </ol>
      {resource.data?.events.length === 50 && (
        <Action
          onClick={() => {
            setAfter(resource.data?.events.at(-1)?.version ?? 0);
          }}
        >
          {t("offers.laterAgreementDecisions", {
            defaultValue: "Later agreement decisions",
          })}
        </Action>
      )}
      {after > 0 && (
        <Action
          onClick={() => {
            setAfter(0);
          }}
        >
          {t("offers.firstAgreementDecisions", {
            defaultValue: "First agreement decisions",
          })}
        </Action>
      )}
    </section>
  );
}
function OfferRecord({
  offer,
  admin,
  owner,
  changed,
  view = "all",
}: {
  progress?: ReturnType<typeof useSellingProgress> | undefined;
  view?: "all" | "agreement" | "handover";
  visible?: boolean;
  offer: Offer;
  admin: boolean;
  owner: boolean;
  changed: () => void;
}) {
  const { t, i18n, formatNumber, formatMoney, formatDecimal } =
    useI18n("resale");
  const [note, setNote] = useState(""),
    [accept, setAccept] = useState(false),
    [error, setError] = useState<unknown>(null),
    [busy, setBusy] = useState(false),
    [history, setHistory] = useState(false);
  const decision = useActionValidation();
  const lock = useRef(false);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (offer.state !== "offered") return;
    const timer = window.setInterval(() => {
      setNow(Date.now());
    }, 1000);
    return () => {
      window.clearInterval(timer);
    };
  }, [offer.state]);
  const deadline = Date.parse(offer.expires_at),
    expired = !Number.isFinite(deadline) || deadline <= now;
  const walletOffer =
    offer.terms.currency === "usd" && offer.terms.network === "wallet";
  const payoutDuration = formatNumber(offer.terms.payout_deadline_hours, {
    style: "unit",
    unit: "hour",
    unitDisplay: "long",
  });
  const currentOfferStatus =
    offer.state === "offered"
      ? expired
        ? t("offers.expired", { defaultValue: "Expired" })
        : t("offers.awaitingYourDecision", {
            defaultValue: "Awaiting your decision",
          })
      : resaleState(offer.state, t);
  const walletHeading =
    offer.state === "accepted"
      ? t("offers.agreedWalletProceeds", {
          defaultValue: "Agreed wallet proceeds",
        })
      : t("offers.proposedWalletProceeds", {
          defaultValue: "Proposed wallet proceeds",
        });
  const [conflictedOffer, setConflictedOffer] = useState<Offer | null>(null);
  const needsRefresh = conflictedOffer === offer;
  // The seller's own decision form shows the terms in its consent box.
  const consenting = view !== "handover" && !admin;
  const termList = (
    <dl className="seller-term-list">
      {termFields.map(([key, label]) => (
        <div key={key}>
          <dt>{t(`sellerTermFields.${key}`, { defaultValue: label })}</dt>
          <dd className="payment-policy">
            <AccountTerm value={sellerTerm(offer.terms, key)} original />
          </dd>
        </div>
      ))}
    </dl>
  );
  async function act(action: string) {
    if (
      lock.current ||
      needsRefresh ||
      (action === "accept" &&
        (Date.now() >= deadline || expired || !walletOffer))
    )
      return;
    const issues = boundedTextIssue("note", note, 10, 2000, localizedText);
    if (!accept) {
      issues.push({
        path: "accept",
        message: localizedText("resale:offers.confirmTheTermsAndYourDecision", {
          defaultValue: "Confirm the terms and your decision.",
        }),
      });
    }
    if (!decision.check(issues)) return;
    setConflictedOffer(null);
    lock.current = true;
    setBusy(true);
    setError(null);
    try {
      await post(
        `${admin ? "/admin" : ""}/seller-offers/${offer.id}/${action}`,
        { version: offer.version, note, accept },
        offerSchema,
      );
      changed();
    } catch (cause) {
      decision.server(cause);
      setError(cause);
      if (cause instanceof APIError && cause.status === 409) {
        setAccept(false);
        setConflictedOffer(offer);
      }
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <article className="catalog-section seller-offer">
      <h3>
        {offer.terms.model === "buy_first"
          ? t("offers.buyBeforeResale", { defaultValue: "Buy before resale" })
          : t("offers.consignmentAfterBuyerDelivery", {
              defaultValue: "Consignment after buyer delivery",
            })}
      </h3>
      <p role="status">
        {admin
          ? t("offers.offerStatus", {
              defaultValue: "Offer: {{state}}",
              state: resaleState(offer.state, t),
            })
          : currentOfferStatus}
      </p>
      {view !== "handover" &&
        (admin || expired || !walletOffer || offer.state !== "offered") && (
          <p className="seller-next-step">
            {offer.state === "offered"
              ? expired
                ? t("offers.thisOfferHasExpiredAskTheTeam", {
                    defaultValue:
                      "This offer has expired. Ask the team for updated terms before accepting.",
                  })
                : !walletOffer
                  ? t("offers.askStaffForANewUSDWallet", {
                      defaultValue:
                        "Ask staff for a new USD wallet offer before accepting.",
                    })
                  : t("offers.reviewTheExactAmountFeesAndTiming", {
                      defaultValue:
                        "Review the exact amount, fees and timing below before making your decision.",
                    })
              : offer.state === "accepted"
                ? t("offers.agreementAcceptedFollowOverviewForTheCurrent", {
                    defaultValue:
                      "Agreement accepted. Open Overview to check the listing’s publication status and see what happens next.",
                  })
                : t("offers.thisOfferIsNoLongerOpenFor", {
                    defaultValue:
                      "This offer is no longer open for acceptance. Its terms remain available for your records.",
                  })}
          </p>
        )}
      {view !== "handover" && (
        <>
          {/* AB2 (D1): only the amount takes the money style; the network reads as its name. */}
          <p className="package-price">
            {walletOffer && offer.terms.commission ? (
              <>
                {admin
                  ? t("offers.walletProceeds", {
                      defaultValue: "Wallet proceeds",
                    })
                  : walletHeading}
                {separator}
                <span className="money">
                  {formatMoney(offer.terms.commission.net_minor, "USD")}
                </span>
              </>
            ) : (
              <>
                <span
                  className={isAmount(offer.terms.amount) ? "money" : undefined}
                >
                  {formatDecimal(offer.terms.amount)}{" "}
                  {offer.terms.currency.toUpperCase()}
                </span>
                {separator}
                {offerNetwork(offer.terms.network, t)}
              </>
            )}
          </p>
          {offer.terms.commission && (
            <SellerBreakdown
              price={offer.terms.commission}
              asset={offer.terms.currency}
              showNet={admin || !walletOffer}
            />
          )}
          {/* Terms the seller is accepting go in the consent box below, never
              in a disclosure (§6.9); records and staff views keep it. */}
          {(admin || offer.state !== "offered" || !consenting) && (
            <Disclosure
              defaultOpen={admin && offer.state === "offered"}
              summary={
                offer.state === "accepted"
                  ? t("offers.readTheAcceptedTerms", {
                      defaultValue: "Read the accepted terms",
                    })
                  : t("offers.readFullOfferTerms", {
                      defaultValue: "Read full offer terms",
                    })
              }
            >
              {termList}
            </Disclosure>
          )}
          <p>
            {offer.terms.payout_delay_hours > 0 && (
              <>
                {t("offers.payoutDelay", {
                  defaultValue: "Payout delay: {{count, number}} hours.",
                  count: offer.terms.payout_delay_hours,
                })}{" "}
              </>
            )}
            {offer.terms.model !== "buy_first"
              ? t("offers.payoutTargetConsignment", {
                  defaultValue:
                    "Once the buyer has acknowledged delivery, the inspection period has ended, the sale is complete and any disputes are resolved, we aim to start the seller’s payout within {{duration}}.",
                  duration: payoutDuration,
                })
              : offer.control_verified_at
                ? t("offers.payoutTargetHandover", {
                    defaultValue:
                      "We aim to start the seller’s payout within {{duration}} of the previously recorded handover milestone.",
                    duration: payoutDuration,
                  })
                : t("offers.payoutTargetAccountDetails", {
                    defaultValue:
                      "We aim to start the seller’s payout within {{duration}} once we have received the account details securely and the agreed payout conditions are met.",
                    duration: payoutDuration,
                  })}
          </p>
          <p>
            <Trans
              i18n={i18n}
              t={t}
              i18nKey="offers.offerExpires"
              defaults="Offer expires: <time/>"
              values={{}}
              components={{ time: <LocalTime value={offer.expires_at} /> }}
            />
          </p>
        </>
      )}
      <SellerOfferError
        error={conflictedOffer && !needsRefresh ? null : error}
      />
      {view !== "handover" &&
        offer.state === "offered" &&
        (!admin || owner) && (
          <FieldValidation value={decision.validation}>
            {admin && <PhoneEditNote />}
            <fieldset
              disabled={busy || needsRefresh}
              data-edit-entry={admin ? "" : undefined}
            >
              <legend>
                {admin
                  ? t("offers.commercialDecision", {
                      defaultValue: "Commercial decision",
                    })
                  : t("offers.yourDecision", { defaultValue: "Your decision" })}
              </legend>
              <Text
                name="note"
                label={
                  admin
                    ? t("offers.sellerAgreementDecisionNote", {
                        defaultValue: "Seller agreement decision note",
                      })
                    : t("offers.decisionNote", {
                        defaultValue: "Decision note",
                      })
                }
                help={t("offers.explainYourDecisionIn102000Characters", {
                  defaultValue: "Explain your decision in 10–2,000 characters.",
                })}
                value={note}
                change={setNote}
                multiline
              />
              <ConsentCheckbox
                name="accept"
                label={t("offers.iConfirmTheseExactTermsAndThis", {
                  defaultValue: "I confirm these exact terms and this decision",
                })}
                terms={admin ? undefined : termList}
                termsTitle={t("offers.offerTerms", {
                  defaultValue: "Offer terms",
                })}
                version={String(offer.version)}
                date={offer.created_at}
                binding={JSON.stringify([offer.id, offer.version])}
                checked={accept}
                onChange={setAccept}
              />
              <div className="ui-state-actions">
                {!admin && (
                  <Action
                    variant="primary"
                    disabled={expired || !walletOffer}
                    onClick={() => void act("accept")}
                  >
                    {t("offers.acceptOffer", { defaultValue: "Accept offer" })}
                  </Action>
                )}
                {/* Enabled: a missing tick or note shows on its field and
                    takes focus (§6.9, §13.1). */}
                <Button
                  variant="secondary"
                  className="button compact"
                  onClick={() => void act(admin ? "withdraw" : "decline")}
                >
                  {admin
                    ? t("offers.withdrawUnacceptedOffer", {
                        defaultValue: "Withdraw unaccepted offer",
                      })
                    : t("offers.declineOffer", {
                        defaultValue: "Decline offer",
                      })}
                </Button>
              </div>
            </fieldset>
          </FieldValidation>
        )}
      <Action
        variant="secondary"
        onClick={() => {
          setHistory((v) => !v);
        }}
      >
        {t("offers.agreementDecisionHistory2", {
          defaultValue: "{{value}} agreement decision history",
          value: history
            ? t("offers.hide", { defaultValue: "Hide" })
            : t("offers.show", { defaultValue: "Show" }),
        })}
      </Action>
      {history && <OfferHistory id={offer.id} admin={admin} />}
    </article>
  );
}
export function SellerPayouts({
  id,
  admin,
  owner,
  changed,
}: {
  id: string;
  admin: boolean;
  owner: boolean;
  changed?: (() => void) | undefined;
}) {
  const { t } = useI18n("resale");
  const resource = useResource(
    `${admin ? "/admin" : ""}/submissions/${id}/payouts`,
    transfersSchema,
  );
  return (
    <section>
      <h3>{t("offers.sellerProceeds", { defaultValue: "Seller proceeds" })}</h3>
      <Action
        variant="secondary"
        disabled={resource.loading}
        onClick={resource.reload}
      >
        {t("offers.refreshSellerPayouts", {
          defaultValue: "Refresh seller payouts",
        })}
      </Action>
      {resource.loading && (
        <p role="status">
          {t("offers.checkingSellerPayouts", {
            defaultValue: "Checking seller payouts…",
          })}
        </p>
      )}
      <ErrorNotice error={resource.error} />
      {resource.data?.transfers.map((row) => (
        <TransferRecord
          key={`${row.id}:${String(row.version)}`}
          record={row}
          admin={admin}
          owner={owner}
          reload={() => {
            resource.reload();
            changed?.();
          }}
          refreshing={resource.loading}
        />
      ))}
      {resource.data?.transfers.length === 0 && (
        <p>
          {t("offers.noSellerPayoutObligationIsRecordedYet", {
            defaultValue: "No seller payout obligation is recorded yet.",
          })}
        </p>
      )}
    </section>
  );
}
export default function SellerOffers({
  progress,
  visible = true,
  id,
  version,
  state,
  admin,
  changed,
  view = "all",
}: {
  view?: "all" | "agreement" | "handover" | "payout";
  visible?: boolean;
  id: string;
  version: number;
  state: string;
  progress?: ReturnType<typeof useSellingProgress> | undefined;
  admin: boolean;
  changed: () => void;
}) {
  const { t, i18n, formatMoney, formatDecimal } = useI18n("resale");
  const location: Location<unknown> = useLocation();
  const resource = useResource(
      `${admin ? "/admin" : ""}/submissions/${id}/offers`,
      offersSchema,
    ),
    session = useResource("/auth/session", sessionSchema),
    owner = admin && session.data?.user?.role === "owner",
    canPropose =
      admin &&
      ["owner", "administrator"].includes(session.data?.user?.role ?? "");
  const [saved, setSaved] = useState<z.infer<typeof offersSchema> | null>(null);
  if (denied(resource.error) && saved) setSaved(null);
  else if (!resource.error && resource.data && saved !== resource.data)
    setSaved(resource.data);
  const current = denied(resource.error) ? null : (resource.data ?? saved);
  const hasCurrentOffer = current?.offers.some(
    (offer) => offer.state === "offered" || offer.state === "accepted",
  );
  const refreshOffers = resource.reload;
  useEffect(() => {
    refreshOffers();
  }, [version, refreshOffers]);
  const reload = () => {
    resource.reload();
    changed();
  };
  if (view === "payout")
    return (
      <section
        aria-label={t("offers.sellerPayout", { defaultValue: "Seller payout" })}
      >
        <h2 className="section-heading">
          {admin
            ? t("offers.sellerPayout", { defaultValue: "Seller payout" })
            : t("offers.yourSellerProceeds", {
                defaultValue: "Your seller proceeds",
              })}
        </h2>
        <p>
          {t("offers.staffCreditEligibleProceedsToYourUSD", {
            defaultValue:
              "Staff credit eligible proceeds to your USD wallet under your accepted agreement. You can follow the credit here and request a withdrawal in your profile.",
          })}
        </p>
        <SellerPayouts
          id={id}
          admin={admin}
          owner={owner}
          changed={progress?.reload}
        />
      </section>
    );
  if (
    view === "all" &&
    !admin &&
    !resource.loading &&
    !resource.error &&
    resource.data?.offers.length === 0
  )
    return (
      <section
        aria-label={t("offers.sellerAgreements", {
          defaultValue: "Seller agreements",
        })}
      >
        <p>
          {t("offers.noCommercialOfferYetReviewApprovalAlone", {
            defaultValue:
              "No commercial offer yet. Review approval alone does not create a payout.",
          })}
        </p>
        <Disclosure
          summary={t("offers.agreementAndPayoutHistory", {
            defaultValue: "Agreement and payout history",
          })}
        >
          <Action variant="secondary" onClick={resource.reload}>
            {t("offers.refreshSellerAgreements", {
              defaultValue: "Refresh seller agreements",
            })}
          </Action>
          <SellerPayouts
            id={id}
            admin={admin}
            owner={owner}
            changed={progress?.reload}
          />
        </Disclosure>
      </section>
    );
  return (
    <section
      aria-label={t("offers.sellerAgreements", {
        defaultValue: "Seller agreements",
      })}
    >
      <h2>
        {t("offers.sellerAgreements", { defaultValue: "Seller agreements" })}
      </h2>
      {view !== "all" &&
        current?.offers.some((offer) => offer.state === "accepted") && (
          <p>
            <Link
              to="?section=payout"
              state={location.state}
              preventScrollReset
            >
              {t("offers.trackThisAgreementSProceeds", {
                defaultValue: "Track this agreement’s proceeds",
              })}
            </Link>
            {view === "agreement" && (
              <>
                {" "}
                ·{" "}
                <Link
                  to="?section=messages"
                  state={location.state}
                  preventScrollReset
                >
                  {t("offers.openSaleConversation", {
                    defaultValue: "Open sale conversation",
                  })}
                </Link>
              </>
            )}
          </p>
        )}
      <Action
        variant="secondary"
        disabled={resource.loading}
        onClick={resource.reload}
      >
        {t("offers.refreshSellerAgreements", {
          defaultValue: "Refresh seller agreements",
        })}
      </Action>
      {resource.loading && (
        <Loading
          compact
          label={t("offers.loadingSellerAgreements", {
            defaultValue: "Loading seller agreements",
          })}
        />
      )}
      <ErrorNotice error={resource.error} />
      {current && (
        <fieldset
          hidden={!!resource.error}
          disabled={resource.loading || !!resource.error}
        >
          {view === "handover" &&
            !current.offers.some((offer) => offer.state === "accepted") && (
              <p>
                <Trans
                  i18n={i18n}
                  t={t}
                  i18nKey="offers.noAcceptedAgreementIsReadyForHandover"
                  defaults="No accepted agreement is ready for handover. <link/> for the next step."
                  values={{}}
                  components={{
                    link: (
                      <Link
                        to="?section=agreement"
                        state={location.state}
                        preventScrollReset
                      >
                        {t("offers.reviewSaleAgreement", {
                          defaultValue: "Review Sale agreement",
                        })}
                      </Link>
                    ),
                  }}
                />
              </p>
            )}
          {view !== "handover" && current.offers.length === 0 && (
            <p>
              {t("offers.noOfferYetReviewApprovalDoesNot", {
                defaultValue:
                  "No offer yet. Review approval does not set a price or create a payout obligation.",
              })}
            </p>
          )}
          {view !== "handover" && current.offers.length > 1 && (
            <Disclosure
              summary={t("offers.compareOfferAmountsAndTiming", {
                defaultValue: "Compare offer amounts and timing",
              })}
            >
              {/* eslint-disable jsx-a11y/no-noninteractive-tabindex -- Focus permits native keyboard scrolling of this bounded comparison table. */}
              <div
                className="offer-comparison"
                role="region"
                aria-label={t("offers.sellerOfferComparison", {
                  defaultValue: "Seller offer comparison",
                })}
                tabIndex={0}
              >
                <table>
                  <thead>
                    <tr>
                      <th scope="col">
                        {t("offers.arrangement", {
                          defaultValue: "Arrangement",
                        })}
                      </th>
                      <th scope="col">
                        {t("offers.netPayout", { defaultValue: "Net payout" })}
                      </th>
                      <th scope="col">
                        {t("offers.paymentMethod", {
                          defaultValue: "Payment method",
                        })}
                      </th>
                      <th scope="col">
                        {t("offers.delayDeadline", {
                          defaultValue: "Delay / deadline",
                        })}
                      </th>
                      <th scope="col">
                        {t("offers.status", { defaultValue: "Status" })}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {current.offers.map((offer) => (
                      <tr key={offer.id}>
                        <td>
                          {offer.terms.model === "buy_first"
                            ? t("offers.buyBeforeResale", {
                                defaultValue: "Buy before resale",
                              })
                            : t("offers.afterBuyerDelivery", {
                                defaultValue: "After buyer delivery",
                              })}
                        </td>
                        <td>
                          {offer.terms.network === "wallet" &&
                          offer.terms.commission ? (
                            <span className="money">
                              {formatMoney(
                                offer.terms.commission.net_minor,
                                "USD",
                              )}
                            </span>
                          ) : (
                            <span
                              className={
                                isAmount(offer.terms.amount)
                                  ? "money"
                                  : undefined
                              }
                            >
                              {formatDecimal(offer.terms.amount)}{" "}
                              {offer.terms.currency.toUpperCase()}
                            </span>
                          )}
                        </td>
                        <td>{offerNetwork(offer.terms.network, t)}</td>
                        <td>
                          {t("offers.hoursAfterEligibility", {
                            defaultValue:
                              "{{payoutDelayHours}} / {{payoutDeadlineHours}} hours after eligibility",
                            payoutDelayHours: offer.terms.payout_delay_hours,
                            payoutDeadlineHours:
                              offer.terms.payout_deadline_hours,
                          })}
                        </td>
                        <td>{resaleState(offer.state, t)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {/* eslint-enable jsx-a11y/no-noninteractive-tabindex */}
            </Disclosure>
          )}
          {current.offers
            .filter((offer) =>
              view === "handover"
                ? offer.state === "accepted"
                : ["offered", "accepted"].includes(offer.state),
            )
            .map((offer) => (
              <OfferRecord
                progress={progress}
                key={`${offer.id}:${String(offer.version)}`}
                offer={offer}
                view={view}
                visible={visible && !resource.loading && !resource.error}
                admin={admin}
                owner={owner}
                changed={reload}
              />
            ))}
          {view !== "handover" &&
            current.offers.some(
              (offer) => !["offered", "accepted"].includes(offer.state),
            ) && (
              <Disclosure
                summary={t("offers.previousOffers", {
                  defaultValue: "Previous offers",
                })}
              >
                {current.offers
                  .filter(
                    (offer) => !["offered", "accepted"].includes(offer.state),
                  )
                  .map((offer) => (
                    <OfferRecord
                      progress={progress}
                      key={`${offer.id}:${String(offer.version)}`}
                      offer={offer}
                      admin={admin}
                      owner={owner}
                      changed={reload}
                    />
                  ))}
              </Disclosure>
            )}
          {view !== "handover" && admin && !hasCurrentOffer && (
            <div className="order-phone-summary" data-phone-only>
              <PhoneEditNote />
              <p>
                {t("offers.noCurrentOffer", {
                  defaultValue: "No current offer.",
                })}
              </p>
            </div>
          )}
          {view !== "handover" &&
            canPropose &&
            state === "approved_pending_terms" &&
            !hasCurrentOffer && (
              <div data-edit-entry>
                <Proposal id={id} version={version} changed={reload} />
              </div>
            )}
        </fieldset>
      )}
      {view === "all" &&
        (admin ||
        resource.data?.offers.some((offer) => offer.state === "accepted") ? (
          <SellerPayouts
            id={id}
            admin={admin}
            owner={owner}
            changed={progress?.reload}
          />
        ) : (
          <Disclosure
            summary={t("offers.payoutHistory", {
              defaultValue: "Payout history",
            })}
          >
            <SellerPayouts
              id={id}
              admin={admin}
              owner={owner}
              changed={progress?.reload}
            />
          </Disclosure>
        ))}
      {admin && (
        <Link to="/admin/accounts">
          {t("offers.accountInventory", { defaultValue: "Account inventory" })}
        </Link>
      )}
    </section>
  );
}
