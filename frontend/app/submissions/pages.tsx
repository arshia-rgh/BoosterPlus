import { useI18n } from "../i18n/provider";
import { Trans } from "react-i18next";
import { useRefreshOnReturn } from "../ui/refresh-on-return";
import { RegionError } from "../ui/feedback";
import "../resale/marketplace.css";
import { LocalTime } from "../ui/local-time";
import { useEffect, useState, type ReactNode } from "react";
import { Link, useNavigate, useSearchParams } from "../portal-router";
import { Action, ErrorNotice, Select } from "../catalog/controls";
import {
  listingSchema as gamesSchema,
  releaseSchema,
  type Release,
} from "../catalog/model";
import { APIError } from "../identity/api";
import { sessionEventMatches } from "../identity/portal";
import { useResource } from "../orders/resource";
import { LoadingImage } from "../ui/loading-image";
import { RecordDraftBoundary } from "../ui/record-drafts";
import {
  listingSchema,
  stateLabel,
  stateSchema,
  submissionSchema,
  type Submission,
} from "./model";
import {
  SellAccountDialog,
  sellPendingText,
  sellStep,
  type SellStep,
} from "./sell-dialog";
import "./sell.css";

export function SubmissionList() {
  const { t, i18n } = useI18n("submissions");
  const [params, setParams] = useSearchParams();
  const after = params.get("after") ?? "";
  const state = params.get("state") ?? "";
  const setAfter = (after: string) => {
    setParams((previous) => ({ ...Object.fromEntries(previous), after }));
  };
  const setState = (state: string) => {
    setParams((previous) => ({
      ...Object.fromEntries(previous),
      state,
      after: "",
    }));
  };
  const resource = useResource(
    `/submissions?after=${encodeURIComponent(after)}&state=${encodeURIComponent(state)}`,
    listingSchema,
  );
  useRefreshOnReturn(resource.reload);
  return (
    <section
      aria-label={t("pages.yourAccountSales", {
        defaultValue: "Your account sales",
      })}
    >
      <p>
        {t("pages.sendYourAccountDetailsAgreeYourPayout", {
          defaultValue:
            "Send your account details, agree your payout, then let PLAYORA prepare the listing.",
        })}
      </p>
      <Link className="button compact" to="/sell/new">
        {t("pages.sellAnAccount", { defaultValue: "Sell an account" })}
      </Link>
      <Select
        label={t("pages.submissionStatus", {
          defaultValue: "Submission status",
        })}
        value={state}
        options={[
          ["", t("pages.allStatuses", { defaultValue: "All statuses" })],
          ...stateSchema.options.map((s) => [s, stateLabel(s, t)] as const),
        ]}
        change={(value) => {
          setState(value);
        }}
      />
      {resource.error ? (
        <RegionError
          error={resource.error}
          message={t("pages.couldNotLoadSales", {
            defaultValue: "We couldn't load your account sales.",
          })}
          retry={resource.reload}
          busy={resource.loading}
        />
      ) : null}
      {resource.loading && (
        <p role="status">
          {t("pages.loadingPrivateSubmissions", {
            defaultValue: "Loading your submissions…",
          })}
        </p>
      )}
      {!resource.error && resource.data && (
        <>
          <ul className="submission-list">
            {resource.data.items.map((row) => (
              <li key={row.id}>
                <Link
                  to={`/sell/${row.id}?section=${["draft", "needs_information"].includes(row.state) ? "details&edit=1" : "overview"}`}
                  state={{ submissionListSearch: params.toString() }}
                >
                  {row.title}
                </Link>
                <span>{row.game}</span>
                <strong className="submission-status">
                  {stateLabel(row.state, t)}
                </strong>
                <time dateTime={row.updated_at}>
                  <Trans
                    t={t}
                    i18n={i18n}
                    i18nKey="pages.updatedAt"
                    defaults="Updated <date/>"
                    components={{
                      date: <LocalTime value={row.updated_at} style="date" />,
                    }}
                  />
                </time>
              </li>
            ))}
          </ul>
          {!resource.data.items.length && (
            <p>
              {t("pages.noSubmissionsInThisView", {
                defaultValue: "No submissions in this view.",
              })}
            </p>
          )}
          {resource.data.next && (
            <Action
              onClick={() => {
                setAfter(resource.data?.next ?? "");
              }}
            >
              {t("pages.olderSubmissions", {
                defaultValue: "Older submissions",
              })}
            </Action>
          )}
        </>
      )}
      {after && (
        <Action
          onClick={() => {
            setAfter("");
          }}
        >
          {t("pages.newestSubmissions", { defaultValue: "Newest submissions" })}
        </Action>
      )}
    </section>
  );
}

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** Loads the game's current release for a new draft. */
function ReleaseLoader({
  slug,
  children,
}: {
  slug: string;
  children: (release: Release) => ReactNode;
}) {
  const { t } = useI18n("submissions");
  const resource = useResource(
    `/catalog/games/${encodeURIComponent(slug)}`,
    releaseSchema,
  );
  if (resource.error)
    return resource.error instanceof APIError &&
      resource.error.status === 404 ? (
      <p role="status">
        {t("pages.thisGameIsUnavailableChooseAnotherGame", {
          defaultValue: "This game is unavailable. Choose another game.",
        })}
      </p>
    ) : (
      <section className="catalog-section">
        <ErrorNotice error={resource.error} />
        <Action variant="primary" onClick={resource.reload}>
          {t("pages.retryAccountIntake", {
            defaultValue: "Try again",
          })}
        </Action>
      </section>
    );
  if (!resource.data)
    return resource.loading ? (
      <p role="status" className="sell-form-loading">
        {t("pages.loadingIntakeForm", {
          defaultValue: "Loading the sell form…",
        })}
      </p>
    ) : null;
  if (resource.data.paused || !resource.data.configuration.intake)
    return (
      <p>
        {t("pages.thisGameIsNotAcceptingNewSubmissions", {
          defaultValue: "This game is not accepting new submissions right now.",
        })}
      </p>
    );
  return children(resource.data);
}

