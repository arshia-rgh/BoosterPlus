import { OwnConnectionNotice } from "../ui/connection-notice";
import { retryConnection } from "../ui/connection-notice-store";
import { useI18n } from "../i18n/provider";
import { Loading } from "../ui/loading";
import { ListSkeleton } from "../ui/list-rows";
import { HiddenDetails } from "../ui/hidden-details";
import { Note } from "../ui/note";
import { Button } from "../ui/primitives";
import { RecordDraftBoundary } from "../ui/record-drafts";
import {
  useCallback,
  useContext,
  useEffect,
  useState,
  type ComponentType,
} from "react";
import { Link, useLocation, useParams, type Location } from "../portal-router";
import { z } from "../validation";
import { AuthorizedIdentity } from "../identity/frame";
import { sessionEventMatches } from "../identity/portal";
import { denied } from "../support/chat-state";
import { financeReturn, relatedRecord } from "../payments/finance-context";
import { useResource } from "../orders/resource";
import { submissionSchema, type Submission } from "./model";
import "./sell.css";
export type RecordProps = {
  value: Submission;
  back: string;
  loading: boolean;
  suspended: boolean;
  reload: () => void;
};
type Head = ComponentType<{
  value: Submission | null;
  back: string;
  failed: boolean;
}>;
type Actions = ComponentType<{ loading?: boolean; refresh?: () => void }>;
function Session({
  admin,
  view: View,
  head: Head,
  actions: Actions,
}: {
  admin: boolean;
  view: ComponentType<RecordProps>;
  head: Head | undefined;
  actions: Actions | undefined;
}) {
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
  const page = admin ? "staff-page" : "op-page";
  if (lost)
    return (
      <div className={page}>
        <Note
          tone="danger"
          urgent
          title={t("workspace.submissionAccessRemoved", {
            defaultValue: "Submission access removed",
          })}
          action={
            <>
              {/* R2-07: Sign in comes first. */}
              <Link
                className="btn"
                data-variant="secondary"
                data-size="sm"
                to={admin ? "/admin/login" : "/login"}
              >
                {t("workspace.signInToThisWorkspace", {
                  defaultValue: "Sign in to this workspace",
                })}
              </Link>
              <Button
                variant="secondary"
                data-size="sm"
                busy={resource.loading}
                onClick={reload}
              >
                {t("workspace.checkSubmissionAccess", {
                  defaultValue: "Check submission access",
                })}
              </Button>
              {!admin && (
                <Link
                  className="btn"
                  data-variant="quiet"
                  data-size="sm"
                  to={back}
                >
                  {t("workspace.returnToSubmissions", {
                    defaultValue: "Return to submissions",
                  })}
                </Link>
              )}
            </>
          }
        >
          {t("workspace.accessChangedPrivateDetailsAndUnsentDrafts", {
            defaultValue:
              "Access changed. Private details and unsent drafts have been cleared.",
          })}
        </Note>
      </div>
    );
  const value = resource.data ?? saved;
  const suspended = !!resource.error;
  const hiddenDetails = t(
    "workspace.detailsAreHiddenUntilTheConnectionRecovers",
    {
      defaultValue:
        "Details are hidden until the connection recovers. Ordinary drafts stay in this tab.",
    },
  );
  const loadingLabel = t("workspace.loadingAccountSale", {
    defaultValue: "Loading account sale…",
  });
  return (
    <div className={Head ? "op-page sale-page" : undefined}>
      {Head && (
        <Head value={suspended ? null : value} back={back} failed={suspended} />
      )}
      {suspended ? (
        <div className={page}>
          {admin ? (
            <>
              {Actions && <Actions />}
              <HiddenDetails
                error={resource.error}
                reload={reload}
                busy={resource.loading}
              >
                {hiddenDetails}
              </HiddenDetails>
            </>
          ) : (
            <Note
              tone="danger"
              urgent
              title={t("workspace.couldNotLoadSale", {
                defaultValue: "We couldn’t load this sale.",
              })}
              action={
                <Button
                  variant="secondary"
                  data-size="sm"
                  busy={resource.loading}
                  onClick={() => {
                    retryConnection();
                    reload();
                  }}
                >
                  {t("ui:dataTable.tryAgain", { defaultValue: "Try again" })}
                </Button>
              }
            >
              <OwnConnectionNotice>{hiddenDetails}</OwnConnectionNotice>
            </Note>
          )}
        </div>
      ) : (
        !value &&
        (admin ? (
          <>
            {Actions && <Actions loading refresh={reload} />}
            <p className="staff-panel-line" role="status">
              {loadingLabel}
            </p>
          </>
        ) : (
          <ListSkeleton label={loadingLabel} variant="cards" />
        ))
      )}
      {value && (
        <div hidden={suspended}>
          <View
            value={value}
            back={back}
            loading={resource.loading}
            suspended={suspended}
            reload={reload}
          />
        </div>
      )}
    </div>
  );
}
export default function SubmissionWorkspace({
  record,
  head,
  actions,
  admin = false,
}: {
  /** The seller's page or the staff record; its route loads only its own. */
  record: ComponentType<RecordProps>;
  /** The seller's page keeps its own title while the sale can't be shown. */
  head?: Head;
  /** The staff record's buttons, already there while it loads. */
  actions?: Actions;
  admin?: boolean;
}) {
  const { t } = useI18n("submissions");
  const { id } = useParams();
  return (
    <RecordDraftBoundary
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
      <Session admin={admin} view={record} head={head} actions={actions} />
    </RecordDraftBoundary>
  );
}
