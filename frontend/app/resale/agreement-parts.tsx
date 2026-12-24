import { useState, useSyncExternalStore, type ReactNode } from "react";
import { Trans } from "react-i18next";
import { Action, ErrorNotice } from "../catalog/controls";
import { useI18n } from "../i18n/provider";
import type { Translator } from "../i18n/runtime";
import { useResource } from "../orders/resource";
import type { Transfer } from "../payments/cases-model";
import { networkLabel } from "../payments/routes";
import { pillText } from "../ui/list-rows";
import { LocalTime } from "../ui/local-time";
import { isAmount } from "../ui/money";
import { Disclosure } from "../ui/primitives/disclosure";
import { separator } from "../ui/separators";
import {
  saleStage,
  type SaleStage,
  type SellingProgress,
} from "../submissions/selling-progress";
import { z } from "../validation";
import { resaleStatus } from "./labels";
import type { Offer, SellerTerms } from "./model";
import { AccountTerm } from "./owned-terms";
import "./agreement-parts.css";

/** What the seller's and the staff's sale pages both show of an agreement. */
export const termFields = [
  ["proceeds_basis", "Seller proceeds basis"],
  ["fees", "Fees and deductions"],
  ["transfer_requirements", "Account handover requirements"],
  ["dispute_terms", "Seller dispute terms"],
  ["withdrawal_terms", "Seller withdrawal terms"],
] as const;
export function sellerTerm(
  terms: SellerTerms,
  key: (typeof termFields)[number][0],
) {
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

/** Only a USD wallet proposal can be accepted; older ones stay readable. */
export const walletTerms = (terms: SellerTerms) =>
  terms.currency === "usd" && terms.network === "wallet";

/** A payout in USD cents, once it is payable in USD: reviewed, else agreed. */
export const payoutMinor = (row: Transfer) =>
  row.wallet_credit?.amount_minor ??
  (row.seller_settlement?.decision_id
    ? row.seller_settlement.payable_minor
    : undefined) ??
  (row.network === "wallet"
    ? row.seller_agreement?.terms.commission?.net_minor
    : row.wallet_conversion?.accepted_at
      ? row.wallet_conversion.amount_minor
      : undefined);

/** One label and value on a line, as every money card of a sale lists them. */
export function Line({
  label,
  large = false,
  children,
}: {
  label: ReactNode;
  large?: boolean;
  children: ReactNode;
}) {
  return (
    <div data-large={large || undefined}>
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

/** Amounts of one proposal, each written once. */
export function useAmounts() {
  const { t, locale, formatMoney, formatDecimal } = useI18n("resale");
  const usd = (minor: string) => (
    <bdi className="money">{formatMoney(minor, "USD")}</bdi>
  );
  return {
    usd,
    minus: (minor: string) => (
      <bdi className="money">
        {locale === "en"
          ? "− " + formatMoney(minor, "USD")
          : // Arabic: the sign stays with its number, so the currency keeps
            // the side it has in every other amount.
            formatMoney("-" + minor, "USD").replace(
              /\u200e(\S+)/,
              "\u2066$1\u2069",
            )}
      </bdi>
    ),
    /** What the seller receives, in the agreement's own currency. */
    net: (terms: SellerTerms) =>
      walletTerms(terms) && terms.commission ? (
        usd(terms.commission.net_minor)
      ) : (
        <>
          <bdi className={isAmount(terms.amount) ? "money" : undefined}>
            {formatDecimal(terms.amount)} {terms.currency.toUpperCase()}
          </bdi>
          {separator}
          {offerNetwork(terms.network, t)}
        </>
      ),
  };
}

/** The payout network's name, with PLAYORA's own wallet translated. */
function offerNetwork(network: string, t: Translator) {
  return network === "wallet"
    ? t("resale:offers.pLAYORAWallet", { defaultValue: "PLAYORA wallet" })
    : networkLabel(network);
}

function PayoutTiming({ offer }: { offer: Offer }) {
  const { t, formatNumber } = useI18n("resale");
  const duration = formatNumber(offer.terms.payout_deadline_hours, {
    style: "unit",
    unit: "hour",
    unitDisplay: "long",
  });
  return (
    <>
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
            duration,
          })
        : offer.control_verified_at
          ? t("offers.payoutTargetHandover", {
              defaultValue:
                "We aim to start the seller’s payout within {{duration}} of the previously recorded handover milestone.",
              duration,
            })
          : t("offers.payoutTargetAccountDetails", {
              defaultValue:
                "We aim to start the seller’s payout within {{duration}} once we have received the account details securely and the agreed payout conditions are met.",
              duration,
            })}
    </>
  );
}

