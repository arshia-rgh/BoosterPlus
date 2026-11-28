import { financeViewPath } from "../payments/finance-views";
import { LocalTime } from "../ui/local-time";
import { Link, useSearchParams } from "../portal-router";
import { z } from "../validation";
import { Action, ErrorNotice } from "../catalog/controls";
import { useResource } from "../orders/resource";
import {
  topupSchema,
  usd,
  walletEntrySchema,
  walletPersonSchema,
} from "./model";
import { WalletEntryReceipt } from "./activity";
import { ListFilters } from "../ui/list-filters";
import { separator } from "../ui/separators";
import { pillText } from "../ui/list-rows";
import { SegmentedControl } from "../ui/primitives/segmented-control";

const depositsSchema = z.object({
  topups: z.array(
    topupSchema
      .omit({ checkout_url: true })
      .extend({ user_id: z.string(), person: walletPersonSchema }),
  ),
  next: z.string(),
});
export const staffActivitySchema = z.object({
  entries: z.array(
    walletEntrySchema.extend({
      person: walletPersonSchema,
      actor_id: z.string().default(""),
      reason: z.string().default(""),
    }),
  ),
  next: z.string(),
});
const statusLabels: Record<string, string> = {
  new: "Preparing invoice",
  creating: "Preparing invoice",
  awaiting_payment: "Awaiting payment",
  confirming: "Verifying payment",
  settled: "Credited",
  review: "Finance review",
  uncertain: "Needs investigation",
  terms_review: "Terms review",
  failed: "Failed",
  expired: "Expired",
};
export function PersonLink({
  person,
}: {
  person: z.infer<typeof walletPersonSchema>;
}) {
  return (
    <Link to={`/admin/finance/wallets/${person.id}`}>
      {person.display_name || person.email || person.id} ·{" "}
      {person.portal === "booster" ? "Booster" : "Customer"}
    </Link>
  );
}
export function Deposits() {
  const [params] = useSearchParams();
  return <DepositsView key={params.toString()} />;
}
function DepositsView() {
  const [params, setParams] = useSearchParams();
  const query = new URLSearchParams({
    state: params.get("state") ?? "",
    user_id: params.get("user_id") ?? "",
    after: params.get("after") ?? "",
    topup: params.get("topup") ?? "",
  });
  const resource = useResource(
    "/admin/finance/deposits?" + query.toString(),
    depositsSchema,
  );
  return (
    <section className="catalog-section wallet-admin">
      <h2>Wallet deposits</h2>
      <p>
        All wallet top-up requests, including waiting, credited and review
        states. A requested deposit is not available wallet cash until
        confirmed.
      </p>
      {params.get("topup") && (
        <p>
          Showing the selected deposit.{" "}
          <Link to={financeViewPath("deposits")}>View all deposits</Link>
        </p>
      )}
      {/* ListFilters (§6.9): customer ID search, status filter, chips and
          Clear all; Refresh is one secondary action. */}
      <ListFilters
        title="Filter deposits"
        values={Object.fromEntries(
          (["user_id", "state"] as const).flatMap((key) => {
            const value = params.get(key);
            return value ? [[key, value]] : [];
          }),
        )}
        search={{ key: "user_id", label: "Customer ID" }}
        fields={[
          {
            key: "state",
            label: "Deposit status",
            options: [["", "All statuses"], ...Object.entries(statusLabels)],
          },
        ]}
        apply={(next) => {
          setParams(next);
        }}
      />
      <div className="admin-list-actions">
        <Action
          variant="secondary"
          onClick={resource.reload}
          disabled={resource.loading}
        >
          Refresh deposits
        </Action>
      </div>
      <ErrorNotice error={resource.error} />
      {resource.loading && <p role="status">Loading deposits…</p>}
      {resource.data && !resource.error && (
        <>
          {!resource.data.topups.length && (
            <p>No deposits match these filters.</p>
          )}
          {resource.data.topups.map((item) => (
            <article
              className="wallet-record"
              key={item.id}
              id={`topup-${item.id}`}
            >
              <h3>
                {/* AA2 (D1): only the amount takes the money style. */}
                <span className="money">{usd(item.amount_minor)}</span>
                {separator}
                {/* AA3: unmapped states read in sentence case; saved values are unchanged. */}
                {statusLabels[item.state] ?? pillText(item.state)}
              </h3>
              <PersonLink person={item.person} />
              <p>
                <LocalTime value={item.created_at} />
              </p>
              <p>
                {item.rate_mode === "fixed" ? "Fixed" : "Floating"} rate
                {separator}
                {item.fee_mode === "customer" ? "Customer" : "PLAYORA"} pays
                processing fee
              </p>
              {/* AA4: no wrapped line starts with "·". */}
              <small>
                Top-up {item.id}
                {separator}Accepted settings {item.settings_version}
              </small>
              {["review", "uncertain", "terms_review"].includes(item.state) && (
                <Link to={financeViewPath("reconcile")}>
                  Open reconciliation
                </Link>
              )}
            </article>
          ))}
          <HistoryPages
            next={resource.data.next}
            params={params}
            change={setParams}
          />
        </>
      )}
    </section>
  );
}
function HistoryPages({
  next,
  params,
  change,
}: {
  next: string;
  params: URLSearchParams;
  change: (params: URLSearchParams) => void;
}) {
  function page(after: string) {
    const value = new URLSearchParams(params);
    value.set("after", after);
    change(value);
  }
  return (
    <nav className="catalog-actions" aria-label="Finance history pages">
      {params.get("after") && (
        <Action
          onClick={() => {
            page("");
          }}
        >
          Newest records
        </Action>
      )}
      {next && (
        <Action
          onClick={() => {
            page(next);
          }}
        >
          Older records
        </Action>
      )}
    </nav>
  );
}
export function FinanceWalletActivity() {
  const [params] = useSearchParams();
  return <FinanceWalletActivityView key={params.toString()} />;
}
function FinanceWalletActivityView() {
  const [params, setParams] = useSearchParams();
  const portal = params.get("portal") ?? "";
  const query = new URLSearchParams({
    person_portal: params.get("portal") ?? "",
    user_id: params.get("user_id") ?? "",
    kind: params.get("kind") ?? "",
    after: params.get("after") ?? "",
  });
  const resource = useResource(
    "/admin/finance/wallet-activity?" + query.toString(),
    staffActivitySchema,
  );
  return (
    // R-015: no h2 repeating the page's h1 "Wallet activity"; each entry is
    // an h2 under it instead (level 2).
    <section className="catalog-section wallet-admin">
      {/* Which wallets: a segmented view switch that applies at once
          (§6.3); person and type are ListFilters (§6.9). */}
      <SegmentedControl
        label="Wallet identity"
        value={portal}
        onChange={(value) => {
          setParams(
            Object.fromEntries(
              Object.entries({
                portal: value,
                user_id: params.get("user_id") ?? "",
                kind: params.get("kind") ?? "",
              }).filter(([, entry]) => !!entry),
            ),
          );
        }}
        options={[
          { value: "", label: "Customers and boosters" },
          { value: "customer", label: "Customers" },
          { value: "booster", label: "Boosters" },
        ]}
      />
      <ListFilters
        title="Filter wallet activity"
        values={Object.fromEntries(
          (["user_id", "kind"] as const).flatMap((key) => {
            const value = params.get(key);
            return value ? [[key, value]] : [];
          }),
        )}
        search={{ key: "user_id", label: "Person ID" }}
        fields={[
          {
            key: "kind",
            label: "Activity type",
            options: [
              ["", "All activity"],
              ["purchase", "Purchases"],
              ["refund", "Refunds"],
              ["topup", "Deposits"],
              ["grant", "Spending credit"],
              ["seller_proceeds", "Seller proceeds"],
              ["booster_earnings", "Booster earnings"],
              ["withdrawal_hold", "Withdrawal holds"],
              ["withdrawal_completed", "Completed withdrawals"],
              ["withdrawal_release", "Released holds"],
            ],
          },
        ]}
        apply={(next) => {
          setParams({ ...(portal ? { portal } : {}), ...next });
        }}
      />
      <div className="admin-list-actions">
        <Action
          variant="secondary"
          disabled={resource.loading}
          onClick={resource.reload}
        >
          Refresh activity
        </Action>
      </div>
      <ErrorNotice error={resource.error} />
      {resource.loading && <p role="status">Loading wallet activity…</p>}
      {resource.data && !resource.error && (
        <>
          {!resource.data.entries.length && (
            <p>No wallet activity matches these filters.</p>
          )}
          {resource.data.entries.map((item) => (
            <section key={item.id}>
              <PersonLink person={item.person} />
              <WalletEntryReceipt
                level={2}
                entry={item}
                receiptHref={`/admin/finance/wallets/${item.person.id}?entry=${encodeURIComponent(item.id)}`}
              />
              {item.reason && <p>Internal reason: {item.reason}</p>}
              {item.actor_id && <small>Recorded by {item.actor_id}</small>}
            </section>
          ))}
          <HistoryPages
            next={resource.data.next}
            params={params}
            change={setParams}
          />
        </>
      )}
    </section>
  );
}
