import { useState, useRef } from "react";
import { Link, useParams, useSearchParams } from "../portal-router";
import { useResource } from "../orders/resource";
import { Action, Check, ErrorNotice, Select, Text } from "../catalog/controls";
import MoneyInput from "../catalog/money-input";
import { post } from "../identity/api";
import { usd, refreshWallet } from "../wallet/model";
import {
  earningsPageSchema,
  earningsSchema,
  declinedLine,
  earningsStatus,
  releaseBlockLabel,
  type Earnings,
} from "./model";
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
  const [person, setPerson] = useState(params.get("user_id") ?? "");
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
  const changePage = (after: string) => {
    setParams({ ...Object.fromEntries(params), after });
  };
  return (
    <section className="catalog-section wallet-admin">
      <h2>{admin ? "Booster earnings" : "Your earnings"}</h2>
      <p>
        Each agreement records the net USD for{" "}
        {admin ? "the booster’s" : "your"} share of the work. Approved
        completion and wallet release are separate steps.
      </p>
      {!admin && <Link to="/booster/wallet">Open earnings wallet</Link>}
      {admin && !order && (
        <form
          className="orders-filters"
          onSubmit={(event) => {
            event.preventDefault();
            setParams({
              ...Object.fromEntries(params),
              view: "booster-earnings",
              user_id: person,
              after: "",
            });
          }}
        >
          <Select
            label="Earnings status"
            value={params.get("state") ?? ""}
            change={(state) => {
              setParams({
                ...Object.fromEntries(params),
                view: "booster-earnings",
                state,
                after: "",
              });
            }}
            options={[
              ["", "All agreements"],
              ["proposed", "Awaiting acceptance"],
              ["unreleased", "Agreed, not yet released"],
              ["released", "Released / closed"],
            ]}
          />
          <Text label="Booster ID" value={person} change={setPerson} />
          <button className="button" type="submit">
            Filter booster
          </button>
        </form>
      )}
      <Action
        variant="secondary"
        disabled={resource.loading}
        onClick={resource.reload}
      >
        Refresh earnings
      </Action>
      <ErrorNotice error={resource.error} />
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
                <Link to="/admin/finance?view=booster-earnings">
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
                      <dd>{usd(resource.data.totals.agreed_minor)}</dd>
                    </div>
                    <div>
                      <dt>Released to wallets</dt>
                      <dd>{usd(resource.data.totals.released_minor)}</dd>
                    </div>
                    <div>
                      <dt>Agreed, not yet released</dt>
                      <dd>{usd(resource.data.totals.pending_minor)}</dd>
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
            <p>
              No pay agreements in this view. Work assigned before earnings
              agreements were introduced does not create an inferred balance.
            </p>
          )}
          {resource.data.earnings.map((item) => (
            <article className="wallet-record" key={item.id}>
              <h3>
                <Link to={prefix(admin) + "/" + item.id}>
                  {item.game} · {item.service}
                </Link>
              </h3>
              <strong>
                {usd(
                  item.released?.net_minor ??
                    item.accepted_agreement?.net_minor ??
                    item.agreement.net_minor,
                )}{" "}
                {item.released ||
                item.accepted_agreement ||
                item.agreement.state === "accepted"
                  ? "agreed net"
                  : "proposed net"}
              </strong>
              {item.accepted_agreement &&
                item.agreement.state === "proposed" && (
                  <p>Proposed revision: {usd(item.agreement.net_minor)} net</p>
                )}
              <p>{earningsStatus(item)}</p>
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
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [notice, setNotice] = useState("");
  const [requestKey, setRequestKey] = useState(() => crypto.randomUUID());
  const lock = useRef(false);
  const [version] = useState(item.version);
  const stale = version !== item.version;
  function select(value: string) {
    setMode(value);
    setConfirmed(false);
    setError(null);
    setNotice("");
  }
  async function submit() {
    if (lock.current || !confirmed || stale) return;
    if (mode !== "accept" && reason.trim().length < 10) {
      setNotice("Give a reason of at least 10 characters.");
      return;
    }
    if (
      ["settlement", "verify-work"].includes(mode) &&
      evidence.trim().length < 10
    ) {
      setNotice("Record the evidence reviewed before confirming.");
      return;
    }
    if (
      mode === "proposals" &&
      (!/^\d+$/.test(net) || terms.trim().length < 10)
    ) {
      setNotice("Enter the net USD amount and clear agreement terms.");
      return;
    }
    if (evidence.length > 2000) {
      setNotice("Keep internal evidence within 2,000 characters.");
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
      setConfirmed(false);
      setReason("");
      setEvidence("");
      setRequestKey(crypto.randomUUID());
      setNotice("Decision recorded. The agreement is refreshing.");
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
  return (
    <section className="wallet-admin" aria-label="Agreement actions">
      <ErrorNotice error={error} />
      {notice && <p role="status">{notice}</p>}
      {stale && (
        <p role="alert">
          This agreement changed. Close this review and refresh before making a
          decision.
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
                Review and accept
              </Action>
              <Action
                onClick={() => {
                  select("decline");
                }}
                variant="secondary"
              >
                Decline agreement
              </Action>
            </>
          )}
          {admin && (
            <>
              <Action
                onClick={() => {
                  select("proposals");
                }}
              >
                Propose revised net and terms
              </Action>
              {item.settlement_required && (
                <Action
                  onClick={() => {
                    select("settlement");
                  }}
                >
                  Review settlement and preserve net
                </Action>
              )}
              {(!item.current ||
                ["cancelled", "rejected", "expired", "completed"].includes(
                  item.order_state,
                )) &&
                !item.work_approved &&
                item.agreement.state === "accepted" && (
                  <Action
                    onClick={() => {
                      select("verify-work");
                    }}
                  >
                    Verify completed share
                  </Action>
                )}
              <Action
                disabled={!item.release_eligible}
                onClick={() => {
                  select("release");
                }}
              >
                Review wallet release
              </Action>
              {item.agreement.state === "proposed" &&
                !item.agreement.replaces_id && (
                  <Action
                    onClick={() => {
                      select("cancel");
                    }}
                  >
                    Withdraw unaccepted offer
                  </Action>
                )}
            </>
          )}
        </div>
      ) : (
        <fieldset disabled={busy || stale}>
          <legend>
            {new Map([
              ["accept", "Accept this net-pay agreement"],
              ["decline", "Decline this proposal"],
              ["proposals", "Propose a new agreement"],
              ["settlement", "Preserve agreed net after review"],
              ["verify-work", "Verify this work share"],
              ["release", "Release agreed earnings"],
              ["cancel", "Withdraw the unaccepted offer"],
            ]).get(mode)}
          </legend>
          <p>
            {item.game} · {item.service} ·{" "}
            {admin ? item.booster_name || item.booster_id : "Your agreed net"}
          </p>
          <strong>
            {usd(
              mode === "proposals" && /^\d+$/.test(net)
                ? net
                : item.agreement.net_minor,
            )}{" "}
            net USD
          </strong>
          {mode === "proposals" && (
            <>
              <MoneyInput
                name="net_minor"
                label="Proposed net amount"
                currency="USD"
                precision={2}
                value={net}
                change={(value) => {
                  setNet(value);
                  setConfirmed(false);
                }}
              />
              <Text
                label="Terms shown to the booster"
                multiline
                value={terms}
                change={(value) => {
                  setTerms(value);
                  setConfirmed(false);
                }}
                maxLength={4000}
              />
              <p>
                The booster must accept this new revision. It does not overwrite
                an accepted agreement or issue funds.
              </p>
            </>
          )}
          {mode === "accept" && (
            <p className="payment-policy">{item.agreement.terms}</p>
          )}
          {mode !== "accept" && (
            <Text
              label={
                admin
                  ? mode === "proposals"
                    ? "Reason shown to the booster"
                    : "Internal decision reason"
                  : "Reason shared with staff"
              }
              multiline
              value={reason}
              change={(value) => {
                setReason(value);
                setConfirmed(false);
              }}
              maxLength={2000}
            />
          )}
          {["settlement", "verify-work", "proposals"].includes(mode) && (
            <Text
              label="Internal evidence and references (not shared with the booster)"
              multiline
              value={evidence}
              change={(value) => {
                setEvidence(value);
                setConfirmed(false);
              }}
              maxLength={2000}
              help="Up to 2,000 characters. Evidence stays visible to staff only."
            />
          )}
          {mode === "release" && (
            <p>
              This deliberately credits the accepted net once to the booster’s
              separate earnings wallet. Customer refunds do not trigger an
              automatic clawback.
            </p>
          )}
          <Check
            name="confirm_earnings"
            value={confirmed}
            change={setConfirmed}
            label={
              mode === "release"
                ? "I reviewed this beneficiary, accepted amount and release eligibility"
                : "I have reviewed this amount, agreement and decision"
            }
          />
          <div className="catalog-actions">
            <Action
              variant="secondary"
              onClick={() => {
                setMode("");
              }}
            >
              Back
            </Action>
            <Action
              disabled={!confirmed || stale || busy}
              onClick={() => void submit()}
            >
              {busy
                ? "Recording…"
                : mode === "release"
                  ? "Confirm wallet release"
                  : "Confirm decision"}
            </Action>
          </div>
        </fieldset>
      )}
    </section>
  );
}

export function EarningsDetail({ admin = false }: { admin?: boolean }) {
  const id = useParams().id ?? "";
  const resource = useResource(prefix(admin) + "/" + id, earningsSchema);
  const item = resource.data;
  return (
    <section className="catalog-section wallet-admin earnings-detail">
      <div className="earnings-utilities">
        <Link
          to={
            admin ? "/admin/finance?view=booster-earnings" : "/booster/earnings"
          }
        >
          ← Earnings
        </Link>
        <Action
          variant="secondary"
          disabled={resource.loading}
          onClick={resource.reload}
        >
          Refresh agreement
        </Action>
      </div>
      <ErrorNotice error={resource.error} />
      {resource.loading && <p role="status">Loading pay agreement…</p>}
      {item && !resource.error && (
        <>
          <h2>
            {item.game} · {item.service}
          </h2>
          <p className="wallet-figure">
            {usd(
              item.released?.net_minor ??
                item.accepted_agreement?.net_minor ??
                item.agreement.net_minor,
            )}{" "}
            {item.released ||
            item.accepted_agreement ||
            item.agreement.state === "accepted"
              ? "agreed net"
              : "proposed net"}
          </p>
          <p>
            {earningsStatus(item)} · Revision {item.agreement.revision}
          </p>
          <dl className="earnings-status-facts">
            <div>
              <dt>Work approval</dt>
              <dd>
                {item.work_approved === undefined
                  ? "Check source work"
                  : item.work_approved
                    ? "Approved"
                    : "Not yet approved"}
              </dd>
            </div>
            <div>
              <dt>Earnings release</dt>
              <dd>
                {item.released
                  ? item.released.net_minor === "0"
                    ? "Agreement closed"
                    : "Released to wallet"
                  : item.accepted_agreement ||
                      item.agreement.state === "accepted"
                    ? "Pending staff release"
                    : "Not released"}
              </dd>
            </div>
          </dl>
          {!item.released && (
            <p className="quiet">
              Agreed pay becomes available in the wallet only after staff
              release it.
            </p>
          )}
          {!item.current && (
            <p>
              This is {admin ? "the booster’s" : "your"} recorded share from a
              previous assignment. It does not restore access to the work or
              customer account.
            </p>
          )}
          {(admin || item.current) && (
            <Link
              to={(admin ? "/admin" : "/booster") + "/orders/" + item.order_id}
            >
              Open source work
            </Link>
          )}
          {admin && (
            <p>
              Beneficiary: {item.booster_name || item.booster_id} ·{" "}
              <Link to={`/admin/finance/wallets/${item.booster_id ?? ""}`}>
                Wallet and withdrawals
              </Link>
              {" · "}
              <Link
                to={`/admin/finance?view=booster-earnings&order_id=${item.order_id}`}
              >
                All booster shares for this order
              </Link>
            </p>
          )}
          {item.accepted_agreement && (
            <details
              className="earnings-disclosure"
              open={item.agreement.state === "proposed"}
            >
              <summary>
                Accepted work &amp; pay terms ·{" "}
                {usd(item.accepted_agreement.net_minor)} net
              </summary>
              <h3>
                {admin
                  ? "Accepted booster commitment"
                  : "Your accepted commitment"}{" "}
                · {usd(item.accepted_agreement.net_minor)}
              </h3>
              <p className="payment-policy">{item.accepted_agreement.terms}</p>
              <p>
                Accepted revision {item.accepted_agreement.revision}
                {item.accepted_agreement.accepted_at && (
                  <>
                    {" "}
                    ·{" "}
                    {new Date(
                      item.accepted_agreement.accepted_at,
                    ).toLocaleString()}
                  </>
                )}
              </p>
            </details>
          )}
          {(!item.accepted_agreement ||
            item.agreement.id !== item.accepted_agreement.id) && (
            <section className="catalog-section">
              <h3>
                {item.agreement.state === "proposed"
                  ? "Proposed agreement"
                  : "Latest agreement"}{" "}
                · {usd(item.agreement.net_minor)}
              </h3>
              <p className="payment-policy">{item.agreement.terms}</p>
              {item.agreement.state === "declined" && (
                <p className="earnings-declined">{declinedLine(item, admin)}</p>
              )}
              {item.agreement.state === "proposed" && (
                <p>
                  {item.accepted_agreement
                    ? admin
                      ? "Work is paused until the booster accepts or declines this amendment. The earlier accepted net and scope remain recorded."
                      : "Work is paused while you review this amendment. Your existing accepted net and scope remain recorded. You can decline the amendment to keep the earlier accepted terms."
                    : admin
                      ? "The booster must accept before starting work. This proposal is not available wallet funds."
                      : "Review and accept before starting work. This proposal is not an available wallet balance."}
                </p>
              )}
            </section>
          )}
          {item.agreement.accepted_at && (
            <p>
              Accepted {new Date(item.agreement.accepted_at).toLocaleString()}
            </p>
          )}
          {!!item.release_blocks.length && !item.released && (
            <section>
              <h3>Before release</h3>
              <ul>
                {item.release_blocks.map((block) => (
                  <li key={block}>{releaseBlockLabel(block, admin)}</li>
                ))}
              </ul>
            </section>
          )}
          {item.released && (
            <p>
              Recorded {new Date(item.released.released_at).toLocaleString()} ·{" "}
              {item.released.reason}
            </p>
          )}
          <AgreementActions
            key={item.id + ":" + String(item.version)}
            item={item}
            admin={admin}
            reload={resource.reload}
          />
          <details className="earnings-disclosure">
            <summary>Agreement history and reference</summary>
            <p>Agreement reference {item.id}</p>
            <AgreementHistory
              key={item.id + ":" + String(item.version)}
              endpoint={prefix(admin) + "/" + item.id}
              agreements={item.agreements}
              next={item.agreements_next}
            />
            {item.history.map((event) => (
              <article className="wallet-record" key={event.id}>
                <strong>{event.action.replaceAll("_", " ")}</strong>
                <p>{event.detail}</p>
                <time dateTime={event.created_at}>
                  {new Date(event.created_at).toLocaleString()}
                </time>
              </article>
            ))}
          </details>
        </>
      )}
    </section>
  );
}
