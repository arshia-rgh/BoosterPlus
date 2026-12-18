import { Trans } from "react-i18next";
import { privacyLabel, holdReason } from "./labels";
import { useI18n } from "../i18n/provider";
import { Disclosure } from "../ui/primitives/disclosure";
import { RegionError } from "../ui/feedback";
import { useRefreshOnReturn } from "../ui/refresh-on-return";
import { LocalTime } from "../ui/local-time";
import { Confirmation } from "../ui/form-validation";
import { useId, useState } from "react";
import { SelectedValueContext } from "../ui/selected-value-context";
import { Link } from "../portal-router";
import { z } from "../validation";
import { Action, ErrorNotice, Text } from "../catalog/controls";
import { Form, value } from "../identity/identity";
import { post } from "../identity/api";
import { useResource } from "../orders/resource";
import { contentSchema, retentionSchema } from "../site/model";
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
      // On the booster wallet, Withdraw is the view's one primary (#636).
      variant={booster ? "secondary" : "primary"}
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
      <p>
        {t("pages.downloadYourDataOneCategoryAtA", {
          defaultValue:
            "Download your data one category at a time (up to 100 records each). Exports contain personal information, so store them privately.",
        })}
      </p>
      <label>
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
      <p role="status">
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

export default function Privacy({ admin = false }: { admin?: boolean }) {
  const { t, i18n, formatNumber } = useI18n("privacy");
  const [after, setAfter] = useState("");
  const base = admin ? "/admin/privacy/requests" : "/privacy/requests",
    resource = useResource(
      base + "?after=" + encodeURIComponent(after),
      listingSchema,
    ),
    policy = useResource("/site/retention", contentSchema);
  // R-013: no standing refresh; it re-reads on focus and visibility.
  useRefreshOnReturn(resource.reload);
  const parsed = retentionSchema.safeParse(policy.data?.data),
    enabled = parsed.success && parsed.data.enabled;
  return (
    <section>
      <h2>
        {admin
          ? t("privacy:copy.privacyRequestReview", {
              defaultValue: "Privacy request review",
            })
          : t("privacy:copy.dataControlsAndRetention", {
              defaultValue: "Data controls and retention",
            })}
      </h2>
      {(admin || enabled) && (
        <p>
          {t("pages.activeOrdersDisputesUnsettledPayoutsInventoryAnd", {
            defaultValue:
              "Active orders, disputes, unsettled payouts, inventory and unresolved support hold deletion. Owner review and all retention deadlines must pass. Financial agreements, dispute evidence and audit history remain preserved under the approved policy. File cleanup is tracked separately; backups follow the operator's published policy.",
          })}
        </p>
      )}
      {admin ? (
        <p>
          <Link to="/admin/content?kind=retention&section=editor">
            {t("pages.manageOwnerRetentionPolicy", {
              defaultValue: "Manage owner retention policy",
            })}
          </Link>
        </p>
      ) : (
        <DataExport />
      )}
      <ErrorNotice error={policy.error} />
      {(parsed.success || policy.loading) && (
        <Disclosure
          summary={
            parsed.success
              ? t("privacy:messages.retentionPolicy", {
                  defaultValue: "Retention policy · {{label}}",
                  label: policy.data?.label ?? "",
                })
              : t("privacy:copy.retentionPolicy", {
                  defaultValue: "Retention policy",
                })
          }
        >
          {parsed.success ? (
            <>
              <div className="legal-text">{parsed.data.policy_text}</div>
              <p>
                {t("privacy:messages.backupPolicy", {
                  defaultValue: "Backup policy: {{policy}}",
                  policy: parsed.data.backup_policy,
                })}
              </p>
              <p>
                {t("privacy:messages.minimumDays", {
                  defaultValue:
                    "Minimum days: financial {{financial}}; disputes {{disputes}}; audit {{audit}}; support {{support}}; request grace {{grace}}.",
                  financial: formatNumber(parsed.data.financial_days),
                  disputes: formatNumber(parsed.data.dispute_days),
                  audit: formatNumber(parsed.data.audit_days),
                  support: formatNumber(parsed.data.support_days),
                  grace: formatNumber(parsed.data.grace_days),
                })}
              </p>
            </>
          ) : (
            <p role="status">
              {t("privacy:copy.loadingRetentionPolicy", {
                defaultValue: "Loading retention policy…",
              })}
            </p>
          )}
        </Disclosure>
      )}
      {!admin &&
        (enabled ? (
          <Form
            title={t("pages.requestAccountDeletion", {
              defaultValue: "Request account deletion",
            })}
            submit={async () => {
              await post(
                base,
                { policy_id: policy.data?.release_id, accept: true },
                requestSchema,
              );
              resource.reload();
            }}
          >
            <Confirmation>
              {t("pages.iReadTheCurrentRetentionPolicyAnd", {
                defaultValue:
                  "I read the current retention policy and request removal of my profile and eligible private content, subject to its retained-evidence and backup rules.",
              })}
            </Confirmation>
          </Form>
        ) : (
          <p>
            {t("pages.accountDeletionRequestsAreCurrentlyUnavailable", {
              defaultValue:
                "Account deletion requests are currently unavailable.",
            })}
          </p>
        ))}
      <h3>
        {admin
          ? t("privacy:copy.requestsAwaitingActionAndHistory", {
              defaultValue: "Requests awaiting action and history",
            })
          : t("privacy:copy.yourRequests", { defaultValue: "Your requests" })}
      </h3>
      {resource.error ? (
        <RegionError
          error={resource.error}
          message={t("pages.couldNotLoadPrivacyRequests", {
            defaultValue: "We couldn’t load your privacy requests.",
          })}
          retry={resource.reload}
          busy={resource.loading}
        />
      ) : null}
      {resource.data?.requests.length === 0 && (
        <p>
          {t("pages.noPrivacyRequests", {
            defaultValue: "No privacy requests.",
          })}
        </p>
      )}
      {resource.data?.requests.map((request) => (
        <article className="identity-card" key={request.id}>
          <h3>
            {t("privacy:messages.request", {
              defaultValue: "Request {{id}}",
              id: request.id,
            })}
          </h3>
          {admin && (
            <p>
              {t("privacy:messages.customer", {
                defaultValue: "Customer {{id}}",
                id: request.user_id,
              })}
            </p>
          )}
          <p>
            {t("privacy:messages.status", {
              defaultValue: "Status: {{state}}",
              state: privacyLabel(request.state, t),
            })}
          </p>
          {request.hold_reason && (
            <p>
              {admin && request.manual_hold
                ? request.hold_reason
                : holdReason(request.hold_reason, t)}
            </p>
          )}
          {request.eligible_at && (
            <p>
              <Trans
                i18n={i18n}
                t={t}
                i18nKey="privacy:messages.earliest"
                defaults="Earliest retention date: <time/>. Active records are rechecked before erasure."
                components={{ time: <LocalTime value={request.eligible_at} /> }}
              />
            </p>
          )}
          {request.state === "erased_pending_files" && (
            <p>
              {t("pages.liveDataErasureHasStartedPrivateFileCleanup", {
                defaultValue:
                  "Live-data erasure has started. Private file cleanup is pending; retained evidence and backups follow the published policy. This request can no longer be cancelled.",
              })}
            </p>
          )}
          {!["completed", "cancelled"].includes(request.state) &&
            (admin || request.state !== "erased_pending_files") && (
              <RequestAction
                key={`${request.id}:${String(request.version)}:${policy.data?.release_id ?? ""}`}
                request={request}
                admin={admin}
                base={base}
                policyID={policy.data?.release_id ?? ""}
                enabled={enabled}
                reload={resource.reload}
              />
            )}
        </article>
      ))}
      {resource.data?.next && (
        <Action
          onClick={() => {
            setAfter(resource.data?.next ?? "");
          }}
        >
          {t("pages.nextPrivacyRequests", {
            defaultValue: "Next privacy requests",
          })}
        </Action>
      )}
      {after && (
        <Action
          onClick={() => {
            setAfter("");
          }}
        >
          {t("pages.firstPrivacyRequests", {
            defaultValue: "First privacy requests",
          })}
        </Action>
      )}
    </section>
  );
}

