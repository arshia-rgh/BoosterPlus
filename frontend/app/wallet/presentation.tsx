import { type ReactNode, type RefObject } from "react";
import { Link } from "../portal-router";

export function WalletHistory({
  title,
  count,
  description,
  children,
  summaryRef,
}: {
  title: string;
  count?: number | undefined;
  description?: string;
  children: ReactNode;
  summaryRef?: RefObject<HTMLElement | null>;
}) {
  return (
    <details className="account-panel wallet-disclosure">
      <summary ref={summaryRef}>
        <span className="wallet-disclosure-title">{title}</span>
        {count !== undefined && <span className="wallet-count">{count}</span>}
        {description && (
          <span className="wallet-disclosure-description">{description}</span>
        )}
      </summary>
      <div className="wallet-disclosure-body">{children}</div>
    </details>
  );
}

export function WalletRecordLink({
  title,
  description,
  status,
  href,
  action,
}: {
  title: string;
  description: string;
  status?: ReactNode;
  href: string;
  action: string;
}) {
  return (
    <article className="wallet-summary-row">
      <div>
        <h3>{title}</h3>
        <p>{description}</p>
        {status && <div className="wallet-row-status">{status}</div>}
      </div>
      <Link
        className="wallet-record-link"
        to={href}
        aria-haspopup="dialog"
        aria-label={`${action}: ${title}`}
      >
        {action}
      </Link>
    </article>
  );
}

export function walletReceiptHref(
  params: URLSearchParams,
  key: "entry" | "grant" | "topup" | "withdrawal",
  id: string,
) {
  const next = new URLSearchParams(params);
  next.delete("entry");
  next.delete("grant");
  if (key === "topup" || key === "withdrawal") {
    next.delete("topup");
    next.delete("withdrawal");
  }
  next.set(key, id);
  return "?" + next.toString();
}
