import { PhoneEditNote } from "../ui/editor-lock";
import { Trans } from "react-i18next";
import { directoryState, suppressionReason } from "./labels";
import { createFormatters } from "../i18n/format";
import type { Locale } from "../i18n/locale";
import { useI18n } from "../i18n/provider";
import { createTranslator, type Translator } from "../i18n/runtime";
import { useDirectoryFilters } from "./directory-filters";
import { useRef, useState, type ReactNode, type RefObject } from "react";
import { Link, useSearchParams } from "../portal-router";
import { z } from "../validation";
import { command, errorMessage } from "../identity/api";
import { localDateTime } from "../ui/data-table";
import { Dialog } from "../ui/primitives/dialog";
import { RegionError } from "../ui/feedback";
import { Note } from "../ui/note";
import type { ListTone } from "../ui/list-rows";
import { useResource } from "../orders/resource";
import { subscriptionSchema } from "../availability/model";
import {
  CardHead,
  Pill,
  StaffEmpty,
  StaffFilters,
  StaffPager,
} from "./staff-page";
import "./directories.css";

// Column widths (%) from the AdmMedia and AdmAlerts boards, 1280 and up.
const mediaWidths = [13, 10, 19, 13, 13, 13, 8];
const alertWidths = [18, 14, 13, 14, 12, 14];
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
      // none. Malformed, it is dropped (J1).
      customer_name: z.string().optional().catch(undefined),
    }),
  ),
  next: z.string(),
});
type MediaFile = z.infer<typeof fileSchema>;
type Alert = z.infer<typeof alertsSchema>["subscriptions"][number];

// Canvas pills: ready plain, rejected bad, queued (and in flight) warn.
const fileTone = (state: string): ListTone =>
  state === "rejected"
    ? "problem"
    : state === "ready" || state === "deleted"
      ? "closed"
      : "action";
/** Only rejected (quarantine) and deleted (object purge) files have cleanup. */
function cleanup(file: MediaFile, t: Translator = createTranslator("en")) {
  if (file.state === "deleted")
    return file.purged_at
      ? t("admin:copy.objectPurgeConfirmed", {
          defaultValue: "Object purge confirmed",
        })
      : t("admin:copy.objectPurgePending", {
          defaultValue: "Object purge pending",
        });
  if (file.state === "rejected")
    return file.purged_at
      ? t("admin:copy.quarantineCleanupConfirmed", {
          defaultValue: "Quarantine cleanup confirmed",
        })
      : t("admin:copy.quarantineCleanupPending", {
          defaultValue: "Quarantine cleanup pending",
        });
  return "—";
}
const size = (bytes: number, t: Translator, locale: Locale) =>
  t("admin:directories.bytes", {
    defaultValue: "{{countLabel}} bytes",
    countLabel: createFormatters(locale).formatNumber(bytes),
  });
const short = (id: string) => id.slice(0, 8);

/** The link to the record a file belongs to, kept with the list's filters. */
function sourceLink(file: MediaFile, t: Translator = createTranslator("en")) {
  if (file.order_id)
    return {
      label: t("admin:copy.viewSourceOrder", {
        defaultValue: "View source order",
      }),
      to: `/admin/orders/${file.order_id}?section=request`,
    };
  if (file.conversation_id)
    return {
      label: t("admin:copy.openAuthorizedConversation", {
        defaultValue: "Open authorized conversation",
      }),
      to: "/admin/support/" + file.conversation_id,
    };
  return null;
}

/**
 * The account and status filters and the list's refresh (canvas AdmMedia,
 * AdmAlerts). An incomplete account ID is never sent; the page says so.
 */