/** Loads a draft named in the address so a reload resumes the dialog. */
function DraftLoader({
  id,
  children,
}: {
  id: string;
  children: (value: Submission, requestedAt?: number) => ReactNode;
}) {
  const { t } = useI18n("submissions");
  const resource = useResource(
    `/submissions/${encodeURIComponent(id)}`,
    submissionSchema,
  );
  const navigate = useNavigate();
  const value = resource.data;
  const editable =
    !!value && ["draft", "needs_information"].includes(value.submission.state);
  useEffect(() => {
    if (value && !editable)
      void navigate(`/sell/${value.submission.id}?section=overview`, {
        replace: true,
      });
  }, [value, editable, navigate]);
  if (resource.error)
    return (
      <section className="catalog-section">
        <ErrorNotice error={resource.error} />
        <Action variant="primary" onClick={resource.reload}>
          {t("pages.retrySubmission", { defaultValue: "Retry submission" })}
        </Action>
      </section>
    );
  if (!value)
    return resource.loading ? (
      <p role="status" className="sell-form-loading">
        {t("pages.loadingIntakeForm", {
          defaultValue: "Loading the sell form…",
        })}
      </p>
    ) : null;
  return editable ? children(value, resource.requestedAt) : null;
}

/** Hosts one sell dialog for a game; it stays mounted across address updates. */
function SellHost({
  slug,
  draft,
  step,
}: {
  slug: string;
  draft: string;
  step: SellStep;
}) {
  const navigate = useNavigate();
  const [created, setCreated] = useState("");
  const [leaving, setLeaving] = useState<{
    to: string;
    state?: unknown;
  } | null>(null);
  const draftID = created || draft;
  useEffect(() => {
    if (!leaving) return;
    // Wait until the closed dialog has released its leave guard.
    const timer = setTimeout(() => {
      void navigate(leaving.to, { state: leaving.state });
    }, 0);
    return () => {
      clearTimeout(timer);
    };
  }, [leaving, navigate]);
  if (leaving) return null;
  const address = (id: string, next: SellStep) =>
    `/sell/new?${new URLSearchParams({ slug, draft: id, step: next }).toString()}`;
  const dialog = (
    release: Release | null,
    value: Submission | null,
    requestedAt?: number,
  ) => (
    <SellAccountDialog
      page
      release={release}
      value={value}
      valueRequestedAt={requestedAt}
      initialStep={value ? step : "account"}
      onCreated={(view) => {
        const id = view.submission.id;
        setCreated(id);
        void navigate(address(id, "account"), {
          replace: true,
          preventScrollReset: true,
        });
      }}
      onStep={(next) => {
        if (draftID)
          void navigate(address(draftID, next), {
            replace: true,
            preventScrollReset: true,
          });
      }}
      onClose={(view) => {
        if (view)
          setLeaving({ to: `/sell/${view.submission.id}?section=details` });
        else void navigate("/sell/new", { replace: true });
      }}
      onSubmitted={(view) => {
        setLeaving({
          to: `/sell/${view.submission.id}?section=overview`,
          state: { sellSubmitted: true },
        });
      }}
    />
  );
  return draft && draft !== created ? (
    <DraftLoader id={draft}>
      {(value, requestedAt) => dialog(null, value, requestedAt)}
    </DraftLoader>
  ) : (
    <ReleaseLoader slug={slug}>
      {(release) => dialog(release, null)}
    </ReleaseLoader>
  );
}

