import { networkLabel } from "../payments/routes";
import { separator } from "../ui/separators";
import { isAmount } from "../ui/money";
import { OwnedPageTitle } from "../ui/page-header";
import { PhoneEditNote } from "../admin/editor-lock";
import { RecordReturn } from "../ui/record-return";
import { useEffect, useRef, useState } from "react";
import { errorMessage } from "../identity/api";
import { useResource } from "../orders/resource";
import { Link, useLocation, useParams } from "../portal-router";
import { DiscountedPrice, money } from "../ui/price";
import { Button, Skeleton, StatusBadge, TableRegion } from "../ui/primitives";
import { CursorPagination } from "../ui/list-navigation";
import {
  dateTime,
  decideSellerDiscount,
  isConflict,
  sellerDiscountSchema,
  sellerQueueSchema,
  shortDate,
  type Figures,
  type SellerDiscount,
} from "./admin-model";
import { invalidateRequestCount } from "./request-count";
import { Disclosure } from "../ui/primitives/disclosure";
import "./discounts.css";

const usd = (value: string) =>
  /^[0-9]{1,12}$/.test(value) ? money("USD", value) : "—";
const hour = 3_600_000;
function expiresIn(value: string | undefined, now = Date.now()) {
  if (!value) return "";
  const left = new Date(value).getTime() - now;
  if (Number.isNaN(left)) return "";
  if (left <= 0) return "Expired";
  const hours = Math.ceil(left / hour);
  return hours <= 1
    ? "Expires within an hour"
    : `Expires in ${String(hours)} h`;
}
export function requestView(request: SellerDiscount): {
  label: string;
  tone: "neutral" | "positive" | "warning" | "danger" | "info";
} {
  switch (request.view) {
    case "pending":
      return { label: "Waiting for review", tone: "warning" };
    case "on_hold":
      return { label: "On hold", tone: "info" };
    case "approved":
    case "live":
      return { label: "Approved", tone: "positive" };
    case "rejected":
      return { label: "Not approved", tone: "danger" };
    case "withdrawn":
      return { label: "Withdrawn", tone: "neutral" };
    case "removed":
      return { label: "Removed by the seller", tone: "neutral" };
    case "ended":
      return { label: "Ended", tone: "neutral" };
    case "expired":
      return { label: "Expired", tone: "neutral" };
    default:
      return { label: "Closed", tone: "neutral" };
  }
}
function Change({ now, next }: { now: string; next: string }) {
  return (
    <>
      <span className="ui-visually-hidden">Current </span>
      <span className="account-money">{usd(now)}</span>
      <span aria-hidden="true"> → </span>
      <span className="ui-visually-hidden"> Proposed </span>
      <span className="account-money">{usd(next)}</span>
    </>
  );
}

