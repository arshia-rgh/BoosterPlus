import { pillText } from "../ui/list-rows";
import { ListFilters } from "../ui/list-filters";
import { ListSkeleton, StaffRefresh } from "../ui/list-rows";
import { financeViewPath } from "../payments/finance-views";
import { LocalTime } from "../ui/local-time";
import { useContext, useRef, useState } from "react";
import { z } from "../validation";
import { Action, Check, ErrorNotice, Select, Text } from "../catalog/controls";
import MoneyInput from "../catalog/money-input";
import { APIError, post } from "../identity/api";
import { AuthorizedIdentity } from "../identity/frame";
import { useResource } from "../orders/resource";
import { WorkspaceDialog } from "../ui/detail-dialog";
import {
  usd,
  withdrawalSchema,
  topupSchema,
  walletSettings,
  type Withdrawal,
  type WalletSettings,
} from "./model";
import { minorAmount } from "../ui/price";
import "./wallet.css";
import { Link, useSearchParams } from "../portal-router";
import { PersonLink } from "./staff-history";
import { separator } from "../ui/separators";

const queueSchema = z.object({
  withdrawals: z.array(withdrawalSchema),
  next: z.string().optional(),
});

function SettingsForm({
  saved,
  reload,
}: {
  saved: WalletSettings;
  reload: () => void;
}) {
  const [draft, setDraft] = useState(saved);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [notice, setNotice] = useState("");
  const lock = useRef(false);
  const stale = saved.version > draft.version;
  const dirty =
    saved.version === draft.version &&
    JSON.stringify(draft) !== JSON.stringify(saved);
  function edit(values: Partial<WalletSettings>) {
    setDraft({ ...draft, ...values });
    setNotice("");
    setError(null);
  }
  async function save() {
    if (lock.current || stale || !dirty) return;
    if (
      !draft.min_topup_minor ||
      !draft.min_withdraw_minor ||
      BigInt(draft.min_topup_minor) <= 0n ||
      BigInt(draft.min_withdraw_minor) <= 0n
    ) {
      setNotice("Enter a positive USD amount for each minimum.");
      return;
    }
    lock.current = true;
    setBusy(true);
    setError(null);
    setNotice("");
    try {
      const result = await post(
        "/admin/finance/wallet-settings",
        draft,
        walletSettings,
      );
      setDraft(result);
      setNotice("Wallet settings saved. New requests use these terms.");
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
    <section className="catalog-section wallet-admin">
      <h2>Wallet settings</h2>
      <p>
        These settings apply to new requests. Pending top-ups keep the fee payer
        and exchange rate accepted when their invoice was created.
      </p>
      <p>
        Saved revision {saved.version} ·{" "}
        {dirty ? "Unsaved changes" : "Current settings"}
      </p>
      {stale && (
        <p role="alert">
          A newer revision is available.{" "}
          <button
            type="button"
            onClick={() => {
              setDraft(saved);
              setNotice("");
            }}
          >
            Use current settings
          </button>
        </p>
      )}
      <fieldset disabled={busy || stale}>
        <Select
          label="NOWPayments processing fee paid by"
          value={draft.fee_mode}
          change={(v) => {
            edit(
              v === "customer"
                ? { fee_mode: "customer", rate_mode: "fixed" }
                : { fee_mode: "merchant" },
            );
          }}
          options={[
            ["customer", "Customer"],
            ["merchant", "PLAYORA"],
          ]}
        />
        <Select
          label="Top-up exchange rate"
          value={draft.rate_mode}
          change={(v) => {
            edit({ rate_mode: v === "floating" ? "floating" : "fixed" });
          }}
          disabled={draft.fee_mode === "customer"}
          options={[
            ["fixed", "Fixed"],
            ["floating", "Floating"],
          ]}
        />
        <p>
          NOWPayments requires a fixed rate when the customer pays its fee.
          Choose PLAYORA as the fee payer to enable a floating rate.
        </p>
        <MoneyInput
          name="min_topup_minor"
          label="Minimum top-up"
          currency="USD"
          precision={2}
          value={draft.min_topup_minor}
          change={(v) => {
            edit({ min_topup_minor: v });
          }}
        />
        <MoneyInput
          name="min_withdraw_minor"
          label="Minimum withdrawal"
          currency="USD"
          precision={2}
          value={draft.min_withdraw_minor}
          change={(v) => {
            edit({ min_withdraw_minor: v });
          }}
        />
        <Action disabled={busy || !dirty} onClick={() => void save()}>
          {busy ? "Saving…" : "Save wallet settings"}
        </Action>
      </fieldset>
      <ErrorNotice error={error} />
      {notice && <p role="status">{notice}</p>}
    </section>
  );
}
export function OwnerWalletSettings() {
  const settings = useResource(
    "/admin/finance/wallet-settings",
    walletSettings,
  );
  return (
    <>
      <ErrorNotice error={settings.error} />
      {settings.data ? (
        <SettingsForm saved={settings.data} reload={settings.reload} />
      ) : (
        <>
          <p role="status">
            {settings.loading
              ? "Loading wallet settings…"
              : "Wallet settings unavailable."}
          </p>
          <Action
            variant="secondary"
            disabled={settings.loading}
            onClick={settings.reload}
          >
            Refresh settings
          </Action>
        </>
      )}
    </>
  );
}

function Takeover({
  item,
  reload,
  onBusyChange,
}: {
  item: Withdrawal;
  reload: () => void;
  onBusyChange: (busy: boolean) => void;
}) {
  const [open, setOpen] = useState(false),
    [reason, setReason] = useState(""),
    [reviewed, setReviewed] = useState(false);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState<unknown>(null);
  const lock = useRef(false);
  async function takeover() {
    if (lock.current || !reviewed || reason.trim().length < 10) return;
    lock.current = true;
    setBusy(true);
    onBusyChange(true);
    setError(null);
    try {
      await post(
        `/admin/finance/withdrawals/${item.id}/takeover`,
        { reason: reason.trim(), reviewed: true },
        withdrawalSchema,
      );
      setOpen(false);
      reload();
    } catch (cause) {
      setError(cause);
      reload();
    } finally {
      lock.current = false;
      setBusy(false);
      onBusyChange(false);
    }
  }
  return open ? (
    <fieldset disabled={busy}>
      <legend>Take over this held request</legend>
      <p>
        Available only if the assigned staff member has lost access. Check for a
        transfer already sent, including any pending transaction. The requested
        funds stay held.
      </p>
      <Text
        label="Reason for takeover"
        multiline
        value={reason}
        change={setReason}
        maxLength={2000}
        help="Enter at least 10 characters. This reason is recorded for staff."
      />
      <Check
        label="I checked the previous staff member’s transfer records and outstanding sends"
        value={reviewed}
        change={setReviewed}
      />
      <ErrorNotice error={error} />
      <div className="wallet-actions">
        <Action
          variant="secondary"
          onClick={() => {
            setOpen(false);
          }}
        >
          Cancel takeover
        </Action>
        <Action
          disabled={busy || !reviewed || reason.trim().length < 10}
          onClick={() => void takeover()}
        >
          Confirm takeover
        </Action>
      </div>
    </fieldset>
  ) : (
    <Action
      variant="secondary"
      onClick={() => {
        setOpen(true);
      }}
    >
      Review owner takeover
    </Action>
  );
}
function WithdrawalReview({
  item,
  staff,
  reload,
  selected,
}: {
  item: Withdrawal;
  staff: string;
  reload: () => void;
  selected: boolean;
}) {
  const [open, setOpen] = useState(selected);
  const [takeoverBusy, setTakeoverBusy] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const [mode, setMode] = useState<"completed" | "failed" | null>(null);
  const [hash, setHash] = useState("");
  const [sentAt, setSentAt] = useState("");
  const [reason, setReason] = useState("");
  const [problem, setProblem] = useState("");
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const mine = item.state === "processing" && item.claimed_by === staff;
  const pending = item.state === "pending";
  const owner = useContext(AuthorizedIdentity)?.session.user?.role === "owner";
  async function update(decision: "claim" | "completed" | "failed") {
    if (lock.current) return;
    if (decision === "completed" && !/^0x[\da-fA-F]{64}$/.test(hash)) {
      setProblem(
        "Enter the full BNB Smart Chain transaction hash, starting with 0x and followed by 64 hexadecimal characters.",
      );
      return;
    }
    const sentTime = Date.parse(sentAt);
    if (
      decision === "completed" &&
      (!Number.isFinite(sentTime) ||
        sentTime < Date.parse(item.created_at) ||
        sentTime > Date.now())
    ) {
      setProblem(
        "Enter the time you sent the transfer. It must be after the request was made and cannot be in the future.",
      );
      return;
    }
    if (decision === "failed" && !reason.trim()) {
      setProblem("Enter the reason the customer should see.");
      return;
    }
    lock.current = true;
    setBusy(true);
    setError(null);
    setProblem("");
    try {
      const claim = decision === "claim";
      await post(
        `/admin/finance/withdrawals/${item.id}/${claim ? "claim" : "decision"}`,
        claim
          ? {}
          : {
              state: decision,
              transaction_hash: decision === "completed" ? hash : "",
              reason: decision === "failed" ? reason.trim() : "",
              confirm: true,
              ...(decision === "completed"
                ? { sent_at: new Date(sentTime).toISOString() }
                : {}),
            },
        withdrawalSchema,
      );
      setMode(null);
      setHash("");
      setSentAt("");
      setReason("");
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
    <article
      className="wallet-summary-row wallet-queue-row"
      id={`withdrawal-${item.id}`}
    >
      <div>
        <h3>
          {item.person?.display_name || item.person?.email || "Wallet holder"}
        </h3>
        <p>
          Requested <LocalTime value={item.created_at} />
        </p>
      </div>
      <div>
        <strong className="money">{usd(item.amount_minor)}</strong>
        <p>BNB Smart Chain</p>
      </div>
      <div className="wallet-row-status">
        {item.state === "pending"
          ? "Awaiting staff"
          : item.state === "processing"
            ? mine
              ? "Assigned to you"
              : "Claimed / processing"
            : item.state === "completed"
              ? "Transfer sent"
              : "Failed · hold released"}
      </div>
      <button
        ref={trigger}
        type="button"
        className="button secondary"
        aria-haspopup="dialog"
        onClick={() => {
          setOpen(true);
        }}
      >
        Review withdrawal
      </button>
      <WorkspaceDialog
        money
        open={open}
        title={`Review ${usd(item.amount_minor)} withdrawal`}
        busy={busy || takeoverBusy}
        fallbackFocus={trigger}
        onClose={() => {
          setOpen(false);
        }}
      >
        <p>
          {item.person ? (
            <PersonLink person={item.person} />
          ) : (
            <Link to={`/admin/finance/wallets/${item.user_id}`}>
              Wallet {item.user_id}
            </Link>
          )}{" "}
          · Requested <LocalTime value={item.created_at} />
        </p>
        <p>
          {/* AB1: the state in plain words; no line starts with "·". */}
          Request {item.id}
          {separator}
          {pillText(item.state)}
          {item.claimed_by && (
            <>
              {separator}Assigned to {mine ? "you" : item.claimed_by}
            </>
          )}
        </p>
        {pending && (
          <p>
            <strong>{minorAmount(item.amount_minor)} USDT</strong> · BNB Smart
            Chain · {usd(item.amount_minor)} cash held
          </p>
        )}
        {mine && (
          <>
            <p>
              Send exactly{" "}
              <strong>
                {minorAmount(item.amount_minor)} USDT on BNB Smart Chain
              </strong>
              . PLAYORA covers the network fee. Check your transfer history
              before sending.
            </p>
            <p>
              Receiving address <code>{item.address}</code>
            </p>
          </>
        )}
        {item.transaction_hash && (
          <p>
            Recorded transfer <code>{item.transaction_hash}</code>
          </p>
        )}
        {item.sent_at && (
          <p>
            Transfer sent{" "}
            <time dateTime={item.sent_at}>
              <LocalTime value={item.sent_at} />
            </time>
          </p>
        )}
        {item.reason && (
          <p>Reason shown to the wallet holder · {item.reason}</p>
        )}
        <ErrorNotice
          error={error}
          message={
            error instanceof APIError && error.code === "payment_conflict"
              ? "This request changed. Review the current status before acting."
              : undefined
          }
        />
        {owner && item.state === "processing" && !mine && (
          <Takeover
            item={item}
            reload={reload}
            onBusyChange={setTakeoverBusy}
          />
        )}
        {pending && (
          <Action disabled={busy} onClick={() => void update("claim")}>
            Claim for manual transfer
          </Action>
        )}
        {(mine || pending) && !mode && (
          <div className="wallet-actions">
            {mine && (
              <Action
                disabled={busy}
                onClick={() => {
                  setMode("completed");
                  setProblem("");
                }}
              >
                Record completed transfer
              </Action>
            )}
            <Action
              disabled={busy}
              variant="secondary"
              onClick={() => {
                setMode("failed");
                setProblem("");
              }}
            >
              Fail and release hold
            </Action>
          </div>
        )}
        {mode && (mine || (pending && mode === "failed")) && (
          <fieldset disabled={busy}>
            <legend>
              {mode === "completed"
                ? "Record a transfer already sent"
                : "Release held funds"}
            </legend>
            {mode === "completed" ? (
              <>
                <Text
                  label="BNB Smart Chain transaction hash"
                  name="transaction_hash"
                  value={hash}
                  change={(v) => {
                    setHash(v);
                    setProblem("");
                  }}
                  autoComplete="off"
                />
                <Text
                  label="Time the transfer was sent"
                  name="sent_at"
                  type="datetime-local"
                  step={1}
                  value={sentAt}
                  change={(v) => {
                    setSentAt(v);
                    setProblem("");
                  }}
                  help={`Enter local time in ${Intl.DateTimeFormat().resolvedOptions().timeZone}.`}
                />
                <p>
                  Completing records your external transfer and consumes the{" "}
                  {usd(item.amount_minor)} hold.
                </p>
              </>
            ) : (
              <>
                <Text
                  label="Reason shown to the wallet holder"
                  name="reason"
                  value={reason}
                  multiline
                  change={(v) => {
                    setReason(v);
                    setProblem("");
                  }}
                  maxLength={2000}
                />
                <p>
                  Confirm only if no funds were sent. This makes{" "}
                  {usd(item.amount_minor)} available to the wallet holder again.
                </p>
              </>
            )}
            {problem && <p role="alert">{problem}</p>}
            <div className="wallet-actions">
              <Action
                variant="secondary"
                onClick={() => {
                  setMode(null);
                }}
              >
                Back
              </Action>
              <Action
                disabled={busy}
                variant={mode === "failed" ? "destructive" : "secondary"}
                onClick={() => void update(mode)}
              >
                {mode === "completed"
                  ? "Confirm completed transfer"
                  : "Confirm failure and release"}
              </Action>
            </div>
          </fieldset>
        )}
      </WorkspaceDialog>
    </article>
  );
}
export function WithdrawalQueue() {
  const [params] = useSearchParams();
  return <WithdrawalQueueView key={params.toString()} />;
}
function WithdrawalQueueView() {
  const staff = useContext(AuthorizedIdentity)?.session.user?.id ?? "";
  const [params, setParams] = useSearchParams();
  const cursor = params.get("after") ?? "";
  const portal = params.get("portal") === "booster" ? "booster" : "customer";
  const state = params.get("state") ?? "";
  function filter(values: Record<string, string>) {
    const next = new URLSearchParams({
      ...Object.fromEntries(params),
      view: "withdrawals",
      portal,
      ...values,
      after: "",
    });
    next.delete("withdrawal");
    setParams(next);
  }
  function setCursor(after: string) {
    setParams({
      ...Object.fromEntries(params),
      view: "withdrawals",
      portal,
      after,
    });
  }
  const queue = useResource(
    "/admin/finance/withdrawals?" +
      new URLSearchParams({
        after: cursor,
        person_portal: portal,
        state,
        user_id: params.get("user_id") ?? "",
        withdrawal: params.get("withdrawal") ?? "",
      }).toString(),
    queueSchema,
  );
  return (
    <section className="catalog-section wallet-admin">
      <h2>Manual withdrawals</h2>
      {params.get("withdrawal") && (
        <p>
          Showing the selected withdrawal.{" "}
          <Link to={`${financeViewPath("withdrawals")}?portal=${portal}`}>
            View all {portal} withdrawals
          </Link>
        </p>
      )}
      <nav className="admin-view-nav" aria-label="Withdrawal wallets">
        {(["customer", "booster"] as const).map((value) => (
          <button
            key={value}
            type="button"
            aria-current={portal === value ? "page" : undefined}
            onClick={() => {
              filter({ portal: value });
            }}
          >
            {value === "customer"
              ? "Customer withdrawals"
              : "Booster withdrawals"}
          </button>
        ))}
      </nav>
      <p>
        Claim a request before sending funds. One staff member handles the
        transfer and records its proof.
      </p>
      {/* Round 12 (L3): one skeleton until the queue's first read answers,
          and nothing below it painted. The page summary used to arrive
          above the filters and push them down (CLS 0.01–0.02). */}
      {!queue.data && !queue.error ? (
        <ListSkeleton label="Loading withdrawal requests…" variant="rows" />
      ) : (
        <>
          {queue.data && !queue.error && (
            <dl
              className="wallet-queue-summary"
              aria-label="Requests on this page"
            >
              <div>
                <dt>Awaiting staff on this page</dt>
                <dd>
                  {
                    queue.data.withdrawals.filter(
                      (item) => item.state === "pending",
                    ).length
                  }
                </dd>
              </div>
              <div>
                <dt>Cash held on this page</dt>
                <dd className="money">
                  {usd(
                    queue.data.withdrawals
                      .filter(
                        (item) =>
                          item.state === "pending" ||
                          item.state === "processing",
                      )
                      .reduce(
                        (total, item) => total + BigInt(item.amount_minor),
                        0n,
                      )
                      .toString(),
                  )}
                </dd>
              </div>
              <div>
                <dt>Requests on this page</dt>
                <dd>{queue.data.withdrawals.length}</dd>
              </div>
            </dl>
          )}
          {/* ListFilters (§6.9): the person ID is the search, the status a
          grouped filter; Refresh is one secondary action. */}
          <ListFilters
            title="Filter withdrawals"
            values={Object.fromEntries(
              (["user_id", "state"] as const).flatMap((key) => {
                const value = params.get(key);
                return value ? [[key, value]] : [];
              }),
            )}
            search={{ key: "user_id", label: "Person ID" }}
            fields={[
              {
                key: "state",
                label: "Withdrawal status",
                options: [
                  ["", "All statuses"],
                  ["pending", "Awaiting staff"],
                  ["processing", "Claimed / processing"],
                  ["completed", "Sent"],
                  ["failed", "Failed / hold released"],
                ],
              },
            ]}
            apply={(next) => {
              filter({ user_id: next.user_id ?? "", state: next.state ?? "" });
            }}
          />
          <div className="admin-list-actions">
            <Action
              variant="secondary"
              disabled={queue.loading}
              onClick={queue.reload}
            >
              Refresh withdrawal queue
            </Action>
          </div>
          <ErrorNotice error={queue.error} />
          {queue.loading && (
            <p role="status" className="ui-visually-hidden">
              Checking withdrawal requests…
            </p>
          )}
          {queue.data?.withdrawals.length === 0 && (
            <p>No withdrawal requests.</p>
          )}
          {!queue.error &&
            queue.data?.withdrawals.map((item) => (
              <WithdrawalReview
                key={item.id}
                item={item}
                staff={staff}
                reload={queue.reload}
                selected={params.get("withdrawal") === item.id}
              />
            ))}
          <div className="wallet-actions">
            {cursor && (
              <Action
                variant="secondary"
                onClick={() => {
                  setCursor("");
                }}
              >
                Latest requests
              </Action>
            )}
            {queue.data?.next && (
              <Action
                variant="secondary"
                onClick={() => {
                  setCursor(queue.data?.next ?? "");
                }}
              >
                Next requests
              </Action>
            )}
          </div>
        </>
      )}
    </section>
  );
}

const exceptionSchema = z.object({
  topups: z.array(
    topupSchema
      .pick({
        id: true,
        request_key: true,
        amount_minor: true,
        state: true,
        created_at: true,
      })
      .extend({ user_id: z.string() }),
  ),
});
export function TopupExceptions() {
  const queue = useResource("/admin/finance/wallet-topups", exceptionSchema);
  return (
    <section aria-label="Wallet top-ups requiring attention">
      <h3>Wallet top-ups requiring attention</h3>
      <p>
        Check these requests against incoming provider evidence. An uncertain
        invoice may already exist.
      </p>
      <StaffRefresh
        loading={queue.loading}
        requestedAt={queue.requestedAt}
        reload={queue.reload}
      />
      <ErrorNotice error={queue.error} />
      {queue.data?.topups.length === 0 && <p>No top-up exceptions.</p>}
      {queue.data?.topups.map((item) => (
        <article className="wallet-record" key={item.id}>
          <strong>
            {/* AA2 (D1): only the amount takes the money style. */}
            <span className="money">{usd(item.amount_minor)}</span>
            {separator}
            {item.state === "uncertain"
              ? "Invoice creation uncertain"
              : "Payment review"}
          </strong>
          <p>
            Customer {item.user_id} · Top-up {item.id}
          </p>
          <small>
            <LocalTime value={item.created_at} />
          </small>
        </article>
      ))}
    </section>
  );
}
