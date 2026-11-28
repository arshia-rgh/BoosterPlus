import { separator } from "../ui/separators";
import { RecordReturn } from "../ui/record-return";
import { useListRetry } from "../ui/list-retry";
import { RegionError } from "../ui/feedback";
import { StaffRefresh } from "../ui/list-rows";
import { useRefreshOnReturn } from "../ui/refresh-on-return";
import { routeLine, serviceTitle } from "../fulfillment/work-presentation";
import { ListFilters } from "../ui/list-filters";
import { formatDate, useTimeZone } from "../ui/format";
import { financeViewPath } from "../payments/finance-views";
import { LocalTime } from "../ui/local-time";
import { Disclosure } from "../ui/primitives/disclosure";
import { PhoneEditNote } from "../admin/editor-lock";
import { useState, useRef } from "react";
import { Link, useParams, useSearchParams } from "../portal-router";
import { useResource } from "../orders/resource";
import { Action, ErrorNotice, Text } from "../catalog/controls";
import MoneyInput from "../catalog/money-input";
import { post } from "../identity/api";
import { usd, refreshWallet } from "../wallet/model";
import {
  earningsPageSchema,
  earningsSchema,
  declinedLine,
  earningsStatus,
  historyLabel,
  releaseBlockLabel,
  type Earnings,
} from "./model";
import {
  FinalPayOutcome,
  FinalPayPanel,
  agreedPay,
  alias,
  finalPayCause,
} from "./final-pay";
import { FormDialog } from "../support/forms/dialog";
import { ConsentCheckbox } from "../ui/consent-checkbox";
import { ActionFields, rejectInvalidFields } from "../ui/action-fields";
import "../orders/order-workspace.css";
import AgreementHistory from "./history";
import "./earnings.css";

const prefix = (admin: boolean) =>
  admin ? "/admin/finance/booster-earnings" : "/booster/earnings";
