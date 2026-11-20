import { useI18n } from "../i18n/provider";
import { Anchor } from "../portal-router";
import type { loadTerms } from "./loaders.server";
import PolicyText from "./policy-text";
import { Trans } from "react-i18next";
import "./public-info.css";

type Terms = Awaited<ReturnType<typeof loadTerms>>;

/**
 * Terms and policies (04 §11, DESIGN §7.4 Reading): version and date at the
 * top with Print, the document list and a sticky contents list in three
 * columns at 1024 and up ("Contents" disclosure below), and a 68ch body.
 */
export default function PolicyDocument({
  data,
  requestedVersion = "",
  kind = "",
}: {
  data: Omit<Terms, "date"> & { date?: string };
  requestedVersion?: string;
  kind?: string;
}) {
  const { t, i18n, formatDate } = useI18n("site");
  const chosen = data.sections.find((section) => section.kind === kind);
  const updated = data.date ? formatDate(data.date) : "";
  const versionQuery = requestedVersion
    ? `?version=${encodeURIComponent(requestedVersion)}`
    : "";
  return (
    <main
      id="main"
      className="page public-info policy-page"
      data-register="ledger"
    >
      <title>{`${chosen?.title ?? t("policyDocument.accountTerms", { defaultValue: "Account terms" })} | PLAYORA`}</title>
      <header className="policy-header">
        <p className="reading-label">
          {t("policyDocument.termsAndPolicies", {
            defaultValue: "Terms and policies",
          })}
        </p>
        <h1>
          {chosen?.title ??
            (data.preview
              ? t("policyDocument.developmentPreviewAccountTerms", {
                  defaultValue: "Development preview account terms",
                })
              : t("policyDocument.accountTermsAndPrivacy", {
                  defaultValue: "Account terms and privacy",
                }))}
        </h1>
        <div className="policy-meta">
          <p>
            <span>
              {t("policyDocument.version", {
                defaultValue: "Version: {{version}}",
                version: data.version,
              })}
            </span>
            {updated && (
              <span>
                <Trans
                  i18n={i18n}
                  t={t}
                  i18nKey="policyDocument.updated"
                  defaults="Updated <time/>"
                  components={{
                    time: <time dateTime={data.date}>{updated}</time>,
                  }}
                />
              </span>
            )}
          </p>
          <button
            className="btn"
            data-variant="secondary"
            type="button"
            onClick={() => {
              window.print();
            }}
          >
            {t("policyDocument.printThisPolicy", {
              defaultValue: "Print this policy",
            })}
          </button>
        </div>
        {requestedVersion && (
          <p className="policy-version">
            <Trans
              i18n={i18n}
              t={t}
              i18nKey="policyDocument.requestedVersion"
              defaults="You are reading the requested agreement version. <current>Read the current published version</current>. Your accepted agreement is not changed by viewing a newer version."
              components={{
                current: (
                  <Anchor href={kind ? `/policies/${kind}` : "/terms"} />
                ),
              }}
            />
          </p>
        )}
      </header>
      {data.sections.length > 0 && (
        <nav
          aria-label={t("policyDocument.policyContents", {
            defaultValue: "Policy contents",
          })}
          className="policy-contents"
        >
          <Anchor
            href={`/terms${versionQuery}`}
            aria-current={!kind ? "page" : undefined}
          >
            {t("policyDocument.accountTerms", {
              defaultValue: "Account terms",
            })}
          </Anchor>
          {data.sections.map((section) => (
            <Anchor
              key={section.kind}
              href={`/policies/${section.kind}${versionQuery}`}
              aria-current={section.kind === kind ? "page" : undefined}
            >
              {section.title}
            </Anchor>
          ))}
        </nav>
      )}
      {chosen ? (
        <PolicyText
          text={chosen.text}
          prefix={`policy-${chosen.kind}-clause`}
        />
      ) : (
        <PolicyText text={data.text} prefix="account-clause" />
      )}
      <footer className="policy-footer">
        <Anchor href="/privacy">
          {t("policyDocument.yourDataAndPrivacy", {
            defaultValue: "Your data and privacy",
          })}
        </Anchor>
        <Anchor href="/contact">
          {t("policyDocument.askAQuestion", { defaultValue: "Ask a question" })}
        </Anchor>
      </footer>
    </main>
  );
}
