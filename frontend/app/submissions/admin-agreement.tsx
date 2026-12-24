import { useEffect, useId, useRef, useState } from "react";
import { Trans } from "react-i18next";
import { CardHead, Pill } from "../admin/staff-page";
import {
  Check,
  ErrorNotice,
  Issues,
  NumberInput,
  Select,
  Text,
} from "../catalog/controls";
import { localizedText } from "../i18n/message";
import { useI18n } from "../i18n/provider";
import { APIError, post } from "../identity/api";
import { consentMissing } from "../orders/consent-issue";
import { useResource } from "../orders/resource";
import { ActionFields, requireText } from "../ui/action-fields";
import { useActionValidation } from "../ui/action-validation";
import { PhoneEditNote } from "../ui/editor-lock";
import {
  FieldValidation,
  focusValidationTarget,
  issueField,
} from "../ui/form-validation";
import { LocalTime } from "../ui/local-time";
import { Button } from "../ui/primitives";
import { Dialog } from "../ui/primitives/dialog";
import { Disclosure } from "../ui/primitives/disclosure";
import { separator } from "../ui/separators";
import {
  EarlierProposals,
  Line,
  ReadTerms,
  sellerTerm,
  termFields,
  useAmounts,
} from "../resale/agreement-parts";
import { sellerCommission } from "../resale/commissions";
import { maximumMinor } from "../resale/market-price";
import {
  agreementDefaultsSchema,
  offerSchema,
  type Offer,
  type SellerTerms,
} from "../resale/model";
import { sellerIssues } from "../resale/validation";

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
          ? t("agreement.saleChanged", {
              defaultValue:
                "This agreement or submission changed. Refresh the submission and review it before you decide again.",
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

/** The proposal the seller has, or the agreement they accepted. */
export function StaffAgreement({
  offer,
  earlier,
  owner,
  withdrawn,
}: {
  offer: Offer;
  earlier: Offer[];
  owner: boolean;
  withdrawn: () => void;
}) {
  const { t, i18n, formatNumber } = useI18n("resale");
  const { usd, minus, net } = useAmounts();
  const { terms } = offer;
  const accepted = offer.state === "accepted";
  const hours = (count: number) =>
    t("agreement.afterEligibility", {
      defaultValue: "{{duration}} after eligibility",
      duration: formatNumber(count, {
        style: "unit",
        unit: "hour",
        unitDisplay: "long",
      }),
    });
  return (
    <>
      <CardHead
        id="submission-agreement"
        title={t("agreement.sellerAgreement", {
          defaultValue: "Seller agreement",
        })}
      >
        <Pill tone={accepted ? "done" : "working"}>
          {accepted
            ? t("statusLabels.accepted", { defaultValue: "Accepted" })
            : t("agreement.waitingForTheSeller", {
                defaultValue: "Waiting for the seller",
              })}
        </Pill>
      </CardHead>
      <dl className="staff-facts submission-facts">
        {terms.commission && (
          <>
            <div>
              <dt>
                {t("agreement.usdBasePrice", {
                  defaultValue: "USD base price",
                })}
              </dt>
              <dd>{usd(terms.commission.base_minor)}</dd>
            </div>
            <div>
              <dt>
                {t("commissionFields.sellerCommission10", {
                  defaultValue: "Seller commission (10%)",
                })}
              </dt>
              <dd>{minus(terms.commission.fee_minor)}</dd>
            </div>
          </>
        )}
        <div>
          <dt>
            {t("agreement.sellerReceives", { defaultValue: "Seller receives" })}
          </dt>
          <dd>{net(terms)}</dd>
        </div>
        <div>
          <dt>
            {t("agreement.paymentArrangement", {
              defaultValue: "Payment arrangement",
            })}
          </dt>
          <dd>
            {terms.model === "buy_first"
              ? t("offers.paySellerBeforePublishingForResale", {
                  defaultValue: "Pay seller before publishing for resale",
                })
              : t("offers.payAfterBuyerDeliveryAndInitialInspection", {
                  defaultValue:
                    "Pay after buyer delivery and initial inspection",
                })}
          </dd>
        </div>
        <div>
          <dt>
            {t("agreement.payoutDelay", { defaultValue: "Payout delay" })}
          </dt>
          <dd>{hours(terms.payout_delay_hours)}</dd>
        </div>
        <div>
          <dt>
            {t("agreement.payoutTarget", { defaultValue: "Payout target" })}
          </dt>
          <dd>{hours(terms.payout_deadline_hours)}</dd>
        </div>
      </dl>
      <p className="agreement-meta">
        {accepted ? (
          offer.accepted_at && (
            <Trans
              i18n={i18n}
              t={t}
              i18nKey="agreement.acceptedOn"
              defaults="Accepted <date/>. Accepted agreements keep their own terms."
              components={{ date: <LocalTime value={offer.accepted_at} /> }}
            />
          )
        ) : (
          <>
            <Trans
              i18n={i18n}
              t={t}
              i18nKey="agreement.sentOn"
              defaults="Sent <date/>"
              components={{ date: <LocalTime value={offer.created_at} /> }}
            />
            {separator}
            <Trans
              i18n={i18n}
              t={t}
              i18nKey="agreement.expiresOn"
              defaults="Expires <date/>"
              components={{ date: <LocalTime value={offer.expires_at} /> }}
            />
          </>
        )}
      </p>
      <div>
        <ReadTerms
          offer={offer}
          admin
          summary={t("agreement.readFullTerms", {
            defaultValue: "Read full terms",
          })}
        />
        <EarlierProposals offers={earlier} admin />
      </div>
      {!accepted && owner && (
        <WithdrawProposal offer={offer} withdrawn={withdrawn} />
      )}
    </>
  );
}

/** The owner's way to take back a proposal that is open or on hold. */
export function WithdrawProposal({
  offer,
  held = false,
  withdrawn,
}: {
  offer: Offer;
  /** On hold: a new one can only follow an approved review. */
  held?: boolean;
  withdrawn: () => void;
}) {
  const { t } = useI18n("resale");
  const [asking, setAsking] = useState(false);
  return (
    <>
      <PhoneEditNote />
      <div data-edit-entry>
        <Button
          variant="destructive"
          aria-haspopup="dialog"
          onClick={() => {
            setAsking(true);
          }}
        >
          {t("agreement.withdrawProposal", {
            defaultValue: "Withdraw proposal",
          })}
        </Button>
      </div>
      {asking && (
        <WithdrawDialog
          offer={offer}
          held={held}
          close={() => {
            setAsking(false);
          }}
          withdrawn={() => {
            // Closed first: focus cannot reach the page behind a window.
            setAsking(false);
            withdrawn();
          }}
        />
      )}
    </>
  );
}

function WithdrawDialog({
  offer,
  held,
  close,
  withdrawn,
}: {
  offer: Offer;
  held: boolean;
  close: () => void;
  withdrawn: () => void;
}) {
  const { t } = useI18n("resale");
  const [note, setNote] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState<unknown>(null);
  const keep = useRef<HTMLButtonElement>(null);
  const about = useId();
  async function withdraw() {
    setBusy(true);
    setError(null);
    try {
      requireText("note", note, 10, 2000, t);
      await post(
        `/admin/seller-offers/${offer.id}/withdraw`,
        { version: offer.version, note, accept: false },
        offerSchema,
      );
      withdrawn();
    } catch (cause) {
      setError(cause);
      setBusy(false);
    }
  }
  return (
    <Dialog
      role="alertdialog"
      aria-describedby={`${about} ${about}-note`}
      size="md"
      className="staff-dialog"
      title={t("agreement.withdrawTitle", {
        defaultValue: "Withdraw this proposal?",
      })}
      closeLabel={t("ui:detailDialog.close", { defaultValue: "Close" })}
      closeDisabled={busy}
      initialFocus={keep}
      returnFocus
      onCancel={() => {
        if (!busy) close();
      }}
    >
      <p className="staff-muted" id={about}>
        {held
          ? t("agreement.withdrawHeldExplained", {
              defaultValue:
                "The seller can no longer accept it. You can send a new one after you approve the review.",
            })
          : t("agreement.withdrawExplained", {
              defaultValue:
                "The seller can no longer accept it. You can send a new one.",
            })}
      </p>
      <p className="staff-muted" id={`${about}-note`}>
        {t("submissions:recordParts.theSellerSeesYourReason", {
          defaultValue: "The seller sees your reason.",
        })}
      </p>
      <ActionFields error={error} busy={busy}>
        <Text
          name="note"
          label={t("agreement.decisionNote", { defaultValue: "Decision note" })}
          help={t("offers.explainYourDecisionIn102000Characters", {
            defaultValue: "Explain your decision in 10–2,000 characters.",
          })}
          value={note}
          change={setNote}
          multiline
        />
        <SellerOfferError error={error} hideIssues />
      </ActionFields>
      <div className="staff-dialog-foot">
        <button
          ref={keep}
          type="button"
          className="btn"
          data-variant="quiet"
          disabled={busy}
          onClick={close}
        >
          {t("agreement.keepProposal", { defaultValue: "Keep proposal" })}
        </button>
        <Button
          variant="destructive"
          busy={busy}
          busyLabel={t("agreement.withdrawing", {
            defaultValue: "Withdrawing…",
          })}
          onClick={() => void withdraw()}
        >
          {t("agreement.withdrawProposal", {
            defaultValue: "Withdraw proposal",
          })}
        </Button>
      </div>
    </Dialog>
  );
}

/** Dollars as typed, and the commission they give. */
function commissionFor(value: string): SellerTerms["commission"] {
  const minor = maximumMinor(value) ?? "";
  const at = new Date().toISOString();
  // The recorded source is part of the agreement, so it is never translated.
  const source = "PLAYORA USD wallet";
  return (
    sellerCommission(minor, "1", source, at) ?? {
      version: "account_commission_v1",
      base_minor: minor,
      rate: "1",
      rate_source: source,
      quoted_at: at,
      fee_minor: "",
      net_minor: "",
      net_amount: "",
    }
  );
}

/** Exact terms for the seller to accept; the server checks every one again. */
export function ProposeAgreement({
  id,
  version,
  sent,
}: {
  id: string;
  version: number;
  sent: () => void;
}) {
  const { t } = useI18n("resale");
  const { usd, minus } = useAmounts();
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
    [base, setBase] = useState(""),
    [expires, setExpires] = useState(""),
    [key, setKey] = useState(() => crypto.randomUUID()),
    [error, setError] = useState<unknown>(null),
    [reviewed, setReviewed] = useState(false),
    [busy, setBusy] = useState(false);
  const validation = useActionValidation();
  const { issues, fields } = validation.validation;
  const feedback = useRef<HTMLDivElement>(null);
  const hasFieldError =
    error instanceof APIError &&
    error.issues.some((issue) => issueField(issue.path, fields));
  useEffect(() => {
    if (!busy && error && !hasFieldError)
      focusValidationTarget(feedback.current);
  }, [busy, error, hasFieldError]);
  const defaults = useResource(
    "/admin/account-agreement-defaults",
    agreementDefaultsSchema,
  );
  const approved = (model: SellerTerms["model"]) =>
    model === "buy_first"
      ? defaults.data?.seller_buy_first
      : defaults.data?.seller_consignment;
  const same = (standard: SellerTerms | undefined) =>
    !!standard &&
    termFields.every(
      ([field]) => sellerTerm(terms, field) === sellerTerm(standard, field),
    );
  // Wording that is not the approved text for this arrangement needs a tick.
  const custom =
    !same(approved(terms.model)) &&
    termFields.some(([field]) => !!sellerTerm(terms, field));
  function change(next: Partial<SellerTerms>) {
    setTerms((value) => ({ ...value, ...next }));
    setKey(crypto.randomUUID());
  }
  function changeArrangement(model: SellerTerms["model"]) {
    const next = approved(model);
    change({
      model,
      ...(next && same(approved(terms.model))
        ? Object.fromEntries(
            termFields.map(([field]) => [field, sellerTerm(next, field)]),
          )
        : {}),
    });
    setReviewed(false);
  }
  function applyApproved() {
    const standard = approved(terms.model);
    if (!standard) return;
    change({
      ...standard,
      currency: terms.currency,
      network: terms.network,
      commission: terms.commission,
      amount: terms.amount,
    });
    if (!expires) {
      const until = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000 - 60000);
      until.setMinutes(until.getMinutes() - until.getTimezoneOffset());
      setExpires(until.toISOString().slice(0, 16));
    }
  }
  async function propose() {
    const found = sellerIssues(terms, expires, undefined, localizedText);
    if (custom && !reviewed)
      found.push({ path: "arrangement_reviewed", message: consentMissing() });
    if (busy || !validation.check(found)) return;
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
      sent();
    } catch (cause) {
      validation.server(cause);
      setError(cause);
      setBusy(false);
    }
  }
  return (
    <>
      <CardHead
        id="submission-propose"
        title={t("offers.proposeSellerAgreement", {
          defaultValue: "Propose seller agreement",
        })}
        note={t("offers.chooseWhenTheSellerEarnsTheirProceeds", {
          defaultValue:
            "Choose when the seller earns their proceeds and enter the USD base price. The seller reviews the net wallet credit and terms before accepting.",
        })}
      />
      <FieldValidation value={validation.validation}>
        <fieldset
          className="proposal-form"
          disabled={busy}
          aria-labelledby="submission-propose"
        >
          <Issues issues={issues} />
          <Select
            name="terms.model"
            label={t("offers.sellerPaymentArrangement", {
              defaultValue: "Seller payment arrangement",
            })}
            value={terms.model}
            change={(v) => {
              changeArrangement(
                v === "buy_first" ? "buy_first" : "consignment",
              );
            }}
            options={[
              [
                "consignment",
                t("offers.payAfterBuyerDeliveryAndInitialInspection", {
                  defaultValue:
                    "Pay after buyer delivery and initial inspection",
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
          <div className="proposal-grid">
            <Text
              name="terms.commission.base_minor"
              label={t("agreement.usdBasePrice", {
                defaultValue: "USD base price",
              })}
              inputMode="decimal"
              value={base}
              change={(value) => {
                const commission = commissionFor(value);
                setBase(value);
                change({ commission, amount: commission?.net_amount ?? "" });
              }}
            />
            <NumberInput
              name="terms.payout_delay_hours"
              label={t("agreement.payoutDelayHours", {
                defaultValue: "Payout delay (hours after eligibility)",
              })}
              value={terms.payout_delay_hours}
              change={(v) => {
                change({ payout_delay_hours: v });
              }}
            />
            <NumberInput
              name="terms.payout_deadline_hours"
              label={t("agreement.payoutTargetHours", {
                defaultValue: "Payout target (hours after eligibility)",
              })}
              value={terms.payout_deadline_hours}
              change={(v) => {
                change({ payout_deadline_hours: v });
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
          </div>
          {terms.commission?.net_minor && (
            <dl className="sale-lines">
              <Line
                label={t("commissionFields.sellerCommission10", {
                  defaultValue: "Seller commission (10%)",
                })}
              >
                {minus(terms.commission.fee_minor)}
              </Line>
              <Line
                label={t("agreement.sellerReceives", {
                  defaultValue: "Seller receives",
                })}
              >
                {usd(terms.commission.net_minor)}
              </Line>
            </dl>
          )}
          <Disclosure
            defaultOpen
            // A refused text is never hidden behind the closed part.
            locked={termFields.some(([field]) =>
              issues.some((issue) => issue.path === `terms.${field}`),
            )}
            summary={t("agreement.wording", {
              defaultValue: "Agreement wording",
            })}
          >
            <div className="proposal-wording">
              <div className="proposal-wording-head">
                <p className="staff-small staff-subtle">
                  {t("agreement.wordingExplained", {
                    defaultValue:
                      "These texts are part of what the seller accepts.",
                  })}
                </p>
                <Button
                  variant="secondary"
                  data-size="sm"
                  disabled={!defaults.data || !!defaults.error}
                  onClick={applyApproved}
                >
                  {terms.model === "buy_first"
                    ? t("offers.useApprovedBuyFirstTerms", {
                        defaultValue: "Use approved buy-first terms",
                      })
                    : t("offers.useApprovedConsignmentTerms", {
                        defaultValue: "Use approved consignment terms",
                      })}
                </Button>
              </div>
              <ErrorNotice error={defaults.error} />
              {termFields.map(([field, label]) => (
                <Text
                  key={field}
                  name={`terms.${field}`}
                  label={t(`sellerTermFields.${field}`, {
                    defaultValue: label,
                  })}
                  multiline
                  value={sellerTerm(terms, field)}
                  change={(v) => {
                    change({ [field]: v });
                    setReviewed(false);
                  }}
                />
              ))}
            </div>
          </Disclosure>
          <p className="staff-small staff-subtle">
            {t("offers.staffCanCreditTheAgreedNetProceeds", {
              defaultValue:
                "Staff can credit the agreed net proceeds to the seller’s wallet when the handover and eligibility conditions are met.",
            })}
          </p>
          {custom && (
            <Check
              name="arrangement_reviewed"
              label={t("offers.iReviewedTheCustomWordingForThe", {
                defaultValue:
                  "I reviewed the custom wording for the selected payment arrangement",
              })}
              value={reviewed}
              change={setReviewed}
            />
          )}
          <div ref={feedback} tabIndex={-1}>
            <SellerOfferError error={error} hideIssues proposal />
          </div>
          <Button
            variant="primary"
            busy={busy}
            busyLabel={t("offers.sendingTerms", { defaultValue: "Sending…" })}
            onClick={() => void propose()}
          >
            {t("offers.proposeExactSellerTerms", {
              defaultValue: "Propose exact seller terms",
            })}
          </Button>
        </fieldset>
      </FieldValidation>
    </>
  );
}
