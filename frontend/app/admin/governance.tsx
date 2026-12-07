import { useI18n } from "../i18n/provider";
import { Trans } from "react-i18next";
import { ListSkeleton } from "../ui/list-rows";
import { Confirmation } from "../ui/form-validation";
import { PhoneEditNote } from "../ui/editor-lock";
import { IdentityRef } from "../ui/identity-ref";
import { LocalTime } from "../ui/local-time";
import { useContext, useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "../portal-router";
import { AuthorizedIdentity } from "../identity/frame";
import { focusValidationTarget } from "../ui/form-validation";
import { command, auditsSchema, recoveriesSchema } from "../identity/api";
import { Form, Text, value } from "../identity/identity";
import { Action, ErrorNotice, Text as Field } from "../catalog/controls";
import { useResource } from "../orders/resource";
function OwnerReview() {
  const { t, i18n } = useI18n("admin");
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
  const query = new URLSearchParams({
    ...applied,
    after: params.get("after") ?? "",
  });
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
  return (
    <section className="staff-security-review">
      <h2>
        {t("governance.auditRecoveryReview", {
          defaultValue: "Audit & recovery review",
        })}
      </h2>
      <p>
        {t("governance.ownerOnlyEvidenceAndAccountRecoveryAuditFilters", {
          defaultValue:
            "Owner-only evidence and account recovery. Audit filters match exact identifiers; dates include the full UTC day.",
        })}
      </p>
      <p>
        {t("governance.ifThisActionNeedsFreshVerificationConfirm", {
          defaultValue:
            "If this action needs fresh verification, confirm it in the dialog here.",
        })}
      </p>
      <form
        className="catalog-grid"
        onSubmit={(event) => {
          event.preventDefault();
          setParams({ view: "audit", ...filters });
        }}
      >
        {names.map((name) => (
          <Field
            key={name}
            type={name === "from" || name === "to" ? "date" : "text"}
            label={
              name === "actor"
                ? t("admin:copy.exactActorIDOrReference", {
                    defaultValue: "Exact actor ID or reference",
                  })
                : name === "action"
                  ? t("admin:copy.exactAuditAction", {
                      defaultValue: "Exact audit action",
                    })
                  : name === "target"
                    ? t("admin:copy.exactTargetID", {
                        defaultValue: "Exact target ID",
                      })
                    : name === "from"
                      ? t("admin:copy.fromUTCDay", {
                          defaultValue: "From UTC day",
                        })
                      : t("admin:copy.throughUTCDay", {
                          defaultValue: "Through UTC day",
                        })
            }
            value={fieldValues.get(name) ?? ""}
            change={(value) => {
              setFilters({ ...filters, [name]: value });
            }}
          />
        ))}
        <button className="button" type="submit">
          {t("governance.filterAudit", { defaultValue: "Filter audit" })}
        </button>
      </form>
      <Action
        variant="secondary"
        disabled={audits.loading}
        onClick={audits.reload}
      >
        {t("governance.refreshAudit", { defaultValue: "Refresh audit" })}
      </Action>
      <ErrorNotice error={audits.error} />
      {/* Round 12 (L3): one skeleton until both first reads answer, and
          nothing below it painted. The audit list used to arrive and push
          the recovery requests down after first paint (CLS 0.01–0.04). */}
      {!settled ? (
        <ListSkeleton
          label={t("governance.loadingAuditEvidence", {
            defaultValue: "Loading audit evidence…",
          })}
          variant="rows"
        />
      ) : (
        <>
          {audits.loading && (
            <p role="status" className="ui-visually-hidden">
              {t("governance.loadingAuditEvidence", {
                defaultValue: "Loading audit evidence…",
              })}
            </p>
          )}
          {audits.data && !audits.error && (
            <>
              {!audits.data.audits.length && (
                <p>
                  {t("governance.noAuditEntriesMatchTheseFilters", {
                    defaultValue: "No audit entries match these filters.",
                  })}
                </p>
              )}
              <ol className="audit-list">
                {audits.data.audits.map((entry) => (
                  <li key={entry.id}>
                    <strong>{entry.action}</strong> ·{" "}
                    <time dateTime={entry.created_at}>
                      <LocalTime value={entry.created_at} />
                    </time>
                    <p>
                      {t("admin:governance.actorTarget", {
                        defaultValue: "Actor: {{actor}} · Target: {{target}}",
                        actor:
                          entry.actor_id ||
                          entry.actor_reference ||
                          t("admin:copy.system", { defaultValue: "System" }),
                        target:
                          entry.target_id ||
                          t("admin:copy.notApplicable", {
                            defaultValue: "Not applicable",
                          }),
                      })}
                    </p>
                  </li>
                ))}
              </ol>
              <div className="catalog-actions">
                {params.get("after") && (
                  <Link
                    to={`?${new URLSearchParams({ view: "audit", ...applied }).toString()}`}
                  >
                    {t("governance.newestAuditEntries", {
                      defaultValue: "Newest audit entries",
                    })}
                  </Link>
                )}
                {audits.data.next && (
                  <Link
                    to={`?${new URLSearchParams({ view: "audit", ...applied, after: audits.data.next }).toString()}`}
                  >
                    {t("governance.olderAuditEntries", {
                      defaultValue: "Older audit entries",
                    })}
                  </Link>
                )}
              </div>
            </>
          )}
          <h3 ref={recoveryHeading} tabIndex={-1}>
            {t("governance.accountRecoveryRequests", {
              defaultValue: "Account recovery requests",
            })}
          </h3>
          <p>
            {t(
              "governance.verifyOwnershipUsingIndependentEvidenceBeforeApproval",
              {
                defaultValue:
                  "Verify ownership using independent evidence before approval. A code sent to a new address is insufficient. Keep evidence in your restricted support case; record only its reference here. Approval disconnects Google and revokes sessions. It preserves suspension and the authenticator.",
              },
            )}
          </p>
          <Action disabled={requests.loading} onClick={requests.reload}>
            {t("governance.loadRecoveryRequests", {
              defaultValue: "Load recovery requests",
            })}
          </Action>
          {completedRecovery && (
            <p role="status">{completedRecovery.message}</p>
          )}
          <ErrorNotice error={requests.error} />
          {requests.data?.recoveries.length ? <PhoneEditNote /> : null}
          {requests.loading && (
            <p role="status" className="ui-visually-hidden">
              {t("governance.loadingRecoveryRequests", {
                defaultValue: "Loading recovery requests…",
              })}
            </p>
          )}
          {requests.data?.recoveries.length === 0 && (
            <p>
              {t("governance.noPendingRecoveryRequests", {
                defaultValue: "No pending recovery requests.",
              })}
            </p>
          )}
          {(requests.error ? [] : (requests.data?.recoveries ?? []))
            .filter((entry) => entry.id !== completedRecovery?.id)
            .map((entry) => (
              // Round 11 (J2): no recovery decision on an admin phone; the
              // request itself stays readable.
              <div key={entry.id}>
                <p data-phone-only className="admin-recovery-summary">
                  <Trans
                    i18n={i18n}
                    t={t}
                    i18nKey="admin:governance.phoneSummary"
                    defaults="Recovery for <ref/>: requested destination {{email}}."
                    values={{ email: entry.new_email }}
                    components={{
                      ref: (
                        <IdentityRef
                          kind={t("admin:copy.account", {
                            defaultValue: "Account",
                          })}
                          id={entry.user_id}
                        />
                      ),
                    }}
                  />
                </p>
                <div data-edit-entry>
                  <Form
                    title={t("admin:governance.recoveryFor", {
                      defaultValue: "Recovery for {{user}}",
                      user: entry.user_id,
                    })}
                    label={t("governance.resolveRecovery", {
                      defaultValue: "Resolve recovery",
                    })}
                    submit={async (data) => {
                      const approve = value(data, "decision") === "approve";
                      await command(
                        "/admin/recoveries/" +
                          encodeURIComponent(entry.id) +
                          "/resolve",
                        {
                          approve,
                          case_reference: value(data, "reference"),
                        },
                      );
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
                  >
                    <p>
                      {t("admin:governance.destination", {
                        defaultValue: "Requested destination: {{email}}",
                        email: entry.new_email,
                      })}
                    </p>
                    <Text
                      name="reference"
                      label={t("governance.independentSupportCaseReference", {
                        defaultValue: "Independent support case reference",
                      })}
                      maxLength={64}
                    />
                    <label>
                      {t("admin:governance.decision", {
                        defaultValue: "Decision",
                      })}
                      <select name="decision" defaultValue="reject">
                        <option value="reject">
                          {t("governance.reject", { defaultValue: "Reject" })}
                        </option>
                        <option value="approve">
                          {t("governance.approveAfterIndependentReview", {
                            defaultValue: "Approve after independent review",
                          })}
                        </option>
                      </select>
                    </label>
                    <Confirmation>
                      {t(
                        "governance.iReviewedOwnershipEvidenceAndRecordedThe",
                        {
                          defaultValue:
                            "I reviewed ownership evidence and recorded the case",
                        },
                      )}
                    </Confirmation>
                  </Form>
                </div>
              </div>
            ))}
        </>
      )}
    </section>
  );
}
export default function Governance() {
  const { t } = useI18n("admin");
  const identity = useContext(AuthorizedIdentity);
  return identity?.session.capabilities.includes("owner") ? (
    <OwnerReview />
  ) : (
    <p>
      {t("governance.auditAndRecoveryReviewRequireAnOwner", {
        defaultValue: "Audit and recovery review require an owner session.",
      })}
    </p>
  );
}
