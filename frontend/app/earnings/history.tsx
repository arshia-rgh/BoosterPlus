import { agreementState } from "./model";
import { Trans } from "react-i18next";
import { useI18n } from "../i18n/provider";
import { Disclosure } from "../ui/primitives/disclosure";
import { LocalTime } from "../ui/local-time";
import { useState } from "react";
import { useResource } from "../orders/resource";
import { Action, ErrorNotice } from "../catalog/controls";
import { payAgreementsPageSchema, type PayAgreement } from "./model";
function EarlierAgreements({
  endpoint,
  before,
}: {
  endpoint: string;
  before: number;
}) {
  const { t } = useI18n("earnings");
  const resource = useResource(
    `${endpoint}/agreements?before=${String(before)}`,
    payAgreementsPageSchema,
  );
  return (
    <>
      <ErrorNotice error={resource.error} />
      {resource.loading && (
        <p role="status">
          {t("history.loadingEarlierExactAgreementTerms", {
            defaultValue: "Loading earlier exact agreement terms…",
          })}
        </p>
      )}
      {!!resource.error && (
        <Action onClick={resource.reload}>
          {t("history.retryAgreementHistory", {
            defaultValue: "Retry agreement history",
          })}
        </Action>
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
  const { t, i18n, formatMoney, formatNumber } = useI18n("earnings");
  const [more, setMore] = useState(false);
  return (
    <>
      {agreements.map((agreement) => (
        <Disclosure
          className="wallet-record"
          key={agreement.id}
          summary={
            // One inline run, so the summary's gap never splits the sentence.
            <span>
              {/* AB1: sentence-case state, no-break separators. */}
              <Trans
                i18n={i18n}
                t={t}
                i18nKey="earnings:history.revisionSummary"
                defaults={
                  "Revision {{revision}}\u00a0· <money>{{amount}}</money> net\u00a0· {{state}}"
                }
                values={{
                  revision: formatNumber(agreement.revision),
                  amount: formatMoney(agreement.net_minor),
                  state: agreementState(agreement.state, t),
                }}
                components={{ money: <span className="money" /> }}
              />
            </span>
          }
        >
          <p className="payment-policy">{agreement.terms}</p>
          {agreement.reason && <p>{agreement.reason}</p>}
          <p>
            <Trans
              i18n={i18n}
              t={t}
              i18nKey="earnings:history.proposedAt"
              defaults="Proposed <time/>"
              components={{ time: <LocalTime value={agreement.created_at} /> }}
            />
            {agreement.accepted_at && (
              <>
                {" "}
                <Trans
                  i18n={i18n}
                  t={t}
                  i18nKey="earnings:history.acceptedAt"
                  defaults="· Accepted <time/>"
                  components={{
                    time: <LocalTime value={agreement.accepted_at} />,
                  }}
                />
              </>
            )}
          </p>
          <small>
            {t("earnings:history.agreement", {
              defaultValue: "Agreement {{id}}",
              id: agreement.id,
            })}
          </small>
        </Disclosure>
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
            {t("history.loadOlderAgreements", {
              defaultValue: "Load older agreements",
            })}
          </Action>
        ))}
    </>
  );
}
