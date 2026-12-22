import { localizedText } from "../i18n/message";
import { reportLabel, reportState, reportCell } from "./labels";
import { useI18n } from "../i18n/provider";
import { Disclosure } from "../ui/primitives/disclosure";
import {
  ActionFields,
  requireText,
  rejectInvalidFields,
} from "../ui/action-fields";
import { Note } from "../ui/note";
import { useRecoverFocus } from "../ui/recover-focus";
import { Icon } from "../ui/icon";
import { CardHead, PageLead, Pill } from "../admin/staff-page";
import { GameTag } from "../ui/primitives/surfaces";
import { TableRegion } from "../ui/primitives";
import { formatDate } from "../ui/format";
import { serviceLabel } from "../fulfillment/work-presentation";
import { useRef, useState, type SubmitEvent } from "react";
import { ErrorNotice, Select, Text } from "../catalog/controls";
import { APIError, post } from "../identity/api";
import {
  downloadReport,
  exportSchema,
  reportSchema,
  type Query,
  type Report,
} from "./model";
import "./pages.css";

const orderPreviewColumns = [
  "id",
  "game",
  "service",
  "state",
  "created_at",
  "updated_at",
];
const sentence = (text: string) =>
  text.charAt(0).toLocaleUpperCase() + text.slice(1);
