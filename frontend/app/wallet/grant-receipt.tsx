import { moneyText } from "./presentation";
import { useResource } from "../orders/resource";
import { LocalTime } from "../ui/local-time";
import { useSearchParams } from "../portal-router";
import { WorkspaceDialog } from "../ui/detail-dialog";
import { Action, ErrorNotice } from "../catalog/controls";
import type { z } from "../validation";
import { creditCategoryLabel, grantSchema, usd, uuid } from "./model";

export function GrantReceipt({
  grant,
}: {
  grant: z.infer<typeof grantSchema>;
}) {
  return (
    <article className="wallet-record">
      <h3>
        {/* AB3 (D1): only the amounts take the money style. */}
        {moneyText(
          `${usd(grant.remaining_minor)} remaining of ${usd(grant.amount_minor)}`,
        )}
      </h3>
      <p>
        For {grant.categories.map(creditCategoryLabel).join(", ")}. One shared
        amount across these categories.
      </p>
      {grant.remaining_minor === "0" && (
        <p>No spending credit remains from this grant.</p>
      )}
      {grant.customer_message && <p>{grant.customer_message}</p>}
      <p>No expiry · Cannot be withdrawn</p>
      <time dateTime={grant.created_at}>
        Added <LocalTime value={grant.created_at} />
      </time>
      <small>Grant reference: {grant.id}</small>
    </article>
  );
}
export default function SelectedGrant({
  endpoint,
  id,
  fallbackFocus,
}: {
  endpoint: string;
  id: string;
  fallbackFocus?: React.RefObject<HTMLElement | null>;
}) {
  const [params, setParams] = useSearchParams();
  const resource = useResource(`${endpoint}/grants/${id}`, grantSchema);
  return (
    <WorkspaceDialog
      money
      open={
        !uuid.test(params.get("entry") ?? "") &&
        !["topup", "withdraw"].includes(params.get("action") ?? "")
      }
      title="Spending credit receipt"
      {...(fallbackFocus ? { fallbackFocus } : {})}
      onClose={() => {
        const next = new URLSearchParams(params);
        next.delete("grant");
        setParams(next);
      }}
    >
      <ErrorNotice error={resource.error} />
      {resource.loading && <p role="status">Loading this credit receipt…</p>}
      {resource.data && !resource.error && (
        <GrantReceipt grant={resource.data} />
      )}
      {!!resource.error && (
        <Action onClick={resource.reload}>
          Check this credit receipt again
        </Action>
      )}
    </WorkspaceDialog>
  );
}
