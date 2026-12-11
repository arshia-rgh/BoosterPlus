import { Trans } from "react-i18next";
import { directoryState, suppressionReason } from "./labels";
import { createFormatters } from "../i18n/format";
import type { Locale } from "../i18n/locale";
import { useI18n } from "../i18n/provider";
import { createTranslator, type Translator } from "../i18n/runtime";
import { Confirmation } from "../ui/form-validation";
import { DirectoryFilters, useDirectoryFilters } from "./directory-filters";
import { useRef, useState } from "react";
import { Link } from "../portal-router";
import { z } from "../validation";
import { Action } from "../catalog/controls";
import { errorMessage } from "../identity/api";
import { Form } from "../identity/identity";
import { command } from "../identity/api";
import { StatusBadge } from "../ui/primitives";
import { IdentityRef } from "../ui/identity-ref";
import {
  DataTable,
  TablePagination,
  localDateTime,
  type Column,
  type RowAction,
} from "../ui/data-table";
import { RecordDialog, useRecordParam } from "./record-dialog";
import { useResource } from "../orders/resource";
import { subscriptionSchema } from "../availability/model";
const fileSchema = z.object({
  id: z.string(),
  user_id: z.string(),
  conversation_id: z.string(),
  order_id: z.string(),
  state: z.string(),
  bound: z.boolean(),
  size: z.number(),
  content_type: z.string(),
  created_at: z.string(),
  expires_at: z.string(),
  purged_at: z.string().nullable(),
});
const mediaSchema = z.object({ files: z.array(fileSchema), next: z.string() });
const alertsSchema = z.object({
  subscriptions: z.array(
    z.object({
      subscription: subscriptionSchema,
      user_id: z.string(),
      consent_version: z.string(),
      suppression_reason: z.string(),
      delivery_state: z.string(),
      last_sent_at: z.string().nullable(),
      // Round 13 (M6): the customer's name for staff; omitted when there is
      // none, and the reference stands in. Malformed, it is dropped (J1).
      customer_name: z.string().optional().catch(undefined),
    }),
  ),
  next: z.string(),
});
type MediaFile = z.infer<typeof fileSchema>;
type Alert = z.infer<typeof alertsSchema>["subscriptions"][number];

const fileTone = (state: string) =>
  state === "ready"
    ? "positive"
    : state === "rejected"
      ? "danger"
      : state === "deleted"
        ? "neutral"
        : "info";
function cleanup(file: MediaFile, t: Translator = createTranslator("en")) {
  return file.state === "deleted"
    ? file.purged_at
      ? t("admin:copy.objectPurgeConfirmed", {
          defaultValue: "Object purge confirmed",
        })
      : t("admin:copy.objectPurgePending", {
          defaultValue: "Object purge pending",
        })
    : file.purged_at
      ? t("admin:copy.quarantineCleanupConfirmed", {
          defaultValue: "Quarantine cleanup confirmed",
        })
      : t("admin:copy.quarantineCleanupPending", {
          defaultValue: "Quarantine cleanup pending",
        });
}
const size = (bytes: number, t: Translator, locale: Locale) =>
  t("admin:directories.bytes", {
    defaultValue: "{{countLabel}} bytes",
    countLabel: createFormatters(locale).formatNumber(bytes),
  });
const short = (id: string) => id.slice(0, 8);

/** The links to the record a file belongs to, kept with the list's filters. */
function sourceActions(
  file: MediaFile,
  query: string,
  t: Translator = createTranslator("en"),
): RowAction[] {
  if (file.order_id)
    return [
      {
        label: t("admin:copy.viewSourceOrder", {
          defaultValue: "View source order",
        }),
        to: `/admin/orders/${file.order_id}?section=request`,
        state: { mediaSearch: query },
      },
    ];
  if (file.conversation_id)
    return [
      {
        label: t("admin:copy.openAuthorizedConversation", {
          defaultValue: "Open authorized conversation",
        }),
        to: "/admin/support/" + file.conversation_id,
        state: { mediaSearch: query },
      },
    ];
  return [];
}

