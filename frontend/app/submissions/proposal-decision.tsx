import { useId, useRef, useState } from "react";
import { Trans } from "react-i18next";
import { ErrorNotice, Text } from "../catalog/controls";
import { useI18n } from "../i18n/provider";
import { APIError, post } from "../identity/api";
import { consentMissing } from "../orders/consent-issue";
import {
  AgreementTerms,
  Line,
  useAmounts,
  walletTerms,
} from "../resale/agreement-parts";
import { offerSchema, type Offer } from "../resale/model";
import { useActionValidation } from "../ui/action-validation";
import { ActionFields, requireText } from "../ui/action-fields";
import { ConsentCheckbox } from "../ui/consent-checkbox";
import { FieldValidation } from "../ui/form-validation";
import { LocalTime } from "../ui/local-time";
import { Button } from "../ui/primitives";
import { Dialog } from "../ui/primitives/dialog";

/** The figures of a proposal: price, commission and what the seller gets. */
export function AgreementFigures({
  offer,
  large = true,
  settled = false,
}: {
  offer: Offer;
  large?: boolean;
  /** Sold: the payout beside it says what the seller receives. */
  settled?: boolean;
}) {
  const { t } = useI18n("resale");
  const { usd, minus, net } = useAmounts();
  const { commission, model } = offer.terms;
  return (
    <>
      {commission && (
        <>
          <Line
            label={t("agreement.listingPrice", {
              defaultValue: "Listing price",
            })}
          >
            {usd(commission.base_minor)}
          </Line>
          <Line
            label={t("commissionFields.sellerCommission10", {
              defaultValue: "Seller commission (10%)",
            })}
          >
            {minus(commission.fee_minor)}
          </Line>
        </>
      )}
      <Line
        large={large}
        label={
          settled
            ? t("agreement.agreedAmount", { defaultValue: "Agreed amount" })
            : model === "buy_first"
              ? t("agreement.youReceive", { defaultValue: "You receive" })
              : t("agreement.youReceiveWhenSold", {
                  defaultValue: "You receive when sold",
                })
        }
      >
        {net(offer.terms)}
      </Line>
    </>
  );
}

function decisionMessage(
  error: unknown,
  t: ReturnType<typeof useI18n>["t"],
): string | undefined {
  return error instanceof APIError && error.code === "resale_conflict"
    ? t("resale:agreement.proposalChanged", {
        defaultValue:
          "This proposal changed. Load the current one and review it before you decide.",
      })
    : undefined;
}