/** "needs_information" → "Needs information" (impeccable, round 9). */
export function statusLabel(value: string) {
  const words = value.replaceAll("_", " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}
const filters = new Map<Query["kind"], readonly string[]>(
  Object.entries({
    orders: [
      "submitted",
      "needs_information",
      "quoted",
      "awaiting_payment",
      "queued",
      "in_progress",
      "on_hold",
      "completed",
      "rejected",
      "cancelled",
      "expired",
    ],
    catalog: ["draft", "published", "paused", "archived"],
    staff: ["active", "suspended"],
    audits: [],
    receipts: ["confirmed", "detected", "reversed"],
    refunds: [
      "recipient_pending",
      "verified",
      "approved",
      "creating",
      "created",
      "verifying",
      "uncertain",
      "confirmed",
      "failed",
      "cancelled",
      "exception",
    ],
    payouts: [
      "recipient_pending",
      "verified",
      "approved",
      "creating",
      "created",
      "verifying",
      "uncertain",
      "confirmed",
      "failed",
      "cancelled",
      "exception",
    ],
  }) as [Query["kind"], readonly string[]][],
);
// The Report select's order (canvas AdmReports).
const kinds = [
  "orders",
  "receipts",
  "refunds",
  "payouts",
  "catalog",
  "staff",
  "audits",
] as const;
export default function Reports() {
  const { t, locale, formatNumber } = useI18n("reports");
  const [kind, setKind] = useState<Query["kind"]>("orders"),
    [from, setFrom] = useState(""),
    [to, setTo] = useState(""),
    [state, setState] = useState(""),
    [search, setSearch] = useState(""),
    [preview, setPreview] = useState<Report | null>(null),
    [reason, setReason] = useState(""),
    [busy, setBusy] = useState<"" | "preview" | "download">(""),
    [error, setError] = useState<unknown>(null),
    [message, setMessage] = useState("");

  function reportKind(value: string) {
    return (
      new Map([
        ["orders", t("reports:messages.orders", { defaultValue: "Orders" })],
        [
          "receipts",
          t("reports:messages.receipts", { defaultValue: "Payment receipts" }),
        ],
        [
          "refunds",
          t("reports:messages.refunds", { defaultValue: "Refund obligations" }),
        ],
        [
          "payouts",
          t("reports:messages.payouts", { defaultValue: "Seller payouts" }),
        ],
        ["catalog", t("reports:messages.catalog", { defaultValue: "Catalog" })],
        ["staff", t("reports:messages.staff", { defaultValue: "Staff" })],
        [
          "audits",
          t("reports:messages.audits", {
            defaultValue: "Audit events (owner)",
          }),
        ],
      ]).get(value) ?? value
    );
  }
  function edit(change: () => void) {
    change();
    setPreview(null);
    setError(null);
    setMessage("");
  }
  async function load(query: Query) {
    setBusy("preview");
    setError(null);
    setMessage("");
    setPreview(null);
    try {
      rejectInvalidFields(
        [
          ...(!Number.isFinite(Date.parse(query.from)) ||
          new Date(query.from).getUTCFullYear() < 1000
            ? [
                {
                  path: "from",
                  message: localizedText("reports:copy.chooseAValidStartDate", {
                    defaultValue: "Choose a valid start date.",
                  }),
                },
              ]
            : []),
          ...(!Number.isFinite(Date.parse(query.to)) ||
          Date.parse(query.to) <= Date.parse(query.from)
            ? [
                {
                  path: "to",
                  message: localizedText(
                    "reports:copy.chooseAnEndDateAfterTheStart",
                    {
                      defaultValue: "Choose an end date after the start.",
                    },
                  ),
                },
              ]
            : []),
        ],
        t,
      );
      requireText("search", search, 0, 80, t);
      setPreview(await post("/admin/reports/preview", query, reportSchema));
    } catch (cause) {
      setError(cause);
    } finally {
      setBusy("");
    }
  }
  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    // The fields lock while loading: Enter in one moves focus to the busy
    // Apply, which stays focusable (#681).
    const form = event.currentTarget;
    if (form.contains(document.activeElement))
      form.querySelector<HTMLElement>('button[type="submit"]')?.focus();
    void load({
      kind,
      from: from + "T00:00:00Z",
      to: to + "T00:00:00Z",
      state,
      search,
      after: "",
    });
  }
  async function download() {
    if (!preview) return;
    setBusy("download");
    setError(null);
    setMessage("");
    try {
      requireText("reason", reason, 1, 2000, t);
      const value = await post(
        "/admin/reports/export",
        { query: preview.query, digest: preview.digest, reason },
        exportSchema,
      );
      downloadReport(value);
      setMessage(value.audit_id);
    } catch (cause) {
      if (!(cause instanceof APIError) || !cause.issues.length)
        setPreview(null);
      setError(cause);
    } finally {
      setBusy("");
    }
  }
  const filterHelp = t("pages.filtersHelp", {
    defaultValue:
      "Dates are UTC: From is included, Until is not. Search matches a name, alias, action or exact record ID.",
  });
  const columns = preview?.columns ?? [];
  // The preview shows the board's columns for orders (canvas AdmReports);
  // every column stays in the exact JSON download.
  const board = preview?.kind === "orders" ? orderPreviewColumns : null;
  const shown = columns
    .map((column, index) => ({ column, index }))
    .filter(({ column }) => !board || board.includes(column.key))
    .sort((a, b) =>
      board ? board.indexOf(a.column.key) - board.indexOf(b.column.key) : 0,
    );
  const slugAt = columns.findIndex((column) => column.key === "slug");
  const page = useRef<HTMLDivElement>(null);
  // The pager gives way to the loading line and the new page, and Download to
  // its result: focus follows, unless a verification dialog took it first
  // (#753). ActionFields takes it to an error.
  useRecoverFocus(busy, () =>
    error
      ? null
      : (page.current?.querySelector<HTMLElement>('[role="status"]') ??
        document.getElementById("report-preview")),
  );
  return (
    <ActionFields error={error} busy={busy !== ""}>
      <div className="staff-page" ref={page}>
        <PageLead>
          {t("pages.previewAndDownloadUpTo100Records", {
            defaultValue: "Preview and download up to 100 records per page.",
          })}
        </PageLead>
        <Disclosure
          summary={t("reports:copy.howReportTotalsWork", {
            defaultValue: "How report totals work",
          })}
        >
          <p className="staff-small staff-muted">
            {t("pages.financialReportsShowWalletAmountsInUSD", {
              defaultValue:
                "Financial reports show wallet amounts in USD and historical crypto quantities by asset and network, and distinguish confirmed evidence from pending obligations. Each report states its date and recognition basis; no exchange conversion or revenue total is inferred.",
            })}
          </p>
        </Disclosure>
        <section className="ui-card" aria-labelledby="report-filters">
          <CardHead
            id="report-filters"
            title={t("pages.reportFilters", { defaultValue: "Report filters" })}
          />
          <form className="report-form" onSubmit={submit} noValidate>
            {/* While busy only the fields lock: Apply and Download keep
                focus (#681). */}
            <fieldset className="report-fields">
              <fieldset
                className="report-grid"
                role="presentation"
                disabled={busy !== ""}
              >
                <div className="report-kind">
                  <Select
                    name="kind"
                    label={t("pages.report", { defaultValue: "Report" })}
                    selectedValueContext
                    value={kind}
                    change={(value) => {
                      const parsed = kinds.find((item) => item === value);
                      if (parsed)
                        edit(() => {
                          setKind(parsed);
                          setState("");
                        });
                    }}
                    options={kinds.map((value) => [value, reportKind(value)])}
                  />
                  <span className="report-owner staff-small staff-subtle">
                    <Pill tone="closed">
                      {t("reports:copy.owner", { defaultValue: "Owner" })}
                    </Pill>
                    <span>
                      {t("pages.auditReportsAreRestrictedToTheOwner", {
                        defaultValue:
                          "Audit reports are restricted to the owner.",
                      })}
                    </span>
                  </span>
                </div>
                <Text
                  name="from"
                  label={t("pages.from", { defaultValue: "From" })}
                  type="date"
                  value={from}
                  change={(value) => {
                    edit(() => {
                      setFrom(value);
                    });
                  }}
                />
                <Text
                  name="to"
                  label={t("pages.until", { defaultValue: "Until" })}
                  type="date"
                  value={to}
                  change={(value) => {
                    edit(() => {
                      setTo(value);
                    });
                  }}
                />
                <Select
                  name="state"
                  label={t("pages.status", { defaultValue: "Status" })}
                  value={state}
                  change={(value) => {
                    edit(() => {
                      setState(value);
                    });
                  }}
                  options={[
                    ["", t("reports:copy.all", { defaultValue: "All" })],
                    ...(filters.get(kind) ?? []).map(
                      (value) =>
                        [value, statusLabel(reportState(value, t))] as [
                          string,
                          string,
                        ],
                    ),
                  ]}
                />
              </fieldset>
              <div className="report-search">
                <fieldset
                  className="report-search-field"
                  role="presentation"
                  disabled={busy !== ""}
                >
                  <Text
                    name="search"
                    label={t("pages.search", { defaultValue: "Search" })}
                    value={search}
                    change={(value) => {
                      edit(() => {
                        setSearch(value);
                      });
                    }}
                  />
                </fieldset>
                {/* The page has no header action: previewing is its primary. */}
                <button
                  type="submit"
                  className="btn"
                  data-variant="primary"
                  disabled={busy === "download"}
                  aria-disabled={busy === "preview" || undefined}
                  aria-busy={busy === "preview" || undefined}
                >
                  {t("pages.apply", { defaultValue: "Apply" })}
                </button>
              </div>
              <p className="staff-small staff-subtle">{filterHelp}</p>
            </fieldset>
          </form>
        </section>
        <ErrorNotice error={error} />
        {busy === "preview" ? (
          <p className="staff-panel-line report-loading" role="status">
            <Icon name="hourglass-medium" />
            <span>
              {t("pages.preparingReport", {
                defaultValue: "Preparing report…",
              })}
            </span>
          </p>
        ) : !preview ? (
          // Round 9 (taste note 2): say what Apply will produce.
          !error && (
            <p className="staff-panel-line">
              {t("pages.chooseAReportThenApply", {
                defaultValue:
                  "Choose a report and its filters, then Apply to preview up to 100 records.",
              })}
            </p>
          )
        ) : (
          <section className="ui-card" aria-labelledby="report-preview">
            <CardHead
              id="report-preview"
              title={t("reports:messages.previewCount", {
                defaultValue: "Preview: {{countLabel}} records",
                count: preview.count,
                countLabel: formatNumber(preview.count),
                defaultValue_one: "Preview: {{countLabel}} record",
              })}
            />
            <p className="staff-small staff-subtle">
              {reportLabel(preview.basis, t)}{" "}
              {t("reports:messages.generated", {
                defaultValue:
                  "Generated at {{time}}. Text is preserved exactly in the JSON download.",
                time: t("admin:governance.utcTime", {
                  defaultValue: "{{time}} UTC",
                  time: formatDate(preview.observed_at, {
                    style: "date-time",
                    timeZone: "UTC",
                    locale,
                  }),
                }),
              })}
            </p>
            {preview.count === 0 ? (
              <p className="staff-panel-line">
                {t("pages.noRecordsMatchTheseFilters", {
                  defaultValue: "No records match these filters.",
                })}
              </p>
            ) : (
              <TableRegion
                className="staff-table-wrap"
                label={t("pages.operationalReportTable", {
                  defaultValue: "Operational report table",
                })}
              >
                <table className="staff-t">
                  <caption>
                    {t("reports:messages.caption", {
                      defaultValue: "{{kind}} report page",
                      kind: reportKind(preview.kind),
                    })}
                  </caption>
                  <thead>
                    <tr>
                      {shown.map(({ column }) => (
                        <th key={column.key} scope="col">
                          {reportLabel(column.label, t)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {preview.rows.map((row, index) => (
                      <tr key={row[0] ?? String(index)}>
                        {shown.map(({ column, index: i }) => {
                          const key = column.key;
                          const cell = row.at(i) ?? "";
                          const text = reportCell(cell, key, t, locale);
                          return (
                            <td
                              key={key || String(i)}
                              data-label={reportLabel(column.label, t)}
                            >
                              {i === 0 ? (
                                <span className="staff-mono">{text}</span>
                              ) : (key === "state" || key === "status") &&
                                cell ? (
                                <Pill tone="closed">
                                  {sentence(reportState(cell, t))}
                                </Pill>
                              ) : key === "game" && slugAt >= 0 ? (
                                <GameTag game={row.at(slugAt) ?? ""}>
                                  {text}
                                </GameTag>
                              ) : key === "service" && cell ? (
                                serviceLabel(cell, t)
                              ) : key === "created_at" ||
                                key === "updated_at" ? (
                                <span className="staff-small staff-subtle staff-num">
                                  {formatDate(cell, {
                                    style: "date-time",
                                    timeZone: "UTC",
                                    locale,
                                  }) || text}
                                </span>
                              ) : (
                                text
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </TableRegion>
            )}
            {(preview.query.after || preview.next) && (
              <nav
                className="staff-pager"
                aria-label={t("pages.reportPages", {
                  defaultValue: "Report pages",
                })}
              >
                <button
                  type="button"
                  className="btn"
                  data-variant="secondary"
                  data-size="sm"
                  disabled={!preview.query.after}
                  aria-disabled={busy !== "" || undefined}
                  onClick={() => {
                    if (!busy) void load({ ...preview.query, after: "" });
                  }}
                >
                  <Icon name="arrow-left" size="sm" directional />
                  {t("pages.firstReportPage", {
                    defaultValue: "First report page",
                  })}
                </button>
                <button
                  type="button"
                  className="btn"
                  data-variant="secondary"
                  data-size="sm"
                  disabled={!preview.next}
                  aria-disabled={busy !== "" || undefined}
                  onClick={() => {
                    if (!busy)
                      void load({ ...preview.query, after: preview.next });
                  }}
                >
                  {t("pages.nextReportPage", {
                    defaultValue: "Next report page",
                  })}
                  <Icon name="arrow-right" size="sm" directional />
                </button>
              </nav>
            )}
            <hr className="report-rule" />
            <Text
              name="reason"
              label={t("pages.reasonForExport", {
                defaultValue: "Reason for export",
              })}
              value={reason}
              change={setReason}
              multiline
            />
            <p className="staff-small staff-subtle">
              {t(
                "pages.downloadingRequiresRecentAuthenticatorOrEmailVerification",
                {
                  defaultValue:
                    "Downloading requires recent authenticator or email verification. If records change, refresh the preview before downloading.",
                },
              )}
            </p>
            {message ? (
              <Note>
                {t("reports:messages.downloaded", {
                  defaultValue:
                    "Report page downloaded. Audit reference: {{audit}}",
                  audit: message,
                })}
              </Note>
            ) : (
              <button
                type="button"
                className="btn report-download"
                data-variant="primary"
                aria-disabled={busy === "download" || undefined}
                aria-busy={busy === "download" || undefined}
                onClick={() => {
                  if (!busy) void download();
                }}
              >
                {busy === "download" ? (
                  t("pages.preparing", { defaultValue: "Preparing…" })
                ) : (
                  <>
                    <Icon name="tray-arrow-down" size="sm" />
                    {t("pages.downloadThisPageJson", {
                      defaultValue: "Download this page (.json)",
                    })}
                  </>
                )}
              </button>
            )}
          </section>
        )}
      </div>
    </ActionFields>
  );
}
