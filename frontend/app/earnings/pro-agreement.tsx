import { Trans } from "react-i18next";
import { useEffect, useRef, useState } from "react";
import { useI18n } from "../i18n/provider";
import { eventNote } from "../i18n/event-note";
import { Link, useParams } from "../portal-router";
import { useResource } from "../orders/resource";
import { APIError, post } from "../identity/api";
import { refreshWallet } from "../wallet/model";
import { RegionError } from "../ui/feedback";
import { Note } from "../ui/note";
import { moneyText } from "../ui/money-text";
import { Icon } from "../ui/icon";
import { ListPill } from "../ui/list-rows";
import { LocalTime } from "../ui/local-time";
import { useTimeZone } from "../ui/format";
import { Dialog } from "../ui/primitives/dialog";
import { ActionFields } from "../ui/action-fields";
import { ConsentCheckbox } from "../ui/consent-checkbox";
import { consentIssue } from "../orders/consent-issue";
import { Text } from "../catalog/controls";
import { LedgerCard, WalletHead } from "../wallet/ledger";
import { routeLine, serviceTitle } from "../fulfillment/work-presentation";
import { separator } from "../ui/separators";
import AgreementHistory from "./history";
import { FinalPayOutcome, agreedPay } from "./final-pay";
import { earningsSchema, historyLabel, type Earnings } from "./model";
import { orderStateLabel, payChip, payStatus } from "./page";
import { orderTone } from "./pro-earnings";
import { Button } from "../ui/primitives";

type Outcome = "" | "accepted" | "declined" | "stale";

/**
 * The booster's answer to a pay offer (board ProAgreement): tick the
 * consent and accept, or decline with an optional note in a dialog. The
 * request is the same one the earlier page sent; the outcome is lifted to
 * the page so it survives the reload that follows.
 */
