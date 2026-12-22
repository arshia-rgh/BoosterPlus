import { Trans } from "react-i18next";
import { privacyLabel, holdReason } from "./labels";
import { useI18n } from "../i18n/provider";
import { Disclosure } from "../ui/primitives/disclosure";
import { Card } from "../ui/primitives/surfaces";
import { Dialog } from "../ui/primitives/dialog";
import { SegmentedControl } from "../ui/primitives/segmented-control";
import { Button } from "../ui/primitives";
import { Note } from "../ui/note";
import { Icon } from "../ui/icon";
import { ListPill, type ListTone } from "../ui/list-rows";
import { RegionError } from "../ui/feedback";
import { PhoneEditNote } from "../ui/editor-lock";
import { useRefreshOnReturn } from "../ui/refresh-on-return";
import { LocalTime } from "../ui/local-time";
import { Confirmation } from "../ui/form-validation";
import { useId, useState } from "react";
import { SelectedValueContext } from "../ui/selected-value-context";
import { Link } from "../portal-router";
import { z } from "../validation";
import { Text } from "../catalog/controls";
import { Form, value } from "../identity/identity";
import { post } from "../identity/api";
import { useResource } from "../orders/resource";
import { contentSchema, retentionSchema } from "../site/model";
import "./privacy.css";
export const requestSchema = z.object({
  manual_hold: z.boolean(),
  id: z.string(),
  user_id: z.string(),
  version: z.number().int(),
  state: z.string(),
  policy_id: z.string(),
  reviewed_policy_id: z.string(),
  hold_reason: z.string(),
  eligible_at: z.string().nullable(),
  created_at: z.string(),
  updated_at: z.string(),
});
const listingSchema = z.object({
  requests: z.array(requestSchema),
  next: z.string(),
});
const exportSchema = z.object({
  section: z.string(),
  records: z.array(z.record(z.string(), z.unknown())).max(100),
  next: z.string(),
  audit_id: z.string(),
  observed_at: z.string(),
});
const sections = [
  "profile",
  "orders",
  "quotes",
  "contracts",
  "order_events",
  "submissions",
  "submission_events",
  "offers",
  "conversations",
  "messages",
  "forms",
  "receipts",
  "wallet_entries",
  "wallet_topups",
  "wallet_withdrawals",
  "wallet_conversions",
  "wallet_grants",
  "seller_settlements",
  "transfers",
  "reviews",
  "favorites",
  "alerts",
  "notifications",
  "cases",
  "case_events",
  "bookings",
  "media",
  "videos",
  "fulfillment",
] as const;
const boosterSections = [
  "profile",
  "wallet_entries",
  "wallet_withdrawals",
  "booster_agreements",
  "booster_releases",
  "booster_pay_events",
] as const;
export function DataExport({ booster = false }: { booster?: boolean }) {
  const { t, formatNumber } = useI18n("privacy");
  const categoryId = useId();
  const [section, setSection] = useState<string>("profile"),
    [next, setNext] = useState(""),
    [message, setMessage] = useState<{
      count: number;
      audit: string;
      more: boolean;
    } | null>(null);
  return (
    <Form
      title={t("pages.downloadYourData", {
        defaultValue: "Download your data",
      })}
      // On the booster wallet, Withdraw is the view's one primary (#636);
      // the customer board draws it secondary, with an icon.
      variant="secondary"
      {...(booster ? {} : { icon: <Icon name="tray-arrow-down" /> })}
      label={
        next
          ? t("privacy:copy.downloadNextPage", {
              defaultValue: "Download next page",
            })
          : t("privacy:copy.downloadSelectedCategory", {
              defaultValue: "Download selected category",
            })
      }
      submit={async () => {
        const page = await post(
          booster ? "/booster/privacy/export" : "/privacy/export",
          { section, after: next },
          exportSchema,
        );
        const url = URL.createObjectURL(
          new Blob([JSON.stringify(page, null, 2) + "\n"], {
            type: "application/json",
          }),
        );
        const link = document.createElement("a");
        link.href = url;
        link.download = "playora-personal-" + section + ".json";
        document.body.append(link);
        link.click();
        link.remove();
        window.setTimeout(() => {
          URL.revokeObjectURL(url);
        }, 1000);
        setNext(page.next);
        setMessage({
          count: page.records.length,
          audit: page.audit_id,
          more: Boolean(page.next),
        });
      }}
    >
      <p className="privacy-hint">
        {t("pages.downloadYourDataOneCategoryAtA", {
          defaultValue:
            "Download your data one category at a time (up to 100 records each). Exports contain personal information, so store them privately.",
        })}
      </p>
      <label className="privacy-category">
        {t("privacy:messages.dataCategory", { defaultValue: "Data category" })}
        <select
          id={categoryId}
          value={section}
          onChange={(event) => {
            setSection(event.target.value);
            setNext("");
            setMessage(null);
          }}
        >
          {(booster ? boosterSections : sections).map((item) => (
            <option key={item} value={item}>
              {privacyLabel(item, t)}
            </option>
          ))}
        </select>
        <SelectedValueContext selectId={categoryId} value={section} />
      </label>
      <p role="status" className="privacy-export-status">
        {message &&
          (message.more
            ? t("privacy:messages.downloadMore", {
                defaultValue:
                  "{{countLabel}} records downloaded. Audit {{audit}}. More records remain in this category.",
                count: message.count,
                countLabel: formatNumber(message.count),
                audit: message.audit,
              })
            : t("privacy:messages.downloadComplete", {
                defaultValue:
                  "{{countLabel}} records downloaded. Audit {{audit}}. Category complete; select another category to continue.",
                count: message.count,
                countLabel: formatNumber(message.count),
                audit: message.audit,
              }))}
      </p>
    </Form>
  );
}