/**
 * Media directory (04 §14.1 A): one row per upload, the file's record view
 * as a Dialog in the URL (`?file=`), with its source record and the
 * remove/retry actions that require recent verification.
 */
export function MediaDirectory() {
  const { t, locale, i18n } = useI18n("admin");
  const { query, apply } = useDirectoryFilters();
  const resource = useResource("/admin/media?" + query, mediaSchema);
  const record = useRecordParam("file");
  const heading = useRef<HTMLHeadingElement>(null);
  const files = resource.data?.files ?? null;
  const selected = files?.find((file) => file.id === record.id);
  const columns: Column<MediaFile>[] = [
    {
      key: "file",
      header: t("admin:copy.file", { defaultValue: "File" }),
      cell: (file) =>
        t("admin:directories.fileReference", {
          defaultValue: "File {{id}}",
          id: short(file.id),
        }),
    },
    {
      key: "state",
      header: t("admin:copy.status", { defaultValue: "Status" }),
      cell: (file) => (
        <StatusBadge tone={fileTone(file.state)}>
          {directoryState(file.state, t, true)}
        </StatusBadge>
      ),
      sortValue: (file) => file.state,
    },
    {
      key: "attachment",
      header: t("admin:copy.attachment", { defaultValue: "Attachment" }),
      cell: (file) =>
        file.bound ? (
          t("admin:copy.boundEvidence", { defaultValue: "Bound evidence" })
        ) : (
          <span className="data-table-quiet">
            {t("directories.unattachedUpload", {
              defaultValue: "Unattached upload",
            })}
          </span>
        ),
    },
    {
      key: "type",
      header: t("admin:copy.type", { defaultValue: "Type" }),
      cell: (file) => file.content_type,
    },
    {
      key: "size",
      header: t("admin:copy.size", { defaultValue: "Size" }),
      numeric: true,
      cell: (file) => size(file.size, t, locale),
      sortValue: (file) => file.size,
    },
    {
      key: "uploader",
      header: t("admin:copy.uploaderAccount", {
        defaultValue: "Uploader account",
      }),
      cell: (file) => <span className="data-table-mono">{file.user_id}</span>,
      defaultHidden: true,
    },
    {
      key: "cleanup",
      header: t("admin:copy.cleanup", { defaultValue: "Cleanup" }),
      cell: (file) => cleanup(file, t),
      defaultHidden: true,
    },
    {
      key: "created",
      header: t("admin:copy.uploaded", { defaultValue: "Uploaded" }),
      cell: (file) => (
        <time dateTime={file.created_at}>
          {localDateTime(file.created_at, locale)}
        </time>
      ),
      sortValue: (file) => file.created_at,
    },
  ];
  return (
    <section className="admin-directory">
      <h2 ref={heading} tabIndex={-1}>
        {t("directories.privateMediaLifecycle", {
          defaultValue: "Private media lifecycle",
        })}
      </h2>
      <p>
        {t("directories.reviewScanAndCleanupStateRetryRestarts", {
          defaultValue:
            "Review scan and cleanup state. Retry restarts an exhausted scan; it never marks a file clean. Only unattached uploads can be removed here. Bound evidence follows the reviewed privacy and retention workflow. Actions require recent staff verification.",
        })}
      </p>
      <DirectoryFilters
        key={query}
        query={query}
        apply={apply}
        customerLabel={t("admin:directories.uploaderID", {
          defaultValue: "Uploader account ID",
        })}
        states={[
          "pending",
          "uploaded",
          "queued",
          "ready",
          "rejected",
          "deleted",
        ]}
      />
      <DataTable<MediaFile>
        id="admin-media"
        label={t("directories.mediaFiles", { defaultValue: "Media files" })}
        columns={columns}
        rows={files}
        loading={resource.loading}
        error={
          resource.error
            ? t("admin:directories.filtersKept", {
                defaultValue: "Your filters are kept. {{error}}",
                error: errorMessage(resource.error, t, locale),
              })
            : null
        }
        onRetry={resource.reload}
        rowKey={(file) => file.id}
        rowName={(file) =>
          t("admin:directories.fileReference", {
            defaultValue: "File {{id}}",
            id: short(file.id),
          })
        }
        rowLink={(file) => ({
          to: record.href(file.id),
          label: (
            <>
              <Trans
                i18n={i18n}
                t={t}
                i18nKey="admin:directories.fileLink"
                defaults="File <reference>{{id}}</reference>"
                values={{ id: short(file.id) }}
                components={{ reference: <span className="data-table-mono" /> }}
              />
            </>
          ),
        })}
        rowActions={(file) => [
          ...sourceActions(file, query, t),
          ...(!file.bound && file.state !== "deleted"
            ? [
                {
                  label: t("admin:copy.removeUpload", {
                    defaultValue: "Remove upload…",
                  }),
                  to: record.href(file.id),
                },
              ]
            : []),
          ...(!file.bound && file.state === "queued"
            ? [
                {
                  label: t("admin:copy.retryScan", {
                    defaultValue: "Retry scan…",
                  }),
                  to: record.href(file.id),
                },
              ]
            : []),
        ]}
        empty={{
          title: t("admin:copy.noMatchingMedia", {
            defaultValue: "No matching media",
          }),
          description: t("admin:copy.changeTheAccountOrStatusFilter", {
            defaultValue: "Change the account or status filter.",
          }),
        }}
        toolbar={
          <Action variant="secondary" onClick={resource.reload}>
            {t("directories.refreshMedia", { defaultValue: "Refresh media" })}
          </Action>
        }
      />
      {resource.data && (
        <TablePagination
          count={resource.data.files.length}
          next={resource.data.next}
          noun={["file", "files"]}
          label={t("directories.mediaPages", { defaultValue: "Media pages" })}
        />
      )}
      <RecordDialog
        open={!!record.id && !!files}
        found={!!selected}
        title={t("admin:directories.fileReference", {
          defaultValue: "File {{id}}",
          id: short(record.id),
        })}
        missing={t("admin:directories.fileMissing", {
          defaultValue:
            "This file is not on the current page. Change the filters or page to find it.",
        })}
        onClose={record.close}
        fallbackFocus={heading}
      >
        {selected && (
          <MediaRecord file={selected} query={query} reload={resource.reload} />
        )}
      </RecordDialog>
    </section>
  );
}

