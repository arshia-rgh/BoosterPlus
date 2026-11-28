import { pillText } from "../ui/list-rows";
import { DiscountedPrice, PriceLines } from "../ui/price";
import { LocalTime } from "../ui/local-time";
import { separator } from "../ui/separators";
import { ActionFields, requireText } from "../ui/action-fields";
import { agreedDeliveryClock } from "../catalog/delivery-hours";
import { supplierContractDelivery } from "../shop/delivery-method";
import "../ui/secondary.css";
import { DownloadImage } from "../media/attachment";
import { useEffect, useId, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "../portal-router";
import { Action, ErrorNotice, Issues, Text } from "../catalog/controls";
import DynamicForm, { minorDisplay } from "../catalog/dynamic-form";
import { formatWinRate, isWinRateField } from "../catalog/win-rate";
import {
  optionsFor,
  type Answers,
  type Field,
  type Configuration,
} from "../catalog/model";
import { APIError, get, post } from "../identity/api";
import {
  commercialSchema,
  detailSchema,
  quotesSchema,
  orderStatusName,
  reorderSchema,
  stateOption,
  type Commercial,
  type Detail,
  type Reorder,
} from "./model";
import { useResource } from "./resource";
import { sectionLocation } from "../ui/record-section";
import { consentIssue } from "./consent-issue";
import { termsPage, useTermsDocument } from "./consent-terms";
import { ConsentCheckbox } from "../ui/consent-checkbox";
import { Disclosure } from "../ui/primitives/disclosure";
import { Dialog } from "../ui/primitives/dialog";
import { PhoneEditNote } from "../admin/editor-lock";
import "../ui/leave-prompt.css";
function selectionLabel(
  field: Field | undefined,
  value: unknown,
  config: Configuration,
): string {
  if (Array.isArray(value))
    return value.map((item) => selectionLabel(field, item, config)).join(", ");
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (field && isWinRateField(field) && typeof value === "string")
    return formatWinRate(value);
  return (
    (field
      ? optionsFor(field, config).find((option) => option.key === String(value))
          ?.label
      : undefined) ?? String(value)
  );
}
export function Agreement({
  data,
  accepted = false,
  staff = false,
}: {
  data: Commercial;
  /** Contracts are accepted prices; quotes are only offered. */
  accepted?: boolean;
  staff?: boolean;
}) {
  // Parsing here also protects shared displays when a future caller adds a source.
  const price = commercialSchema.parse(data);
  const supplierDelivery = supplierContractDelivery(price.delivery_basis);
  return (
    <div className="order-agreement">
      {price.price_adjustment ? (
        <>
          <div className="package-price">
            <DiscountedPrice
              size="summary"
              tone="champagne"
              price={{
                currency: price.currency,
                amount_minor: price.amount_minor,
                original_minor: price.price_adjustment.original_minor,
                discount: {
                  percent_off: price.price_adjustment.percent_off,
                  amount_off_minor: price.price_adjustment.amount_off_minor,
                  token: "",
                },
              }}
            />
          </div>
          <p>{pillText(price.scope)}</p>
          <p>{price.reason}</p>
          <PriceLines
            currency={price.currency}
            lines={price.lines}
            totalLabel={accepted ? "Agreed price" : "Quoted price"}
            total={price.amount_minor}
            percent={price.price_adjustment.percent_off}
          />
          <p className="quiet">
            {accepted
              ? staff
                ? "Accepted price. Later price or discount changes don’t affect it."
                : "This is the price you accepted. Later price or discount changes don’t affect it."
              : "Discount changes don’t affect this quote before it expires."}
          </p>
        </>
      ) : (
        <>
          <p className="package-price">
            {/* AB2 (D1): the amount takes the money style. */}
            <span className="money">
              {price.currency} {minorDisplay(price.amount_minor)}
            </span>
          </p>
          <p>{pillText(price.scope)}</p>
          <p>{price.reason}</p>
          <ul>
            {price.lines.map((line) => (
              <li key={line.key}>
                {/* AB1: a scope or line key reads as words. */}
                {pillText(line.label)}:{" "}
                <span className="money">
                  {price.currency} {minorDisplay(line.amount_minor)}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
      <p>
        {supplierDelivery ? (
          <>
            {supplierDelivery} after verified payment and complete required
            details. Follow the order status for confirmed delivery.
          </>
        ) : (
          <>
            {price.delivery_basis === "payment_and_access_v1"
              ? "Agreed delivery: "
              : "Delivery estimate: "}
            {price.delivery_min_hours}–{price.delivery_max_hours}{" "}
            {price.delivery_basis === "payment_and_access_v1"
              ? "hours. " + agreedDeliveryClock
              : "hours after work can start."}
          </>
        )}
      </p>
      <p>
        Quote acceptance deadline <LocalTime value={price.expires_at} /> ·{" "}
        <Link to={"/terms?version=" + encodeURIComponent(price.terms_version)}>
          Terms {price.terms_version}
        </Link>
      </p>
      {price.discount && (
        <p>
          Coupon {price.discount.code} · policy version {price.discount.version}
          .{" "}
          {price.discount.indicative
            ? "We check eligibility again when you accept."
            : "Reserved for this quote."}
        </p>
      )}
    </div>
  );
}
export function QuoteHistory({
  base,
  revision,
}: {
  base: string;
  revision: number;
}) {
  const [before, setBefore] = useState(0);
  const quotes = useResource(
    `${base}/quotes?before=${String(before)}&revision=${String(revision)}`,
    quotesSchema,
  );
  // Most orders never get a quote, and an empty history says nothing useful.
  if (quotes.data?.quotes.length === 0 && !quotes.error && !before) return null;
  return (
    <section className="catalog-section order-quote-history">
      <h2>Quote history</h2>
      <ErrorNotice error={quotes.error} />
      {quotes.loading && <p role="status">Loading quote history…</p>}
      {!!quotes.error && (
        <Action onClick={quotes.reload}>Retry quote history</Action>
      )}
      {quotes.data?.quotes.map((quote) => (
        <Disclosure
          key={quote.id}
          summary={
            <>
              Revision {quote.data.revision}
              {separator}
              {stateOption(quote.state)}
              {separator}
              <span className="money">
                {quote.data.currency} {minorDisplay(quote.data.amount_minor)}
              </span>
            </>
          }
        >
          <Agreement data={quote.data} />
        </Disclosure>
      ))}
      {before > 0 && (
        <Action
          onClick={() => {
            setBefore(0);
          }}
        >
          Latest quotes
        </Action>
      )}
      {quotes.data?.quotes.length === 20 && (
        <Action
          onClick={() => {
            setBefore(quotes.data?.quotes.at(-1)?.data.revision ?? 0);
          }}
        >
          Older quotes
        </Action>
      )}
    </section>
  );
}
export function Decisions({
  detail,
  admin,
  done,
  termsValid = true,
  reason,
}: {
  detail: Detail;
  admin: boolean;
  done: () => void;
  termsValid?: boolean;
  /** Staff phone summary: the latest explanation given (round 14, S2). */
  reason?: string | undefined;
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const [accepted, setAccepted] = useState(false),
    [message, setMessage] = useState(""),
    [error, setError] = useState<unknown>(null),
    [busy, setBusy] = useState(false),
    [rejecting, setRejecting] = useState(false),
    rejectId = useId();
  // Acceptance belongs to what was read, so a change clears it; the consent
  // control announces that (DESIGN §6.9).
  const [readVersion, setReadVersion] = useState(detail.order.version);
  const [consentMissing, setConsentMissing] = useState<APIError | null>(null);
  if (readVersion !== detail.order.version) {
    setReadVersion(detail.order.version);
    setConsentMissing(null);
    if (accepted) setAccepted(false);
  }
  const quoteTerms = detail.quote?.data.terms_version;
  const termsDocument = useTermsDocument(
    !admin && detail.order.state === "quoted" ? quoteTerms : undefined,
  );
  const base = (admin ? "/admin/orders/" : "/orders/") + detail.order.id;
  const state = detail.order.state,
    unaccepted = ["submitted", "needs_information", "quoted"].includes(state),
    cancellable =
      unaccepted ||
      (state === "awaiting_payment" &&
        detail.contract?.payment_state === "unissued");
  const lock = useRef(false);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => {
      setNow(Date.now());
    }, 10000);
    return () => {
      clearInterval(timer);
    };
  }, []);
  const expired =
    !!detail.quote && !(Date.parse(detail.quote.data.expires_at) > now);
  async function act(action: string) {
    if (lock.current) return;
    if (action === "accept") {
      if (
        !detail.quote ||
        !termsValid ||
        !(Date.parse(detail.quote.data.expires_at) > Date.now())
      )
        return;
      if (!accepted) {
        setError(null);
        setConsentMissing(
          consentIssue(
            "accept_terms",
            "Accept this price and its terms to continue to payment.",
          ),
        );
        return;
      }
    }
    lock.current = true;
    setBusy(true);
    setConsentMissing(null);
    setError(null);
    try {
      if (admin && ["clarify", "reject", "cancel"].includes(action))
        requireText("message", message);
      await post(
        base + "/" + action,
        {
          version: detail.order.version,
          quote_id: detail.quote?.id ?? "",
          accept_terms: accepted,
          terms_version: detail.quote?.data.terms_version ?? "",
          message,
        },
        detailSchema,
      );
      done();
      // Accepting a price leads straight on to paying for it.
      const kept: unknown = location.state;
      if (!admin && action === "accept")
        // Build-38 run: a customer order's sections are paths (03 §3.1).
        // "?section=payment" was redirected there by the route, which drops
        // this state, so the Payment heading never took focus.
        void navigate(
          sectionLocation(location.pathname, location.search, "payment"),
          {
            preventScrollReset: true,
            state: {
              ...(typeof kept === "object" ? kept : {}),
              focusPayment: true,
            },
          },
        );
    } catch (cause) {
      setError(cause);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  if (!admin && !cancellable && state !== "needs_information") return null;
  return (
    <ActionFields error={consentMissing ?? error} busy={busy}>
      <section className="catalog-section" aria-label="Order actions">
        <h2>{admin ? "Next steps" : "Order options"}</h2>
        <fieldset className="order-task-controls" disabled={busy}>
          <legend className="sr-only">
            {admin ? "Manage request" : "Your decision"}
          </legend>
          {!admin && state === "quoted" && detail.quote && (
            <>
              <p>You’ll pay separately on the next screen.</p>
              <ConsentCheckbox
                name="accept_terms"
                label="I accept this quote and its terms"
                terms={
                  termsDocument ? (
                    <p className="consent-terms-text">{termsDocument.text}</p>
                  ) : undefined
                }
                termsTitle="Order terms"
                version={detail.quote.data.terms_version}
                date={termsDocument?.date}
                termsUrl={termsPage(detail.quote.data.terms_version)}
                binding={JSON.stringify([
                  detail.order.version,
                  detail.quote.id,
                  detail.quote.data.terms_version,
                  detail.quote.data.amount_minor,
                ])}
                checked={accepted}
                onChange={(value) => {
                  setAccepted(value);
                  setConsentMissing(null);
                }}
              />
              <Action
                disabled={!termsValid || expired}
                onClick={() => void act("accept")}
              >
                Accept quote
              </Action>
              {expired && (
                <p role="status">
                  This quote has expired. Ask support for an updated quote.
                </p>
              )}
              <Disclosure summary="Decline this quote">
                <p>Your request goes back for review. Nothing is accepted.</p>
                <Action onClick={() => void act("decline")}>
                  Decline quote
                </Action>
              </Disclosure>
            </>
          )}
          {admin && (unaccepted || cancellable) && (
            <>
              {/* Round 14 (S2): below 768 the admin is for reading (R-088);
                  these decisions are not offered on a phone. */}
              <div data-edit-entry>
                <Text
                  name="message"
                  label="Customer-visible explanation"
                  value={message}
                  change={setMessage}
                  multiline
                />
                {unaccepted && (
                  <div className="ui-state-actions">
                    <Action
                      variant="secondary"
                      disabled={busy}
                      onClick={() => void act("clarify")}
                    >
                      Request clarification
                    </Action>
                    {/* Round 14 (S3): rejecting is destructive, so it is not
                        a primary and asks first, as L8's submission Reject. */}
                    <Action
                      variant="destructive"
                      disabled={busy}
                      onClick={() => {
                        // The explanation is checked first, so the confirm
                        // never opens for a decision the server would refuse.
                        try {
                          requireText("message", message);
                        } catch (cause) {
                          setError(cause);
                          return;
                        }
                        setError(null);
                        setRejecting(true);
                      }}
                    >
                      Reject request
                    </Action>
                  </div>
                )}
                {cancellable && (
                  <Disclosure summary="Cancel this unpaid order">
                    <p>
                      This closes the unpaid order. A new order uses the current
                      catalog and prices.
                    </p>
                    <Action
                      variant="destructive"
                      disabled={busy}
                      onClick={() => void act("cancel")}
                    >
                      Cancel unpaid order
                    </Action>
                  </Disclosure>
                )}
              </div>
              <div className="order-phone-summary" data-phone-only>
                <PhoneEditNote />
                <p>Status: {orderStatusName(detail.order)}</p>
                {reason && <p>Latest explanation: {reason}</p>}
              </div>
            </>
          )}
          {!admin && cancellable && (
            <Disclosure summary="Cancel this unpaid order">
              <p>
                This closes the unpaid order. A new order uses the current
                catalog and prices.
              </p>
              <Action disabled={busy} onClick={() => void act("cancel")}>
                Cancel unpaid order
              </Action>
            </Disclosure>
          )}
          {state === "needs_information" && !admin && (
            <p>
              Read what we need in the update above, then revise your selections
              below.
            </p>
          )}
          {detail.contract && (
            <p>
              {detail.contract.payment_state === "settled"
                ? "Payment is verified. Follow the updates above."
                : detail.contract.payment_state === "retired"
                  ? "This unpaid price was replaced."
                  : "No payment has been verified for this order. See payment details below."}
            </p>
          )}
        </fieldset>
        <ErrorNotice error={error} />
        {rejecting && (
          <Dialog
            role="alertdialog"
            className="leave-prompt"
            size="sm"
            aria-labelledby={`${rejectId}-title`}
            initialFocus="heading"
            returnFocus
            onCancel={() => {
              setRejecting(false);
            }}
          >
            <h2 id={`${rejectId}-title`} tabIndex={-1}>
              Reject this request?
            </h2>
            <p>The customer sees your explanation.</p>
            <div className="leave-prompt-actions">
              <button
                type="button"
                className="btn"
                data-variant="primary"
                onClick={() => {
                  setRejecting(false);
                }}
              >
                Keep reviewing
              </button>
              <button
                type="button"
                className="btn leave-prompt-leave"
                data-variant="secondary"
                disabled={busy}
                onClick={() => {
                  setRejecting(false);
                  void act("reject");
                }}
              >
                Reject request
              </button>
            </div>
          </Dialog>
        )}
      </section>
    </ActionFields>
  );
}
function ReorderForm({ draft }: { draft: Reorder }) {
  const service = draft.offer.configuration.services.find(
      (v) => v.key === draft.service,
    ),
    variant = draft.offer.configuration.packages
      .find((v) => v.key === draft.package)
      ?.variants.find((v) => v.key === draft.variant);
  if (!service || (draft.kind === "package" && !variant))
    return <p>This offering is unavailable.</p>;
  return (
    <section className="catalog-section">
      <h2>New order from current catalog</h2>
      <p>Text answers and coupons aren’t copied, so enter them again.</p>
      <Issues issues={draft.issues} />
      <DynamicForm
        key={draft.offer.id}
        config={draft.offer.configuration}
        service={service}
        releaseID={draft.offer.id}
        slug={draft.offer.slug}
        stage="order"
        pack={draft.package}
        variant={variant}
        initialAnswers={draft.answers}
      />
    </section>
  );
}
export function RequestDetails({
  detail,
  admin,
  done,
}: {
  detail: Detail;
  admin: boolean;
  done: () => void;
}) {
  const [editing, setEditing] = useState(false),
    [editedFrom, setEditedFrom] = useState(detail.order.version),
    [refused, setRefused] = useState(false),
    [replacing, setReplacing] = useState(false),
    [reorder, setReorder] = useState<Reorder | null>(null),
    [error, setError] = useState<unknown>(null),
    [busy, setBusy] = useState(false);
  const service = detail.offer.configuration.services.find(
    (v) => v.key === detail.order.service,
  );
  // What this draft was started from, so a save can't silently replace something
  // the customer hasn't read, such as a quote issued while they were editing.
  async function revise(answers: Answers, coupon: string) {
    try {
      await post(
        `/orders/${detail.order.id}/revise`,
        { version: editedFrom, answers, coupon_code: coupon },
        detailSchema,
      );
      setRefused(false);
      setReplacing(false);
      done();
      setEditing(false);
    } catch (cause) {
      if (cause instanceof APIError && cause.status === 409) {
        setRefused(true);
        setReplacing(false);
        done();
      }
      throw cause;
    }
  }
  async function prepare() {
    setBusy(true);
    setError(null);
    try {
      setReorder(
        await get(`/orders/${detail.order.id}/reorder`, reorderSchema),
      );
    } catch (cause) {
      setError(cause);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <section className="catalog-section">
        <h2 id="order-request" tabIndex={-1}>
          Requested selections
        </h2>
        <p>Catalog version {detail.offer.version}</p>
        <dl>
          {Object.entries(detail.answers).map(([key, value]) => (
            <div key={key}>
              <dt>
                {service?.fields.find((field) => field.key === key)?.label ??
                  key}
              </dt>
              <dd>
                {service?.fields.find((field) => field.key === key)?.type ===
                  "attachment" && Array.isArray(value)
                  ? value.map((id) => (
                      <DownloadImage key={id} id={id} admin={admin} />
                    ))
                  : selectionLabel(
                      service?.fields.find((field) => field.key === key),
                      value,
                      detail.offer.configuration,
                    )}
              </dd>
            </div>
          ))}
        </dl>
        {detail.coupon_code && <p>Requested coupon: {detail.coupon_code}</p>}
        {!admin && (
          // Round 12 (L8): both secondary. The status card's action
          // ("Update your request" when PLAYORA needs more) is the record's
          // one primary; it brings the customer here, where "Revise request"
          // opens the form.
          <div className="ui-state-actions">
            <Action
              variant="secondary"
              disabled={busy}
              onClick={() => void prepare()}
            >
              Reorder with current catalog
            </Action>
            {detail.order.kind === "custom" &&
              !detail.contract &&
              ["submitted", "needs_information", "quoted"].includes(
                detail.order.state,
              ) && (
                <Action
                  variant="secondary"
                  onClick={() => {
                    setEditedFrom(detail.order.version);
                    setRefused(false);
                    setReplacing(false);
                    setEditing((v) => !v);
                  }}
                >
                  {editing ? "Close revision form" : "Revise request"}
                </Action>
              )}
          </div>
        )}
        <ErrorNotice error={error} />
        {editing && service && (
          <>
            {editedFrom !== detail.order.version && (
              <div className="order-changed-notice" role="status">
                <p>
                  This order changed while you were editing. Your changes are
                  still here. Check the latest above before you save.
                </p>
                {refused && (
                  <Action
                    variant="secondary"
                    disabled={busy}
                    onClick={() => {
                      // The form's own Save then sends what's in it now, not
                      // what it held when the save was refused.
                      setEditedFrom(detail.order.version);
                      setRefused(false);
                      setReplacing(true);
                    }}
                  >
                    Replace the latest with my changes
                  </Action>
                )}
              </div>
            )}
            {replacing && editedFrom === detail.order.version && (
              <p className="order-changed-notice" role="status">
                Save when you're ready. Your changes will replace the latest
                version.
              </p>
            )}
            <p>
              Saving your changes withdraws the current quote and sends the
              request back for review.
            </p>
            <DynamicForm
              config={detail.offer.configuration}
              service={service}
              releaseID={detail.offer.id}
              slug={detail.offer.slug}
              stage="order"
              intakeScope={detail.order.id}
              initialAnswers={detail.answers}
              initialCoupon={detail.coupon_code}
              validationPath={`/orders/${detail.order.id}/validate`}
              onCommit={revise}
            />
          </>
        )}
      </section>
      {reorder && <ReorderForm draft={reorder} />}
    </>
  );
}