/** Seller requests tab: oldest first, each row with a named Review link. */
export function SellerRequestQueue({ after }: { after: string }) {
  const location = useLocation();
  const resource = useResource(
    `/admin/seller-discounts?state=pending${after ? `&after=${encodeURIComponent(after)}` : ""}`,
    sellerQueueSchema,
  );
  if (resource.error)
    return (
      <div className="discount-callout" data-tone="danger" role="alert">
        <strong>Seller requests didn&apos;t load.</strong>
        {errorMessage(resource.error)}{" "}
        <Button variant="text" onClick={resource.reload}>
          Try again
        </Button>
      </div>
    );
  if (!resource.data)
    return <Skeleton label="Loading seller requests…" lines={3} />;
  if (!resource.data.items.length)
    return (
      <div className="discount-empty">
        <h2>No seller requests waiting</h2>
        <p>
          Sellers with published accounts can ask for a discount. Their requests
          appear here for review.
        </p>
      </div>
    );
  return (
    <>
      <TableRegion
        label="Seller discount requests"
        className="discount-table-region"
      >
        <table className="discount-table discount-requests">
          <thead>
            <tr>
              <th scope="col">Listing</th>
              <th scope="col">Requested</th>
              <th scope="col">Buyer price</th>
              <th scope="col">Seller payout</th>
              <th scope="col">Review deadline</th>
              <th scope="col">
                <span className="ui-visually-hidden">Review</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {resource.data.items.map((request) => (
              <tr key={request.id}>
                <td data-label="Listing">
                  <strong>{request.title || "Seller account"}</strong>
                  <small>
                    {[request.game, "Seller consignment"]
                      .filter(Boolean)
                      .join(" · ")}
                  </small>
                </td>
                <td data-label="Requested" className="discount-percent">
                  {request.percent}%
                </td>
                <td data-label="Buyer price">
                  <Change
                    now={
                      (request.figures.current ?? request.figures.now)
                        .buyer_total_minor
                    }
                    next={request.figures.if_approved.buyer_total_minor}
                  />
                </td>
                <td data-label="Seller payout">
                  <Change
                    now={
                      (request.figures.current ?? request.figures.now).net_minor
                    }
                    next={request.figures.if_approved.net_minor}
                  />
                </td>
                <td data-label="Review deadline">
                  {request.view === "on_hold" ||
                  request.reservation_state === "reserved" ? (
                    <small>
                      <StatusBadge tone="info">
                        On hold · buyer reservation
                      </StatusBadge>
                    </small>
                  ) : (
                    <small>{expiresIn(request.expires_at)}</small>
                  )}
                </td>
                <td className="discount-open">
                  <Link
                    to={`/admin/discounts/requests/${encodeURIComponent(request.id)}`}
                    state={{ discountSearch: location.search.slice(1) }}
                    aria-label={`Review ${request.title || "seller account"} request`}
                  >
                    Review
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableRegion>
      <CursorPagination
        next={resource.data.next}
        label="Seller requests pages"
        nextLabel="More requests"
      />
    </>
  );
}

function rows(now: Figures, next: Figures, current?: Figures) {
  const list: [string, string, string, string, string | undefined][] = [
    [
      "Buyer pays",
      "Listing price + 5% buyer commission",
      now.buyer_total_minor,
      next.buyer_total_minor,
      current?.buyer_total_minor,
    ],
    ["Listing price", "", now.base_minor, next.base_minor, current?.base_minor],
    [
      "Seller commission",
      "10% of listing price",
      now.seller_fee_minor,
      next.seller_fee_minor,
      current?.seller_fee_minor,
    ],
    [
      "Seller payout",
      "After 10% seller commission",
      now.net_minor,
      next.net_minor,
      current?.net_minor,
    ],
  ];
  if (now.commission_minor && next.commission_minor)
    list.push([
      "PLAYORA commission",
      "10% seller + 5% buyer",
      now.commission_minor,
      next.commission_minor,
      current?.commission_minor,
    ]);
  return list;
}
function difference(now: string, next: string) {
  if (!/^[0-9]{1,12}$/.test(now) || !/^[0-9]{1,12}$/.test(next)) return "";
  const delta = BigInt(next) - BigInt(now);
  if (delta === 0n) return "No change";
  const size = money("USD", (delta < 0n ? -delta : delta).toString());
  return delta < 0n ? `−${size}` : `+${size}`;
}

export function SellerRequestReview() {
  const { id = "" } = useParams();
  const resource = useResource(
    `/admin/seller-discounts/${encodeURIComponent(id)}`,
    sellerDiscountSchema,
  );
  const [request, setRequest] = useState<SellerDiscount | null>(null);
  const [source, setSource] = useState<SellerDiscount | null>(null);
  const [message, setMessage] = useState("");
  if (resource.data && source !== resource.data) {
    setSource(resource.data);
    setRequest(resource.data);
  }
  const location = useLocation();
  const state: unknown = location.state;
  const back = `/admin/discounts?${
    typeof state === "object" &&
    state !== null &&
    "discountSearch" in state &&
    typeof state.discountSearch === "string" &&
    state.discountSearch.includes("tab=requests")
      ? new URLSearchParams(state.discountSearch).toString()
      : "tab=requests"
  }`;
  if (!request) {
    if (resource.error)
      return (
        <section className="discount-panel" role="alert">
          <h2>This request didn’t load.</h2>
          <p>{errorMessage(resource.error)}</p>
          <div className="discount-action-row">
            <Button onClick={resource.reload}>Try again</Button>
            <RecordReturn
              className="ui-button"
              data-variant="secondary"
              to={back}
            >
              Back to seller requests
            </RecordReturn>
          </div>
        </section>
      );
    return <Skeleton label="Loading seller request…" lines={5} />;
  }
  const view = requestView(request);
  const { now, if_approved: next } = request.figures;
  const current = request.figures.current;
  const showCurrent =
    !!current &&
    (current.buyer_total_minor !== now.buyer_total_minor ||
      current.net_minor !== now.net_minor);
  const open = request.view === "pending" || request.view === "on_hold";
  const saving =
    /^[0-9]{1,12}$/.test(now.buyer_total_minor) &&
    /^[0-9]{1,12}$/.test(next.buyer_total_minor)
      ? BigInt(now.buyer_total_minor) - BigInt(next.buyer_total_minor)
      : 0n;
  return (
    <section
      className="record-shell discount-record seller-review"
      aria-label={`Seller discount request ${request.title ?? ""}`}
    >
      <header className="record-heading discount-record-heading">
        <RecordReturn className="context-back" to={back}>
          ← Seller requests
        </RecordReturn>
        <p className="eyebrow">Seller discount request</p>
        <OwnedPageTitle className="discount-record-title">
          {request.title || "Seller account"}
        </OwnedPageTitle>
        <div className="discount-badges">
          <StatusBadge tone={view.tone}>{view.label}</StatusBadge>
          <span>
            {[
              request.game,
              `Sent ${dateTime(request.created_at)}`,
              open &&
              request.expires_at &&
              request.view !== "on_hold" &&
              request.reservation_state !== "reserved"
                ? `Expires ${dateTime(request.expires_at)}`
                : "",
            ]
              .filter(Boolean)
              .join(" · ")}
          </span>
        </div>
        <Link
          className="ui-button"
          data-variant="secondary"
          to={`/admin/accounts/${encodeURIComponent(request.listing_id)}?section=details`}
        >
          Open listing
        </Link>
      </header>
      <div className="seller-review-grid">
        <section className="discount-panel" aria-labelledby="seller-changes">
          <h2 id="seller-changes">Price change</h2>
          <p>
            The seller asked for{" "}
            <strong className="discount-percent">{request.percent}% off</strong>{" "}
            their original price,{" "}
            {request.ends_at
              ? `until ${shortDate(request.ends_at)}`
              : "until it sells"}
            .
          </p>
          <TableRegion
            label="Original agreement and proposed amounts"
            className="discount-table-region"
          >
            <table
              className="discount-table seller-figures"
              data-current={showCurrent || undefined}
            >
              <thead>
                <tr>
                  <th scope="col">Amount</th>
                  <th scope="col">Original agreement</th>
                  {showCurrent && <th scope="col">Current</th>}
                  <th scope="col">If approved</th>
                  {!showCurrent && (
                    <th scope="col" className="seller-change">
                      Change from original
                    </th>
                  )}
                </tr>
              </thead>
              <tbody>
                {rows(now, next, current).map(
                  ([label, detail, before, after, live]) => (
                    <tr key={label}>
                      <th scope="row">
                        {label}
                        {detail && <small>{detail}</small>}
                      </th>
                      <td data-label="Original agreement">
                        <span className="account-money">{usd(before)}</span>
                      </td>
                      {showCurrent && (
                        <td data-label="Current">
                          <span className="account-money">
                            {live ? usd(live) : "—"}
                          </span>
                        </td>
                      )}
                      <td data-label="If approved">
                        <strong className="account-money">{usd(after)}</strong>
                      </td>
                      {!showCurrent && (
                        <td
                          data-label="Change from original"
                          className="seller-change"
                        >
                          <span className="account-money">
                            {difference(before, after)}
                          </span>
                        </td>
                      )}
                    </tr>
                  ),
                )}
                <tr>
                  <th scope="row">
                    Payout amount
                    <small>
                      {request.figures.asset_label ??
                        request.figures.currency.toUpperCase()}{" "}
                      · agreement rate
                    </small>
                  </th>
                  <td data-label="Original agreement">
                    <span
                      className={
                        isAmount(now.net_amount) ? "account-money" : undefined
                      }
                    >
                      {now.net_amount}
                    </span>
                  </td>
                  {showCurrent && (
                    <td data-label="Current">
                      <span
                        className={
                          isAmount(current.net_amount)
                            ? "account-money"
                            : undefined
                        }
                      >
                        {current.net_amount}
                      </span>
                    </td>
                  )}
                  <td data-label="If approved">
                    <strong
                      className={
                        isAmount(next.net_amount) ? "account-money" : undefined
                      }
                    >
                      {next.net_amount}
                    </strong>
                  </td>
                  {!showCurrent && <td className="seller-change" />}
                </tr>
              </tbody>
            </table>
          </TableRegion>
          <p className="discount-hint">
            Seller agreed to these figures on {dateTime(request.consented_at)}.
            The original agreement remains on record.
          </p>
          <Disclosure className="discount-disclosure" summary="Seller consent">
            <div className="discount-disclosure-body">
              <p>{request.figures.consent_text}</p>
              <p className="discount-hint">
                Accepted {dateTime(request.consented_at)}. Payout asset:{" "}
                {request.figures.asset_label ??
                  request.figures.currency.toUpperCase()}
                {separator}network {networkLabel(request.figures.network)}.
              </p>
            </div>
          </Disclosure>
        </section>
        <aside className="discount-panel" aria-labelledby="seller-customers">
          <h2 id="seller-customers">Buyer preview</h2>
          <div className="seller-customer-card">
            <strong>{request.title || "Seller account"}</strong>
            <span className="discount-hint">Total price</span>
            <DiscountedPrice
              size="card"
              tone="champagne"
              price={{
                currency: "USD",
                amount_minor: next.buyer_total_minor,
                ...(saving > 0n
                  ? {
                      original_minor: now.buyer_total_minor,
                      discount: {
                        percent_off: request.figures.percent_off,
                        amount_off_minor: saving.toString(),
                        token: "",
                      },
                    }
                  : {}),
              }}
            />
            <span className="discount-hint">Includes 5% buyer commission</span>
          </div>
          <dl className="seller-facts">
            <div>
              <dt>Listing status</dt>
              <dd>
                {request.reservation_state === "reserved"
                  ? "Reserved by a buyer"
                  : request.reservation_state === "sold"
                    ? "Sold"
                    : "Published · not reserved"}
              </dd>
            </div>
          </dl>
        </aside>
      </div>
      {open ? (
        <Decision
          request={request}
          decided={(next, text) => {
            setRequest(next);
            setMessage(text);
          }}
          reload={resource.reload}
        />
      ) : (
        <section className="discount-panel" aria-labelledby="seller-closed">
          <h2 id="seller-closed">Decision</h2>
          <p>
            {request.view === "rejected"
              ? `Not approved${request.decided_at ? ` on ${dateTime(request.decided_at)}` : ""}.`
              : request.view === "approved" || request.view === "live"
                ? `Approved${request.decided_at ? ` on ${dateTime(request.decided_at)}` : ""}. The seller payout follows the discounted sale when it settles.`
                : "This request is closed. No action is needed."}
          </p>
          {request.decision_note && (
            <p>Reason for the seller: “{request.decision_note}”</p>
          )}
        </section>
      )}
      <p
        role="status"
        className="discount-message"
        data-empty={!message || undefined}
      >
        {message}
      </p>
    </section>
  );
}

function Decision({
  request,
  decided,
  reload,
}: {
  request: SellerDiscount;
  decided: (request: SellerDiscount, message: string) => void;
  reload: () => void;
}) {
  const [rejecting, setRejecting] = useState(false);
  const [note, setNote] = useState("");
  const [noteError, setNoteError] = useState("");
  const [busy, setBusy] = useState<"" | "approve" | "reject">("");
  const [error, setError] = useState<unknown>(null);
  const lock = useRef(false);
  const field = useRef<HTMLTextAreaElement>(null);
  const reserved =
    request.view === "on_hold" || request.reservation_state === "reserved";
  useEffect(() => {
    if (rejecting) field.current?.focus();
  }, [rejecting]);
  async function decide(action: "approve" | "reject") {
    if (lock.current) return;
    const trimmed = note.trim();
    if (action === "reject" && (trimmed.length < 10 || trimmed.length > 300)) {
      setNoteError(
        trimmed.length > 300
          ? "Use 300 characters or fewer."
          : "Add a reason for the seller.",
      );
      field.current?.focus();
      return;
    }
    lock.current = true;
    setBusy(action);
    setError(null);
    try {
      const next = await decideSellerDiscount(request.id, action, {
        version: request.version,
        note: action === "reject" ? trimmed : "",
      });
      invalidateRequestCount();
      decided(
        next,
        action === "approve"
          ? "Discount approved. The listing price is updated."
          : "Request rejected. The seller sees your reason.",
      );
    } catch (cause) {
      setError(cause);
    } finally {
      lock.current = false;
      setBusy("");
    }
  }
  return (
    <section className="discount-panel" aria-labelledby="seller-decision">
      <h2 id="seller-decision">Decision</h2>
      <PhoneEditNote />
      <div className="discount-action-row" data-edit-entry>
        <Button
          disabled={reserved || !!busy}
          busy={busy === "approve"}
          busyLabel="Approving…"
          aria-describedby={reserved ? "seller-reserved" : undefined}
          onClick={() => {
            void decide("approve");
          }}
        >
          Approve discount
        </Button>
        <Button
          variant="secondary"
          aria-expanded={rejecting}
          disabled={!!busy}
          onClick={() => {
            setRejecting((value) => !value);
          }}
        >
          Reject
        </Button>
      </div>
      {reserved && (
        <p
          id="seller-reserved"
          className="discount-callout"
          data-tone="warning"
        >
          A buyer has reserved this account. Approval is available when the
          reservation ends; its review time is paused.
        </p>
      )}
      {rejecting && (
        <div className="seller-reject" data-edit-entry>
          <div className="ui-field">
            <label htmlFor="seller-reason">Reason for the seller</label>
            <textarea
              ref={field}
              id="seller-reason"
              value={note}
              maxLength={300}
              rows={4}
              aria-invalid={noteError ? true : undefined}
              aria-describedby={`seller-reason-help${noteError ? " seller-reason-error" : ""}`}
              onChange={(event) => {
                setNote(event.target.value);
                setNoteError("");
              }}
            />
            {noteError && (
              <p className="field-error" id="seller-reason-error">
                {noteError}
              </p>
            )}
            <p className="ui-field-help" id="seller-reason-help">
              Shown to the seller. 10–300 characters.
            </p>
          </div>
          <Button
            variant="destructive"
            busy={busy === "reject"}
            busyLabel="Rejecting…"
            disabled={!!busy && busy !== "reject"}
            onClick={() => {
              void decide("reject");
            }}
          >
            Reject request
          </Button>
        </div>
      )}
      <p className="discount-hint">
        Approval updates the listing price. If it sells at this price, the
        seller’s payout uses the approved figures.
      </p>
      {!!error && (
        <div role="alert" className="discount-inline-error">
          <p>
            {isConflict(error)
              ? "This request changed since you opened it. It may have been reserved, sold or withdrawn."
              : errorMessage(error)}
          </p>
          {isConflict(error) && (
            <Button variant="secondary" onClick={reload}>
              Reload request
            </Button>
          )}
        </div>
      )}
    </section>
  );
}