function PayActions({
  item,
  reload,
  settle,
}: {
  item: Earnings;
  reload: () => void;
  settle: (outcome: Outcome) => void;
}) {
  const { t, i18n, formatMoney } = useI18n("earnings");
  const [agree, setAgree] = useState(false);
  const [consentMissing, setConsentMissing] = useState<APIError | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);
  const [declining, setDeclining] = useState(false);
  const [reason, setReason] = useState("");
  const lock = useRef(false);
  const declineButton = useRef<HTMLButtonElement>(null);
  const keepReviewing = useRef<HTMLButtonElement>(null);
  async function submit(mode: "accept" | "decline") {
    if (lock.current) return;
    // Accepting pay is the booster's own consent, so it stays explicit.
    if (mode === "accept" && !agree) {
      setError(null);
      setConsentMissing(consentIssue("confirm_pay"));
      return;
    }
    setConsentMissing(null);
    lock.current = true;
    setBusy(true);
    setError(null);
    try {
      await post(
        "/booster/earnings/" + item.id + "/" + mode,
        {
          version: item.version,
          agreement_id: item.agreement.id,
          refunds_digest: item.refunds_digest ?? "",
          reason: mode === "decline" ? reason : "",
          evidence: "",
        },
        earningsSchema,
      );
      setDeclining(false);
      settle(mode === "accept" ? "accepted" : "declined");
      refreshWallet();
      reload();
    } catch (cause) {
      if (cause instanceof APIError && cause.status === 409) {
        setDeclining(false);
        settle("stale");
      } else setError(cause);
      reload();
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <>
      <ActionFields
        error={consentMissing ?? (declining ? null : error)}
        busy={busy}
      >
        <fieldset disabled={busy} className="wl-fieldset">
          {/* The terms sit in full beside this box ("Terms for this pay"). */}
          <ConsentCheckbox
            name="confirm_pay"
            checked={agree}
            onChange={(value) => {
              setAgree(value);
              setConsentMissing(null);
            }}
            label={t("earnings:sentences.iAcceptForThisWork", {
              defaultValue: "I accept {{amount}} for this work.",
              amount: formatMoney(item.agreement.net_minor),
            })}
            display={
              <Trans
                i18n={i18n}
                t={t}
                i18nKey="canvas.acceptLabel"
                defaults="I accept <money>{{amount}}</money> for this work."
                values={{ amount: formatMoney(item.agreement.net_minor) }}
                components={{ money: <span className="money" /> }}
              />
            }
            version={String(item.agreement.revision)}
            date={item.agreement.created_at}
            binding={JSON.stringify([
              item.agreement.id,
              item.agreement.revision,
              item.agreement.net_minor,
              item.version,
            ])}
          />
          <div className="wl-actions">
            <button
              type="button"
              className="btn"
              data-variant="primary"
              onClick={() => void submit("accept")}
            >
              {t("earnings:copy.acceptThisPay", {
                defaultValue: "Accept this pay",
              })}
            </button>
            <button
              type="button"
              className="btn"
              data-variant="danger"
              ref={declineButton}
              aria-haspopup="dialog"
              onClick={() => {
                setError(null);
                setDeclining(true);
              }}
            >
              {t("earnings:copy.declineThisPay", {
                defaultValue: "Decline this pay",
              })}
            </button>
          </div>
        </fieldset>
      </ActionFields>
      {busy && !declining && (
        <p role="status" className="wl-muted">
          {t("earnings:copy.saving", { defaultValue: "Saving…" })}
        </p>
      )}
      {/* Not a direct child of the card: `.ui-card > *` would cancel its centring. */}
      <div className="wl-slot">
        <Dialog
          open={declining}
          size="sm"
          title={t("earnings:copy.declineThisPay", {
            defaultValue: "Decline this pay",
          })}
          closeLabel={t("canvas.close", { defaultValue: "Close" })}
          closeDisabled={busy}
          returnFocus={declineButton}
          // A confirmation opens on its safe action (DESIGN §6.4).
          initialFocus={keepReviewing}
          onCancel={() => {
            if (!busy) setDeclining(false);
          }}
        >
          <ActionFields error={declining ? error : null} busy={busy}>
            <fieldset className="wl-fieldset">
              <fieldset className="busy-fields" disabled={busy}>
                <p className="wl-text">
                  {t("canvas.declineFollowUp", {
                    defaultValue:
                      "Staff will follow up about this assignment. You cannot start work on it without an accepted pay.",
                  })}
                </p>
                <Text
                  name="reason"
                  label={t("earnings:copy.whyOptionalStaffSeeThis", {
                    defaultValue: "Why (optional, staff see this)",
                  })}
                  multiline
                  value={reason}
                  change={setReason}
                  maxLength={2000}
                />
              </fieldset>
              <div className="wl-dialog-foot">
                <button
                  type="button"
                  className="btn"
                  data-variant="quiet"
                  ref={keepReviewing}
                  disabled={busy}
                  onClick={() => {
                    setDeclining(false);
                  }}
                >
                  {t("canvas.keepReviewing", {
                    defaultValue: "Keep reviewing",
                  })}
                </button>
                <Button
                  className="btn"
                  onClick={() => void submit("decline")}
                  variant="destructive"
                  busy={busy}
                  busyLabel={t("earnings:copy.saving", {
                    defaultValue: "Saving…",
                  })}
                >
                  {t("earnings:copy.declineThisPay", {
                    defaultValue: "Decline this pay",
                  })}
                </Button>
              </div>
            </fieldset>
          </ActionFields>
        </Dialog>
      </div>
    </>
  );
}