export function EarningsList({ admin = false }: { admin?: boolean }) {
  const [params] = useSearchParams();
  return <EarningsListView admin={admin} key={params.toString()} />;
}
function EarningsListView({ admin }: { admin: boolean }) {
  const [params, setParams] = useSearchParams();
  const order = admin ? (params.get("order_id") ?? "") : "";
  const query = new URLSearchParams({
    after: params.get("after") ?? "",
    ...(admin
      ? order
        ? { order_id: order }
        : {
            state: params.get("state") ?? "",
            user_id: params.get("user_id") ?? "",
          }
      : {}),
  });
  const resource = useResource(
    prefix(admin) + "?" + query.toString(),
    earningsPageSchema,
  );
  const { region, retry } = useListRetry(query.toString(), resource);
  useRefreshOnReturn(resource.reload);
  const changePage = (after: string) => {
    setParams({ ...Object.fromEntries(params), after });
  };
  return (
    <section className="catalog-section wallet-admin" ref={region}>
      {/* The booster page h1 is already "Your earnings"; the section names
          what it lists instead of repeating it (07 review R13). */}
      <h2>{admin ? "Booster earnings" : "Pay agreements"}</h2>
      {admin ? (
        <p>
          Each agreement records the net USD for the booster’s share of the
          work. Approved completion and wallet release are separate steps.
        </p>
      ) : (
        <>
          {/* R-096: one line here; the rules sit in "How pay works". */}
          <p>The net pay you agreed for each piece of work.</p>
          <Disclosure className="earnings-pay-rules" summary="How pay works">
            <p>
              Each assignment has a pay you agreed to, in net USD. When the work
              is accepted, staff approve a separate release, and only then does
              that pay reach your wallet.
            </p>
            <p>
              If an order is cancelled, refunded or reassigned, staff set your
              final pay, up to the amount you agreed, and tell you the amount
              and why.
            </p>
          </Disclosure>
        </>
      )}
      {!admin && (
        <Link className="standalone-link" to="/booster/wallet">
          Open earnings wallet
        </Link>
      )}
      {admin && !order && (
        // ListFilters (§6.9): booster ID search and status filter.
        <ListFilters
          title="Filter booster earnings"
          values={Object.fromEntries(
            (["user_id", "state"] as const).flatMap((key) => {
              const value = params.get(key);
              return value ? [[key, value]] : [];
            }),
          )}
          search={{ key: "user_id", label: "Booster ID" }}
          fields={[
            {
              key: "state",
              label: "Earnings status",
              options: [
                ["", "All agreements"],
                ["proposed", "Awaiting acceptance"],
                ["unreleased", "Agreed, not yet released"],
                ["released", "Released / closed"],
              ],
            },
          ]}
          apply={(next) => {
            const kept = new URLSearchParams(params);
            for (const key of ["user_id", "state", "after"]) kept.delete(key);
            setParams({ ...Object.fromEntries(kept), ...next });
          }}
        />
      )}
      {/* R-013: the admin earnings list is a finance queue and keeps the
          staff refresh; the booster's own page re-reads on return. */}
      {admin && (
        <div className="admin-list-actions">
          <StaffRefresh
            loading={resource.loading}
            requestedAt={resource.requestedAt}
            reload={resource.reload}
          />
        </div>
      )}
      {admin ? (
        <ErrorNotice error={resource.error} />
      ) : (
        !!resource.error && (
          <RegionError
            error={resource.error}
            message="Your earnings couldn’t load."
            retry={retry}
            busy={resource.loading}
          />
        )
      )}
      {resource.loading && <p role="status">Loading earnings…</p>}
      {resource.data && !resource.error && (
        <>
          {admin && order && (
            <section
              className="catalog-section"
              aria-label="Whole-order booster pay"
            >
              <h3>All booster shares for this order</h3>
              <p>
                <Link to={`/admin/orders/${order}`}>Open source order</Link> ·{" "}
                <Link to={financeViewPath("booster-earnings")}>
                  View all earnings
                </Link>
              </p>
              {resource.data.totals ? (
                <>
                  <p>
                    {resource.data.totals.assignments} assignment shares ·
                    Totals cover the whole order, including shares on other
                    pages. Unaccepted proposals are excluded.
                  </p>
                  <dl className="wallet-facts">
                    <div>
                      <dt>Accepted net across all shares</dt>
                      <dd>
                        <span className="money">
                          {usd(resource.data.totals.agreed_minor)}
                        </span>
                      </dd>
                    </div>
                    <div>
                      <dt>Released to wallets</dt>
                      <dd>
                        <span className="money">
                          {usd(resource.data.totals.released_minor)}
                        </span>
                      </dd>
                    </div>
                    <div>
                      <dt>Agreed, not yet released</dt>
                      <dd>
                        <span className="money">
                          {usd(resource.data.totals.pending_minor)}
                        </span>
                      </dd>
                    </div>
                  </dl>
                </>
              ) : (
                <p role="status">
                  Order totals are unavailable. Refresh the earnings review.
                </p>
              )}
            </section>
          )}
          {!resource.data.earnings.length && (
            <p data-list-result tabIndex={-1}>
              No pay agreements in this view. Work assigned before earnings
              agreements were introduced does not create an inferred balance.
            </p>
          )}
          {resource.data.earnings.map((item) => (
            <article className="wallet-record" key={item.id}>
              <h3>
                <Link
                  data-list-result
                  to={prefix(admin) + "/" + item.id}
                  state={
                    admin ? { earningsSearch: params.toString() } : undefined
                  }
                >
                  {serviceTitle(item)}
                  {separator}
                  {item.game}
                </Link>
              </h3>
              {item.rank_route && (
                <p className="earnings-route">{routeLine(item.rank_route)}</p>
              )}
              <strong>
                <span className="money">
                  {usd(
                    item.released?.net_minor ??
                      item.accepted_agreement?.net_minor ??
                      item.agreement.net_minor,
                  )}
                </span>{" "}
                {item.released ||
                item.accepted_agreement ||
                item.agreement.state === "accepted"
                  ? "agreed net"
                  : "proposed net"}
              </strong>
              {item.accepted_agreement &&
                item.agreement.state === "proposed" && (
                  <p>
                    Proposed revision:{" "}
                    <span className="money">
                      {usd(item.agreement.net_minor)}
                    </span>{" "}
                    net
                  </p>
                )}
              {item.final ? (
                // AA2 (D1): the final amount takes the money style.
                <p>
                  Final pay{separator}
                  <span className="money">{usd(item.agreement.net_minor)}</span>
                </p>
              ) : (
                <p>{earningsStatus(item)}</p>
              )}
              {admin && (
                <p>
                  {item.booster_name || "Booster"} ·{" "}
                  <Link to={`/admin/finance/wallets/${item.booster_id ?? ""}`}>
                    Wallet
                  </Link>
                </p>
              )}
              <small>
                Agreement {item.id.slice(0, 8)} ·{" "}
                {item.current
                  ? "Current assignment"
                  : "Previous assignment share"}
              </small>
            </article>
          ))}
          <nav className="catalog-actions" aria-label="Earnings pages">
            {query.get("after") && (
              <Action
                onClick={() => {
                  changePage("");
                }}
              >
                First agreements
              </Action>
            )}
            {resource.data.next && (
              <Action
                onClick={() => {
                  changePage(resource.data?.next ?? "");
                }}
              >
                More agreements
              </Action>
            )}
          </nav>
        </>
      )}
    </section>
  );
}

