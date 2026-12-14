import { useI18n } from "../i18n/provider";
import { Trans } from "react-i18next";
import { ListSkeleton } from "../ui/list-rows";
import { Confirmation } from "../ui/form-validation";
import { PhoneEditNote } from "../ui/editor-lock";
import { IdentityRef } from "../ui/identity-ref";
import { RegionError } from "../ui/feedback";
import { Note } from "../ui/note";
import { Icon } from "../ui/icon";
import { formatDate } from "../ui/format";
import { SegmentedControl } from "../ui/primitives/segmented-control";
import { useContext, useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "../portal-router";
import { AuthorizedIdentity } from "../identity/frame";
import { focusValidationTarget } from "../ui/form-validation";
import { command, auditsSchema, recoveriesSchema } from "../identity/api";
import { Form, Text, value } from "../identity/identity";
import { Text as Field } from "../catalog/controls";
import { useResource } from "../orders/resource";
import { CardHead, Pill } from "./staff-page";

type Recovery = { id: string; user_id: string; new_email: string };

/** One pending recovery (canvas AdmOverview, audit tab): decide, reference, confirm. */
function RecoveryRequest({
  entry,
  resolved,
}: {
  entry: Recovery;
  resolved: (approve: boolean) => void;
}) {
  const { t, i18n } = useI18n("admin");
  const [decision, setDecision] = useState<"reject" | "approve">("reject");
  return (
    <div className="ui-panel staff-recovery">
      <div className="staff-recovery-head">
        <span className="staff-recovery-title">
          <Trans
            i18n={i18n}
            t={t}
            i18nKey="admin:governance.recoveryForRef"
            defaults="Recovery for <id>{{user}}</id>"
            values={{ user: entry.user_id }}
            components={{ id: <span className="staff-mono" /> }}
          />
        </span>
        <span className="staff-small staff-subtle">
          {t("admin:governance.destination", {
            defaultValue: "Requested destination: {{email}}",
            email: entry.new_email,
          })}
        </span>
      </div>
      {/* Round 11 (J2): no recovery decision on an admin phone; the request
          itself stays readable. */}
      <p
        data-phone-only
        className="admin-recovery-summary staff-small staff-muted"
      >
        <Trans
          i18n={i18n}
          t={t}
          i18nKey="admin:governance.phoneSummary"
          defaults="Recovery for <ref/>: requested destination {{email}}."
          values={{ email: entry.new_email }}
          components={{
            ref: (
              <IdentityRef
                kind={t("admin:copy.account", { defaultValue: "Account" })}
                id={entry.user_id}
              />
            ),
          }}
        />
      </p>
      <div data-edit-entry>
        <Form
          compact
          title={t("admin:governance.recoveryFor", {
            defaultValue: "Recovery for {{user}}",
            user: entry.user_id,
          })}
          label={t("governance.resolveRecovery", {
            defaultValue: "Resolve recovery",
          })}
          busyLabel={t("governance.saving", { defaultValue: "Saving…" })}
          submit={async (data) => {
            const approve = value(data, "decision") === "approve";
            await command(
              "/admin/recoveries/" + encodeURIComponent(entry.id) + "/resolve",
              { approve, case_reference: value(data, "reference") },
            );
            resolved(approve);
          }}
        >
          <div className="staff-field-group">
            <span className="catalog-label">
              {t("admin:governance.decision", { defaultValue: "Decision" })}
            </span>
            <SegmentedControl
              label={t("admin:governance.decision", {
                defaultValue: "Decision",
              })}
              value={decision}
              onChange={setDecision}
              options={[
                {
                  value: "reject",
                  label: t("governance.reject", { defaultValue: "Reject" }),
                },
                {
                  value: "approve",
                  label: t("governance.approveAfterIndependentReview", {
                    defaultValue: "Approve after independent review",
                  }),
                },
              ]}
            />
            <input type="hidden" name="decision" value={decision} />
          </div>
          <div className="staff-field-narrow">
            <Text
              name="reference"
              label={t("governance.independentSupportCaseReference", {
                defaultValue: "Independent support case reference",
              })}
              maxLength={64}
            />
          </div>
          <Confirmation>
            {t("governance.iReviewedOwnershipEvidenceAndRecordedThe", {
              defaultValue:
                "I reviewed ownership evidence and recorded the case",
            })}
          </Confirmation>
        </Form>
      </div>
    </div>
  );
}

function OwnerReview() {
  const { t, i18n, locale } = useI18n("admin");
  const [params, setParams] = useSearchParams();
  const names = ["actor", "action", "target", "from", "to"] as const;
  const applied = Object.fromEntries(
    names.map((key) => [key, params.get(key) ?? ""]),
  );
  const key = JSON.stringify(applied);
  const [previous, setPrevious] = useState(key);
  const [filters, setFilters] = useState(applied);
  if (previous !== key) {
    setPrevious(key);
    setFilters(applied);
  }
  const fieldValues = new Map(Object.entries(filters));
  const after = params.get("after") ?? "";
  const query = new URLSearchParams({ ...applied, after });
  const audits = useResource(`/admin/audit?${query.toString()}`, auditsSchema);
  const requests = useResource("/admin/recoveries", recoveriesSchema);
  const settled =
    (!!audits.data || !!audits.error) && (!!requests.data || !!requests.error);
  const recoveryHeading = useRef<HTMLHeadingElement>(null);
  const pendingRecoveryFocus = useRef(false);
  const [completedRecovery, setCompletedRecovery] = useState<{
    id: string;
    message: string;
  } | null>(null);
  useEffect(() => {
    if (requests.loading || !pendingRecoveryFocus.current) return;
    focusValidationTarget(recoveryHeading.current);
    pendingRecoveryFocus.current = false;
  }, [requests.loading, requests.data, requests.error]);
  const labels = {
    actor: t("admin:copy.exactActorIDOrReference", {
      defaultValue: "Exact actor ID or reference",
    }),
    action: t("admin:copy.exactAuditAction", {
      defaultValue: "Exact audit action",
    }),
    target: t("admin:copy.exactTargetID", { defaultValue: "Exact target ID" }),
    from: t("admin:copy.fromUTCDay", { defaultValue: "From UTC day" }),
    to: t("admin:copy.throughUTCDay", { defaultValue: "Through UTC day" }),
  };
  const page = (cursor: string) =>
    `?${new URLSearchParams({ view: "audit", ...applied, ...(cursor ? { after: cursor } : {}) }).toString()}`;
  const loadingText = t("governance.loadingAuditEvidence", {
    defaultValue: "Loading audit evidence…",
  });
  const recoveries = requests.error
    ? []
    : (requests.data?.recoveries ?? []).filter(
        (entry) => entry.id !== completedRecovery?.id,
      );
  return (
    <div className="staff-page">
      <Note tone="info">
        {t("governance.ownerOnlyEvidenceAndAccountRecoveryAuditFilters", {
          defaultValue:
            "Owner-only evidence and account recovery. Audit filters match exact identifiers; dates include the full UTC day.",
        })}
      </Note>
      {/* Round 12 (L3): one skeleton until both first reads answer, and
          nothing below it painted, so the audit table arriving never pushes
          the recovery requests down after first paint. */}
      {!settled ? (
        <ListSkeleton label={loadingText} variant="rows" />
      ) : (
        <>
          <section className="ui-card" aria-labelledby="audit-heading">
            <CardHead
              id="audit-heading"
              title={t("governance.audit", { defaultValue: "Audit" })}
            >
              <button
                type="button"
                className="btn"
                data-variant="secondary"
                data-size="sm"
                disabled={audits.loading}
                onClick={audits.reload}
              >
                {t("governance.refreshAudit", {
                  defaultValue: "Refresh audit",
                })}
              </button>
            </CardHead>
            <form
              className="staff-fields"
              onSubmit={(event) => {
                event.preventDefault();
                setParams({ view: "audit", ...filters });
              }}
            >
              {names.map((name) => (
                <Field
                  key={name}
                  type={name === "from" || name === "to" ? "date" : "text"}
                  // eslint-disable-next-line security/detect-object-injection -- name is one of the five fixed filter keys.
                  label={labels[name]}
                  value={fieldValues.get(name) ?? ""}
                  change={(next) => {
                    setFilters({ ...filters, [name]: next });
                  }}
                />
              ))}
              <div className="staff-fields-submit">
                <button className="btn" data-variant="primary" type="submit">
                  {t("governance.filterAudit", {
                    defaultValue: "Filter audit",
                  })}
                </button>
              </div>
            </form>
            {audits.loading && (
              <p role="status" className="ui-visually-hidden">
                {loadingText}
              </p>
            )}
            {audits.error ? (
              <RegionError
                error={audits.error}
                message={t("governance.auditCouldNotLoad", {
                  defaultValue: "We couldn't load the audit entries.",
                })}
                retry={audits.reload}
                busy={audits.loading}
              />
            ) : audits.data && !audits.data.audits.length ? (
              <p className="staff-panel-line">
                {t("governance.noAuditEntriesMatchTheseFilters", {
                  defaultValue: "No audit entries match these filters.",
                })}
              </p>
            ) : audits.data ? (
              <div className="staff-table-wrap">
                <table className="staff-t">
                  <caption>
                    {t("governance.audit", { defaultValue: "Audit" })}
                  </caption>
                  <thead>
                    <tr>
                      <th scope="col" data-w="24">
                        {t("governance.time", { defaultValue: "Time" })}
                      </th>
                      <th scope="col" data-w="22">
                        {t("governance.action", { defaultValue: "Action" })}
                      </th>
                      <th scope="col" data-w="36">
                        {t("governance.actorAndTarget", {
                          defaultValue: "Actor and target",
                        })}
                      </th>
                      <th scope="col" data-w="18">
                        {t("governance.reference", {
                          defaultValue: "Reference",
                        })}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {audits.data.audits.map((entry) => (
                      <tr key={entry.id}>
                        <td
                          data-label={t("governance.time", {
                            defaultValue: "Time",
                          })}
                        >
                          <time
                            className="staff-num staff-small"
                            dateTime={entry.created_at}
                          >
                            {t("governance.utcTime", {
                              defaultValue: "{{time}} UTC",
                              time: formatDate(entry.created_at, {
                                style: "date-time",
                                timeZone: "UTC",
                                locale,
                              }),
                            })}
                          </time>
                        </td>
                        <td
                          data-label={t("governance.action", {
                            defaultValue: "Action",
                          })}
                        >
                          <span className="staff-mono">{entry.action}</span>
                        </td>
                        <td
                          data-label={t("governance.actorAndTarget", {
                            defaultValue: "Actor and target",
                          })}
                        >
                          {/* One line each; identifiers stay LTR in Arabic. */}
                          <span className="staff-small staff-id-line">
                            <Trans
                              i18n={i18n}
                              t={t}
                              i18nKey="admin:governance.actorLine"
                              defaults="Actor: <id>{{actor}}</id>"
                              values={{
                                actor:
                                  entry.actor_id ||
                                  entry.actor_reference ||
                                  t("admin:copy.system", {
                                    defaultValue: "System",
                                  }),
                              }}
                              components={{
                                id:
                                  entry.actor_id || entry.actor_reference ? (
                                    <bdi dir="ltr" className="staff-mono" />
                                  ) : (
                                    <span />
                                  ),
                              }}
                            />
                          </span>
                          <span className="staff-small staff-id-line">
                            <Trans
                              i18n={i18n}
                              t={t}
                              i18nKey="admin:governance.targetLine"
                              defaults="Target: <id>{{target}}</id>"
                              values={{
                                target:
                                  entry.target_id ||
                                  t("admin:copy.notApplicable", {
                                    defaultValue: "Not applicable",
                                  }),
                              }}
                              components={{
                                id: entry.target_id ? (
                                  <bdi dir="ltr" className="staff-mono" />
                                ) : (
                                  <span />
                                ),
                              }}
                            />
                          </span>
                        </td>
                        <td
                          data-label={t("governance.reference", {
                            defaultValue: "Reference",
                          })}
                        >
                          <span className="staff-mono">{entry.id}</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : null}
            {audits.data && (after || audits.data.next) && (
              <nav
                className="staff-pager"
                aria-label={t("governance.auditPages", {
                  defaultValue: "Audit pages",
                })}
              >
                {after ? (
                  <Link
                    className="btn"
                    data-variant="secondary"
                    data-size="sm"
                    to={page("")}
                  >
                    <Icon name="arrow-left" size="sm" directional />
                    {t("governance.newestAuditEntries", {
                      defaultValue: "Newest audit entries",
                    })}
                  </Link>
                ) : (
                  <button
                    type="button"
                    className="btn"
                    data-variant="secondary"
                    data-size="sm"
                    disabled
                  >
                    <Icon name="arrow-left" size="sm" directional />
                    {t("governance.newestAuditEntries", {
                      defaultValue: "Newest audit entries",
                    })}
                  </button>
                )}
                {audits.data.next ? (
                  <Link
                    className="btn"
                    data-variant="secondary"
                    data-size="sm"
                    to={page(audits.data.next)}
                    rel="next"
                  >
                    {t("governance.olderAuditEntries", {
                      defaultValue: "Older audit entries",
                    })}
                    <Icon name="arrow-right" size="sm" directional />
                  </Link>
                ) : (
                  <button
                    type="button"
                    className="btn"
                    data-variant="secondary"
                    data-size="sm"
                    disabled
                  >
                    {t("governance.olderAuditEntries", {
                      defaultValue: "Older audit entries",
                    })}
                    <Icon name="arrow-right" size="sm" directional />
                  </button>
                )}
              </nav>
            )}
          </section>
          <section className="ui-card" aria-labelledby="recovery-heading">
            <CardHead
              id="recovery-heading"
              title={
                <span ref={recoveryHeading} tabIndex={-1}>
                  {t("governance.accountRecoveryRequests", {
                    defaultValue: "Account recovery requests",
                  })}
                </span>
              }
            >
              <Pill tone="closed">
                {t("administration.owner", { defaultValue: "Owner" })}
              </Pill>
            </CardHead>
            <p className="staff-small staff-muted">
              {t(
                "governance.verifyOwnershipUsingIndependentEvidenceBeforeApproval",
                {
                  defaultValue:
                    "Verify ownership using independent evidence before approval. A code sent to a new address is insufficient. Keep evidence in your restricted support case; record only its reference here. Approval disconnects Google and revokes sessions. It preserves suspension and the authenticator.",
                },
              )}
            </p>
            {completedRecovery && (
              <Note tone="info">{completedRecovery.message}</Note>
            )}
            {requests.loading && (
              <p role="status" className="ui-visually-hidden">
                {t("governance.loadingRecoveryRequests", {
                  defaultValue: "Loading recovery requests…",
                })}
              </p>
            )}
            {requests.error ? (
              <RegionError
                error={requests.error}
                message={t("governance.recoveriesCouldNotLoad", {
                  defaultValue: "We couldn't load the recovery requests.",
                })}
                retry={requests.reload}
                busy={requests.loading}
              />
            ) : recoveries.length === 0 ? (
              <p className="staff-panel-line">
                {t("governance.noPendingRecoveryRequests", {
                  defaultValue: "No pending recovery requests.",
                })}
              </p>
            ) : (
              <>
                <PhoneEditNote />
                {recoveries.map((entry) => (
                  <RecoveryRequest
                    key={entry.id}
                    entry={entry}
                    resolved={(approve) => {
                      pendingRecoveryFocus.current = true;
                      setCompletedRecovery({
                        id: entry.id,
                        message: approve
                          ? t("admin:governance.approved", {
                              defaultValue: "Recovery for {{user}} approved.",
                              user: entry.user_id,
                            })
                          : t("admin:governance.rejected", {
                              defaultValue: "Recovery for {{user}} rejected.",
                              user: entry.user_id,
                            }),
                      });
                      requests.reload();
                    }}
                  />
                ))}
              </>
            )}
          </section>
        </>
      )}
    </div>
  );
}
export default function Governance() {
  const { t } = useI18n("admin");
  const identity = useContext(AuthorizedIdentity);
  return identity?.session.capabilities.includes("owner") ? (
    <OwnerReview />
  ) : (
    <div className="staff-page">
      <Note>
        {t("governance.auditAndRecoveryReviewRequireAnOwner", {
          defaultValue: "Audit and recovery review require an owner session.",
        })}
      </Note>
    </div>
  );
}