export function ProAgreement() {
  const { t, i18n, locale, formatMoney } = useI18n("earnings");
  const id = useParams().id ?? "";
  const resource = useResource("/booster/earnings/" + id, earningsSchema);
  const item = resource.data;
  const timeZone = useTimeZone();
  const [outcome, setOutcome] = useState<Outcome>("");
  // The pressed Accept is gone when the pay turns stale; focus the way forward.
  const staleRefresh = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (outcome === "stale") staleRefresh.current?.focus();
  }, [outcome]);
  const status = item ? payStatus(item, false, timeZone, t, locale) : null;
  const reference = id.slice(0, 8);
  const refresh = () => {
    setOutcome("");
    resource.reload();
  };
  const agreed = item
    ? item.final && item.final_from_minor
      ? item.final_from_minor
      : agreedPay(item) || item.agreement.net_minor
    : "";
  const terms = item ? (item.accepted_agreement ?? item.agreement) : null;
  // Later states say where the pay stands in the note above; no actions card.
  const actionable =
    !!item &&
    !item.released &&
    !item.final &&
    item.agreement.state === "proposed";
  return (
    <div className="wl-page">
      <WalletHead
        crumbs={
          <nav
            className="wl-crumbs"
            aria-label={t("canvas.breadcrumb", { defaultValue: "Breadcrumb" })}
          >
            <Link to="/booster/earnings">
              {t("earnings:page.backBooster", {
                defaultValue: "Your earnings",
              })}
            </Link>
            <span aria-hidden="true">/</span>
            <span aria-current="page">
              {t("earnings:page.agreementReference", {
                defaultValue: "Agreement {{id}}",
                id: reference,
              })}
            </span>
          </nav>
        }
        title={t("canvas.payAgreement", { defaultValue: "Pay agreement" })}
        lead={
          item && (
            <>
              {serviceTitle(item, t)}
              {separator}
              {item.game}
              {item.rank_route && (
                <>
                  {separator}
                  {routeLine(item.rank_route, locale)}
                </>
              )}
            </>
          )
        }
        actions={
          <button
            type="button"
            className="btn"
            data-variant="secondary"
            aria-disabled={resource.loading || undefined}
            onClick={() => {
              if (!resource.loading) refresh();
            }}
          >
            {t("page.refresh", { defaultValue: "Refresh" })}
          </button>
        }
      />
      {!!resource.error && (
        <RegionError
          error={resource.error}
          message={t("canvas.payFailed", {
            defaultValue: "This pay agreement couldn’t load.",
          })}
          retry={refresh}
          busy={resource.loading}
        />
      )}
      {resource.loading && !item && (
        <p role="status" className="wl-muted">
          {t("page.loadingPay", { defaultValue: "Loading pay…" })}
        </p>
      )}
      {item && status && !resource.error && terms && (
        <>
          {item.final ? (
            <FinalPayOutcome item={item} />
          ) : (
            <Note tone="info" title={payChip(status.chip, t)}>
              {moneyText(status.line)}
            </Note>
          )}
          <LedgerCard title={t("canvas.summary", { defaultValue: "Summary" })}>
            <dl className="wl-facts">
              <div>
                <dt>{t("canvas.columnOrder", { defaultValue: "Order" })}</dt>
                <dd>
                  <Link
                    className="wl-ref"
                    to={"/booster/orders/" + item.order_id}
                  >
                    {item.order_id.slice(0, 8)}
                  </Link>
                </dd>
              </div>
              <div>
                <dt>
                  {t("earnings:copy.agreedPay", { defaultValue: "Agreed pay" })}
                </dt>
                <dd className="money">{formatMoney(agreed)}</dd>
              </div>
              <div>
                <dt>
                  {t("earnings:copy.finalPay", { defaultValue: "Final pay" })}
                </dt>
                <dd className={item.final ? "money" : undefined}>
                  {item.final ? formatMoney(item.agreement.net_minor) : "—"}
                </dd>
              </div>
              <div>
                <dt>{t("page.paidOut", { defaultValue: "Paid out" })}</dt>
                <dd className={item.released ? "money" : undefined}>
                  {item.released ? formatMoney(item.released.net_minor) : "—"}
                </dd>
              </div>
              <div>
                <dt>
                  {t("page.orderStatus", { defaultValue: "Order status" })}
                </dt>
                <dd>
                  <ListPill tone={orderTone(item.order_state)}>
                    {orderStateLabel(item.order_state, t)}
                  </ListPill>
                </dd>
              </div>
              <div>
                <dt>{t("page.acceptedOn", { defaultValue: "Accepted on" })}</dt>
                <dd>
                  {/* Same date-time form as History on this page. */}
                  {(() => {
                    const at =
                      item.accepted_agreement?.accepted_at ??
                      item.agreement.accepted_at;
                    return at ? <LocalTime value={at} /> : "—";
                  })()}
                </dd>
              </div>
            </dl>
          </LedgerCard>
          <div className="wl-pair">
            <LedgerCard
              title={t("earnings:page.termsTitle", {
                defaultValue: "Terms for this pay",
              })}
            >
              <span className="wl-subtle">
                {t("earnings:copy.workAndPayTerms", {
                  defaultValue: "Work and pay terms",
                })}
              </span>
              <p className="wl-terms" dir="auto">
                {terms.terms}
              </p>
              {item.accepted_agreement &&
                item.agreement.id !== item.accepted_agreement.id && (
                  <>
                    <span className="wl-subtle">
                      <Trans
                        i18n={i18n}
                        t={t}
                        i18nKey="earnings:page.newOffer"
                        defaults="New offer · <money>{{amount}}</money>"
                        values={{
                          amount: formatMoney(item.agreement.net_minor),
                        }}
                        components={{ money: <span className="money" /> }}
                      />
                    </span>
                    <p className="wl-terms" dir="auto">
                      {item.agreement.terms}
                    </p>
                  </>
                )}
            </LedgerCard>
            {(actionable || outcome) && (
              <LedgerCard
                title={t("page.payActions", { defaultValue: "Pay actions" })}
              >
                {outcome === "accepted" && (
                  <Note
                    tone="info"
                    title={t("canvas.accepted", { defaultValue: "Accepted" })}
                  >
                    {t("canvas.acceptedLine", {
                      defaultValue:
                        "Saved. Pay is released after the work is approved.",
                    })}
                  </Note>
                )}
                {outcome === "declined" && (
                  <Note
                    tone="warning"
                    title={t("canvas.declined", { defaultValue: "Declined" })}
                  >
                    {t("canvas.declinedLine", {
                      defaultValue: "You declined this pay. We’ll follow up.",
                    })}
                  </Note>
                )}
                {outcome === "stale" ? (
                  <Note
                    tone="warning"
                    action={
                      <button
                        type="button"
                        className="btn"
                        data-variant="secondary"
                        data-size="sm"
                        ref={staleRefresh}
                        onClick={refresh}
                      >
                        {t("page.refresh", { defaultValue: "Refresh" })}
                      </button>
                    }
                  >
                    {t("page.thisPayChangedRefreshToSeeThe", {
                      defaultValue:
                        "This pay changed. Refresh to see the latest before deciding.",
                    })}
                  </Note>
                ) : (
                  actionable && (
                    <PayActions
                      key={item.id + ":" + String(item.version)}
                      item={item}
                      reload={resource.reload}
                      settle={setOutcome}
                    />
                  )
                )}
              </LedgerCard>
            )}
          </div>
          <LedgerCard
            title={t("earnings:copy.history", { defaultValue: "History" })}
            description={
              <Trans
                i18n={i18n}
                t={t}
                i18nKey="canvas.historyReference"
                defaults="Reference <mono>{{id}}</mono>"
                values={{ id: item.id }}
                components={{ mono: <span className="wl-mono" dir="ltr" /> }}
              />
            }
          >
            {item.history.length > 0 && (
              <ul className="wl-history">
                {item.history.map((event) => {
                  const note = eventNote(
                    "pay",
                    event.action,
                    event.detail,
                    t,
                    locale,
                  );
                  return (
                    <li key={event.id}>
                      <span>{historyLabel(event.action, false, t)}</span>
                      {note && (
                        <span className="wl-muted" dir="auto">
                          {note}
                        </span>
                      )}
                      <span className="wl-subtle">
                        <LocalTime value={event.created_at} />
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
            <AgreementHistory
              key={item.id + ":" + String(item.version)}
              endpoint={"/booster/earnings/" + item.id}
              agreements={item.agreements}
              next={item.agreements_next}
            />
          </LedgerCard>
          <div className="wl-links">
            <Link className="wl-link" to={"/booster/orders/" + item.order_id}>
              {t("page.openSourceOrder", { defaultValue: "Open source order" })}
              <Icon name="arrow-right" directional />
            </Link>
            <Link className="wl-link" to="/booster/earnings">
              {t("page.viewAllEarnings", { defaultValue: "View all earnings" })}
              <Icon name="arrow-right" directional />
            </Link>
          </div>
        </>
      )}
    </div>
  );
}
