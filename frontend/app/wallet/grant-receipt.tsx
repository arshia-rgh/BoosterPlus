import { useEffect, useRef } from "react";
import { useResource } from "../orders/resource";
import { Action, ErrorNotice } from "../catalog/controls";
import type { z } from "../validation";
import { creditCategoryLabel, grantSchema, usd } from "./model";

export function GrantReceipt({
  grant,
}: {
  grant: z.infer<typeof grantSchema>;
}) {
  return (
    <article className="wallet-record">
      <h3>
        {usd(grant.remaining_minor)} remaining of {usd(grant.amount_minor)}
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
        Added {new Date(grant.created_at).toLocaleString()}
      </time>
      <small>Grant reference: {grant.id}</small>
    </article>
  );
}
export default function SelectedGrant({
  endpoint,
  id,
}: {
  endpoint: string;
  id: string;
}) {
  const resource = useResource(`${endpoint}/grants/${id}`, grantSchema);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    if (typeof heading.current?.scrollIntoView === "function")
      heading.current.scrollIntoView({ block: "start", behavior: "instant" });
  }, []);
  useEffect(() => {
    if (
      !resource.loading &&
      document.activeElement === heading.current &&
      typeof heading.current?.scrollIntoView === "function"
    )
      heading.current.scrollIntoView({
        block: "start",
        behavior: "instant",
      });
  }, [resource.loading]);
  return (
    <section className="account-panel" aria-label="Selected spending credit">
      <h2 ref={heading} tabIndex={-1}>
        Spending credit receipt
      </h2>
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
    </section>
  );
}