function DirectoryToolbar({
  searchLabel,
  states,
  refresh,
}: {
  searchLabel: string;
  states: readonly string[];
  refresh: ReactNode;
}) {
  const { t } = useI18n("admin");
  const [params] = useSearchParams();
  const { query, apply } = useDirectoryFilters();
  const applied = new URLSearchParams(query);
  const typed = params.get("customer") ?? "";
  const state = applied.get("state") ?? "";
  return (
    <>
      <div className="directory-toolbar">
        <StaffFilters
          label={t("directoryFilters.filterThisList", {
            defaultValue: "Filter this list",
          })}
          search={{
            key: "customer",
            label: searchLabel,
            value: typed,
            id: true,
          }}
          selects={[
            {
              key: "state",
              label: t("admin:copy.status", { defaultValue: "Status" }),
              value: state,
              options: [
                [
                  "",
                  t("admin:copy.allStatuses", { defaultValue: "All statuses" }),
                ],
                ...states.map(
                  (value) => [value, directoryState(value, t, true)] as const,
                ),
              ],
            },
          ]}
          apply={(key, value) => {
            apply(
              key === "customer" ? value : typed,
              key === "state" ? value : state,
            );
          }}
        />
        {refresh}
      </div>
      {typed && !applied.get("customer") && (
        <Note tone="warning">
          {t("admin:copy.enterACompleteAccountIDOrLeaveItBlankForAllAccounts", {
            defaultValue:
              "Enter a complete account ID, or leave it blank for all accounts.",
          })}
        </Note>
      )}
    </>
  );
}

/** A short staff confirmation (DESIGN §8.3): Cancel, then the action. */
function ConfirmDialog({
  title,
  confirmLabel,
  danger = false,
  busy,
  error,
  close,
  confirm,
  fallback,
  children,
}: {
  title: string;
  confirmLabel: string;
  danger?: boolean;
  busy: boolean;
  error: unknown;
  close: () => void;
  confirm: () => void;
  fallback: RefObject<HTMLElement | null>;
  children: ReactNode;
}) {
  const { t, locale } = useI18n("admin");
  return (
    <Dialog
      size="md"
      className="staff-dialog"
      title={title}
      closeLabel={t("ui:detailDialog.close", { defaultValue: "Close" })}
      closeDisabled={busy}
      initialFocus="heading"
      returnFocus
      fallbackFocus={fallback}
      onCancel={() => {
        if (!busy) close();
      }}
    >
      {children}
      {!!error && <Note tone="danger">{errorMessage(error, t, locale)}</Note>}
      <div className="staff-dialog-foot">
        <button
          type="button"
          className="btn"
          data-variant="quiet"
          disabled={busy}
          onClick={close}
        >
          {t("ui:listFilters.cancel", { defaultValue: "Cancel" })}
        </button>
        <button
          type="button"
          className="btn"
          data-variant={danger ? "danger" : "primary"}
          data-edit-entry
          disabled={busy}
          aria-busy={busy || undefined}
          onClick={confirm}
        >
          {confirmLabel}
        </button>
      </div>
    </Dialog>
  );
}

/** Runs one confirmed command: busy while it runs, its error kept. */
function useConfirmed<T>(done: (target: T) => void) {
  const [target, setTarget] = useState<T | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  return {
    target,
    busy,
    error,
    open: (next: T) => {
      setError(null);
      setTarget(next);
    },
    close: () => {
      setTarget(null);
    },
    run: async (path: string, body: object) => {
      if (target === null) return;
      setBusy(true);
      setError(null);
      try {
        await command(path, body);
        setTarget(null);
        done(target);
      } catch (cause) {
        setError(cause);
      } finally {
        setBusy(false);
      }
    },
  };
}

/**
 * Media directory (canvas AdmMedia): one row per upload with its source
 * record, and the remove and retry actions confirmed in a dialog. Both
 * require recent verification, which the shared step-up dialog asks for.
 */