/** Every term of one proposal, exactly as it was sent. */
export function AgreementTerms({ offer }: { offer: Offer }) {
  const { t } = useI18n("resale");
  return (
    <dl className="agreement-terms">
      <div>
        <dt>
          {t("agreement.payoutTiming", { defaultValue: "Payout timing" })}
        </dt>
        <dd>
          <PayoutTiming offer={offer} />
        </dd>
      </div>
      {termFields.map(([key, label]) => (
        <div key={key}>
          <dt>{t(`sellerTermFields.${key}`, { defaultValue: label })}</dt>
          <dd>
            <AccountTerm value={sellerTerm(offer.terms, key)} original />
          </dd>
        </div>
      ))}
    </dl>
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
    <div className="agreement-history">
      <strong>
        {t("offers.agreementDecisionHistory", {
          defaultValue: "Agreement decision history",
        })}
      </strong>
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
            {event.note.trim() && (
              <p className="payment-policy" dir="auto">
                {event.action === "offer_proposed" &&
                event.note === proposalNote
                  ? t("offerHistory.proposalNote", {
                      defaultValue: proposalNote,
                    })
                  : event.note}
              </p>
            )}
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
    </div>
  );
}

/** A record's terms and its decisions, read when it is opened. */
export function ReadTerms({
  offer,
  admin,
  summary,
}: {
  offer: Offer;
  admin: boolean;
  summary: string;
}) {
  const [opened, setOpened] = useState(false);
  return (
    <Disclosure
      summary={summary}
      onToggle={(open) => {
        if (open) setOpened(true);
      }}
    >
      {opened && (
        <>
          <AgreementTerms offer={offer} />
          <OfferHistory id={offer.id} admin={admin} />
        </>
      )}
    </Disclosure>
  );
}

/** True once the time has passed, without another read. */
function useExpired(at: string | undefined) {
  return useSyncExternalStore(
    everySecond,
    () => !!at && Date.parse(at) <= Date.now(),
    () => false,
  );
}
function everySecond(check: () => void) {
  const timer = window.setInterval(check, 1000);
  return () => {
    window.clearInterval(timer);
  };
}

/**
 * Where a sale and its proposals stand. Progress and the proposals are two
 * reads and either can be the older one, so what progress says counts only for
 * the proposal it names.
 */
export function useProposals(
  state: Parameters<typeof saleStage>[0],
  progress: SellingProgress | null | undefined,
  offers: Offer[] | null | undefined,
) {
  const waiting = offers?.find((offer) => offer.state === "offered");
  const agreed = offers?.find((offer) => offer.state === "accepted");
  const passed = useExpired(waiting?.expires_at);
  const running =
    state === "approved_pending_terms" && !passed ? waiting : undefined;
  const told =
    running && progress?.offer_id === running.id
      ? progress.offer_state
      : "offered";
  const open = told === "offered" ? running : undefined;
  // Accepted a moment ago: the submission itself is not read again yet.
  const taken =
    state === "approved_pending_terms" && progress?.offer_state === "accepted";
  const known = !progress
    ? null
    : taken
      ? "preparing"
      : saleStage(state, progress);
  const stage: SaleStage | null = !progress
    ? null
    : open
      ? "open"
      : known !== "open" || !offers
        ? known
        : agreed
          ? "preparing"
          : waiting
            ? "expired"
            : offers[0]?.state === "declined"
              ? "declined"
              : "approved";
  // One that was accepted or ended early waits for the read that says so.
  const unread =
    state === "accepted" ? waiting : told === "expired" ? undefined : running;
  const earlier = offers?.filter(
    (offer) => offer !== agreed && offer !== unread,
  );
  // Still waiting, but nobody can accept it until the review is approved.
  const held =
    ["submitted", "needs_information"].includes(state) && !passed
      ? waiting
      : undefined;
  return { stage, open, held, agreed, earlier };
}

/** What ended a proposal, and when. */
function OfferEnd({ offer, admin }: { offer: Offer; admin: boolean }) {
  const { t, i18n } = useI18n("resale");
  const expired = ["expired", "offered"].includes(offer.state);
  const at = expired ? offer.expires_at : offer.ended_at;
  if (!at) return null;
  const components = { date: <LocalTime value={at} /> };
  return expired ? (
    <Trans
      i18n={i18n}
      t={t}
      i18nKey="agreement.expiredOn"
      defaults="Expired <date/>"
      components={components}
    />
  ) : offer.state !== "declined" ? (
    <Trans
      i18n={i18n}
      t={t}
      i18nKey="agreement.withdrawnOn"
      defaults="PLAYORA withdrew it <date/>"
      components={components}
    />
  ) : admin ? (
    <Trans
      i18n={i18n}
      t={t}
      i18nKey="agreement.sellerDeclinedOn"
      defaults="Seller declined <date/>"
      components={components}
    />
  ) : (
    <Trans
      i18n={i18n}
      t={t}
      i18nKey="agreement.youDeclinedOn"
      defaults="You declined <date/>"
      components={components}
    />
  );
}

