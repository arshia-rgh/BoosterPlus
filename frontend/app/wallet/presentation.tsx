import { useI18n } from "../i18n/provider";
import { moneyText } from "../ui/money-text";
export { moneyText } from "../ui/money-text";
import { type ReactNode, type Ref, type RefObject } from "react";
import { Link } from "../portal-router";
import { Disclosure } from "../ui/primitives/disclosure";

export function WalletHistory({
  title,
  count,
  description,
  children,
  triggerRef,
  bodyRef,
}: {
  title: string;
  count?: number | undefined;
  description?: string;
  children: ReactNode;
  triggerRef?: RefObject<HTMLButtonElement | null>;
  /** The list region a retry restores focus within (useListRetry). */
  bodyRef?: Ref<HTMLDivElement>;
}) {
  const { formatNumber } = useI18n("wallet");
  return (
    <Disclosure
      className="account-panel wallet-disclosure"
      {...(triggerRef ? { triggerRef } : {})}
      summary={
        <>
          <span className="wallet-disclosure-title">{title}</span>
          {count !== undefined && (
            <span className="wallet-count">{formatNumber(count)}</span>
          )}
          {description && (
            <span className="wallet-disclosure-description">{description}</span>
          )}
        </>
      }
    >
      <div className="wallet-disclosure-body" ref={bodyRef}>
        {children}
      </div>
    </Disclosure>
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
  description: ReactNode;
  status?: ReactNode;
  href: string;
  action: string;
}) {
  return (
    <article className="wallet-summary-row">
      <div>
        <h3>{moneyText(title)}</h3>
        <p>{description}</p>
        {status && <div className="wallet-row-status">{status}</div>}
      </div>
      <Link
        data-list-result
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
