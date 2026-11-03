import { useState } from "react";
import { Link, useSearchParams } from "../portal-router";
import { z } from "../validation";
import { Action, ErrorNotice, Select, Text } from "../catalog/controls";
import { useResource } from "../orders/resource";
import {
  topupSchema,
  usd,
  walletEntrySchema,
  walletPersonSchema,
} from "./model";
import { WalletEntryReceipt } from "./activity";
import { FilterDisclosure } from "../ui/filter-disclosure";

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
  const [state, setState] = useState(params.get("state") ?? "");
  const [user, setUser] = useState(params.get("user_id") ?? "");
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
          <Link to="/admin/finance?view=deposits">View all deposits</Link>
        </p>
      )}
      <FilterDisclosure
        search={<Text label="Customer ID" value={user} change={setUser} />}
        searchLabel="Filter deposits"
        onSubmit={(event) => {
          event.preventDefault();
          setParams({ view: "deposits", state, user_id: user });
        }}
        count={params.get("state") ? 1 : 0}
        applied={[
          ...(params.get("user_id")
            ? [`Customer: ${params.get("user_id") ?? ""}`]
            : []),
          ...(params.get("state")
            ? [
                `Status: ${statusLabels[params.get("state") ?? ""] ?? params.get("state") ?? ""}`,
              ]
            : []),
        ]}
        dirty={
          state !== (params.get("state") ?? "") ||
          user !== (params.get("user_id") ?? "")
        }
      >
        <Select
          label="Deposit status"
          value={state}
          change={setState}
          options={[["", "All statuses"], ...Object.entries(statusLabels)]}
        />
      </FilterDisclosure>
      <div className="compact-list-utilities">
        <Action onClick={resource.reload} disabled={resource.loading}>
          Refresh deposits
        </Action>
        {(params.get("state") || params.get("user_id")) && (
          <Action
            onClick={() => {
              setParams({ view: "deposits" });
            }}
          >
            Clear filters
          </Action>
        )}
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
                {usd(item.amount_minor)} ·{" "}
                {statusLabels[item.state] ?? item.state.replaceAll("_", " ")}
              </h3>
              <PersonLink person={item.person} />
              <p>{new Date(item.created_at).toLocaleString()}</p>
              <p>
                {item.rate_mode === "fixed" ? "Fixed" : "Floating"} rate ·{" "}
                {item.fee_mode === "customer" ? "Customer" : "PLAYORA"} pays
                processing fee
              </p>
              <small>
                Top-up {item.id} · Accepted settings {item.settings_version}
              </small>
              {["review", "uncertain", "terms_review"].includes(item.state) && (
                <Link to="/admin/finance?view=reconcile">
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
  const [portal, setPortal] = useState(params.get("portal") ?? "");
  const [user, setUser] = useState(params.get("user_id") ?? "");
  const [kind, setKind] = useState(params.get("kind") ?? "");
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
    <section className="catalog-section wallet-admin">
      <h2>Wallet activity</h2>
      <FilterDisclosure
        alwaysVisible={
          <Select
            label="Wallet identity"
            value={portal}
            change={setPortal}
            options={[
              ["", "Customers and boosters"],
              ["customer", "Customers"],
              ["booster", "Boosters"],
            ]}
          />
        }
        search={<Text label="Person ID" value={user} change={setUser} />}
        searchLabel="Filter activity"
        onSubmit={(event) => {
          event.preventDefault();
          setParams({ view: "wallet-activity", portal, user_id: user, kind });
        }}
        count={params.get("kind") ? 1 : 0}
        applied={[
          ...(params.get("portal")
            ? [
                `Wallet identity: ${params.get("portal") === "booster" ? "Boosters" : "Customers"}`,
              ]
            : []),
          ...(params.get("user_id")
            ? [`Person: ${params.get("user_id") ?? ""}`]
            : []),
          ...(params.get("kind")
            ? [`Activity: ${(params.get("kind") ?? "").replaceAll("_", " ")}`]
            : []),
        ]}
        dirty={
          portal !== (params.get("portal") ?? "") ||
          user !== (params.get("user_id") ?? "") ||
          kind !== (params.get("kind") ?? "")
        }
      >
        <Select
          label="Activity type"
          value={kind}
          change={setKind}
          options={[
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
          ]}
        />
      </FilterDisclosure>
      <div className="compact-list-utilities">
        <Action disabled={resource.loading} onClick={resource.reload}>
          Refresh activity
        </Action>
        {(params.get("portal") ||
          params.get("user_id") ||
          params.get("kind")) && (
          <Action
            onClick={() => {
              setParams({ view: "wallet-activity" });
            }}
          >
            Clear filters
          </Action>
        )}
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
