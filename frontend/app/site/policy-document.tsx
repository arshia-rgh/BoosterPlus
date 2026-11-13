import { Anchor } from "../portal-router";
import type { loadTerms } from "./loaders.server";
import PolicyText from "./policy-text";
import { formatDate } from "../ui/format";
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
      <title>{`${chosen?.title ?? "Account terms"} | PLAYORA`}</title>
      <header className="policy-header">
        <p className="reading-label">Terms and policies</p>
        <h1>
          {chosen?.title ??
            (data.preview
              ? "Development preview account terms"
              : "Account terms and privacy")}
        </h1>
        <div className="policy-meta">
          <p>
            <span>Version: {data.version}</span>
            {updated && (
              <span>
                Updated <time dateTime={data.date}>{updated}</time>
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
            Print this policy
          </button>
        </div>
        {requestedVersion && (
          <p className="policy-version">
            You are reading the requested agreement version.{" "}
            <Anchor href={kind ? `/policies/${kind}` : "/terms"}>
              Read the current published version
            </Anchor>
            . Your accepted agreement is not changed by viewing a newer version.
          </p>
        )}
      </header>
      {data.sections.length > 0 && (
        <nav aria-label="Policy contents" className="policy-contents">
          <Anchor
            href={`/terms${versionQuery}`}
            aria-current={!kind ? "page" : undefined}
          >
            Account terms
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
        <Anchor href="/privacy">Your data and privacy</Anchor>
        <Anchor href="/contact">Ask a question</Anchor>
      </footer>
    </main>
  );
}
