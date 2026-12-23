import { OwnConnectionNotice } from "../ui/connection-notice";
import { retryConnection } from "../ui/connection-notice-store";
import { useI18n } from "../i18n/provider";
import { RecordReturn } from "../ui/record-return";
import { SaleProgress, useSellingProgress } from "./selling-progress";
import SellerDiscount from "./seller-discount";
import { Loading } from "../ui/loading";
import { RecordDraftBoundary } from "../ui/record-drafts";
import { selectedLabel } from "../experience/selection-summary";
import { optionsFor } from "../catalog/model";
import { useCallback, useContext, useEffect, useRef, useState } from "react";
import {
  Link,
  useLocation,
  useParams,
  useNavigate,
  type Location,
} from "../portal-router";
import { z } from "../validation";
import { Action, ErrorNotice } from "../catalog/controls";
import { AuthorizedIdentity } from "../identity/frame";
import { MoneyPage } from "../identity/shown-user";
import { sessionEventMatches } from "../identity/portal";
import { denied } from "../support/chat-state";
import { RecordShell } from "../ui/record-shell";
import { ListSkeleton } from "../ui/list-rows";
import Thread from "../support/thread";
import { financeReturn, relatedRecord } from "../payments/finance-context";
import SellerOffers from "../resale/offers";
import { useResource } from "../orders/resource";
import { submissionSchema, stateLabel, type Submission } from "./model";
import { History, ReviewActions } from "./record-parts";
import { SellAccountDialog, draftStep, sellPendingText } from "./sell-dialog";
import { AdminSellerMedia, SellerMediaSummary } from "./sell-media";
import "../orders/admin-workspace.css";
import "./sell.css";
const sectionDefaults = [
  { id: "overview", label: "Overview" },
  { id: "details", label: "Account details" },
  { id: "messages", label: "Messages" },
  { id: "agreement", label: "Sale agreement" },
  { id: "payout", label: "Payout" },
  { id: "activity", label: "Activity" },
];
/** Focused once the overview shows after a successful submission. */
function SubmittedNotice() {
  const { t } = useI18n("submissions");
  const notice = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    // After the section change and dialog focus return have settled.
    const frame = requestAnimationFrame(() => {
      notice.current?.focus();
    });
    return () => {
      cancelAnimationFrame(frame);
    };
  }, []);
  return (
    <p ref={notice} tabIndex={-1} role="status" className="sell-submitted">
      {t("workspace.submittedForReview", {
        defaultValue: "Submitted for review.",
      })}
    </p>
  );
}
function Workspace({
  value,
  requestedAt,
  admin,
  back,
  loading,
  suspended,
  reload,
}: {
  value: Submission;
  requestedAt?: number | undefined;
  admin: boolean;
  back: string;
  loading: boolean;
  suspended: boolean;
  reload: () => void;
}) {
  const { t } = useI18n("submissions");
  const row = value.submission;
  const sections = sectionDefaults.map((item) => ({
    ...item,
    label: t(`workspace.section.${item.id}`, { defaultValue: item.label }),
  }));
  const navigate = useNavigate();
  const location: Location<unknown> = useLocation();
  const identity = useContext(AuthorizedIdentity);
  useEffect(() => {
    const query = new URLSearchParams(location.search);
    if (query.get("section") === "handover") {
      query.set("section", "messages");
      void navigate("?" + query.toString(), {
        replace: true,
        state: location.state,
        preventScrollReset: true,
      });
    }
  }, [location.search, location.state, navigate]);
  const progress = useSellingProgress(row.id, admin, row.version);
  const refresh = () => {
    reload();
    progress.reload();
  };
  const search = new URLSearchParams(location.search);
  const editable = !admin && ["draft", "needs_information"].includes(row.state);
  const [editing, setEditing] = useState(
    () => editable && search.get("edit") === "1",
  );
  const [submittedNotice, setSubmittedNotice] = useState(
    () =>
      z.object({ sellSubmitted: z.literal(true) }).safeParse(location.state)
        .success,
  );
  function closeEditor(submitted: boolean) {
    setEditing(false);
    const next = new URLSearchParams(location.search);
    next.delete("edit");
    if (submitted) next.set("section", "overview");
    setSubmittedNotice(submitted);
    void navigate("?" + next.toString(), {
      replace: !submitted,
      state: location.state,
      preventScrollReset: true,
    });
    refresh();
  }
  return (
    <div className="sale-workspace admin-order-workspace">
      <RecordShell
        id={row.id}
        title={t("workspace.accountSale", { defaultValue: "Account sale" })}
        compactReference
        stickyStatus={
          progress.data?.listing_state === "published"
            ? t("workspace.liveForSale", { defaultValue: "Live for sale" })
            : stateLabel(row.state, t)
        }
        workspace={admin ? "Admin workspace" : "My account"}
        back={{
          to: back,
          state: location.state,
          label: back.startsWith("/admin/accounts/")
            ? t("workspace.accountListing", { defaultValue: "Account listing" })
            : back.startsWith("/admin/finance?")
              ? t("workspace.financeWorkspace", {
                  defaultValue: "Finance workspace",
                })
              : admin
                ? t("workspace.submissionQueue", {
                    defaultValue: "Submission queue",
                  })
                : t("workspace.selling", { defaultValue: "Selling" }),
        }}
        sections={sections}
        keepMounted={["overview", "details", "messages", "agreement", "payout"]}
        status={
          <>
            <strong>{row.title}</strong>
            <span>{row.game}</span>
            <span className="status">{stateLabel(row.state, t)}</span>
            {admin ? (
              // Round 12 (L8): quiet, so the next-step action stays the
              // record's one primary.
              <button
                type="button"
                className="btn"
                data-variant="quiet"
                data-size="sm"
                disabled={loading}
                onClick={reload}
              >
                {t("workspace.refreshSubmission", {
                  defaultValue: "Refresh submission",
                })}
              </button>
            ) : (
              <Action
                variant="secondary"
                disabled={loading || progress.loading}
                onClick={refresh}
              >
                {t("workspace.refreshAccountSale", {
                  defaultValue: "Refresh account sale",
                })}
              </Action>
            )}
          </>
        }
      >
        {(section, visible) => (
          <fieldset
            className="admin-record-content"
            disabled={loading || suspended}
          >
            <legend className="sr-only">
              {sections.find((item) => item.id === section)?.label}
            </legend>
            {/* Round 12 (L3): the overview waits once, behind one
                skeleton, for the sale progress's first answer. The small
                loading line used to be replaced by the taller progress
                panel, pushing the review decision down after first paint
                (CLS 0.07 at 1440, 0.13 at 768). */}
            {section === "overview" && !progress.data && !progress.error && (
              <ListSkeleton
                label={t("workspace.loadingAccountSale", {
                  defaultValue: "Loading account sale…",
                })}
                variant="cards"
              />
            )}
            {section === "overview" &&
              (!!progress.data || !!progress.error) && (
                <>
                  {submittedNotice && visible && <SubmittedNotice />}
                  {row.state === "needs_information" && value.note && (
                    <section className="catalog-section">
                      <h2 className="section-heading">
                        {t("workspace.requestedChanges", {
                          defaultValue: "Requested changes",
                        })}
                      </h2>
                      <p>{value.note}</p>
                    </section>
                  )}
                  <SaleProgress
                    id={row.id}
                    admin={admin}
                    owner={identity?.session.user?.role === "owner"}
                    resource={progress}
                    edit={
                      editable
                        ? () => {
                            setEditing(true);
                          }
                        : undefined
                    }
                  />
                  <ReviewActions value={value} admin={admin} reload={refresh} />
                  {!admin && progress.data?.listing_state && (
                    <SellerDiscount id={row.id} />
                  )}
                </>
              )}
            {section === "details" && (
              <>
                {admin && <AdminSellerMedia value={value} />}
                <h2 className="section-heading">
                  {t("workspace.privateAccountDetails", {
                    defaultValue: "Private account details",
                  })}
                </h2>
                {row.state === "needs_information" && value.note && (
                  <section className="catalog-section">
                    <h3>
                      {t("workspace.requestedChanges", {
                        defaultValue: "Requested changes",
                      })}
                    </h3>
                    <p>{value.note}</p>
                  </section>
                )}
                {editable && (
                  <div className="sell-seller-actions">
                    <button
                      type="button"
                      className="button"
                      onClick={() => {
                        setEditing(true);
                      }}
                    >
                      {row.state === "needs_information"
                        ? t("workspace.editAndResubmit", {
                            defaultValue: "Edit and resubmit",
                          })
                        : t("workspace.continueSelling", {
                            defaultValue: "Continue selling",
                          })}
                    </button>
                  </div>
                )}
                {
                  <section>
                    <dl>
                      {value.offer.configuration.intake?.fields.map((field) => {
                        const answer = value.answers[field.key];
                        return answer === undefined ? null : (
                          <div key={field.key}>
                            <dt>{field.label}</dt>
                            <dd>
                              {selectedLabel(
                                answer,
                                optionsFor(field, value.offer.configuration),
                              )}
                            </dd>
                          </div>
                        );
                      })}
                    </dl>
                    <h3 className="subsection-heading">
                      {t("workspace.sellerNotes", {
                        defaultValue: "Seller notes",
                      })}
                    </h3>
                    <p>
                      {value.ownership_notes ||
                        t("workspace.notProvided", {
                          defaultValue: "Not provided",
                        })}
                    </p>
                    {/* R1-13: a seller filling a draft is not told about
                        authority before the confirmation step. */}
                    {(admin || row.state !== "draft") && (
                      <p>
                        {value.ownership_declared
                          ? t(
                              "workspace.sellerDeclaredAuthorityToSubmitThisAccount",
                              {
                                defaultValue:
                                  "Seller declared authority to submit this account.",
                              },
                            )
                          : t("workspace.authorityHasNotBeenDeclared", {
                              defaultValue: "Authority has not been declared.",
                            })}
                      </p>
                    )}
                  </section>
                }
                {!admin && <SellerMediaSummary value={value} />}
                {admin && (
                  <ReviewActions value={value} admin reload={refresh} />
                )}
              </>
            )}
            {section === "messages" && (
              <>
                <p>
                  {admin
                    ? t("workspace.privateSellerMessages", {
                        defaultValue:
                          "Private between the seller and PLAYORA staff. Use protected fields in a requested form for account access; never send credentials as a normal message.",
                      })
                    : t("workspace.privateCustomerMessages", {
                        defaultValue:
                          "Private between you and PLAYORA staff. Use protected fields in a requested form for account access; never send credentials as a normal message.",
                      })}
                </p>
                <Thread
                  conversationID={value.conversation_id}
                  admin={admin}
                  embedded
                  visible={visible && !loading && !suspended}
                />
              </>
            )}
            {admin && visible && section === "payout" && <MoneyPage />}
            {["agreement", "payout"].includes(section) && (
              <SellerOffers
                progress={progress}
                id={row.id}
                version={row.version}
                state={row.state}
                admin={admin}
                changed={refresh}
                view={section === "payout" ? "payout" : "agreement"}
                visible={visible && !loading && !suspended}
              />
            )}
            {section === "activity" && <History id={row.id} admin={admin} />}
          </fieldset>
        )}
      </RecordShell>
      {editing && editable && (
        <SellAccountDialog
          suspended={suspended}
          release={null}
          value={value}
          valueRequestedAt={requestedAt}
          initialStep={draftStep(value)}
          onClose={() => {
            closeEditor(false);
          }}
          onSubmitted={() => {
            closeEditor(true);
          }}
        />
      )}
    </div>
  );
}
function Session({ admin }: { admin: boolean }) {
  const { t } = useI18n("submissions");
  const { id = "" } = useParams();
  const portal = admin ? "admin" : "customer";
  const identity = useContext(AuthorizedIdentity);
  const location: Location<unknown> = useLocation();
  const source = z
    .object({ submissionListSearch: z.string().max(2048) })
    .safeParse(location.state);
  const back =
    (admin
      ? (financeReturn(location.state) ??
        relatedRecord(location.state, "inventoryID"))
      : null) ??
    (admin ? "/admin/submissions" : "/sell") +
      (source.success
        ? "?" + new URLSearchParams(source.data.submissionListSearch).toString()
        : "");
  const resource = useResource(
    `${admin ? "/admin" : ""}/submissions/${encodeURIComponent(id)}`,
    submissionSchema,
  );
  const [saved, setSaved] = useState<Submission | null>(null),
    [interrupted, setInterrupted] = useState(false),
    [checking, setChecking] = useState(false);
  const wrong =
    !!identity &&
    (identity.session.portal !== portal ||
      !identity.session.user ||
      identity.session.mfa_required ||
      !identity.session.capabilities.includes(admin ? "admin" : "account"));
  const lost = interrupted || wrong || denied(resource.error);
  if (lost && saved) setSaved(null);
  else if (!lost && !checking && resource.data && saved !== resource.data)
    setSaved(resource.data);
  const reloadResource = resource.reload;
  const reload = useCallback(() => {
    if (lost) setChecking(true);
    setInterrupted(false);
    reloadResource();
  }, [lost, reloadResource]);
  useEffect(() => {
    const changed = (event: Event) => {
      if (sessionEventMatches(event, portal)) setInterrupted(true);
    };
    window.addEventListener("boosterplus:session-changed", changed);
    return () => {
      window.removeEventListener("boosterplus:session-changed", changed);
    };
  }, [portal]);
  if (checking && resource.loading)
    return (
      <Loading
        compact
        label={t("workspace.checkingSubmissionAccess", {
          defaultValue: "Checking submission access…",
        })}
      />
    );
  if (checking && !resource.loading) setChecking(false);
  if (lost)
    return (
      <section
        aria-label={t("workspace.submissionAccessRemoved", {
          defaultValue: "Submission access removed",
        })}
      >
        <p role="alert">
          {t("workspace.accessChangedPrivateDetailsAndUnsentDrafts", {
            defaultValue:
              "Access changed. Private details and unsent drafts have been cleared.",
          })}
        </p>
        {/* R2-07: stacked, Sign in first as the primary action. */}
        <div className="sell-recovery-actions">
          <Link className="button" to={admin ? "/admin/login" : "/login"}>
            {t("workspace.signInToThisWorkspace", {
              defaultValue: "Sign in to this workspace",
            })}
          </Link>
          <Action
            variant="secondary"
            disabled={resource.loading}
            onClick={reload}
          >
            {t("workspace.checkSubmissionAccess", {
              defaultValue: "Check submission access",
            })}
          </Action>
          <RecordReturn to={back}>
            {t("workspace.returnToSubmissions", {
              defaultValue: "Return to submissions",
            })}
          </RecordReturn>
        </div>
      </section>
    );
  const value = resource.data ?? saved;
  const suspended = !!resource.error;
  return (
    <>
      <ErrorNotice error={resource.error} />
      {resource.loading && (
        <p role="status">
          {t("workspace.refreshingSubmission", {
            defaultValue: "Refreshing submission…",
          })}
        </p>
      )}
      {suspended && (
        <section
          aria-label={t("workspace.submissionConnectionRecovery", {
            defaultValue: "Submission connection recovery",
          })}
        >
          <p>
            <OwnConnectionNotice>
              {t("workspace.detailsAreHiddenUntilTheConnectionRecovers", {
                defaultValue:
                  "Details are hidden until the connection recovers. Ordinary drafts stay in this tab.",
              })}
            </OwnConnectionNotice>
          </p>
          <Action
            variant="primary"
            disabled={resource.loading}
            onClick={() => {
              retryConnection();
              reload();
            }}
          >
            {t("workspace.retrySubmission", {
              defaultValue: "Retry submission",
            })}
          </Action>
        </section>
      )}
      {value && (
        <div hidden={suspended}>
          <Workspace
            value={value}
            requestedAt={resource.requestedAt}
            admin={admin}
            back={back}
            loading={resource.loading}
            suspended={suspended}
            reload={reload}
          />
        </div>
      )}
    </>
  );
}
export default function SubmissionWorkspace({
  admin = false,
}: {
  admin?: boolean;
}) {
  const { t } = useI18n("submissions");
  const { id } = useParams();
  return (
    <RecordDraftBoundary
      pendingDescription={sellPendingText(t)}
      key={(admin ? "admin:" : "customer:") + (id ?? "")}
      record="submission"
      description={t(
        "workspace.submissionSectionsKeepUnsentMessagesAndAccount",
        {
          defaultValue:
            "Submission sections keep unsent messages and account details. Leaving discards unsaved work.",
        },
      )}
    >
      <Session admin={admin} />
    </RecordDraftBoundary>
  );
}
