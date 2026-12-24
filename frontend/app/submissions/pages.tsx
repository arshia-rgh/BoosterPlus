import { useI18n } from "../i18n/provider";
import "../resale/marketplace.css";
import {
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import { Link, useNavigate, useSearchParams } from "../portal-router";
import { Action } from "../catalog/controls";
import {
  listingSchema as gamesSchema,
  releaseSchema,
  type Release,
} from "../catalog/model";
import { byDisplayOrder } from "../catalog/game-state";
import { gameTilePicture } from "../catalog/game-thumbnail";
import { APIError } from "../identity/api";
import { sessionEventMatches } from "../identity/portal";
import { useResource } from "../orders/resource";
import { denied } from "../support/chat-state";
import { RegionError } from "../ui/feedback";
import { useListRetry } from "../ui/list-retry";
import { ListPager, ListPill } from "../ui/list-rows";
import { Note } from "../ui/note";
import { Skeleton } from "../ui/primitives";
import { RecordDraftBoundary } from "../ui/record-drafts";
import { submissionSchema, type Submission } from "./model";
import {
  SellAccountDialog,
  sellAddress,
  SellSteps,
  sellPendingText,
  sellStep,
  type SellStep,
} from "./sell-dialog";
import { useRefreshOnReturn } from "../ui/refresh-on-return";
import "./sell.css";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** A failed read of the form, with focus kept on its retry. */
function FormError({
  region,
  error,
  retry,
}: {
  region: RefObject<HTMLDivElement | null>;
  error: unknown;
  retry: () => void;
}) {
  const { t } = useI18n("submissions");
  return (
    <div className="ui-card" ref={region}>
      <RegionError
        error={error}
        message={t("pages.couldNotLoadForm", {
          defaultValue: "We couldn’t load the sell form.",
        })}
        retry={retry}
      />
    </div>
  );
}
function FormLoading() {
  const { t } = useI18n("submissions");
  return (
    <div className="ui-card sell-form-loading">
      <Skeleton
        label={t("pages.loadingIntakeForm", {
          defaultValue: "Loading the sell form…",
        })}
        lines={6}
      />
    </div>
  );
}

/** Loads the game's current release for a new draft. */
function ReleaseLoader({
  slug,
  children,
}: {
  slug: string;
  children: (release: Release) => ReactNode;
}) {
  const { t } = useI18n("submissions");
  const path = `/catalog/games/${encodeURIComponent(slug)}`;
  const resource = useResource(path, releaseSchema);
  const { region, retry } = useListRetry<HTMLDivElement>(path, resource);
  if (resource.error)
    return resource.error instanceof APIError &&
      resource.error.status === 404 ? (
      <Note tone="info">
        {t("pages.thisGameIsUnavailableChooseAnotherGame", {
          defaultValue: "This game is unavailable. Choose another game.",
        })}
      </Note>
    ) : (
      <FormError region={region} error={resource.error} retry={retry} />
    );
  if (!resource.data) return resource.loading ? <FormLoading /> : null;
  if (resource.data.paused || !resource.data.configuration.intake)
    return (
      <Note tone="info">
        {t("pages.thisGameIsNotAcceptingNewSubmissions", {
          defaultValue: "This game is not accepting new submissions right now.",
        })}
      </Note>
    );
  return children(resource.data);
}

/** #612: the form has closed and the sale opens next; without this the CSS
    would bring the game chooser back for the moment in between. */
function SellClosing() {
  return <span hidden className="sell-form-closing" />;
}

/** Loads a draft named in the address so a reload resumes the dialog. */
function DraftLoader({
  id,
  children,
}: {
  id: string;
  children: (value: Submission, requestedAt?: number) => ReactNode;
}) {
  const path = `/submissions/${encodeURIComponent(id)}`;
  const resource = useResource(path, submissionSchema);
  const { region, retry } = useListRetry<HTMLDivElement>(path, resource);
  // A draft changed elsewhere: the form then offers to load the current one.
  useRefreshOnReturn(resource.reload);
  const navigate = useNavigate();
  // A later read that fails hides the form; what was typed waits behind it.
  const [saved, setSaved] = useState<Submission | null>(null);
  // Access gone: forget it for good, so no later failure can bring it back.
  const value = denied(resource.error) ? null : (resource.data ?? saved);
  if (saved !== value) setSaved(value);
  const editable =
    !!value && ["draft", "needs_information"].includes(value.submission.state);
  useEffect(() => {
    if (value && !editable)
      void navigate(`/sell/${value.submission.id}?section=overview`, {
        replace: true,
      });
  }, [value, editable, navigate]);
  if (value && !editable) return <SellClosing />;
  return (
    <>
      {resource.error ? (
        <FormError region={region} error={resource.error} retry={retry} />
      ) : (
        !value && resource.loading && <FormLoading />
      )}
      {value && (
        <div hidden={!!resource.error}>
          {children(value, resource.requestedAt)}
        </div>
      )}
    </>
  );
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
  if (leaving) return <SellClosing />;
  const dialog = (
    release: Release | null,
    value: Submission | null,
    requestedAt?: number,
  ) => (
    <SellAccountDialog
      release={release}
      value={value}
      valueRequestedAt={requestedAt}
      initialStep={value ? step : "account"}
      onCreated={(view) => {
        const id = view.submission.id;
        setCreated(id);
        void navigate(sellAddress(slug, id, "account"), {
          replace: true,
          preventScrollReset: true,
        });
      }}
      onStep={(next) => {
        if (draftID)
          void navigate(sellAddress(slug, draftID, next), {
            replace: true,
            preventScrollReset: true,
          });
      }}
      onClose={() => {
        void navigate("/sell/new", { replace: true });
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
    <DraftLoader key={draft} id={draft}>
      {(value, requestedAt) => dialog(null, value, requestedAt)}
    </DraftLoader>
  ) : (
    <ReleaseLoader slug={slug}>
      {(release) => dialog(release, null)}
    </ReleaseLoader>
  );
}

function TileArt({
  slug,
  approved,
  first,
}: {
  slug: string;
  approved: boolean | undefined;
  /** On a phone's first screen: its picture is the page's largest content. */
  first: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const picture = gameTilePicture(slug, approved);
  if (!picture || failed) return null;
  return (
    <picture>
      <source type="image/avif" srcSet={picture.avif} />
      <img
        src={picture.src}
        alt=""
        width={960}
        height={411}
        loading={first ? "eager" : "lazy"}
        fetchPriority={first ? "high" : undefined}
        decoding="async"
        onError={() => {
          setFailed(true);
        }}
      />
    </picture>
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
    path = `/catalog/games?after=${encodeURIComponent(after)}`,
    resource = useResource(path, gamesSchema),
    { region, retry } = useListRetry<HTMLDivElement>(path, resource);
  // Back from the form: its controls are gone, so focus starts the game step.
  const title = useRef<HTMLHeadingElement>(null);
  const opened = useRef(slug);
  useEffect(() => {
    if (opened.current && !slug) title.current?.focus();
    opened.current = slug;
  }, [slug]);
  useEffect(() => {
    const changed = (event: Event) => {
      if (sessionEventMatches(event, "customer")) setLost(true);
    };
    window.addEventListener("boosterplus:session-changed", changed);
    return () => {
      window.removeEventListener("boosterplus:session-changed", changed);
    };
  }, []);
  // The API lists by slug; the tiles follow the owner's order (#371).
  const games = (resource.data?.games ?? []).toSorted(byDisplayOrder);
  const accepting = (game: (typeof games)[number]) =>
    game.intake_enabled && !game.paused;
  // R-081: once the form opens it is the page; the chooser steps aside (CSS,
  // .sell-start:has(.form-page)) and stays for a paused or unknown game.
  // #603: it also steps aside while a game named in the address loads.
  return (
    <section className="sell-start" data-picked={picked || undefined}>
      <div className="sell-chooser">
        <SellSteps current="game" />
        <div className="ui-card sell-card" ref={region}>
          <h2 ref={title} tabIndex={-1}>
            {t("pages.sellYourAccount", { defaultValue: "Sell your account" })}
          </h2>
          <p className="sell-lead">
            {t("pages.chooseTheGame", { defaultValue: "Choose the game." })}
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
          {!!resource.error && (
            <RegionError
              error={resource.error}
              message={t("pages.couldNotLoadGames", {
                defaultValue: "We couldn’t load the games.",
              })}
              retry={retry}
            />
          )}
          {!resource.error && !resource.data && (
            <div className="sell-games" role="status">
              <span className="ui-visually-hidden">
                {t("pages.loadingGames", { defaultValue: "Loading games…" })}
              </span>
              {[0, 1, 2].map((n) => (
                <span key={n} className="sell-game" aria-hidden="true">
                  <span className="sell-game-art" />
                  <span className="sell-game-foot" />
                </span>
              ))}
            </div>
          )}
          {!resource.error && resource.data && (
            <>
              {!games.some(accepting) && (
                <Note tone="info">
                  {t("pages.noGamesOnThisPageAreAccepting", {
                    defaultValue:
                      "No games on this page are accepting accounts.",
                  })}
                </Note>
              )}
              <ul className="sell-games">
                {games.map((game, index) => {
                  const open = accepting(game);
                  return (
                    <li key={game.id}>
                      <button
                        type="button"
                        className="sell-game"
                        data-list-result={open || undefined}
                        disabled={!open}
                        onClick={() => {
                          setPicked(true);
                          setParams({ slug: game.slug }, { replace: true });
                        }}
                      >
                        <span className="sell-game-art">
                          <TileArt
                            slug={game.slug}
                            approved={game.art_approved}
                            first={index < 2}
                          />
                        </span>
                        <span className="sell-game-foot">
                          <strong>
                            <bdi>{game.name}</bdi>
                          </strong>{" "}
                          <ListPill tone={open ? "done" : "closed"}>
                            {open
                              ? t("pages.accepting", {
                                  defaultValue: "Accepting",
                                })
                              : t("pages.notYet", { defaultValue: "Not yet" })}
                          </ListPill>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
          {(after || resource.data?.next) && (
            <ListPager>
              {after ? (
                <Action
                  variant="quiet"
                  onClick={() => {
                    setAfter("");
                  }}
                >
                  {t("pages.firstGames", { defaultValue: "First games" })}
                </Action>
              ) : (
                <span />
              )}
              {resource.data?.next && (
                <Action
                  onClick={() => {
                    setAfter(resource.data?.next ?? "");
                  }}
                >
                  {t("pages.moreGames", { defaultValue: "More games" })}
                </Action>
              )}
            </ListPager>
          )}
        </div>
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
      // Back to the game step keeps the path; it still asks about typed answers.
      queryKeys={["slug"]}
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