export function MediaDirectory() {
  const { t, locale } = useI18n("admin");
  const { query } = useDirectoryFilters();
  const resource = useResource("/admin/media?" + query, mediaSchema);
  const refresh = useRef<HTMLButtonElement>(null);
  const [done, setDone] = useState("");
  const action = useConfirmed<{ kind: "remove" | "retry"; file: MediaFile }>(
    ({ file }) => {
      setDone(
        t("admin:directories.actionRecorded", {
          defaultValue: "Action recorded for {{id}}.",
          id: short(file.id),
        }),
      );
      resource.reload();
    },
  );
  const files = resource.data?.files;
  const heads = {
    file: t("admin:copy.file", { defaultValue: "File" }),
    state: t("admin:copy.status", { defaultValue: "Status" }),
    attachment: t("admin:copy.attachment", { defaultValue: "Attachment" }),
    type: t("directories.typeAndSize", { defaultValue: "Type and size" }),
    uploader: t("admin:copy.uploaderAccount", {
      defaultValue: "Uploader account",
    }),
    cleanup: t("admin:copy.cleanup", { defaultValue: "Cleanup" }),
    uploaded: t("admin:copy.uploaded", { defaultValue: "Uploaded" }),
  };
  const target = action.target;
  return (
    <div className="staff-page">
      <section className="ui-card" aria-labelledby="media-heading">
        <CardHead
          id="media-heading"
          title={t("directories.privateMediaLifecycle", {
            defaultValue: "Private media lifecycle",
          })}
        />
        <p className="staff-small staff-muted">
          {t("directories.reviewScanAndCleanupStateRetryRestarts", {
            defaultValue:
              "Review scan and cleanup state. Retry restarts an exhausted scan; it never marks a file clean. Only unattached uploads can be removed here. Bound evidence follows the reviewed privacy and retention workflow. Actions require recent staff verification.",
          })}
        </p>
        <DirectoryToolbar
          searchLabel={t("admin:directories.uploaderID", {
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
          refresh={
            <button
              ref={refresh}
              type="button"
              className="btn"
              data-variant="secondary"
              disabled={resource.loading}
              onClick={resource.reload}
            >
              {t("directories.refreshMedia", { defaultValue: "Refresh media" })}
            </button>
          }
        />
        {done && <Note>{done}</Note>}
        {resource.error ? (
          <RegionError
            error={resource.error}
            message={t("admin:directories.filtersKept", {
              defaultValue: "Your filters are kept. {{error}}",
              error: errorMessage(resource.error, t, locale),
            })}
            retry={resource.reload}
            busy={resource.loading}
          />
        ) : !files ? (
          <p className="staff-panel-line" role="status">
            {t("directories.loadingMedia", {
              defaultValue: "Loading media…",
            })}
          </p>
        ) : !files.length ? (
          <StaffEmpty
            icon="images"
            title={t("admin:copy.noMatchingMedia", {
              defaultValue: "No matching media",
            })}
          >
            {t("admin:copy.changeTheAccountOrStatusFilter", {
              defaultValue: "Change the account or status filter.",
            })}
          </StaffEmpty>
        ) : (
          <>
            <PhoneEditNote />
            <div className="staff-table-wrap">
              <table className="staff-t">
                <caption>
                  {t("directories.mediaFiles", { defaultValue: "Media files" })}
                </caption>
                <thead>
                  <tr>
                    {Object.values(heads).map((head, index) => (
                      <th key={head} scope="col" data-w={mediaWidths.at(index)}>
                        {head}
                      </th>
                    ))}
                    <th scope="col" data-end data-w="11">
                      <span className="ui-visually-hidden">
                        {t("ui:dataTable.actions", { defaultValue: "Actions" })}
                      </span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {files.map((file) => {
                    const source = sourceLink(file, t);
                    const removable = !file.bound && file.state !== "deleted";
                    const retryable = !file.bound && file.state === "queued";
                    return (
                      <tr key={file.id}>
                        <td data-label={heads.file}>
                          <span className="staff-mono">{short(file.id)}</span>
                        </td>
                        <td data-label={heads.state}>
                          <Pill tone={fileTone(file.state)}>
                            {directoryState(file.state, t, true)}
                          </Pill>
                        </td>
                        <td data-label={heads.attachment}>
                          <span className="staff-cell">
                            <span>
                              {file.bound
                                ? t("admin:copy.boundEvidence", {
                                    defaultValue: "Bound evidence",
                                  })
                                : t("directories.unattachedUpload", {
                                    defaultValue: "Unattached upload",
                                  })}
                            </span>
                            {source && (
                              <Link
                                to={source.to}
                                state={{ mediaSearch: query }}
                              >
                                {source.label}
                              </Link>
                            )}
                          </span>
                        </td>
                        <td data-label={heads.type}>
                          <span className="staff-small">
                            {file.content_type} · {size(file.size, t, locale)}
                          </span>
                        </td>
                        <td data-label={heads.uploader}>
                          <span className="staff-mono">{file.user_id}</span>
                        </td>
                        <td data-label={heads.cleanup}>
                          <span className="staff-small">
                            {cleanup(file, t)}
                          </span>
                        </td>
                        <td data-label={heads.uploaded}>
                          <time
                            className="staff-small staff-subtle staff-num"
                            dateTime={file.created_at}
                          >
                            {localDateTime(file.created_at, locale)}
                          </time>
                        </td>
                        <td data-label="" data-end>
                          {(removable || retryable) && (
                            <div className="staff-row-buttons" data-edit-entry>
                              {removable && (
                                <button
                                  type="button"
                                  className="btn"
                                  data-variant="danger"
                                  data-size="sm"
                                  aria-label={t(
                                    "admin:directories.removeUploadFor",
                                    {
                                      defaultValue: "Remove upload {{id}}",
                                      id: short(file.id),
                                    },
                                  )}
                                  onClick={() => {
                                    action.open({ kind: "remove", file });
                                  }}
                                >
                                  <span className="staff-btn-text">
                                    {t("admin:copy.removeUpload", {
                                      defaultValue: "Remove upload…",
                                    })}
                                  </span>
                                </button>
                              )}
                              {retryable && (
                                <button
                                  type="button"
                                  className="btn"
                                  data-variant="secondary"
                                  data-size="sm"
                                  aria-label={t(
                                    "admin:directories.retryScanFor",
                                    {
                                      defaultValue: "Retry scan {{id}}",
                                      id: short(file.id),
                                    },
                                  )}
                                  onClick={() => {
                                    action.open({ kind: "retry", file });
                                  }}
                                >
                                  <span className="staff-btn-text">
                                    {t("admin:copy.retryScan", {
                                      defaultValue: "Retry scan…",
                                    })}
                                  </span>
                                </button>
                              )}
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <StaffPager
              label={t("directories.mediaPages", {
                defaultValue: "Media pages",
              })}
              count={files.length}
              next={resource.data?.next ?? ""}
              nextLabel={t("ui:dataTable.next", { defaultValue: "Next" })}
            />
          </>
        )}
      </section>
      {target?.kind === "remove" && (
        <ConfirmDialog
          title={t("directories.removeUnattachedUpload", {
            defaultValue: "Remove unattached upload",
          })}
          confirmLabel={t(
            "directories.revokeThisUnattachedFileAndQueueObject",
            {
              defaultValue:
                "Revoke this unattached file and queue object cleanup",
            },
          )}
          danger
          busy={action.busy}
          error={action.error}
          close={action.close}
          fallback={refresh}
          confirm={() =>
            void action.run(`/admin/media/${target.file.id}/remove`, {})
          }
        >
          {/* An unbound upload can still belong to a conversation (as on main). */}
          {(() => {
            const source = sourceLink(target.file, t);
            return source ? (
              <p>
                <Link to={source.to}>{source.label}</Link>
              </p>
            ) : (
              <p className="staff-muted">
                {t("directories.thisUploadIsNotAttachedToA", {
                  defaultValue:
                    "This upload is not attached to a source record.",
                })}
              </p>
            );
          })()}
          <dl className="staff-facts directory-dialog-facts">
            <div>
              <dt>{heads.file}</dt>
              <dd className="staff-mono">{target.file.id}</dd>
            </div>
            <div>
              <dt>{t("directories.expires", { defaultValue: "Expires" })}</dt>
              <dd>{localDateTime(target.file.expires_at, locale)}</dd>
            </div>
          </dl>
        </ConfirmDialog>
      )}
      {target?.kind === "retry" && (
        <ConfirmDialog
          title={t("directories.retryExhaustedScan", {
            defaultValue: "Retry exhausted scan",
          })}
          confirmLabel={t("directories.retryExhaustedScan", {
            defaultValue: "Retry exhausted scan",
          })}
          busy={action.busy}
          error={action.error}
          close={action.close}
          fallback={refresh}
          confirm={() =>
            void action.run(`/admin/media/${target.file.id}/retry`, {})
          }
        >
          <p className="staff-muted">
            {t("directories.theServerRejectsRetriesWhileAScan", {
              defaultValue:
                "The server rejects retries while a scan is active or when the upload has expired.",
            })}
          </p>
        </ConfirmDialog>
      )}
    </div>
  );
}

// Canvas pills: active act, suppressed warn, unsubscribed plain.
const alertTone = (state: string): ListTone =>
  state === "active" ? "done" : state === "suppressed" ? "action" : "closed";

/**
 * Availability alerts (canvas AdmAlerts): one row per subscription with
 * consent and delivery; staff can stop delivery after a confirmation. Only
 * the customer can give new consent.
 */
export function AlertDirectory() {
  const { t, locale, i18n } = useI18n("admin");
  const { query } = useDirectoryFilters();
  const resource = useResource("/admin/availability?" + query, alertsSchema);
  const refresh = useRef<HTMLButtonElement>(null);
  const [done, setDone] = useState("");
  const suppress = useConfirmed<Alert>((item) => {
    setDone(
      t("admin:directories.stoppedFor", {
        defaultValue: "Future deliveries stopped for {{label}}.",
        label: item.subscription.label,
      }),
    );
    resource.reload();
  });
  const rows = resource.data?.subscriptions;
  const heads = {
    label: t("admin:copy.subscription", { defaultValue: "Subscription" }),
    customer: t("admin:copy.customer", { defaultValue: "Customer" }),
    state: t("admin:copy.status", { defaultValue: "Status" }),
    consent: t("admin:copy.consent", { defaultValue: "Consent" }),
    delivery: t("admin:copy.latestDelivery", {
      defaultValue: "Latest delivery",
    }),
    sent: t("admin:copy.lastSent", { defaultValue: "Last sent" }),
  };
  const neverSent = t("directories.neverSent", { defaultValue: "Never sent" });
  const delivery = (item: Alert) =>
    (item.delivery_state ? directoryState(item.delivery_state, t, true) : "") ||
    neverSent;
  const customer = (item: Alert) => (
    <Link to={`/admin/customers/${encodeURIComponent(item.user_id)}`}>
      <bdi>
        {item.customer_name?.trim() ||
          t("ui:identityRef.noName", { defaultValue: "No name" })}
      </bdi>
    </Link>
  );
  const target = suppress.target;
  return (
    <div className="staff-page">
      <section className="ui-card" aria-labelledby="alerts-heading">
        <CardHead
          id="alerts-heading"
          title={t("directories.availabilityConsentAndDelivery", {
            defaultValue: "Availability consent and delivery",
          })}
        />
        <p className="staff-small staff-muted">
          {t("directories.inspectExplicitConsentCurrentAvailabilityAndThe", {
            defaultValue:
              "Check whether the customer opted in, whether the offer is available and the latest delivery status. Staff can stop delivery. Only the customer can opt in again.",
          })}
        </p>
        <DirectoryToolbar
          searchLabel={t("copy.customerID", { defaultValue: "Customer ID" })}
          states={["active", "suppressed", "unsubscribed"]}
          refresh={
            <button
              ref={refresh}
              type="button"
              className="btn"
              data-variant="secondary"
              disabled={resource.loading}
              onClick={resource.reload}
            >
              {t("directories.refreshAlerts", {
                defaultValue: "Refresh alerts",
              })}
            </button>
          }
        />
        {done && <Note>{done}</Note>}
        {resource.error ? (
          <RegionError
            error={resource.error}
            message={t("admin:directories.filtersKept", {
              defaultValue: "Your filters are kept. {{error}}",
              error: errorMessage(resource.error, t, locale),
            })}
            retry={resource.reload}
            busy={resource.loading}
          />
        ) : !rows ? (
          <p className="staff-panel-line" role="status">
            {t("directories.loadingAlerts", {
              defaultValue: "Loading subscriptions…",
            })}
          </p>
        ) : !rows.length ? (
          <StaffEmpty
            icon="bell"
            title={t("admin:copy.noMatchingSubscriptions", {
              defaultValue: "No matching subscriptions",
            })}
          >
            {t("admin:copy.changeTheCustomerOrStatusFilter", {
              defaultValue: "Change the customer or status filter.",
            })}
          </StaffEmpty>
        ) : (
          <>
            <PhoneEditNote />
            <div className="staff-table-wrap">
              <table className="staff-t">
                <caption>
                  {t("directories.availabilitySubscriptions", {
                    defaultValue: "Availability subscriptions",
                  })}
                </caption>
                <thead>
                  <tr>
                    {Object.values(heads).map((head, index) => (
                      <th key={head} scope="col" data-w={alertWidths.at(index)}>
                        {head}
                      </th>
                    ))}
                    <th scope="col" data-end data-w="15">
                      <span className="ui-visually-hidden">
                        {t("ui:dataTable.actions", { defaultValue: "Actions" })}
                      </span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((item) => (
                    <tr key={item.subscription.id}>
                      <td data-label={heads.label}>
                        {item.subscription.label}
                      </td>
                      <td data-label={heads.customer}>{customer(item)}</td>
                      <td data-label={heads.state}>
                        <Pill tone={alertTone(item.subscription.state)}>
                          {directoryState(item.subscription.state, t, true)}
                        </Pill>
                        {item.suppression_reason && (
                          <span className="staff-small staff-subtle staff-cell-note">
                            {t("directories.suppressionReasonLine", {
                              defaultValue: "Reason: {{reason}}",
                              reason: suppressionReason(
                                item.suppression_reason,
                                t,
                              ),
                            })}
                          </span>
                        )}
                      </td>
                      <td data-label={heads.consent}>
                        <span className="staff-mono staff-nowrap">
                          {item.consent_version}
                        </span>
                      </td>
                      <td data-label={heads.delivery}>
                        <span className="staff-small">{delivery(item)}</span>
                      </td>
                      <td data-label={heads.sent}>
                        <span className="staff-small staff-subtle">
                          {item.last_sent_at ? (
                            <Trans
                              i18n={i18n}
                              t={t}
                              i18nKey="admin:directories.lastSentAt"
                              defaults={"Last sent <time>{{date}}</time>"}
                              values={{
                                date: localDateTime(
                                  item.last_sent_at,
                                  locale,
                                ).replace(/\s/g, " "),
                              }}
                              components={{
                                time: <time dateTime={item.last_sent_at} />,
                              }}
                            />
                          ) : (
                            neverSent
                          )}
                        </span>
                      </td>
                      <td data-label="" data-end>
                        {item.subscription.state === "active" && (
                          <button
                            type="button"
                            className="btn"
                            data-variant="secondary"
                            data-size="sm"
                            data-edit-entry
                            aria-label={t("admin:directories.suppressFor", {
                              defaultValue: "Suppress emails for {{label}}",
                              label: item.subscription.label,
                            })}
                            onClick={() => {
                              suppress.open(item);
                            }}
                          >
                            <span className="staff-btn-text">
                              {t("admin:copy.suppressEmails", {
                                defaultValue: "Suppress emails…",
                              })}
                            </span>
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <StaffPager
              label={t("directories.subscriptionPages", {
                defaultValue: "Subscription pages",
              })}
              count={rows.length}
              next={resource.data?.next ?? ""}
              nextLabel={t("ui:dataTable.next", { defaultValue: "Next" })}
            />
          </>
        )}
      </section>
      {target && (
        <ConfirmDialog
          title={t("directories.suppressAvailabilityEmails", {
            defaultValue: "Suppress availability emails",
          })}
          confirmLabel={t(
            "directories.stopFutureDeliveriesForThisSubscription",
            {
              defaultValue: "Stop future deliveries for this subscription",
            },
          )}
          danger
          busy={suppress.busy}
          error={suppress.error}
          close={suppress.close}
          fallback={refresh}
          confirm={() =>
            void suppress.run(
              `/admin/availability/${target.subscription.id}/suppress`,
              { version: target.subscription.version },
            )
          }
        >
          <dl className="staff-facts directory-dialog-facts">
            <div>
              <dt>{heads.label}</dt>
              <dd>{target.subscription.label}</dd>
            </div>
            <div>
              <dt>{heads.customer}</dt>
              <dd>{customer(target)}</dd>
            </div>
            <div>
              <dt>{heads.state}</dt>
              <dd>
                <Pill tone={alertTone(target.subscription.state)}>
                  {directoryState(target.subscription.state, t, true)}
                </Pill>
              </dd>
            </div>
            <div>
              <dt>{heads.delivery}</dt>
              <dd>{delivery(target)}</dd>
            </div>
          </dl>
        </ConfirmDialog>
      )}
    </div>
  );
}