/** The submission a list of earlier proposals belongs to. */
type Reviewed = { state: string; updated_at: string };

/**
 * What became of a proposal nobody answered: a submission that is reviewed
 * again keeps it waiting, one that is over closes it, and time ends it.
 */
function useUnanswered(offer: Offer, submission: Reviewed | undefined) {
  const passed = useExpired(offer.expires_at);
  if (offer.state !== "offered" || !submission) return "";
  if (["rejected", "withdrawn"].includes(submission.state))
    // Its last change is what closed it.
    return Date.parse(offer.expires_at) > Date.parse(submission.updated_at)
      ? "closed"
      : "";
  return ["submitted", "needs_information"].includes(submission.state) &&
    !passed
    ? "held"
    : "";
}

function EarlierProposal({
  offer,
  admin,
  submission,
  heldAction,
}: {
  offer: Offer;
  admin: boolean;
  submission: Reviewed | undefined;
  heldAction: ReactNode;
}) {
  const { t, i18n } = useI18n("resale");
  const { net } = useAmounts();
  const unanswered = useUnanswered(offer, submission);
  return (
    <li className="ui-panel">
      <span>
        {net(offer.terms)}
        {separator}
        {unanswered === "held"
          ? t("agreement.onHold", { defaultValue: "On hold" })
          : unanswered === "closed"
            ? t("agreement.closed", { defaultValue: "Closed" })
            : offer.state === "offered" || offer.state === "expired"
              ? t("offers.expired", { defaultValue: "Expired" })
              : resaleStatus(offer.state, t)}
      </span>
      <span className="agreement-meta">
        <Trans
          i18n={i18n}
          t={t}
          i18nKey="agreement.sentOn"
          defaults="Sent <date/>"
          components={{ date: <LocalTime value={offer.created_at} /> }}
        />
        {unanswered !== "closed" && (
          <>
            {separator}
            {unanswered === "held" ? (
              <Trans
                i18n={i18n}
                t={t}
                i18nKey="agreement.expiresOn"
                defaults="Expires <date/>"
                components={{ date: <LocalTime value={offer.expires_at} /> }}
              />
            ) : (
              <OfferEnd offer={offer} admin={admin} />
            )}
          </>
        )}
        {offer.ended_note?.trim() && (
          <>
            {separator}
            <Trans
              i18n={i18n}
              t={t}
              i18nKey="agreement.reasonGiven"
              defaults="Reason given: <reason/>"
              components={{ reason: <bdi>{offer.ended_note}</bdi> }}
            />
          </>
        )}
      </span>
      <ReadTerms
        offer={offer}
        admin={admin}
        summary={t("agreement.readFullTerms", {
          defaultValue: "Read full terms",
        })}
      />
      {unanswered === "held" && heldAction}
    </li>
  );
}

/** Proposals that are no longer open, newest first. */
export function EarlierList({
  offers,
  admin,
  submission,
  heldAction,
}: {
  offers: Offer[];
  admin: boolean;
  /** Left out where no proposal can still be unanswered. */
  submission?: Reviewed | undefined;
  /** What staff can do with the one proposal on hold. */
  heldAction?: ReactNode;
}) {
  return (
    <ol className="agreement-earlier">
      {offers.map((offer) => (
        <EarlierProposal
          key={offer.id}
          offer={offer}
          admin={admin}
          submission={submission}
          heldAction={heldAction}
        />
      ))}
    </ol>
  );
}

/** The same list, closed under a line of the current agreement's card. */
export function EarlierProposals({
  offers,
  admin,
  submission,
}: {
  offers: Offer[];
  admin: boolean;
  /** Left out where no proposal can still be unanswered. */
  submission?: Reviewed | undefined;
}) {
  const { t, formatNumber } = useI18n("resale");
  if (!offers.length) return null;
  return (
    <Disclosure
      summary={t("agreement.earlierProposals", {
        defaultValue: "Earlier proposals ({{number}})",
        number: formatNumber(offers.length),
      })}
    >
      <EarlierList offers={offers} admin={admin} submission={submission} />
    </Disclosure>
  );
}