function RequestAction({
  request,
  admin,
  base,
  policyID,
  enabled,
  reload,
}: {
  request: z.infer<typeof requestSchema>;
  admin: boolean;
  base: string;
  policyID: string;
  enabled: boolean;
  reload: () => void;
}) {
  const { t } = useI18n("privacy");
  const [action, setAction] = useState("review");
  const [reason, setReason] = useState("");
  const actionLabel =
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
    ]).get(action) ??
    t("privacy:copy.reviewPrivacyRequest", {
      defaultValue: "Review privacy request",
    });
  const form = (
    <Form
      title={
        admin
          ? t("privacy:copy.reviewPrivacyRequest", {
              defaultValue: "Review privacy request",
            })
          : t("privacy:copy.cancelDeletionRequest", {
              defaultValue: "Cancel deletion request",
            })
      }
      label={
        admin
          ? actionLabel
          : t("privacy:copy.cancelDeletionRequest", {
              defaultValue: "Cancel deletion request",
            })
      }
      // Y6: one per request in a list, so not the page's primary.
      variant="secondary"
      submit={async (data) => {
        await post(
          base + "/" + request.id,
          {
            version: request.version,
            action: admin ? action : "cancel",
            reason: value(data, "reason"),
            policy_id: policyID,
          },
          requestSchema,
        );
        reload();
      }}
    >
      {admin ? (
        <>
          <label>
            {t("privacy:messages.action", { defaultValue: "Action" })}
            <select
              name="action"
              value={action}
              onChange={(event) => {
                setAction(event.target.value);
              }}
            >
              <option value="review">
                {t("pages.recheckHoldsAndRetention", {
                  defaultValue: "Recheck holds and retention",
                })}
              </option>
              <option value="hold">
                {t("pages.placeOwnerHold", {
                  defaultValue: "Place owner hold",
                })}
              </option>
              {request.manual_hold && (
                <option value="release_hold">
                  {t("pages.releaseOwnerHoldWithReason", {
                    defaultValue: "Release owner hold with reason",
                  })}
                </option>
              )}
              {enabled && request.state === "reviewed" && (
                <option value="erase">
                  {t("pages.eraseEligibleProfileAndPrivateData", {
                    defaultValue: "Erase eligible profile and private data",
                  })}
                </option>
              )}
              {request.state === "erased_pending_files" && (
                <option value="finalize">
                  {t("pages.confirmPrivateFilesHaveBeenPurged", {
                    defaultValue: "Confirm private files have been purged",
                  })}
                </option>
              )}
            </select>
          </label>
          <p>
            <strong>
              {t("privacy:messages.selectedAction", {
                defaultValue: "Selected action: {{action}}",
                action: actionLabel,
              })}
            </strong>
          </p>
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
          <p role="status">
            {action === "erase"
              ? t(
                  "privacy:copy.erasureRevokesSignInAndRemovesEligibleLivePrivateDataFinancialDisputeAndAuditEvidenceRemainsFilesMay",
                  {
                    defaultValue:
                      "Erasure revokes sign-in and removes eligible live private data. Financial, dispute and audit evidence remains; files may still need purging and backups follow the published policy.",
                  },
                )
              : action === "finalize"
                ? t(
                    "privacy:copy.confirmOnlyAfterPrivateObjectPurgesAreVerifiedRetainedEvidenceAndBackupsRemainGovernedByThePublished",
                    {
                      defaultValue:
                        "Confirm only after private object purges are verified. Retained evidence and backups remain governed by the published policy.",
                    },
                  )
                : t(
                    "privacy:copy.recheckCurrentHoldsAndPolicyBeforeProceeding",
                    {
                      defaultValue:
                        "Recheck current holds and policy before proceeding.",
                    },
                  )}
          </p>
          <Confirmation key={action}>
            {t("pages.iReviewedThisActionCurrentPolicyAnd", {
              defaultValue:
                "I reviewed this action, current policy and retained records.",
            })}
          </Confirmation>
        </>
      ) : (
        <Confirmation
          name="cancel_confirm"
          disabled={request.state === "erased_pending_files"}
        >
          {t("pages.cancelMyPendingRequestBeforeErasureBegins", {
            defaultValue: "Cancel my pending request before erasure begins",
          })}
        </Confirmation>
      )}
    </Form>
  );
  // R-088 (round 10, H1): staff privacy actions are not offered on a phone.
  return admin ? <div data-edit-entry>{form}</div> : form;
}