const activeOrder = new Set(["queued", "in_progress", "on_hold"]);
const orderStateLabel = (state: string) =>
  new Map([
    ["queued", "Waiting to start"],
    ["in_progress", "In progress"],
    ["on_hold", "On hold"],
    ["completed", "Completed"],
    ["cancelled", "Cancelled"],
    ["rejected", "Rejected"],
    ["expired", "Expired"],
  ]).get(state) ?? "Updated";

/** One chip and one line: whose turn it is and why. */
export function payStatus(item: Earnings, admin: boolean, timeZone = "UTC") {
  const name = alias(item);
  const amount = usd(item.agreement.net_minor);
  // In the viewer's zone (from useTimeZone, §2.4).
  const day = (value: string) => formatDate(value, { style: "date", timeZone });
  if (item.released)
    return item.released.net_minor === "0"
      ? {
          chip: "Done",
          line: `Closed with no pay on ${day(item.released.released_at)}.`,
        }
      : {
          chip: "Done",
          line: admin
            ? `${name} was paid ${usd(item.released.net_minor)} on ${day(item.released.released_at)}.`
            : `Paid ${usd(item.released.net_minor)} on ${day(item.released.released_at)}.`,
        };
  if (item.final)
    return {
      chip: "Waiting",
      line: `Final pay is set to ${amount}. It's paid once the customer's refund finishes.`,
    };
  const cause = finalPayCause(item);
  if (cause && item.release_blocks.includes("service_review_open"))
    return {
      chip: "Waiting",
      line: "An open case on this order must close first.",
    };
  if (cause)
    return admin
      ? {
          chip: "Your turn",
          line:
            cause === "refunded"
              ? `The customer was refunded. Decide what ${name} gets for the work done.`
              : cause === "replaced"
                ? `${name} was replaced. Decide what ${name} gets for the work done.`
                : `This order was cancelled. Decide what ${name} gets for the work done.`,
        }
      : {
          chip: "Waiting",
          line: "Staff are deciding your final pay for this order.",
        };
  if (item.agreement.state === "proposed") {
    const kept = item.accepted_agreement
      ? usd(item.accepted_agreement.net_minor)
      : "";
    return admin
      ? {
          chip: "Booster's turn",
          line: kept
            ? `Waiting for ${name} to accept ${amount}. Until then the agreed ${kept} stays.`
            : `Waiting for ${name} to accept ${amount}.`,
        }
      : {
          chip: "Your turn",
          line: kept
            ? `Accept ${amount}, or decline to keep ${kept}.`
            : `Accept or decline ${amount}.`,
        };
  }
  if (item.agreement.state === "declined")
    return admin
      ? { chip: "Your turn", line: declinedLine(item, true) }
      : { chip: "Waiting", line: declinedLine(item, false) };
  if (item.release_eligible)
    return admin
      ? { chip: "Your turn", line: `Work approved. Pay ${name} ${amount}.` }
      : {
          chip: "Waiting",
          line: "Work approved. Waiting for staff to pay you.",
        };
  return {
    chip: "Waiting",
    line: releaseBlockLabel(item.release_blocks[0] ?? "", admin),
  };
}

