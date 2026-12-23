import { useI18n } from "../i18n/provider";
import { Anchor, useNavigate } from "../portal-router";
import { Icon } from "../ui/icon";
import { Note } from "../ui/note";
import type { loadTerms } from "./loaders.server";
import PolicyText, { PolicyContents, policyHeadings } from "./policy-text";
import { Trans } from "react-i18next";
import "../ui/primitives/surfaces.css";
import "./policy-page.css";

type Terms = Awaited<ReturnType<typeof loadTerms>>;

/**
 * Terms and policies (card #563, the canvas Terms board): one card with every
 * document and the open one's clauses, beside the text at up to 760 px with
 * its version and Print. The published words are never changed here.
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
  const { t: catalog } = useI18n("catalog");
  const navigate = useNavigate();
  const chosen = data.sections.find((section) => section.kind === kind);
  const updated = data.date ? formatDate(data.date) : "";
  const versionQuery = requestedVersion
    ? `?version=${encodeURIComponent(requestedVersion)}`
    : "";
  const text = chosen?.text ?? data.text;
  const prefix = chosen ? `policy-${chosen.kind}-clause` : "account-clause";
  const accountTerms = t("policyDocument.accountTerms", {
    defaultValue: "Account terms",
  });
  const title = t("policyDocument.termsAndPolicies", {
    defaultValue: "Terms and policies",
  });
  const documents = [
    { kind: "", name: accountTerms, href: `/terms${versionQuery}` },
    ...data.sections.map((section) => ({
      kind: section.kind,
      name: section.title,
      href: `/policies/${section.kind}${versionQuery}`,
    })),
  ];
  const several = data.sections.length > 0;
  const clauses = policyHeadings(text, prefix);
  return (
    <main id="main" className="wrap policy-page" data-register="ledger">
      <title>{`${chosen?.title ?? accountTerms} — PLAYORA`}</title>
      {(several || clauses.length > 1) && (
        <aside className="ui-card policy-aside" data-tight>
          {several && (
            <div className="policy-documents">
              <span className="policy-side-title" aria-hidden="true">
                {title}
              </span>
              <nav aria-label={title}>
                <ul className="policy-side">
                  {documents.map((item) => (
                    <li key={item.kind}>
                      <Anchor
                        href={item.href}
                        aria-current={item.kind === kind ? "page" : undefined}
                      >
                        <bdi dir="auto">{item.name}</bdi>
                      </Anchor>
                    </li>
                  ))}
                </ul>
              </nav>
              <div className="ui-field policy-picker">
                <label htmlFor="policy-document">
                  {t("policyDocument.document", { defaultValue: "Document" })}
                </label>
                <select
                  id="policy-document"
                  value={kind}
                  onChange={(event) => {
                    const next = documents.find(
                      (item) => item.kind === event.target.value,
                    );
                    if (next) void navigate(next.href);
                  }}
                >
                  {documents.map((item) => (
                    <option key={item.kind} value={item.kind}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}
          {clauses.length > 1 && <PolicyContents headings={clauses} />}
        </aside>
      )}
      <article className="policy-article">
        <nav
          className="policy-crumbs"
          aria-label={catalog("detailBreadcrumb.breadcrumb", {
            defaultValue: "Breadcrumb",
          })}
        >
          <Anchor href={`/terms${versionQuery}`}>{title}</Anchor>
          <span aria-hidden="true">/</span>
          <span aria-current="page">{chosen?.title ?? accountTerms}</span>
        </nav>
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
              <Trans
                i18n={i18n}
                t={t}
                i18nKey="policyDocument.version"
                defaults="Version: <version/>"
                components={{ version: <bdi dir="ltr">{data.version}</bdi> }}
              />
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
            data-variant="quiet"
            data-size="sm"
            type="button"
            onClick={() => {
              window.print();
            }}
          >
            <Icon name="article" />
            {t("policyDocument.printThisPolicy", {
              defaultValue: "Print this policy",
            })}
          </button>
        </div>
        {requestedVersion && (
          <Note tone="info">
            {t("policyDocument.olderVersion", {
              defaultValue:
                "You are reading an older version. A newer version doesn’t change an agreement you already accepted.",
            })}
            <Anchor
              className="ui-link policy-current"
              href={kind ? `/policies/${kind}` : "/terms"}
            >
              {t("policyDocument.readTheCurrentVersion", {
                defaultValue: "Read the current version",
              })}
            </Anchor>
          </Note>
        )}
        <PolicyText text={text} prefix={prefix} />
        <footer className="policy-footer">
          <Anchor className="btn" data-variant="secondary" href="/privacy">
            {t("policyDocument.yourDataAndPrivacy", {
              defaultValue: "Your data and privacy",
            })}
          </Anchor>
          <Anchor className="btn" data-variant="quiet" href="/contact">
            {t("policyDocument.askAQuestion", {
              defaultValue: "Ask a question",
            })}
          </Anchor>
        </footer>
      </article>
    </main>
  );
}
