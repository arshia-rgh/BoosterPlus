import { useState } from "react";
import { useResource } from "../orders/resource";
import { Action, ErrorNotice } from "../catalog/controls";
import { usd } from "../wallet/model";
import { payAgreementsPageSchema, type PayAgreement } from "./model";
function EarlierAgreements({
  endpoint,
  before,
}: {
  endpoint: string;
  before: number;
}) {
  const resource = useResource(
    `${endpoint}/agreements?before=${String(before)}`,
    payAgreementsPageSchema,
  );
  return (
    <>
      <ErrorNotice error={resource.error} />
      {resource.loading && (
        <p role="status">Loading earlier exact agreement terms…</p>
      )}
      {!!resource.error && (
        <Action onClick={resource.reload}>Retry agreement history</Action>
      )}
      {resource.data && !resource.error && (
        <AgreementHistory
          endpoint={endpoint}
          agreements={resource.data.agreements}
          next={resource.data.next < before ? resource.data.next : 0}
        />
      )}
    </>
  );
}
export default function AgreementHistory({
  endpoint,
  agreements,
  next,
}: {
  endpoint: string;
  agreements: PayAgreement[];
  next: number;
}) {
  const [more, setMore] = useState(false);
  return (
    <>
      {agreements.map((agreement) => (
        <details className="wallet-record" key={agreement.id}>
          <summary>
            Revision {agreement.revision} · {usd(agreement.net_minor)} net ·{" "}
            {agreement.state}
          </summary>
          <p className="payment-policy">{agreement.terms}</p>
          {agreement.reason && <p>{agreement.reason}</p>}
          <p>
            Proposed {new Date(agreement.created_at).toLocaleString()}
            {agreement.accepted_at && (
              <>
                {" "}
                · Accepted {new Date(agreement.accepted_at).toLocaleString()}
              </>
            )}
          </p>
          <small>Agreement {agreement.id}</small>
        </details>
      ))}
      {next > 0 &&
        (more ? (
          <EarlierAgreements endpoint={endpoint} before={next} />
        ) : (
          <Action
            onClick={() => {
              setMore(true);
            }}
          >
            Load older agreements
          </Action>
        ))}
    </>
  );
}