function MediaRecord({
  file,
  query,
  reload,
}: {
  file: MediaFile;
  query: string;
  reload: () => void;
}) {
  const { t, locale } = useI18n("admin");
  const [source] = sourceActions(file, query, t);
  return (
    <>
      <dl className="admin-record-facts">
        <div>
          <dt>{t("directories.fileID", { defaultValue: "File ID" })}</dt>
          <dd className="data-table-mono">{file.id}</dd>
        </div>
        <div>
          <dt>{t("directories.status", { defaultValue: "Status" })}</dt>
          <dd>
            <StatusBadge tone={fileTone(file.state)}>
              {directoryState(file.state, t, true)}
            </StatusBadge>
          </dd>
        </div>
        <div>
          <dt>{t("directories.attachment", { defaultValue: "Attachment" })}</dt>
          <dd>
            {file.bound
              ? t("admin:copy.boundEvidence", {
                  defaultValue: "Bound evidence",
                })
              : t("admin:copy.unattachedUpload", {
                  defaultValue: "Unattached upload",
                })}
          </dd>
        </div>
        <div>
          <dt>
            {t("directories.typeAndSize", { defaultValue: "Type and size" })}
          </dt>
          <dd>
            {file.content_type} · {size(file.size, t, locale)}
          </dd>
        </div>
        <div>
          <dt>
            {t("directories.uploaderAccount", {
              defaultValue: "Uploader account",
            })}
          </dt>
          <dd className="data-table-mono">{file.user_id}</dd>
        </div>
        <div>
          <dt>{t("directories.cleanup", { defaultValue: "Cleanup" })}</dt>
          <dd>{cleanup(file, t)}</dd>
        </div>
        <div>
          <dt>{t("directories.uploaded", { defaultValue: "Uploaded" })}</dt>
          <dd>{localDateTime(file.created_at, locale)}</dd>
        </div>
        <div>
          <dt>{t("directories.expires", { defaultValue: "Expires" })}</dt>
          <dd>{localDateTime(file.expires_at, locale)}</dd>
        </div>
      </dl>
      {source?.to ? (
        <p>
          <Link to={source.to} state={source.state}>
            {source.label}
          </Link>
        </p>
      ) : (
        <p>
          {t("directories.thisUploadIsNotAttachedToA", {
            defaultValue: "This upload is not attached to a source record.",
          })}
        </p>
      )}
      {!file.bound && file.state !== "deleted" && (
        <Form
          title={t("directories.removeUnattachedUpload", {
            defaultValue: "Remove unattached upload",
          })}
          variant="destructive"
          submit={async () => {
            await command("/admin/media/" + file.id + "/remove", {});
            reload();
          }}
        >
          <Confirmation>
            {t("directories.revokeThisUnattachedFileAndQueueObject", {
              defaultValue:
                "Revoke this unattached file and queue object cleanup",
            })}
          </Confirmation>
        </Form>
      )}
      {!file.bound && file.state === "queued" && (
        <Form
          title={t("directories.retryExhaustedScan", {
            defaultValue: "Retry exhausted scan",
          })}
          variant="secondary"
          submit={async () => {
            await command("/admin/media/" + file.id + "/retry", {});
            reload();
          }}
        >
          <p>
            {t("directories.theServerRejectsRetriesWhileAScan", {
              defaultValue:
                "The server rejects retries while a scan is active or when the upload has expired.",
            })}
          </p>
        </Form>
      )}
    </>
  );
}