/** The admin page header's pill beside the h1 (AdmPrivacy board). */
export function OwnerPill() {
  const { t } = useI18n("privacy");
  return (
    <ListPill tone="closed">
      {t("privacy:copy.owner", { defaultValue: "Owner" })}
    </ListPill>
  );
}

type PrivacyRequest = z.infer<typeof requestSchema>;
type Translate = ReturnType<typeof useI18n>["t"];

// Whose move it is: a new request waits on the owner (amber on the staff
// board) and a hold is a caution (DESIGN §3.6 "On hold"); ended requests are
// neutral; the rest are in progress.
const tone = (state: string, admin: boolean): ListTone =>
  ["completed", "cancelled"].includes(state)
    ? "closed"
    : state === "held" || (admin && state === "requested")
      ? "action"
      : "working";

const actionLabels = (t: Translate) =>
  new Map([
    [
      "review",
      t("privacy:copy.recheckHoldsAndRetention", {
        defaultValue: "Recheck holds and retention",
      }),
    ],
    [
      "hold",
      t("privacy:copy.placeOwnerHold", { defaultValue: "Place owner hold" }),
    ],
    [
      "release_hold",
      t("privacy:copy.releaseOwnerHold", {
        defaultValue: "Release owner hold",
      }),
    ],
    [
      "erase",
      t("privacy:copy.eraseEligibleData", {
        defaultValue: "Erase eligible data",
      }),
    ],
    [
      "finalize",
      t("privacy:copy.confirmFilePurge", {
        defaultValue: "Confirm file purge",
      }),
    ],
  ]);

// IDs keep their own direction inside Arabic sentences.
const mono = <bdi dir="ltr" className="mono" />;
// Server text inside a translated sentence keeps its own direction too.
const isolate = (text: string) => "\u2068" + text + "\u2069";

