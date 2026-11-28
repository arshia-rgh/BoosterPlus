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
  sellPendingMessage,
  sellStep,
  type SellStep,
} from "./sell-dialog";
import "./sell.css";
import AdminSubmissionList from "./admin-list";

export function SubmissionList({ admin = false }: { admin?: boolean }) {
  // Staff get the admin queue template (04 §14.1 A), not admin branches.
  if (admin) return <AdminSubmissionList />;
  return <SellerSubmissionList />;
}
function SellerSubmissionList() {
  const [params, setParams] = useSearchParams();
  const after = params.get("after") ?? "";
  const state = params.get("state") ?? "";
  const setAfter = (after: string) => {
    setParams({ ...Object.fromEntries(params), after });
  };
  const setState = (state: string) => {
    setParams({ ...Object.fromEntries(params), state, after: "" });
  };
  const resource = useResource(
    `/submissions?after=${encodeURIComponent(after)}&state=${encodeURIComponent(state)}`,
    listingSchema,
  );
  useRefreshOnReturn(resource.reload);
  return (
    <section aria-label="Your account sales">
      <p>
        Send your account details, agree your payout, then let PLAYORA prepare
        the listing.
      </p>
      <Link className="button compact" to="/sell/new">
        Sell an account
      </Link>
      <Select
        label="Submission status"
        value={state}
        options={[
          ["", "All statuses"],
          ...stateSchema.options.map((s) => [s, stateLabel(s)] as const),
        ]}
        change={(value) => {
          setState(value);
        }}
      />
      {resource.error ? (
        <RegionError
          error={resource.error}
          message="We couldn't load your account sales."
          retry={resource.reload}
          busy={resource.loading}
        />
      ) : null}
      {resource.loading && <p role="status">Loading your submissions…</p>}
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
                  {stateLabel(row.state)}
                </strong>
                <time dateTime={row.updated_at}>
                  Updated <LocalTime value={row.updated_at} style="date" />
                </time>
              </li>
            ))}
          </ul>
          {!resource.data.items.length && <p>No submissions in this view.</p>}
          {resource.data.next && (
            <Action
              onClick={() => {
                setAfter(resource.data?.next ?? "");
              }}
            >
              Older submissions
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
          Newest submissions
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
  const resource = useResource(
    `/catalog/games/${encodeURIComponent(slug)}`,
    releaseSchema,
  );
  if (resource.error)
    return resource.error instanceof APIError &&
      resource.error.status === 404 ? (
      <p role="status">This game is unavailable. Choose another game.</p>
    ) : (
      <section className="catalog-section">
        <ErrorNotice error={resource.error} />
        <Action onClick={resource.reload}>Try again</Action>
      </section>
    );
  if (!resource.data)
    return resource.loading ? (
      <p role="status">Loading the sell form…</p>
    ) : null;
  if (resource.data.paused || !resource.data.configuration.intake)
    return <p>This game is not accepting new submissions right now.</p>;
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
        <Action onClick={resource.reload}>Retry submission</Action>
      </section>
    );
  if (!value)
    return resource.loading ? (
      <p role="status">Loading the sell form…</p>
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
  const [params, setParams] = useSearchParams();
  const requested = params.get("slug") ?? "";
  const slug = /^[a-z][a-z0-9-]{0,79}$/.test(requested) ? requested : "";
  const draftParam = params.get("draft") ?? "";
  const draft = uuid.test(draftParam) ? draftParam : "";
  const step = sellStep(params.get("step")) ?? "account";
  const [after, setAfter] = useState(""),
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
  return (
    <section className="sell-start">
      <div className="sell-chooser">
        <h2>Sell your account</h2>
        <p>
          Choose your game. You’ll need a profile screenshot and a video of your
          Elite and higher skins.
        </p>
        {lost && (
          <section aria-label="Submission access removed">
            <p role="alert">
              Access changed. Private details and unsent drafts have been
              cleared.
            </p>
            <div className="sell-recovery-actions">
              <Link className="button" to="/login">
                Sign in to this workspace
              </Link>
              <Action
                variant="secondary"
                onClick={() => {
                  setLost(false);
                }}
              >
                Check submission access
              </Action>
            </div>
          </section>
        )}
        <ErrorNotice error={resource.error} />
        {resource.loading && <p role="status">Loading games…</p>}
        {!!resource.error && (
          <Action onClick={resource.reload}>Retry available games</Action>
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
              <p>No games on this page are accepting accounts.</p>
            )}
            {resource.data.next && (
              <Action
                onClick={() => {
                  setAfter(resource.data?.next ?? "");
                }}
              >
                More games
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
            First games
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
  return (
    <RecordDraftBoundary
      record="submission"
      description="Your saved draft stays. Changes since your last save are lost."
      pendingDescription={sellPendingMessage}
    >
      <SellStart />
    </RecordDraftBoundary>
  );
}

export { default as SubmissionDetail } from "./workspace";
