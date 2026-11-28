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
import { pillText } from "../ui/list-rows";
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
function cleanup(file: MediaFile) {
  return file.state === "deleted"
    ? file.purged_at
      ? "Object purge confirmed"
      : "Object purge pending"
    : file.purged_at
      ? "Quarantine cleanup confirmed"
      : "Quarantine cleanup pending";
}
const size = (bytes: number) => `${bytes.toLocaleString("en-US")} bytes`;
const short = (id: string) => id.slice(0, 8);

/** The links to the record a file belongs to, kept with the list's filters. */
function sourceActions(file: MediaFile, query: string): RowAction[] {
  if (file.order_id)
    return [
      {
        label: "View source order",
        to: `/admin/orders/${file.order_id}?section=request`,
        state: { mediaSearch: query },
      },
    ];
  if (file.conversation_id)
    return [
      {
        label: "Open authorized conversation",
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
  const { query, apply } = useDirectoryFilters();
  const resource = useResource("/admin/media?" + query, mediaSchema);
  const record = useRecordParam("file");
  const heading = useRef<HTMLHeadingElement>(null);
  const files = resource.data?.files ?? null;
  const selected = files?.find((file) => file.id === record.id);
  const columns: Column<MediaFile>[] = [
    { key: "file", header: "File", cell: (file) => `File ${short(file.id)}` },
    {
      key: "state",
      header: "Status",
      cell: (file) => (
        <StatusBadge tone={fileTone(file.state)}>
          {pillText(file.state)}
        </StatusBadge>
      ),
      sortValue: (file) => file.state,
    },
    {
      key: "attachment",
      header: "Attachment",
      cell: (file) =>
        file.bound ? (
          "Bound evidence"
        ) : (
          <span className="data-table-quiet">Unattached upload</span>
        ),
    },
    { key: "type", header: "Type", cell: (file) => file.content_type },
    {
      key: "size",
      header: "Size",
      numeric: true,
      cell: (file) => size(file.size),
      sortValue: (file) => file.size,
    },
    {
      key: "uploader",
      header: "Uploader account",
      cell: (file) => <span className="data-table-mono">{file.user_id}</span>,
      defaultHidden: true,
    },
    { key: "cleanup", header: "Cleanup", cell: cleanup, defaultHidden: true },
    {
      key: "created",
      header: "Uploaded",
      cell: (file) => (
        <time dateTime={file.created_at}>{localDateTime(file.created_at)}</time>
      ),
      sortValue: (file) => file.created_at,
    },
  ];
  return (
    <section className="admin-directory">
      <h2 ref={heading} tabIndex={-1}>
        Private media lifecycle
      </h2>
      <p>
        Review scan and cleanup state. Retry restarts an exhausted scan; it
        never marks a file clean. Only unattached uploads can be removed here.
        Bound evidence follows the reviewed privacy and retention workflow.
        Actions require recent staff verification.
      </p>
      <DirectoryFilters
        key={query}
        query={query}
        apply={apply}
        customerLabel="Uploader account ID"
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
        label="Media files"
        columns={columns}
        rows={files}
        loading={resource.loading}
        error={
          resource.error
            ? `Your filters are kept. ${errorMessage(resource.error)}`
            : null
        }
        onRetry={resource.reload}
        rowKey={(file) => file.id}
        rowName={(file) => `File ${short(file.id)}`}
        rowLink={(file) => ({
          to: record.href(file.id),
          label: (
            <>
              File <span className="data-table-mono">{short(file.id)}</span>
            </>
          ),
        })}
        rowActions={(file) => [
          ...sourceActions(file, query),
          ...(!file.bound && file.state !== "deleted"
            ? [{ label: "Remove upload…", to: record.href(file.id) }]
            : []),
          ...(!file.bound && file.state === "queued"
            ? [{ label: "Retry scan…", to: record.href(file.id) }]
            : []),
        ]}
        empty={{
          title: "No matching media",
          description: "Change the account or status filter.",
        }}
        toolbar={
          <Action variant="secondary" onClick={resource.reload}>
            Refresh media
          </Action>
        }
      />
      {resource.data && (
        <TablePagination
          count={resource.data.files.length}
          next={resource.data.next}
          noun={["file", "files"]}
          label="Media pages"
        />
      )}
      <RecordDialog
        open={!!record.id && !!files}
        found={!!selected}
        title={`File ${short(record.id)}`}
        missing="This file is not on the current page. Change the filters or page to find it."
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
  const [source] = sourceActions(file, query);
  return (
    <>
      <dl className="admin-record-facts">
        <div>
          <dt>File ID</dt>
          <dd className="data-table-mono">{file.id}</dd>
        </div>
        <div>
          <dt>Status</dt>
          <dd>
            <StatusBadge tone={fileTone(file.state)}>
              {pillText(file.state)}
            </StatusBadge>
          </dd>
        </div>
        <div>
          <dt>Attachment</dt>
          <dd>{file.bound ? "Bound evidence" : "Unattached upload"}</dd>
        </div>
        <div>
          <dt>Type and size</dt>
          <dd>
            {file.content_type} · {size(file.size)}
          </dd>
        </div>
        <div>
          <dt>Uploader account</dt>
          <dd className="data-table-mono">{file.user_id}</dd>
        </div>
        <div>
          <dt>Cleanup</dt>
          <dd>{cleanup(file)}</dd>
        </div>
        <div>
          <dt>Uploaded</dt>
          <dd>{localDateTime(file.created_at)}</dd>
        </div>
        <div>
          <dt>Expires</dt>
          <dd>{localDateTime(file.expires_at)}</dd>
        </div>
      </dl>
      {source?.to ? (
        <p>
          <Link to={source.to} state={source.state}>
            {source.label}
          </Link>
        </p>
      ) : (
        <p>This upload is not attached to a source record.</p>
      )}
      {!file.bound && file.state !== "deleted" && (
        <Form
          title="Remove unattached upload"
          variant="destructive"
          submit={async () => {
            await command("/admin/media/" + file.id + "/remove", {});
            reload();
          }}
        >
          <Confirmation>
            Revoke this unattached file and queue object cleanup
          </Confirmation>
        </Form>
      )}
      {!file.bound && file.state === "queued" && (
        <Form
          title="Retry exhausted scan"
          variant="secondary"
          submit={async () => {
            await command("/admin/media/" + file.id + "/retry", {});
            reload();
          }}
        >
          <p>
            The server rejects retries while a scan is active or when the upload
            has expired.
          </p>
        </Form>
      )}
    </>
  );
}

/** "suppressed" → "Suppressed" (round 11, J3): statuses read as words. */
const alertStatus = (state: string) =>
  state ? state.charAt(0).toUpperCase() + state.slice(1) : state;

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
      header: "Subscription",
      cell: (item) => item.subscription.label,
    },
    {
      key: "state",
      header: "Status",
      cell: (item) => (
        <StatusBadge tone={alertTone(item.subscription.state)}>
          {alertStatus(item.subscription.state)}
        </StatusBadge>
      ),
      sortValue: (item) => item.subscription.state,
    },
    {
      key: "customer",
      header: "Customer",
      // J3: the 8-character reference (tooltip and copy), not the full UUID.
      cell: (item) => (
        <IdentityRef
          kind="Customer"
          id={item.user_id}
          name={item.customer_name}
        />
      ),
    },
    { key: "consent", header: "Consent", cell: (item) => item.consent_version },
    {
      key: "delivery",
      header: "Latest delivery",
      cell: (item) => item.delivery_state || "None",
    },
    {
      key: "sent",
      header: "Last sent",
      cell: (item) =>
        item.last_sent_at ? (
          <time dateTime={item.last_sent_at}>
            {localDateTime(item.last_sent_at)}
          </time>
        ) : (
          <span className="data-table-quiet">Never</span>
        ),
      sortValue: (item) => item.last_sent_at ?? "",
    },
  ];
  return (
    <section className="admin-directory">
      <h2 ref={heading} tabIndex={-1}>
        Availability consent and delivery
      </h2>
      <p>
        Inspect explicit consent, current availability and the latest delivery
        state. Staff can suppress delivery; only the customer can provide new
        consent.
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
        label="Availability subscriptions"
        columns={columns}
        rows={rows}
        loading={resource.loading}
        error={
          resource.error
            ? `Your filters are kept. ${errorMessage(resource.error)}`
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
              {alertStatus(item.subscription.state)}
            </StatusBadge>
          ),
          lines: [
            <>
              {/* K1: the "·" stays with the reference, never starting a line. */}
              <IdentityRef
                kind="Customer"
                id={item.user_id}
                name={item.customer_name}
              />
              {"\u00a0· "}
              {item.last_sent_at ? (
                <>
                  {"Last\u00a0sent\u00a0"}
                  <time dateTime={item.last_sent_at}>
                    {localDateTime(item.last_sent_at).replace(/\s/g, "\u00a0")}
                  </time>
                </>
              ) : (
                "Never sent"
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
            label: "Customer wallet",
            to: `/admin/finance/wallets/${item.user_id}`,
          },
          ...(item.subscription.state === "active"
            ? [
                {
                  label: "Suppress emails…",
                  to: record.href(item.subscription.id),
                },
              ]
            : []),
        ]}
        empty={{
          title: "No matching subscriptions",
          description: "Change the customer or status filter.",
        }}
        toolbar={
          <Action variant="secondary" onClick={resource.reload}>
            Refresh alerts
          </Action>
        }
      />
      {resource.data && (
        <TablePagination
          count={resource.data.subscriptions.length}
          next={resource.data.next}
          noun={["subscription", "subscriptions"]}
          label="Subscription pages"
        />
      )}
      <RecordDialog
        open={!!record.id && !!rows}
        found={!!selected}
        title={selected?.subscription.label ?? "Subscription"}
        missing="This subscription is not on the current page. Change the filters or page to find it."
        onClose={record.close}
        fallbackFocus={heading}
      >
        {selected && (
          <>
            <dl className="admin-record-facts">
              <div>
                <dt>Status</dt>
                <dd>
                  <StatusBadge tone={alertTone(selected.subscription.state)}>
                    {alertStatus(selected.subscription.state)}
                  </StatusBadge>
                </dd>
              </div>
              <div>
                <dt>Customer</dt>
                <dd className="data-table-mono">{selected.user_id}</dd>
              </div>
              <div>
                <dt>Consent version</dt>
                <dd>{selected.consent_version}</dd>
              </div>
              <div>
                <dt>Latest delivery</dt>
                <dd>
                  {selected.delivery_state || "None"}
                  {selected.last_sent_at
                    ? ` · ${localDateTime(selected.last_sent_at)}`
                    : ""}
                </dd>
              </div>
              {selected.suppression_reason && (
                <div>
                  <dt>Suppression reason</dt>
                  <dd>{selected.suppression_reason}</dd>
                </div>
              )}
            </dl>
            {selected.subscription.state === "active" && (
              <Form
                title="Suppress availability emails"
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
                    `Future deliveries stopped for ${selected.subscription.label}.`,
                  );
                  record.close();
                  resource.reload();
                }}
              >
                <Confirmation>
                  Stop future deliveries for this subscription
                </Confirmation>
              </Form>
            )}
          </>
        )}
      </RecordDialog>
    </section>
  );
}
