import { localizedText } from "../i18n/message";
import { reportLabel, reportState, reportCell } from "./labels";
import { useI18n } from "../i18n/provider";
import { Disclosure } from "../ui/primitives/disclosure";
import {
  ActionFields,
  requireText,
  rejectInvalidFields,
} from "../ui/action-fields";
import { TableRegion } from "../ui/primitives";
import { useState, type SubmitEvent } from "react";
import { Action, ErrorNotice, Select, Text } from "../catalog/controls";
import { APIError, post } from "../identity/api";
import {
  downloadReport,
  exportSchema,
  reportSchema,
  type Query,
  type Report,
} from "./model";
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
export default function Reports() {
  const { t, locale, formatNumber, formatDate } = useI18n("reports");
  const [kind, setKind] = useState<Query["kind"]>("orders"),
    [from, setFrom] = useState(""),
    [to, setTo] = useState(""),
    [state, setState] = useState(""),
    [search, setSearch] = useState(""),
    [preview, setPreview] = useState<Report | null>(null),
    [reason, setReason] = useState(""),
    [busy, setBusy] = useState(false),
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
    setBusy(true);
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
      setBusy(false);
    }
  }
  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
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
    setBusy(true);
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
      setBusy(false);
    }
  }
  return (
    <ActionFields error={error} busy={busy}>
      <section>
        <p>
          {t("pages.previewAndDownloadUpTo100Records", {
            defaultValue: "Preview and download up to 100 records per page.",
          })}
        </p>
        <Disclosure
          summary={t("reports:copy.howReportTotalsWork", {
            defaultValue: "How report totals work",
          })}
        >
          <p>
            {t("pages.financialReportsShowWalletAmountsInUSD", {
              defaultValue:
                "Financial reports show wallet amounts in USD and historical crypto quantities by asset and network, and distinguish confirmed evidence from pending obligations. Each report states its date and recognition basis; no exchange conversion or revenue total is inferred.",
            })}
          </p>
          <p>
            {t("pages.auditReportsAreRestrictedToTheOwner", {
              defaultValue: "Audit reports are restricted to the owner.",
            })}
          </p>
        </Disclosure>
        <form className="report-form" onSubmit={submit} noValidate>
          <fieldset disabled={busy}>
            <legend>
              {t("pages.reportFilters", { defaultValue: "Report filters" })}
            </legend>
            <Select
              name="kind"
              label={t("pages.report", { defaultValue: "Report" })}
              selectedValueContext
              value={kind}
              change={(value) => {
                const parsed = (
                  [
                    "orders",
                    "catalog",
                    "staff",
                    "audits",
                    "receipts",
                    "refunds",
                    "payouts",
                  ] as const
                ).find((item) => item === value);
                if (parsed)
                  edit(() => {
                    setKind(parsed);
                    setState("");
                  });
              }}
              options={[
                [
                  "orders",
                  t("reports:copy.orders", { defaultValue: "Orders" }),
                ],
                [
                  "receipts",
                  t("reports:copy.paymentReceipts", {
                    defaultValue: "Payment receipts",
                  }),
                ],
                [
                  "refunds",
                  t("reports:copy.refundObligations", {
                    defaultValue: "Refund obligations",
                  }),
                ],
                [
                  "payouts",
                  t("reports:copy.sellerPayouts", {
                    defaultValue: "Seller payouts",
                  }),
                ],
                [
                  "catalog",
                  t("reports:copy.catalog", { defaultValue: "Catalog" }),
                ],
                ["staff", t("reports:copy.staff", { defaultValue: "Staff" })],
                [
                  "audits",
                  t("reports:copy.auditEventsOwner", {
                    defaultValue: "Audit events (owner)",
                  }),
                ],
              ]}
            />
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
            <p className="report-form-help">
              {t("pages.filtersHelp", {
                defaultValue:
                  "Dates are UTC: From is included, Until is not. Search matches a name, alias, action or exact record ID.",
              })}
            </p>
            {/* The page has no header action: previewing is its primary. */}
            <button type="submit" className="btn" data-variant="primary">
              {t("pages.apply", { defaultValue: "Apply" })}
            </button>
          </fieldset>
        </form>
        <ErrorNotice error={error} />
        {busy && (
          <p role="status">
            {t("pages.preparingReport", { defaultValue: "Preparing report…" })}
          </p>
        )}
        {/* Round 9 (taste note 2): say what Apply will produce. */}
        {!preview && !busy && !message && !error && (
          <p className="report-empty">
            {t("pages.chooseAReportThenApply", {
              defaultValue:
                "Choose a report and its filters, then Apply to preview up to 100 records.",
            })}
          </p>
        )}
        {message && (
          <p role="status">
            {t("reports:messages.downloaded", {
              defaultValue:
                "Report page downloaded. Audit reference: {{audit}}",
              audit: message,
            })}
          </p>
        )}
        {preview && (
          <>
            <h2 className="report-preview-title">
              {t("reports:messages.previewCount", {
                defaultValue: "Preview: {{countLabel}} records",
                count: preview.count,
                countLabel: formatNumber(preview.count),
                defaultValue_one: "Preview: {{countLabel}} record",
              })}
            </h2>
            <p>{reportLabel(preview.basis, t)}</p>
            <p>
              {t("reports:messages.generated", {
                defaultValue:
                  "Generated at {{time}}. Text is preserved exactly in the JSON download.",
                time:
                  locale === "en"
                    ? preview.observed_at
                    : formatDate(preview.observed_at, {
                        dateStyle: "medium",
                        timeStyle: "long",
                        timeZone: "UTC",
                      }),
              })}
            </p>
            {preview.count === 0 ? (
              <p>
                {t("pages.noRecordsMatchTheseFilters", {
                  defaultValue: "No records match these filters.",
                })}
              </p>
            ) : (
              <TableRegion
                className="report-scroll"
                label={t("pages.operationalReportTable", {
                  defaultValue: "Operational report table",
                })}
              >
                <table>
                  <caption>
                    {t("reports:messages.caption", {
                      defaultValue: "{{kind}} report page",
                      kind: reportKind(preview.kind),
                    })}
                  </caption>
                  <thead>
                    <tr>
                      {preview.columns.map((column) => (
                        <th key={column.key} scope="col">
                          {reportLabel(column.label, t)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {preview.rows.map((row, index) => (
                      <tr key={row[0] ?? String(index)}>
                        {row.map((cell, i) => (
                          <td key={preview.columns.at(i)?.key ?? String(i)}>
                            {reportCell(
                              cell,
                              preview.columns.at(i)?.key ?? "",
                              t,
                              locale,
                            )}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </TableRegion>
            )}
            <Text
              name="reason"
              label={t("pages.reasonForExport", {
                defaultValue: "Reason for export",
              })}
              value={reason}
              change={setReason}
              multiline
            />
            <p>
              {t(
                "pages.downloadingRequiresRecentAuthenticatorOrEmailVerification",
                {
                  defaultValue:
                    "Downloading requires recent authenticator or email verification. If records change, refresh the preview before downloading.",
                },
              )}
            </p>
            <Action disabled={busy} onClick={() => void download()}>
              {t("pages.downloadThisPageJson", {
                defaultValue: "Download this page (.json)",
              })}
            </Action>
            {preview.next && (
              <Action
                disabled={busy}
                onClick={() =>
                  void load({ ...preview.query, after: preview.next })
                }
              >
                {t("pages.nextReportPage", {
                  defaultValue: "Next report page",
                })}
              </Action>
            )}
            {preview.query.after && (
              <Action
                disabled={busy}
                onClick={() => void load({ ...preview.query, after: "" })}
              >
                {t("pages.firstReportPage", {
                  defaultValue: "First report page",
                })}
              </Action>
            )}
          </>
        )}
      </section>
    </ActionFields>
  );
}