function SellStart() {
  const { t } = useI18n("submissions");
  const [params, setParams] = useSearchParams();
  const requested = params.get("slug") ?? "";
  const slug = /^[a-z][a-z0-9-]{0,79}$/.test(requested) ? requested : "";
  const draftParam = params.get("draft") ?? "";
  const draft = uuid.test(draftParam) ? draftParam : "";
  const step = sellStep(params.get("step")) ?? "account";
  const [after, setAfter] = useState(""),
    // #603: a tile pick keeps the chooser (and the keyboard focus on it) in view.
    [picked, setPicked] = useState(false),
    [lost, setLost] = useState(false),
    resource = useResource(
      `/catalog/games?after=${encodeURIComponent(after)}`,
      gamesSchema,
    );
  useEffect(() => {
    const changed = (event: Event) => {
      if (sessionEventMatches(event, "customer")) setLost(true);
    };
    window.addEventListener("boosterplus:session-changed", changed);
    return () => {
      window.removeEventListener("boosterplus:session-changed", changed);
    };
  }, []);
  const games =
    resource.data?.games.filter((g) => g.intake_enabled && !g.paused) ?? [];
  // R-081: once the form opens it is the page; the chooser steps aside (CSS,
  // .sell-start:has(.form-page)) and stays for a paused or unknown game.
  // #603: it also steps aside while a game named in the address loads.
  return (
    <section className="sell-start" data-picked={picked || undefined}>
      <div className="sell-chooser">
        <h2>
          {t("pages.sellYourAccount", { defaultValue: "Sell your account" })}
        </h2>
        <p>
          {t("pages.chooseYourGameYouLlNeedAProfile", {
            defaultValue:
              "Choose your game. You’ll need a profile screenshot and a video of your Elite and higher skins.",
          })}
        </p>
        {lost && (
          <section
            aria-label={t("pages.submissionAccessRemoved", {
              defaultValue: "Submission access removed",
            })}
          >
            <p role="alert">
              {t("pages.accessChangedPrivateDetailsAndUnsentDrafts", {
                defaultValue:
                  "Access changed. Private details and unsent drafts have been cleared.",
              })}
            </p>
            <div className="sell-recovery-actions">
              <Link className="button" to="/login">
                {t("pages.signInToThisWorkspace", {
                  defaultValue: "Sign in to this workspace",
                })}
              </Link>
              <Action
                variant="secondary"
                onClick={() => {
                  setLost(false);
                }}
              >
                {t("pages.checkSubmissionAccess", {
                  defaultValue: "Check submission access",
                })}
              </Action>
            </div>
          </section>
        )}
        <ErrorNotice error={resource.error} />
        {resource.loading && (
          <p role="status">
            {t("pages.loadingGames", { defaultValue: "Loading games…" })}
          </p>
        )}
        {!!resource.error && (
          <Action
            // "Sign in to this workspace" is the jade step once access is lost.
            variant={lost ? "secondary" : "primary"}
            onClick={resource.reload}
          >
            {t("pages.retryAvailableGames", {
              defaultValue: "Retry available games",
            })}
          </Action>
        )}
        {!resource.error && resource.data && (
          <>
            <ul className="sell-games">
              {games.map((game) => (
                <li key={game.id}>
                  <button
                    type="button"
                    className="sell-game"
                    onClick={() => {
                      setPicked(true);
                      setParams({ slug: game.slug }, { replace: true });
                    }}
                  >
                    {game.asset ? (
                      <LoadingImage frame src={game.asset} alt="" />
                    ) : (
                      <span className="sell-game-art" aria-hidden="true" />
                    )}
                    <span>{game.name}</span>
                  </button>
                </li>
              ))}
            </ul>
            {!games.length && (
              <p>
                {t("pages.noGamesOnThisPageAreAccepting", {
                  defaultValue: "No games on this page are accepting accounts.",
                })}
              </p>
            )}
            {resource.data.next && (
              <Action
                onClick={() => {
                  setAfter(resource.data?.next ?? "");
                }}
              >
                {t("pages.moreGames", { defaultValue: "More games" })}
              </Action>
            )}
          </>
        )}
        {after && (
          <Action
            onClick={() => {
              setAfter("");
            }}
          >
            {t("pages.firstGames", { defaultValue: "First games" })}
          </Action>
        )}
      </div>
      {!lost && slug && (
        <SellHost key={slug} slug={slug} draft={draft} step={step} />
      )}
    </section>
  );
}

export function NewSubmission() {
  const { t } = useI18n("submissions");
  return (
    <RecordDraftBoundary
      record="submission"
      description={t("pages.yourSavedDraftStaysLeavingDiscardsUnsaved", {
        defaultValue:
          "Your saved draft stays. Changes since your last save are lost.",
      })}
      pendingDescription={sellPendingText(t)}
    >
      <SellStart />
    </RecordDraftBoundary>
  );
}

export { default as SubmissionDetail } from "./workspace";