export default function Privacy({ admin = false }: { admin?: boolean }) {
  const { t, i18n, formatNumber } = useI18n("privacy");
  const [after, setAfter] = useState("");
  const [selected, setSelected] = useState("");
  const [result, setResult] = useState<{
    id: string;
    action: string;
    state: string;
  } | null>(null);
  const base = admin ? "/admin/privacy/requests" : "/privacy/requests",
    resource = useResource(
      base + "?after=" + encodeURIComponent(after),
      listingSchema,
    ),
    policy = useResource("/site/retention", contentSchema);
  // R-013: no standing refresh; it re-reads on focus and visibility.
  useRefreshOnReturn(resource.reload);
  const parsed = retentionSchema.safeParse(policy.data?.data),
    enabled = parsed.success && parsed.data.enabled,
    // The policy has not answered yet: what its text would push down keeps
    // its place unseen, so nothing on screen moves.
    waiting = policy.loading && !policy.data && policy.error == null,
    policyID = policy.data?.release_id ?? "",
    requests = resource.data?.requests,
    next = resource.data?.next ?? "";
  const holds = t("pages.activeOrdersDisputesUnsettledPayoutsInventoryAnd", {
    defaultValue:
      "Active orders, disputes, unsettled payouts, inventory and unresolved support hold deletion. Owner review and all retention deadlines must pass. Financial agreements, dispute evidence and audit history remain preserved under the approved policy. File cleanup is tracked separately; backups follow the operator's published policy.",
  });
  const loadingPolicy = t("privacy:copy.loadingRetentionPolicy", {
    defaultValue: "Loading retention policy…",
  });
  const facts = parsed.success ? (
    <>
      <strong>
        {t("privacy:messages.retentionPolicy", {
          defaultValue: "Retention policy · {{label}}",
          label: isolate(policy.data?.label ?? ""),
        })}
      </strong>
      <span className="privacy-small">
        {t("privacy:messages.minimumDays", {
          defaultValue:
            "Minimum days: financial {{financial}}; disputes {{disputes}}; audit {{audit}}; support {{support}}; request grace {{grace}}.",
          financial: formatNumber(parsed.data.financial_days),
          disputes: formatNumber(parsed.data.dispute_days),
          audit: formatNumber(parsed.data.audit_days),
          support: formatNumber(parsed.data.support_days),
          grace: formatNumber(parsed.data.grace_days),
        })}
      </span>
      <span className="privacy-small privacy-subtle">
        {t("privacy:messages.backupPolicy", {
          defaultValue: "Backup policy: {{policy}}",
          policy: isolate(parsed.data.backup_policy),
        })}
      </span>
    </>
  ) : (
    <p role="status" className="privacy-small">
      {loadingPolicy}
    </p>
  );
  const policyError = policy.error != null && (
    <RegionError
      error={policy.error}
      message={t("pages.couldNotLoadRetentionPolicy", {
        defaultValue: "We couldn’t load the retention policy.",
      })}
      retry={policy.reload}
      busy={policy.loading}
    />
  );
  const listState = resource.error ? (
    <RegionError
      error={resource.error}
      message={t("pages.couldNotLoadPrivacyRequests", {
        defaultValue: "We couldn’t load the privacy requests.",
      })}
      retry={resource.reload}
      busy={resource.loading}
    />
  ) : requests?.length === 0 ? (
    <p className="ui-panel privacy-muted">
      {t("pages.noPrivacyRequests", { defaultValue: "No privacy requests." })}
    </p>
  ) : null;
  const pager = (after || next) && (
    <div className="privacy-pager">
      <Button
        variant="secondary"
        data-size="sm"
        disabled={!after}
        onClick={() => {
          setAfter("");
        }}
      >
        <Icon name="arrow-left" size="sm" directional />
        {t("pages.firstPrivacyRequests", {
          defaultValue: "First privacy requests",
        })}
      </Button>
      <Button
        variant="secondary"
        data-size="sm"
        disabled={!next}
        onClick={() => {
          setAfter(next);
        }}
      >
        {t("pages.nextPrivacyRequests", {
          defaultValue: "Next privacy requests",
        })}
        <Icon name="arrow-right" size="sm" directional />
      </Button>
    </div>
  );
  const earliest = (request: PrivacyRequest) =>
    request.eligible_at && (
      <Trans
        i18n={i18n}
        t={t}
        i18nKey="privacy:messages.earliest"
        defaults="Earliest retention date: <time/>. Active records are rechecked before erasure."
        components={{ time: <LocalTime value={request.eligible_at} /> }}
      />
    );
  const erasing = t("pages.liveDataErasureHasStartedPrivateFileCleanup", {
    defaultValue:
      "Live-data erasure has started. Private file cleanup is pending; retained evidence and backups follow the published policy. This request can no longer be cancelled.",
  });

  if (!admin) {
    return (
      <div className="privacy">
        <p className="privacy-lead">
          {t("privacy:copy.lead", {
            defaultValue:
              "Download your data or ask us to delete your account.",
          })}
        </p>
        <Card className="privacy-card privacy-export">
          <DataExport />
        </Card>
        <Card className="privacy-card">
          <h2>
            {t("privacy:copy.dataControlsAndRetention", {
              defaultValue: "Data controls and retention",
            })}
          </h2>
          <p className="privacy-small privacy-muted">
            {t("privacy:copy.retentionSummary", {
              defaultValue:
                "We keep order and wallet records for the periods in our retention policy.",
            })}
          </p>
          {policyError}
          {(parsed.success || policy.loading) && (
            <Disclosure
              className="privacy-policy"
              triggerClassName="privacy-link"
              summary={t("privacy:copy.retentionPolicy", {
                defaultValue: "Retention policy",
              })}
            >
              <div className="ui-panel privacy-panel">
                {facts}
                {parsed.success && (
                  <div className="legal-text" dir="auto">
                    {parsed.data.policy_text}
                  </div>
                )}
                {enabled && <p className="privacy-small">{holds}</p>}
                <Link className="privacy-link" to="/policies/privacy">
                  {t("privacy:copy.readPrivacyPolicy", {
                    defaultValue: "Read our privacy policy",
                  })}
                </Link>
              </div>
            </Disclosure>
          )}
        </Card>
        <Card className="privacy-card">
          <Form
            title={t("pages.requestAccountDeletion", {
              defaultValue: "Request account deletion",
            })}
            variant="destructive"
            // Customer deletion stays off until the published policy enables it.
            disabled={!enabled}
            submit={async () => {
              await post(
                base,
                { policy_id: policy.data?.release_id, accept: true },
                requestSchema,
              );
              resource.reload();
            }}
          >
            {!enabled && (
              <div className="privacy-slot">
                {/* Not a live region: the policy panel announces the wait. */}
                {waiting && (
                  <p className="privacy-small privacy-muted">{loadingPolicy}</p>
                )}
                <div data-waiting={waiting}>
                  <Note tone="info">
                    {t("pages.accountDeletionRequestsAreCurrentlyUnavailable", {
                      defaultValue:
                        "Account deletion requests are currently unavailable.",
                    })}
                  </Note>
                </div>
              </div>
            )}
            <Confirmation>
              {t("pages.iReadTheCurrentRetentionPolicyAnd", {
                defaultValue:
                  "I read the current retention policy and request removal of my profile and eligible private content, subject to its retained-evidence and backup rules.",
              })}
            </Confirmation>
          </Form>
        </Card>
        <Card className="privacy-card">
          <h2>
            {t("privacy:copy.yourRequests", { defaultValue: "Your requests" })}
          </h2>
          {listState}
          {!!requests?.length && (
            <table className="privacy-table">
              <thead>
                <tr>
                  <th scope="col">
                    {t("privacy:copy.columnRequest", {
                      defaultValue: "Request",
                    })}
                  </th>
                  <th scope="col">
                    {t("privacy:copy.columnStatus", { defaultValue: "Status" })}
                  </th>
                  <th scope="col">
                    {t("privacy:copy.columnDate", { defaultValue: "Date" })}
                  </th>
                  <th scope="col">
                    <span className="visually-hidden">
                      {t("privacy:copy.columnAction", {
                        defaultValue: "Action",
                      })}
                    </span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {requests.map((request) => (
                  <tr key={request.id}>
                    <td>
                      <span className="privacy-cell">
                        {t("privacy:copy.accountDeletion", {
                          defaultValue: "Account deletion",
                        })}
                        <bdi
                          dir="ltr"
                          className="mono privacy-small privacy-subtle"
                          title={request.id}
                        >
                          {request.id.slice(0, 8)}
                        </bdi>
                        {request.hold_reason && (
                          <span
                            className="privacy-small privacy-muted"
                            dir="auto"
                          >
                            {holdReason(request.hold_reason, t)}
                          </span>
                        )}
                        {request.eligible_at && (
                          <span className="privacy-small privacy-muted">
                            {earliest(request)}
                          </span>
                        )}
                        {request.state === "erased_pending_files" && (
                          <span className="privacy-small privacy-muted">
                            {erasing}
                          </span>
                        )}
                      </span>
                    </td>
                    <td
                      data-label={t("privacy:copy.columnStatus", {
                        defaultValue: "Status",
                      })}
                    >
                      <ListPill tone={tone(request.state, false)}>
                        {privacyLabel(request.state, t)}
                      </ListPill>
                    </td>
                    <td
                      data-label={t("privacy:copy.columnDate", {
                        defaultValue: "Date",
                      })}
                    >
                      <LocalTime value={request.created_at} style="date" />
                    </td>
                    <td className="privacy-table-action">
                      {![
                        "completed",
                        "cancelled",
                        "erased_pending_files",
                      ].includes(request.state) && (
                        <CancelRequest
                          key={`${request.id}:${String(request.version)}`}
                          request={request}
                          base={base}
                          policyID={policyID}
                          reload={resource.reload}
                        />
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {pager}
        </Card>
      </div>
    );
  }

  const current =
    requests?.find((request) => request.id === selected) ?? requests?.[0];
  const labels = actionLabels(t);
  return (
    <div className="privacy">
      <h2 className="privacy-section">
        {t("privacy:copy.privacyRequestReview", {
          defaultValue: "Privacy request review",
        })}
      </h2>
      <Card className="privacy-card">
        <h2>
          {t("privacy:copy.dataControlsAndRetention", {
            defaultValue: "Data controls and retention",
          })}
        </h2>
        <p className="privacy-small privacy-muted">{holds}</p>
        {policyError}
        {(parsed.success || policy.loading) && (
          <div className="ui-panel privacy-panel">
            {facts}
            {/* Every action asks the reviewer to confirm the current policy, so it stays in view. */}
            {parsed.success && (
              <div className="legal-text" dir="auto">
                {parsed.data.policy_text}
              </div>
            )}
          </div>
        )}
        <Link
          className="privacy-link"
          data-waiting={waiting}
          to="/admin/content?kind=retention&section=editor"
        >
          {t("pages.manageOwnerRetentionPolicy", {
            defaultValue: "Manage owner retention policy",
          })}
        </Link>
      </Card>
      <div className="privacy-grid" data-waiting={waiting}>
        <Card className="privacy-card">
          <h2>
            {t("privacy:copy.requestsAwaitingActionAndHistory", {
              defaultValue: "Requests awaiting action and history",
            })}
          </h2>
          {listState}
          {!!requests?.length && (
            <ul className="privacy-rail">
              {requests.map((request) => (
                <li key={request.id}>
                  <button
                    type="button"
                    className="privacy-rail-item"
                    aria-pressed={request.id === current?.id}
                    title={request.id}
                    onClick={() => {
                      setSelected(request.id);
                    }}
                  >
                    <span className="privacy-cell">
                      <span>
                        <Trans
                          i18n={i18n}
                          t={t}
                          i18nKey="privacy:messages.requestId"
                          defaults="Request <id>{{id}}</id>"
                          values={{ id: request.id.slice(0, 8) }}
                          components={{ id: mono }}
                        />
                      </span>
                      <span className="privacy-small privacy-subtle">
                        <Trans
                          i18n={i18n}
                          t={t}
                          i18nKey="privacy:messages.customerStatus"
                          defaults="Customer <id>{{id}}</id> · Status: {{state}}"
                          values={{
                            id: request.user_id.slice(0, 8),
                            state: privacyLabel(request.state, t),
                          }}
                          components={{ id: mono }}
                        />
                      </span>
                    </span>
                    <ListPill tone={tone(request.state, true)}>
                      {privacyLabel(request.state, t)}
                    </ListPill>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {pager}
        </Card>
        {current && (
          <Card className="privacy-card privacy-review">
            <h2>
              {t("privacy:copy.reviewPrivacyRequest", {
                defaultValue: "Review privacy request",
              })}
            </h2>
            <dl className="privacy-facts">
              <div>
                <dt>
                  {t("privacy:copy.columnRequest", { defaultValue: "Request" })}
                </dt>
                <dd className="mono">
                  <bdi dir="ltr">{current.id}</bdi>
                </dd>
              </div>
              <div>
                <dt>
                  {t("privacy:copy.customer", { defaultValue: "Customer" })}
                </dt>
                <dd className="mono">
                  <bdi dir="ltr">{current.user_id}</bdi>
                </dd>
              </div>
              <div>
                <dt>
                  {t("privacy:copy.columnStatus", { defaultValue: "Status" })}
                </dt>
                <dd>
                  <ListPill tone={tone(current.state, true)}>
                    {privacyLabel(current.state, t)}
                  </ListPill>
                </dd>
              </div>
            </dl>
            {current.eligible_at && (
              <p className="privacy-small privacy-muted">{earliest(current)}</p>
            )}
            {current.hold_reason && (
              <Note tone="warning">
                {/* Unmapped reasons keep their own direction. */}
                <span dir="auto">
                  {current.manual_hold
                    ? current.hold_reason
                    : holdReason(current.hold_reason, t)}
                </span>
              </Note>
            )}
            {current.state === "erased_pending_files" && (
              <p className="privacy-small privacy-muted">{erasing}</p>
            )}
            {!["completed", "cancelled"].includes(current.state) && (
              <RequestAction
                key={`${current.id}:${String(current.version)}:${policyID}`}
                request={current}
                base={base}
                policyID={policyID}
                enabled={enabled}
                reload={resource.reload}
                done={(action, state) => {
                  setResult({ id: current.id, action, state });
                }}
              />
            )}
            {result?.id === current.id && (
              <Note>
                {t("privacy:messages.actionResult", {
                  defaultValue:
                    "Selected action: {{action}}. Status: {{state}}",
                  action: labels.get(result.action) ?? result.action,
                  state: privacyLabel(result.state, t),
                })}
              </Note>
            )}
          </Card>
        )}
      </div>
    </div>
  );
}

/** A row's "Cancel deletion request", confirmed in a dialog (owner, 21 Dec 2026). */
function CancelRequest({
  request,
  base,
  policyID,
  reload,
}: {
  request: PrivacyRequest;
  base: string;
  policyID: string;
  reload: () => void;
}) {
  const { t } = useI18n("privacy");
  const [open, setOpen] = useState(false);
  const title = t("privacy:copy.cancelDeletionRequest", {
    defaultValue: "Cancel deletion request",
  });
  const close = () => {
    setOpen(false);
  };
  return (
    <>
      <Button
        variant="secondary"
        data-size="sm"
        onClick={() => {
          setOpen(true);
        }}
      >
        {title}
      </Button>
      {open && (
        <Dialog
          size="md"
          className="privacy-dialog"
          title={title}
          closeLabel={t("privacy:copy.close", { defaultValue: "Close" })}
          initialFocus="heading"
          returnFocus
          onCancel={close}
        >
          <Form
            compact
            title={title}
            success=""
            submit={async (data) => {
              await post(
                base + "/" + request.id,
                {
                  version: request.version,
                  action: "cancel",
                  reason: value(data, "reason"),
                  policy_id: policyID,
                },
                requestSchema,
              );
              close();
              reload();
            }}
          >
            <Confirmation name="cancel_confirm">
              {t("pages.cancelMyPendingRequestBeforeErasureBegins", {
                defaultValue: "Cancel my pending request before erasure begins",
              })}
            </Confirmation>
            <Button variant="text" onClick={close}>
              {t("privacy:copy.keepRequest", { defaultValue: "Keep request" })}
            </Button>
          </Form>
        </Dialog>
      )}
    </>
  );
}

function RequestAction({
  request,
  base,
  policyID,
  enabled,
  reload,
  done,
}: {
  request: PrivacyRequest;
  base: string;
  policyID: string;
  enabled: boolean;
  reload: () => void;
  done: (action: string, state: string) => void;
}) {
  const { t } = useI18n("privacy");
  const [picked, setAction] = useState("review");
  const [reason, setReason] = useState("");
  const labels = actionLabels(t);
  // Only the actions the request's state allows, as before.
  const offered = [
    "review",
    "hold",
    ...(request.manual_hold ? ["release_hold"] : []),
    ...(enabled && request.state === "reviewed" ? ["erase"] : []),
    ...(request.state === "erased_pending_files" ? ["finalize"] : []),
  ];
  // A picked action that is no longer offered falls back, never submits.
  const action = offered.includes(picked) ? picked : "review";
  const submitLabel =
    new Map([
      [
        "review",
        t("pages.recheckHoldsAndRetention", {
          defaultValue: "Recheck holds and retention",
        }),
      ],
      ["hold", t("pages.placeOwnerHold", { defaultValue: "Place owner hold" })],
      [
        "release_hold",
        t("pages.releaseOwnerHoldWithReason", {
          defaultValue: "Release owner hold with reason",
        }),
      ],
      [
        "erase",
        t("pages.eraseEligibleProfileAndPrivateData", {
          defaultValue: "Erase eligible profile and private data",
        }),
      ],
      [
        "finalize",
        t("pages.confirmPrivateFilesHaveBeenPurged", {
          defaultValue: "Confirm private files have been purged",
        }),
      ],
    ]).get(action) ?? "";
  const form = (
    <Form
      compact
      title={submitLabel}
      variant={action === "erase" ? "destructive" : "primary"}
      busyLabel={t("privacy:copy.applying", { defaultValue: "Applying…" })}
      success=""
      submit={async (data) => {
        const updated = await post(
          base + "/" + request.id,
          {
            version: request.version,
            action,
            reason: value(data, "reason"),
            policy_id: policyID,
          },
          requestSchema,
        );
        done(action, updated.state);
        reload();
      }}
    >
      <div className="privacy-action">
        <span className="privacy-label" aria-hidden="true">
          {t("privacy:messages.action", { defaultValue: "Action" })}
        </span>
        <SegmentedControl
          label={t("privacy:messages.action", { defaultValue: "Action" })}
          options={offered.map((item) => ({
            value: item,
            label: labels.get(item) ?? item,
          }))}
          value={action}
          onChange={setAction}
        />
      </div>
      {action === "review" && (
        <p className="privacy-small privacy-muted">
          {t("privacy:copy.recheckCurrentHoldsAndPolicyBeforeProceeding", {
            defaultValue: "Recheck current holds and policy before proceeding.",
          })}
        </p>
      )}
      {(action === "hold" || action === "release_hold") && (
        <Text
          name="reason"
          label={t("pages.ownerHoldReason", {
            defaultValue: "Owner hold reason",
          })}
          multiline
          maxLength={2000}
          value={reason}
          change={setReason}
        />
      )}
      {action === "erase" && (
        <Note tone="warning">
          {t(
            "privacy:copy.erasureRevokesSignInAndRemovesEligibleLivePrivateDataFinancialDisputeAndAuditEvidenceRemainsFilesMay",
            {
              defaultValue:
                "Erasure revokes sign-in and removes eligible live private data. Financial, dispute and audit evidence remains; files may still need purging and backups follow the published policy.",
            },
          )}
        </Note>
      )}
      {action === "finalize" && (
        <Note tone="warning">
          {t(
            "privacy:copy.confirmOnlyAfterPrivateObjectPurgesAreVerifiedRetainedEvidenceAndBackupsRemainGovernedByThePublished",
            {
              defaultValue:
                "Confirm only after private object purges are verified. Retained evidence and backups remain governed by the published policy.",
            },
          )}
        </Note>
      )}
      <Confirmation key={action}>
        {t("pages.iReviewedThisActionCurrentPolicyAnd", {
          defaultValue:
            "I reviewed this action, current policy and retained records.",
        })}
      </Confirmation>
    </Form>
  );
  // R-088 (round 10, H1): staff privacy actions are not offered on a phone,
  // and the phone note says so.
  return (
    <>
      <PhoneEditNote />
      <div data-edit-entry>
        {form}
        <p className="privacy-small privacy-subtle">
          {t("privacy:copy.recentCheck", {
            defaultValue:
              "Actions require a recent authenticator or email check.",
          })}
        </p>
      </div>
    </>
  );
}
