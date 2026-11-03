import { useContext, useRef, useState } from "react";
import { z } from "../validation";
import { Link, useParams, useSearchParams } from "../portal-router";
import { AuthorizedIdentity } from "../identity/frame";
import { APIError, post } from "../identity/api";
import { Action, Check, ErrorNotice, Text } from "../catalog/controls";
import MoneyInput from "../catalog/money-input";
import { useResource } from "../orders/resource";
import { WorkspaceDialog } from "../ui/detail-dialog";
import {
  WalletHistory,
  WalletRecordLink,
  walletReceiptHref,
} from "./presentation";
import WalletActivity from "./activity";
import { SpendingCreditSummary } from "./summary";
import {
  balanceSchema,
  creditCategoryLabel,
  grantSchema,
  usd,
  uuid,
  walletActivitySchema,
  walletPersonSchema,
  withdrawalSchema,
  refreshWallet,
} from "./model";
import SelectedGrant from "./grant-receipt";
import "./wallet.css";
const personWalletSchema = z.object({
  person: walletPersonSchema,
  balance: balanceSchema,
  grants: z.array(grantSchema),
  activity: walletActivitySchema,
  withdrawals: z.array(withdrawalSchema),
});
const grantResult = z.object({ grant: grantSchema, balance: balanceSchema });
const grantInput = z.object({
  request_key: z.string(),
  amount_minor: z.string(),
  categories: z.array(z.enum(["shop", "accounts", "boosting"])),
  reason: z.string(),
  customer_message: z.string(),
});
type GrantInput = z.infer<typeof grantInput>;
const categoryLabels = {
  shop: "Shop",
  accounts: "Accounts",
  boosting: "Boosting",
} as const;
function GrantCredit({
  id,
  name,
  actor,
  reload,
}: {
  id: string;
  name: string;
  actor: string;
  reload: () => void;
}) {
  const storageKey = "playora.wallet.grant." + actor + "." + id;
  const [saved, setSaved] = useState<GrantInput | null>(() => {
    try {
      const raw = sessionStorage.getItem(storageKey);
      return raw ? grantInput.parse(JSON.parse(raw)) : null;
    } catch {
      return null;
    }
  });
  const [amount, setAmount] = useState(saved?.amount_minor ?? "");
  const [categories, setCategories] = useState<GrantInput["categories"]>(
    saved?.categories ?? [],
  );
  const [reason, setReason] = useState(saved?.reason ?? "");
  const [message, setMessage] = useState(saved?.customer_message ?? "");
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [notice, setNotice] = useState("");
  const [open, setOpen] = useState(false);
  const lock = useRef(false);
  async function submit() {
    if (lock.current || !confirmed) return;
    if (
      !/^\d+$/.test(amount) ||
      BigInt(amount) <= 0n ||
      !categories.length ||
      reason.trim().length < 10
    ) {
      setNotice(
        "Enter a positive USD amount, at least one category and a reason of at least 10 characters.",
      );
      return;
    }
    if (!saved && message.length > 300) {
      setNotice("Keep the customer message within 300 characters.");
      return;
    }
    const input = saved ?? {
      request_key: crypto.randomUUID(),
      amount_minor: amount,
      categories,
      reason,
      customer_message: message,
    };
    setSaved(input);
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(input));
    } catch {
      /* The request key remains stable for this mounted review. */
    }
    lock.current = true;
    setBusy(true);
    setError(null);
    setNotice("");
    try {
      const result = await post(
        `/admin/finance/wallets/${id}/grants`,
        input,
        grantResult,
      );
      try {
        sessionStorage.removeItem(storageKey);
      } catch {
        /* Saved receipt is authoritative. */
      }
      setSaved(null);
      setConfirmed(false);
      setAmount("");
      setCategories([]);
      setReason("");
      setMessage("");
      setNotice(
        `${usd(result.grant.amount_minor)} spending credit added to ${name}. Reference ${result.grant.id}.`,
      );
      reload();
      refreshWallet();
    } catch (cause) {
      setError(cause);
      if (
        cause instanceof APIError &&
        cause.status < 500 &&
        cause.code !== "recent_auth_required" &&
        cause.code !== "mfa_required"
      ) {
        setSaved(null);
        try {
          sessionStorage.removeItem(storageKey);
        } catch {
          /* Keep memory recovery. */
        }
      }
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <div className="wallet-grant-action">
      <Action
        onClick={() => {
          setOpen(true);
        }}
      >
        Grant spending credit
      </Action>
      {saved && (
        <p role="status">
          A credit request needs review. Open it to check the saved result.
        </p>
      )}
      <WorkspaceDialog
        open={open}
        title="Grant spending credit"
        busy={busy}
        onClose={() => {
          setOpen(false);
        }}
      >
        <p>
          Owner-only credit for {name}. One shared amount across selected
          categories, with no expiry. It cannot be withdrawn.
        </p>
        {saved && (
          <p role="status">
            An earlier request is saved. Check this same request to recover its
            result; its amount and categories stay unchanged.
          </p>
        )}
        <ErrorNotice error={error} />
        {notice && <p role="status">{notice}</p>}
        <fieldset disabled={busy || !!saved}>
          <MoneyInput
            name="grant_amount"
            label="Shared spending-credit amount"
            currency="USD"
            precision={2}
            value={amount}
            change={(value) => {
              setAmount(value);
              setConfirmed(false);
            }}
          />
          <fieldset>
            <legend>Eligible categories</legend>
            {(
              Object.keys(categoryLabels) as Array<keyof typeof categoryLabels>
            ).map((key) => (
              <Check
                key={key}
                name={`category_${key}`}
                label={creditCategoryLabel(key)}
                value={categories.includes(key)}
                change={(checked) => {
                  setCategories(
                    checked
                      ? [...categories, key]
                      : categories.filter((category) => category !== key),
                  );
                  setConfirmed(false);
                }}
              />
            ))}
          </fieldset>
          <Text
            label="Internal reason"
            multiline
            value={reason}
            change={setReason}
            maxLength={2000}
          />
          <Text
            label="Message shown to the customer (optional)"
            multiline
            value={message}
            change={setMessage}
            maxLength={300}
            help="Up to 300 characters. This message appears with the credit grant."
          />
        </fieldset>
        <div className="wallet-pending-notice">
          <strong>Review this credit grant</strong>
          <p>{name} · Customer wallet</p>
          <p>
            {/^\d+$/.test(amount) ? usd(amount) : "Enter an amount"} shared
            across{" "}
            {categories.length
              ? categories.map(creditCategoryLabel).join(", ")
              : "the selected categories"}
            .
          </p>
          <p>No expiry · Cannot be withdrawn</p>
        </div>
        <Check
          name="confirm_grant"
          value={confirmed}
          change={setConfirmed}
          disabled={busy}
          label={`I reviewed ${name}, ${/^\d+$/.test(amount) ? usd(amount) : "the amount"} and the selected categories`}
        />
        <Action disabled={busy || !confirmed} onClick={() => void submit()}>
          {busy
            ? "Recording credit…"
            : saved
              ? "Check the saved credit request"
              : "Confirm spending credit"}
        </Action>
      </WorkspaceDialog>
    </div>
  );
}
export default function PersonWallet() {
  const id = useParams().id ?? "";
  const [params] = useSearchParams();
  const identity = useContext(AuthorizedIdentity);
  const heading = useRef<HTMLHeadingElement>(null);
  const resource = useResource(
    `/admin/finance/wallets/${id}`,
    personWalletSchema,
  );
  const value = resource.data;
  return (
    <div className="wallet-admin">
      <Link to="/admin/finance?view=wallet-activity">
        ← Finance wallet activity
      </Link>
      <ErrorNotice error={resource.error} />
      <Action
        variant="secondary"
        onClick={resource.reload}
        disabled={resource.loading}
      >
        Refresh wallet
      </Action>
      {resource.loading && <p role="status">Loading wallet…</p>}
      {value && !resource.error && (
        <>
          <section className="catalog-section wallet-overview">
            <h2 ref={heading} tabIndex={-1}>
              {value.person.display_name || value.person.email}
            </h2>
            <p>
              {value.person.portal === "booster"
                ? "Booster earnings wallet"
                : "Customer wallet"}{" "}
              · {value.person.email}
            </p>
            <dl className="wallet-facts wallet-balance-grid">
              <div>
                <dt>Available cash</dt>
                <dd className="wallet-figure">
                  {usd(value.balance.available_minor)}
                </dd>
              </div>
              <div>
                <dt>Held for withdrawals</dt>
                <dd className="wallet-secondary-figure">
                  {usd(value.balance.held_minor)}
                </dd>
              </div>
            </dl>
            <SpendingCreditSummary balance={value.balance} />
            {value.person.portal === "booster" && (
              <p className="wallet-pending-notice">
                {usd(value.balance.pending_earnings_minor)} agreed earnings
                awaiting release · Not yet withdrawable
              </p>
            )}
            <details className="wallet-identity">
              <summary>Wallet identity</summary>
              <p>
                Identity <code>{value.person.id}</code>
              </p>
            </details>
            {value.balance.frozen && (
              <p role="status">
                Spending and withdrawals paused for Finance review.
              </p>
            )}
            <div className="catalog-actions">
              <Link
                to={`/admin/finance?view=withdrawals&portal=${value.person.portal}&user_id=${id}`}
              >
                Withdrawal history
              </Link>
              {value.person.portal === "customer" ? (
                <>
                  <Link to={`/admin/finance?view=deposits&user_id=${id}`}>
                    Deposits
                  </Link>
                  <Link to={`/admin/orders?customer=${id}`}>Orders</Link>
                  <Link to={`/admin/support?customer=${id}`}>Support</Link>
                </>
              ) : (
                <>
                  <Link
                    to={`/admin/finance?view=booster-earnings&user_id=${id}`}
                  >
                    Earnings agreements
                  </Link>
                  <Link to={`/admin/orders?assigned=${id}`}>Assigned work</Link>
                </>
              )}
            </div>
          </section>
          {value.person.portal === "customer" &&
            identity?.session.user?.role === "owner" && (
              <GrantCredit
                key={id + identity.session.user.id}
                id={id}
                actor={identity.session.user.id}
                name={value.person.display_name || value.person.email}
                reload={resource.reload}
              />
            )}
          {uuid.test(params.get("grant") ?? "") && (
            <SelectedGrant
              key={params.get("grant")}
              endpoint={`/admin/finance/wallets/${id}`}
              id={params.get("grant") ?? ""}
              fallbackFocus={heading}
            />
          )}
          <WalletActivity endpoint={`/admin/finance/wallets/${id}/activity`} />
          {value.grants.length > 0 && (
            <WalletHistory
              title="Spending credit grants"
              count={value.grants.length}
              description="Shared amounts, eligible categories and receipts"
            >
              {value.grants.map((grant) => (
                <WalletRecordLink
                  key={grant.id}
                  title={`${usd(grant.remaining_minor)} remaining of ${usd(grant.amount_minor)}`}
                  description={`${grant.categories.map(creditCategoryLabel).join(", ")} · No expiry · Cannot be withdrawn`}
                  href={walletReceiptHref(params, "grant", grant.id)}
                  action="View credit grant"
                />
              ))}
            </WalletHistory>
          )}
        </>
      )}
    </div>
  );
}