const alertTone = (state: string) =>
  state === "active"
    ? "positive"
    : state === "suppressed"
      ? "warning"
      : "neutral";

/**
 * Availability alerts (04 §14.1 A): one row per subscription; its record
 * view (`?subscription=`) shows consent and delivery and lets staff suppress
 * delivery. Only the customer can give new consent.
 */
export function AlertDirectory() {
  const { t, locale, i18n } = useI18n("admin");
  const { query, apply } = useDirectoryFilters();
  const resource = useResource("/admin/availability?" + query, alertsSchema);
  const record = useRecordParam("subscription");
  const heading = useRef<HTMLHeadingElement>(null);
  const rows = resource.data?.subscriptions ?? null;
  const selected = rows?.find((item) => item.subscription.id === record.id);
  const [done, setDone] = useState("");
  const columns: Column<Alert>[] = [
    {
      key: "label",
      header: t("admin:copy.subscription", { defaultValue: "Subscription" }),
      cell: (item) => item.subscription.label,
    },
    {
      key: "state",
      header: t("admin:copy.status", { defaultValue: "Status" }),
      cell: (item) => (
        <StatusBadge tone={alertTone(item.subscription.state)}>
          {directoryState(item.subscription.state, t, true)}
        </StatusBadge>
      ),
      sortValue: (item) => item.subscription.state,
    },
    {
      key: "customer",
      header: t("admin:copy.customer", { defaultValue: "Customer" }),
      // J3: the 8-character reference (tooltip and copy), not the full UUID.
      cell: (item) => (
        <IdentityRef
          kind={t("admin:copy.customer", { defaultValue: "Customer" })}
          id={item.user_id}
          name={item.customer_name}
          person
        />
      ),
    },
    {
      key: "consent",
      header: t("admin:copy.consent", { defaultValue: "Consent" }),
      cell: (item) => item.consent_version,
    },
    {
      key: "delivery",
      header: t("admin:copy.latestDelivery", {
        defaultValue: "Latest delivery",
      }),
      cell: (item) =>
        (item.delivery_state ? directoryState(item.delivery_state, t) : "") ||
        t("admin:copy.none", { defaultValue: "None" }),
    },
    {
      key: "sent",
      header: t("admin:copy.lastSent", { defaultValue: "Last sent" }),
      cell: (item) =>
        item.last_sent_at ? (
          <time dateTime={item.last_sent_at}>
            {localDateTime(item.last_sent_at, locale)}
          </time>
        ) : (
          <span className="data-table-quiet">
            {t("directories.never", { defaultValue: "Never" })}
          </span>
        ),
      sortValue: (item) => item.last_sent_at ?? "",
    },
  ];
  return (
    <section className="admin-directory">
      <h2 ref={heading} tabIndex={-1}>
        {t("directories.availabilityConsentAndDelivery", {
          defaultValue: "Availability consent and delivery",
        })}
      </h2>
      <p>
        {t("directories.inspectExplicitConsentCurrentAvailabilityAndThe", {
          defaultValue:
            "Check whether the customer opted in, whether the offer is available and the latest delivery status. Staff can stop delivery. Only the customer can opt in again.",
        })}
      </p>
      <DirectoryFilters
        key={query}
        query={query}
        apply={apply}
        states={["active", "suppressed", "unsubscribed"]}
      />
      <p role="status" className="admin-directory-status">
        {done}
      </p>
      <DataTable<Alert>
        id="admin-alerts"
        label={t("directories.availabilitySubscriptions", {
          defaultValue: "Availability subscriptions",
        })}
        columns={columns}
        rows={rows}
        loading={resource.loading}
        error={
          resource.error
            ? t("admin:directories.filtersKept", {
                defaultValue: "Your filters are kept. {{error}}",
                error: errorMessage(resource.error, t, locale),
              })
            : null
        }
        onRetry={resource.reload}
        rowKey={(item) => item.subscription.id}
        rowName={(item) => item.subscription.label}
        // R-091 (round 11, J3): below 1024 a card, so the page never scrolls
        // sideways: the title link, the status, the customer and last sent.
        card={(item) => ({
          badge: (
            <StatusBadge tone={alertTone(item.subscription.state)}>
              {directoryState(item.subscription.state, t, true)}
            </StatusBadge>
          ),
          lines: [
            <>
              {/* K1: the "·" stays with the reference, never starting a line. */}
              <IdentityRef
                kind={t("admin:copy.customer", { defaultValue: "Customer" })}
                id={item.user_id}
                name={item.customer_name}
                person
              />
              {"\u00a0· "}
              {item.last_sent_at ? (
                <Trans
                  i18n={i18n}
                  t={t}
                  i18nKey="admin:directories.lastSentAt"
                  defaults={"Last\u00a0sent\u00a0<time>{{date}}</time>"}
                  values={{
                    date: localDateTime(item.last_sent_at, locale).replace(
                      /\s/g,
                      "\u00a0",
                    ),
                  }}
                  components={{ time: <time dateTime={item.last_sent_at} /> }}
                />
              ) : (
                t("directories.neverSent", { defaultValue: "Never sent" })
              )}
            </>,
          ],
        })}
        rowLink={(item) => ({
          to: record.href(item.subscription.id),
          label: item.subscription.label,
        })}
        rowActions={(item) => [
          {
            label: t("admin:copy.customerWallet", {
              defaultValue: "Customer wallet",
            }),
            to: `/admin/finance/wallets/${item.user_id}`,
          },
          ...(item.subscription.state === "active"
            ? [
                {
                  label: t("admin:copy.suppressEmails", {
                    defaultValue: "Suppress emails…",
                  }),
                  to: record.href(item.subscription.id),
                },
              ]
            : []),
        ]}
        empty={{
          title: t("admin:copy.noMatchingSubscriptions", {
            defaultValue: "No matching subscriptions",
          }),
          description: t("admin:copy.changeTheCustomerOrStatusFilter", {
            defaultValue: "Change the customer or status filter.",
          }),
        }}
        toolbar={
          <Action variant="secondary" onClick={resource.reload}>
            {t("directories.refreshAlerts", { defaultValue: "Refresh alerts" })}
          </Action>
        }
      />
      {resource.data && (
        <TablePagination
          count={resource.data.subscriptions.length}
          next={resource.data.next}
          noun={["subscription", "subscriptions"]}
          label={t("directories.subscriptionPages", {
            defaultValue: "Subscription pages",
          })}
        />
      )}
      <RecordDialog
        open={!!record.id && !!rows}
        found={!!selected}
        title={
          selected?.subscription.label ??
          t("admin:copy.subscription", { defaultValue: "Subscription" })
        }
        missing={t("admin:directories.subscriptionMissing", {
          defaultValue:
            "This subscription is not on the current page. Change the filters or page to find it.",
        })}
        onClose={record.close}
        fallbackFocus={heading}
      >
        {selected && (
          <>
            <dl className="admin-record-facts">
              <div>
                <dt>{t("directories.status", { defaultValue: "Status" })}</dt>
                <dd>
                  <StatusBadge tone={alertTone(selected.subscription.state)}>
                    {directoryState(selected.subscription.state, t, true)}
                  </StatusBadge>
                </dd>
              </div>
              <div>
                <dt>
                  {t("directories.customer", { defaultValue: "Customer" })}
                </dt>
                <dd className="data-table-mono">{selected.user_id}</dd>
              </div>
              <div>
                <dt>
                  {t("directories.consentVersion", {
                    defaultValue: "Consent version",
                  })}
                </dt>
                <dd>{selected.consent_version}</dd>
              </div>
              <div>
                <dt>
                  {t("directories.latestDelivery", {
                    defaultValue: "Latest delivery",
                  })}
                </dt>
                <dd>
                  {(selected.delivery_state
                    ? directoryState(selected.delivery_state, t)
                    : "") || t("admin:copy.none", { defaultValue: "None" })}
                  {selected.last_sent_at
                    ? ` · ${localDateTime(selected.last_sent_at, locale)}`
                    : ""}
                </dd>
              </div>
              {selected.suppression_reason && (
                <div>
                  <dt>
                    {t("directories.suppressionReason", {
                      defaultValue: "Suppression reason",
                    })}
                  </dt>
                  <dd>{suppressionReason(selected.suppression_reason, t)}</dd>
                </div>
              )}
            </dl>
            {selected.subscription.state === "active" && (
              <Form
                title={t("directories.suppressAvailabilityEmails", {
                  defaultValue: "Suppress availability emails",
                })}
                variant="destructive"
                submit={async () => {
                  await command(
                    "/admin/availability/" +
                      selected.subscription.id +
                      "/suppress",
                    { version: selected.subscription.version },
                  );
                  // The record's task is done: close it and say so on the list.
                  setDone(
                    t("admin:directories.stoppedFor", {
                      defaultValue: "Future deliveries stopped for {{label}}.",
                      label: selected.subscription.label,
                    }),
                  );
                  record.close();
                  resource.reload();
                }}
              >
                <Confirmation>
                  {t("directories.stopFutureDeliveriesForThisSubscription", {
                    defaultValue:
                      "Stop future deliveries for this subscription",
                  })}
                </Confirmation>
              </Form>
            )}
          </>
        )}
      </RecordDialog>
    </section>
  );
}