/** The seller reads the exact terms, ticks them and accepts, or declines. */
export function ProposalDecision({
  offer,
  accepted,
  declined,
  reload,
}: {
  offer: Offer;
  accepted: () => void;
  declined: () => void;
  reload: () => void;
}) {
  const { t, i18n, formatMoney } = useI18n("resale");
  const { net } = useAmounts();
  const [accept, setAccept] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState<unknown>(null),
    [declining, setDeclining] = useState(false),
    [ended, setEnded] = useState(false);
  const lock = useRef(false);
  const decision = useActionValidation();
  // A refused version is not offered again until the current one is loaded.
  const [conflicted, setConflicted] = useState<Offer | null>(null);
  const stale = conflicted === offer;
  const payable = walletTerms(offer.terms);
  async function act() {
    if (
      lock.current ||
      stale ||
      !payable ||
      Date.now() >= Date.parse(offer.expires_at)
    )
      return;
    if (
      !decision.check(
        accept ? [] : [{ path: "accept", message: consentMissing() }],
      )
    )
      return;
    lock.current = true;
    setBusy(true);
    setError(null);
    try {
      await post(
        `/seller-offers/${offer.id}/accept`,
        { version: offer.version, note: "", accept: true },
        offerSchema,
      );
      accepted();
    } catch (cause) {
      decision.server(cause);
      setError(cause);
      if (cause instanceof APIError && cause.status === 409) {
        setAccept(false);
        setConflicted(offer);
      }
      // Accepted, it stays busy until the next step replaces it.
      lock.current = false;
      setBusy(false);
    }
  }
  const amount = offer.terms.commission
    ? formatMoney(offer.terms.commission.net_minor, "USD")
    : `${offer.terms.amount} ${offer.terms.currency.toUpperCase()}`;
  const label =
    offer.terms.model === "buy_first"
      ? t("agreement.acceptTerms", {
          defaultValue: "I accept these terms and {{amount}}.",
          amount,
        })
      : t("agreement.acceptTermsWhenSold", {
          defaultValue:
            "I accept these terms and {{amount}} when my account sells.",
          amount,
        });
  return (
    <>
      <dl className="sale-figures">
        <AgreementFigures offer={offer} />
      </dl>
      <p className="agreement-meta">
        <Trans
          i18n={i18n}
          t={t}
          i18nKey="agreement.proposalExpires"
          defaults="Proposal expires <date/>. Accepted agreements keep their own terms."
          components={{ date: <LocalTime value={offer.expires_at} /> }}
        />
      </p>
      <FieldValidation value={decision.validation}>
        <ConsentCheckbox
          name="accept"
          label={label}
          display={
            <Trans
              i18n={i18n}
              t={t}
              i18nKey={
                offer.terms.model === "buy_first"
                  ? "agreement.acceptTermsRich"
                  : "agreement.acceptTermsWhenSoldRich"
              }
              defaults={
                offer.terms.model === "buy_first"
                  ? "I accept these terms and <amount/>."
                  : "I accept these terms and <amount/> when my account sells."
              }
              components={{ amount: <span>{net(offer.terms)}</span> }}
            />
          }
          terms={<AgreementTerms offer={offer} />}
          termsTitle={t("offers.offerTerms", { defaultValue: "Offer terms" })}
          binding={JSON.stringify([offer.id, offer.version])}
          checked={accept}
          onChange={setAccept}
          disabled={busy || ended || stale || !payable}
        />
      </FieldValidation>
      {!payable && (
        <p>
          {t("offers.askStaffForANewUSDWallet", {
            defaultValue:
              "Ask staff for a new USD wallet offer before accepting.",
          })}
        </p>
      )}
      <ErrorNotice error={error} message={decisionMessage(error, t)} />
      <div className="sale-actions">
        {stale ? (
          <Button variant="secondary" onClick={reload}>
            {t("agreement.loadCurrentProposal", {
              defaultValue: "Load the current proposal",
            })}
          </Button>
        ) : (
          <>
            <Button
              busy={busy}
              busyLabel={t("agreement.accepting", {
                defaultValue: "Accepting…",
              })}
              disabled={!payable || ended}
              onClick={() => void act()}
            >
              {t("agreement.acceptProposal", {
                defaultValue: "Accept proposal",
              })}
            </Button>
            <Button
              variant="text"
              aria-haspopup="dialog"
              disabled={busy || ended}
              onClick={() => {
                setDeclining(true);
              }}
            >
              {t("agreement.decline", { defaultValue: "Decline" })}
            </Button>
          </>
        )}
      </div>
      {declining && (
        <DeclineDialog
          offer={offer}
          close={() => {
            setDeclining(false);
          }}
          declined={() => {
            setDeclining(false);
            setEnded(true);
            declined();
          }}
        />
      )}
    </>
  );
}

function DeclineDialog({
  offer,
  close,
  declined,
}: {
  offer: Offer;
  close: () => void;
  declined: () => void;
}) {
  const { t } = useI18n("resale");
  const [note, setNote] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState<unknown>(null);
  const keep = useRef<HTMLButtonElement>(null);
  const about = useId();
  async function decline() {
    setBusy(true);
    setError(null);
    try {
      requireText("note", note, 0, 2000, t);
      await post(
        `/seller-offers/${offer.id}/decline`,
        { version: offer.version, note, accept: false },
        offerSchema,
      );
      declined();
    } catch (cause) {
      setError(cause);
      setBusy(false);
    }
  }
  return (
    <Dialog
      role="alertdialog"
      aria-describedby={about}
      size="md"
      title={t("agreement.declineTitle", {
        defaultValue: "Decline this proposal?",
      })}
      closeLabel={t("ui:detailDialog.close", { defaultValue: "Close" })}
      closeDisabled={busy}
      initialFocus={keep}
      returnFocus
      onCancel={() => {
        if (!busy) close();
      }}
    >
      <ActionFields error={error} busy={busy}>
        <div className="sale-dialog">
          <p className="sale-muted" id={about}>
            {t("agreement.canSendANewOne", {
              defaultValue: "PLAYORA can send you a new one.",
            })}
          </p>
          <Text
            name="note"
            label={t("offers.declineReason", {
              defaultValue: "Reason (optional)",
            })}
            help={t("agreement.staffSeeThis", {
              defaultValue: "PLAYORA staff see this.",
            })}
            value={note}
            change={setNote}
            multiline
          />
          <ErrorNotice error={error} message={decisionMessage(error, t)} />
          <div className="sale-dialog-foot">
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
              busyLabel={t("agreement.declining", {
                defaultValue: "Declining…",
              })}
              onClick={() => void decline()}
            >
              {t("agreement.declineProposal", {
                defaultValue: "Decline proposal",
              })}
            </Button>
          </div>
        </div>
      </ActionFields>
    </Dialog>
  );
}