function ReleaseDialog({
  item,
  reload,
  close,
}: {
  item: Earnings;
  reload: () => void;
  close: () => void;
}) {
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const lock = useRef(false);
  const name = alias(item);
  async function pay() {
    if (lock.current) return;
    try {
      rejectInvalidFields(
        note.trim().length < 10
          ? [{ path: "reason", message: "Write at least 10 characters." }]
          : [],
      );
    } catch (cause) {
      setError(cause);
      return;
    }
    lock.current = true;
    setBusy(true);
    setError(null);
    try {
      await post(
        prefix(true) + "/" + item.id + "/release",
        {
          version: item.version,
          agreement_id: item.agreement.id,
          refunds_digest: item.refunds_digest ?? "",
          reason: note,
          evidence: "",
        },
        earningsSchema,
      );
      refreshWallet();
      close();
      reload();
    } catch (cause) {
      setError(cause);
      reload();
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <FormDialog
      money
      title={`Pay ${name} ${usd(item.agreement.net_minor)}?`}
      close={() => {
        if (!busy) close();
      }}
    >
      <ActionFields error={error} busy={busy}>
        <p>This can't be undone. The money goes to {name}'s wallet.</p>
        <Text
          name="reason"
          label="Staff note"
          multiline
          value={note}
          change={setNote}
          help="Only staff see this. At least 10 characters."
          maxLength={2000}
        />
        <ErrorNotice error={error} />
        <div className="catalog-actions">
          <Action disabled={busy} onClick={() => void pay()}>
            {busy ? "Paying…" : "Pay now"}
          </Action>
          <Action variant="secondary" disabled={busy} onClick={close}>
            Back
          </Action>
        </div>
      </ActionFields>
    </FormDialog>
  );
}

function AgreementActions({
  item,
  admin,
  reload,
}: {
  item: Earnings;
  admin: boolean;
  reload: () => void;
}) {
  const [mode, setMode] = useState("");
  const [reason, setReason] = useState("");
  const [evidence, setEvidence] = useState("");
  const [terms, setTerms] = useState(item.agreement.terms);
  const [net, setNet] = useState(item.agreement.net_minor);
  const [paying, setPaying] = useState(false);
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [notice, setNotice] = useState("");
  const [requestKey, setRequestKey] = useState(() => crypto.randomUUID());
  const lock = useRef(false);
  const [version] = useState(item.version);
  const stale = version !== item.version;
  const replacesAccepted = !!item.accepted_agreement;
  function select(value: string) {
    setMode(value);
    setError(null);
    setNotice("");
  }
  async function submit() {
    if (lock.current || stale) return;
    try {
      rejectInvalidFields([
        // Accepting pay is the booster's own consent, so it stays explicit.
        ...(mode === "accept" && !agree
          ? [
              {
                path: "confirm_pay",
                message: "Tick this to accept the pay.",
              },
            ]
          : []),
        ...(mode === "proposals" && !/^\d+$/.test(net)
          ? [{ path: "net_minor", message: "Enter an amount, such as 12.50." }]
          : []),
        ...(mode === "proposals" && terms.trim().length < 10
          ? [{ path: "terms", message: "Write at least 10 characters." }]
          : []),
        ...(admin && mode !== "accept" && reason.trim().length < 10
          ? [{ path: "reason", message: "Write at least 10 characters." }]
          : []),
        ...(mode === "proposals" &&
        replacesAccepted &&
        evidence.trim().length < 10
          ? [{ path: "evidence", message: "Write at least 10 characters." }]
          : []),
      ]);
    } catch (cause) {
      setError(cause);
      return;
    }
    lock.current = true;
    setBusy(true);
    setError(null);
    setNotice("");
    try {
      await post(
        prefix(admin) + "/" + item.id + "/" + mode,
        mode === "proposals"
          ? {
              version: item.version,
              request_key: requestKey,
              net_minor: net,
              terms,
              reason,
              evidence,
            }
          : {
              version: item.version,
              agreement_id: item.agreement.id,
              refunds_digest: item.refunds_digest ?? "",
              reason,
              evidence,
            },
        earningsSchema,
      );
      setMode("");
      setReason("");
      setEvidence("");
      setRequestKey(crypto.randomUUID());
      setNotice("Saved.");
      refreshWallet();
      reload();
    } catch (cause) {
      setError(cause);
      reload();
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  if (item.released) return null;
  if (admin && item.final)
    return (
      <section className="wallet-admin" aria-label="Pay actions">
        <Action
          disabled={!item.release_eligible}
          onClick={() => {
            setPaying(true);
          }}
        >
          Pay {usd(item.agreement.net_minor)}
        </Action>
        {paying && (
          <ReleaseDialog
            item={item}
            reload={reload}
            close={() => {
              setPaying(false);
            }}
          />
        )}
      </section>
    );
  if (admin && finalPayCause(item))
    return (
      <>
        <FinalPayPanel item={item} reload={reload} />
        {!agreedPay(item) &&
          item.agreement.state === "proposed" &&
          !item.agreement.replaces_id && (
            <WithdrawOffer item={item} reload={reload} />
          )}
      </>
    );
  const name = alias(item);
  const labels = new Map([
    ["accept", "Accept this pay"],
    ["decline", "Decline this pay"],
    ["proposals", "Change pay offer"],
    ["cancel", "Withdraw the offer"],
  ]);
  return (
    <section className="wallet-admin" aria-label="Pay actions">
      {notice && <p role="status">{notice}</p>}
      {stale && (
        <p role="alert">
          This pay changed. Refresh to see the latest before deciding.
        </p>
      )}
      {!mode ? (
        <div className="catalog-actions">
          {!admin && item.agreement.state === "proposed" && (
            <>
              <Action
                onClick={() => {
                  select("accept");
                }}
              >
                Accept {usd(item.agreement.net_minor)}
              </Action>
              <Action
                onClick={() => {
                  select("decline");
                }}
                variant="secondary"
              >
                Decline
              </Action>
            </>
          )}
          {admin && item.release_eligible && (
            <Action
              onClick={() => {
                setPaying(true);
              }}
            >
              Pay {name} {usd(item.agreement.net_minor)}
            </Action>
          )}
          {admin && activeOrder.has(item.order_state) && (
            <Action
              variant="secondary"
              onClick={() => {
                select("proposals");
              }}
            >
              Change pay offer
            </Action>
          )}
          {admin &&
            item.agreement.state === "proposed" &&
            !item.agreement.replaces_id && (
              <Action
                variant="secondary"
                onClick={() => {
                  select("cancel");
                }}
              >
                Withdraw offer
              </Action>
            )}
        </div>
      ) : (
        <ActionFields error={error} busy={busy}>
          <fieldset disabled={busy || stale}>
            <legend>{labels.get(mode)}</legend>
            {mode === "proposals" && (
              <>
                <MoneyInput
                  name="net_minor"
                  label="New pay"
                  currency="USD"
                  precision={2}
                  value={net}
                  change={setNet}
                />
                <Text
                  name="terms"
                  label="Work and pay terms"
                  multiline
                  value={terms}
                  change={setTerms}
                  help="The booster sees this. At least 10 characters."
                  maxLength={4000}
                />
                <p className="quiet">
                  {name} must accept the new pay. Until then the old pay stays.
                </p>
              </>
            )}
            {mode === "accept" && (
              // The work and pay terms being accepted, in the consent box (§6.9).
              <ConsentCheckbox
                name="confirm_pay"
                checked={agree}
                onChange={setAgree}
                label={`I accept ${usd(item.agreement.net_minor)} for this work.`}
                terms={<p className="payment-policy">{item.agreement.terms}</p>}
                termsTitle="Terms for this pay"
                version={String(item.agreement.revision)}
                date={item.agreement.created_at}
                binding={JSON.stringify([
                  item.agreement.id,
                  item.agreement.revision,
                  item.agreement.net_minor,
                  item.version,
                ])}
              />
            )}
            {mode !== "accept" && (
              <Text
                name="reason"
                label={
                  admin
                    ? mode === "proposals"
                      ? "Why (the booster sees this)"
                      : "Why"
                    : "Why (optional, staff see this)"
                }
                multiline
                value={reason}
                change={setReason}
                help={admin ? "At least 10 characters." : ""}
                maxLength={2000}
              />
            )}
            {mode === "proposals" && (
              <Text
                name="evidence"
                label="Staff note"
                multiline
                value={evidence}
                change={setEvidence}
                maxLength={2000}
                help={
                  replacesAccepted
                    ? "Required when changing accepted pay. At least 10 characters. Only staff see this."
                    : "Optional. Only staff see this."
                }
              />
            )}
            <ErrorNotice error={error} />
            <div className="catalog-actions">
              <Action disabled={busy || stale} onClick={() => void submit()}>
                {busy ? "Saving…" : labels.get(mode)}
              </Action>
              <Action
                variant="secondary"
                onClick={() => {
                  setMode("");
                }}
              >
                Back
              </Action>
            </div>
          </fieldset>
        </ActionFields>
      )}
      {paying && (
        <ReleaseDialog
          item={item}
          reload={reload}
          close={() => {
            setPaying(false);
          }}
        />
      )}
    </section>
  );
}

function WithdrawOffer({
  item,
  reload,
}: {
  item: Earnings;
  reload: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  return (
    <div className="catalog-actions">
      <ErrorNotice error={error} />
      <Action
        variant="secondary"
        disabled={busy}
        onClick={() => {
          setBusy(true);
          setError(null);
          post(
            prefix(true) + "/" + item.id + "/cancel",
            {
              version: item.version,
              agreement_id: item.agreement.id,
              reason: "The order ended before the booster accepted pay.",
            },
            earningsSchema,
          )
            .then(reload)
            .catch((cause: unknown) => {
              setError(cause);
            })
            .finally(() => {
              setBusy(false);
            });
        }}
      >
        Withdraw offer
      </Action>
    </div>
  );
}

export function EarningsDetail({ admin = false }: { admin?: boolean }) {
  const id = useParams().id ?? "";
  const resource = useResource(prefix(admin) + "/" + id, earningsSchema);
  const item = resource.data;
  const timeZone = useTimeZone();
  const status = item ? payStatus(item, admin, timeZone) : null;
  const when = (value: string | null | undefined) =>
    value ? formatDate(value, { style: "date", timeZone }) : "Not yet";
  return (
    <section className="catalog-section wallet-admin earnings-detail">
      <div className="earnings-utilities">
        <RecordReturn
          to={admin ? financeViewPath("booster-earnings") : "/booster/earnings"}
        >
          {admin ? "← Booster pay" : "← Your earnings"}
        </RecordReturn>
        <button
          type="button"
          className="text-button"
          disabled={resource.loading}
          onClick={resource.reload}
        >
          Refresh
        </button>
      </div>
      <ErrorNotice error={resource.error} />
      {resource.loading && !item && <p role="status">Loading pay…</p>}
      {item && status && !resource.error && (
        <>
          <h2>
            {serviceTitle(item)}
            {separator}
            {item.game}
          </h2>
          {item.rank_route && (
            <p className="earnings-route">{routeLine(item.rank_route)}</p>
          )}
          <p className="earnings-sub">
            {admin ? (
              <>
                {item.booster_name || "Booster"} ·{" "}
                <Link to={`/admin/orders/${item.order_id}`}>
                  Order {item.order_id.slice(0, 8)}
                </Link>
              </>
            ) : (
              <>Order {item.order_id.slice(0, 8)}</>
            )}
          </p>
          {!admin && item.final ? (
            <FinalPayOutcome item={item} />
          ) : (
            <div className="earnings-status">
              <p
                className="order-turn-chip"
                data-mine={status.chip === "Your turn" || undefined}
              >
                {status.chip}
              </p>
              <p role="status">{status.line}</p>
            </div>
          )}
          {admin && !item.released && <PhoneEditNote />}
          {!item.released && (
            <div data-edit-entry={admin ? "" : undefined}>
              <AgreementActions
                key={item.id + ":" + String(item.version)}
                item={item}
                admin={admin}
                reload={resource.reload}
              />
            </div>
          )}
          <dl className="earnings-status-facts">
            <div>
              <dt>{item.final ? "Final pay" : "Agreed pay"}</dt>
              <dd>
                <span className="money">
                  {usd(agreedPay(item) || item.agreement.net_minor)}
                </span>
                {item.final && item.final_from_minor && (
                  <small>
                    {" "}
                    (agreed{" "}
                    <span className="money">{usd(item.final_from_minor)}</span>)
                  </small>
                )}
              </dd>
            </div>
            <div>
              <dt>Paid out</dt>
              <dd>
                {item.released ? (
                  <span className="money">{usd(item.released.net_minor)}</span>
                ) : (
                  "Not yet"
                )}
              </dd>
            </div>
            <div>
              <dt>Order status</dt>
              <dd>{orderStateLabel(item.order_state)}</dd>
            </div>
            <div>
              <dt>Accepted on</dt>
              <dd>
                {when(
                  item.accepted_agreement?.accepted_at ??
                    item.agreement.accepted_at,
                )}
              </dd>
            </div>
          </dl>
          {item.agreement.state === "declined" && (
            <p className="earnings-declined">{declinedLine(item, admin)}</p>
          )}
          <Disclosure
            key={`terms:${String(!admin && item.agreement.state === "proposed")}`}
            className="earnings-disclosure"
            defaultOpen={!admin && item.agreement.state === "proposed"}
            summary="Work and pay terms"
          >
            <p className="payment-policy">
              {(item.accepted_agreement ?? item.agreement).terms}
            </p>
            {item.accepted_agreement &&
              item.agreement.id !== item.accepted_agreement.id && (
                <>
                  <h3>
                    New offer ·{" "}
                    <span className="money">
                      {usd(item.agreement.net_minor)}
                    </span>
                  </h3>
                  <p className="payment-policy">{item.agreement.terms}</p>
                </>
              )}
          </Disclosure>
          {admin && (
            <p className="quiet">
              <Link to={`/admin/finance/wallets/${item.booster_id ?? ""}`}>
                {item.booster_name || "Booster"}'s wallet
              </Link>
              {" · "}
              <Link
                to={`${financeViewPath("booster-earnings")}?order_id=${item.order_id}`}
              >
                All booster pay for this order
              </Link>
            </p>
          )}
          <Disclosure className="earnings-disclosure" summary="History">
            <p className="quiet">Reference {item.id}</p>
            <AgreementHistory
              key={item.id + ":" + String(item.version)}
              endpoint={prefix(admin) + "/" + item.id}
              agreements={item.agreements}
              next={item.agreements_next}
            />
            {item.history.map((event) => (
              <article className="wallet-record" key={event.id}>
                <strong>{historyLabel(event.action, admin)}</strong>
                <p>{event.detail}</p>
                <time dateTime={event.created_at}>
                  <LocalTime value={event.created_at} />
                </time>
              </article>
            ))}
          </Disclosure>
        </>
      )}
    </section>
  );
}
