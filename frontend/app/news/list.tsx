import "./news-list.css";
import { ListFilters } from "../ui/list-filters";
import { ActionFields, requireText } from "../ui/action-fields";
import { useEffect, useRef, useState } from "react";
import {
  Link,
  useBlocker,
  useNavigate,
  useSearchParams,
} from "../portal-router";
import { Action, ErrorNotice, Select, Text } from "../catalog/controls";
import { listingSchema } from "../catalog/model";
import { errorMessage, post } from "../identity/api";
import { ListPill, type ListTone } from "../ui/list-rows";
import {
  DataTable,
  TablePagination,
  localDateTime,
  type Column,
} from "../ui/data-table";
import { useResource } from "../orders/resource";
import { draftSchema, emptyDefinition, kinds, listSchema } from "./model";
import "../shop/shop.css";
import "./news.css";
/** The page's primary action (page header): opens the create panel. */
export function NewArticleLink() {
  const [params] = useSearchParams();
  const next = new URLSearchParams(params);
  next.set("new", "1");
  return (
    <Link
      className="ui-button"
      data-edit-entry
      to={`?${next.toString()}`}
      preventScrollReset
      aria-disabled={params.get("new") === "1" || undefined}
    >
      New article draft
    </Link>
  );
}
/**
 * The create panel, opened by `?new=1` from the page header. It stays open
 * (with its draft) when a filter later drops the parameter; only Cancel or
 * Discard closes it.
 */
function CreateArticle({ search }: { search: string }) {
  const [params, setParams] = useSearchParams();
  const requested = params.get("new") === "1";
  const [open, setOpen] = useState(requested);
  const [seen, setSeen] = useState(requested);
  if (seen !== requested) {
    setSeen(requested);
    if (requested) setOpen(true);
  }
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (open) heading.current?.focus();
  }, [open]);
  if (!open) return null;
  return (
    <section
      className="news-create"
      aria-label="Create an article"
      data-edit-entry
    >
      <div className="news-create-panel">
        <h2 ref={heading} tabIndex={-1}>
          Create an article
        </h2>
        <p>
          Choose an existing game, then define its editorial content and
          publication details.
        </p>
        <CreateForm
          search={search}
          close={() => {
            setOpen(false);
            const next = new URLSearchParams(params);
            next.delete("new");
            setParams(next, { replace: true, preventScrollReset: true });
          }}
        />
      </div>
    </section>
  );
}
function CreateForm({ search, close }: { search: string; close: () => void }) {
  const [after, setAfter] = useState(""),
    [game, setGame] = useState(""),
    [title, setTitle] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState<unknown>(null);
  const resource = useResource(
      `/admin/catalog/games?after=${encodeURIComponent(after)}`,
      listingSchema,
    ),
    navigate = useNavigate(),
    lock = useRef(false);
  const committed = useRef(false),
    prompt = useRef<HTMLElement>(null);
  const [cancel, setCancel] = useState(false);
  const dirty = !!game || !!title;
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      !committed.current &&
      (dirty || busy) &&
      currentLocation.pathname !== nextLocation.pathname,
  );
  useEffect(() => {
    if (cancel || blocker.state === "blocked") prompt.current?.focus();
  }, [cancel, blocker.state]);
  useEffect(() => {
    if (!dirty && !busy) return;
    const prevent = (event: BeforeUnloadEvent) => {
      if (!committed.current) event.preventDefault();
    };
    window.addEventListener("beforeunload", prevent);
    return () => {
      window.removeEventListener("beforeunload", prevent);
    };
  }, [dirty, busy]);
  async function create() {
    if (lock.current || resource.loading || resource.error) return;
    lock.current = true;
    setBusy(true);
    setError(null);
    try {
      requireText("game_id", game, 1, 100);
      requireText("title", title, 1, 160);
      const row = await post(
        "/admin/news",
        { game_id: game, definition: { ...emptyDefinition, title } },
        draftSchema,
      );
      committed.current = true;
      await navigate(`/admin/news/${row.id}`, {
        state: { newsSearch: search },
      });
    } catch (cause) {
      setError(cause);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <ActionFields error={error} busy={busy}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void create();
        }}
      >
        {(cancel || blocker.state === "blocked") && (
          <section role="alert" ref={prompt} tabIndex={-1}>
            <h3>Discard this new article?</h3>
            <p>The game choice and title have not been saved.</p>
            <div className="catalog-actions">
              <Action
                onClick={() => {
                  setCancel(false);
                  if (blocker.state === "blocked") blocker.reset();
                }}
              >
                Keep new article
              </Action>
              <Action
                disabled={busy}
                onClick={() => {
                  if (blocker.state === "blocked") blocker.proceed();
                  else close();
                }}
              >
                Discard new article
              </Action>
            </div>
          </section>
        )}
        <Action
          disabled={busy}
          onClick={() => {
            if (dirty) setCancel(true);
            else close();
          }}
        >
          Cancel new article
        </Action>
        <ErrorNotice error={resource.error ?? error} />
        {!!resource.error && (
          <Action onClick={resource.reload}>Retry game choices</Action>
        )}
        <fieldset disabled={busy || resource.loading || !!resource.error}>
          <legend>New private draft</legend>
          <Select
            name="game_id"
            label="Article game"
            value={game}
            change={setGame}
            options={[
              ["", "Choose game"],
              ...(resource.data?.games
                .filter((row) => !row.archived)
                .map((row) => [row.id, row.name] as const) ?? []),
            ]}
          />
          {!!resource.data?.next && (
            <Action
              onClick={() => {
                setAfter(resource.data?.next ?? "");
                setGame("");
              }}
            >
              More games
            </Action>
          )}
          {after && (
            <Action
              onClick={() => {
                setAfter("");
                setGame("");
              }}
            >
              First games
            </Action>
          )}
          <Text
            name="title"
            label="New article title"
            value={title}
            change={setTitle}
          />
          <button type="submit" className="button compact" disabled={busy}>
            {busy ? "Creating draft…" : "Create article draft"}
          </button>
        </fieldset>
      </form>
    </ActionFields>
  );
}

function GameFilter({
  selected,
  change,
  reportChoice,
}: {
  selected: string;
  change: (value: string) => void;
  reportChoice: (value: { id: string; name: string }) => void;
}) {
  const [after, setAfter] = useState("");
  const resource = useResource(
    `/admin/catalog/games?after=${encodeURIComponent(after)}`,
    listingSchema,
  );
  const selectedName = resource.data?.games.find(
    (game) => game.id === selected,
  )?.name;
  const current = selectedName !== undefined;
  useEffect(() => {
    reportChoice({
      id: selected,
      name: selectedName ?? "Selected game from another page",
    });
  }, [selected, selectedName, reportChoice]);
  return (
    <fieldset className="catalog-item">
      <legend>Filter by game</legend>
      <ErrorNotice error={resource.error} />
      {!!resource.error && (
        <Action onClick={resource.reload}>Retry game filters</Action>
      )}
      <Select
        label="Game filter"
        value={selected}
        change={change}
        disabled={resource.loading || !!resource.error}
        options={[
          ["", "All games"],
          ...(selected && !current
            ? [[selected, "Selected game from another page"] as const]
            : []),
          ...(resource.data?.games.map(
            (game) => [game.id, game.name] as const,
          ) ?? []),
        ]}
      />
      {!!resource.data?.next && (
        <Action
          disabled={resource.loading}
          onClick={() => {
            setAfter(resource.data?.next ?? "");
          }}
        >
          More filter games
        </Action>
      )}
      {after && (
        <Action
          onClick={() => {
            setAfter("");
          }}
        >
          First filter games
        </Action>
      )}
    </fieldset>
  );
}
type Article = ReturnType<typeof listSchema.parse>["items"][number];
const stateTone = (state: string): ListTone =>
  state === "published"
    ? "done"
    : state === "archived" || state === "unpublished"
      ? "closed"
      : "working";
const articleColumns: Column<Article>[] = [
  { key: "title", header: "Article", cell: (v) => v.title },
  {
    key: "game",
    header: "Game",
    cell: (v) => v.game_name,
    sortValue: (v) => v.game_name,
  },
  {
    key: "kind",
    header: "Type",
    cell: (v) => kinds.find(([key]) => key === v.kind)?.[1] ?? v.kind,
  },
  {
    key: "state",
    header: "State",
    cell: (v) => <ListPill tone={stateTone(v.state)}>{v.state}</ListPill>,
    sortValue: (v) => v.state,
  },
  {
    key: "author",
    header: "Author",
    cell: (v) =>
      v.author || <span className="data-table-quiet">Author not set</span>,
  },
  {
    key: "updated",
    header: "Updated",
    cell: (v) => (
      <time dateTime={v.updated_at}>{localDateTime(v.updated_at)}</time>
    ),
    sortValue: (v) => v.updated_at,
  },
  {
    key: "scheduled",
    header: "Scheduled",
    defaultHidden: true,
    cell: (v) =>
      v.scheduled_at ? (
        <time dateTime={v.scheduled_at}>{localDateTime(v.scheduled_at)}</time>
      ) : (
        ""
      ),
  },
];
const noChoice = () => undefined;
export function Articles() {
  const [params, setParams] = useSearchParams();
  const query = new URLSearchParams();
  for (const k of ["q", "game", "state", "kind", "author", "after"]) {
    const v = params.get(k);
    if (v) query.set(k, v);
  }
  const r = useResource(`/admin/news?${query.toString()}`, listSchema);
  return (
    <div className="news-editor news-directory">
      <p>
        Create game updates, patch notes and guides. Drafts stay private until
        you publish.
      </p>
      <CreateArticle search={query.toString()} />
      <section aria-label="Find articles">
        <h2>Articles</h2>
        {/* ListFilters (§6.9): search, grouped filters in a dialog, applied
            chips with Clear all; state in the URL. */}
        <ListFilters
          title="Filter articles"
          values={Object.fromEntries(
            ["q", "game", "state", "kind", "author"].flatMap((key) => {
              const value = params.get(key);
              return value ? [[key, value]] : [];
            }),
          )}
          search={{ key: "q", label: "Search article title or reference" }}
          fields={[
            {
              key: "game",
              label: "Game",
              render: (value, change) => (
                <GameFilter
                  selected={value}
                  reportChoice={noChoice}
                  change={change}
                />
              ),
            },
            { key: "author", label: "Author", maxLength: 120 },
            {
              key: "state",
              label: "Article state",
              options: [
                ["", "Any state"],
                ["draft", "Draft"],
                ["scheduled", "Scheduled"],
                ["published", "Published"],
                ["unpublished", "Unpublished"],
                ["archived", "Archived"],
              ],
            },
            {
              key: "kind",
              label: "Article type",
              options: [["", "All types"], ...kinds],
            },
          ]}
          apply={(next) => {
            setParams(next);
          }}
        />
        <DataTable<Article>
          id="admin-news"
          label="Articles"
          columns={articleColumns}
          rows={r.data?.items ?? null}
          loading={r.loading}
          error={r.error ? errorMessage(r.error) : null}
          onRetry={r.reload}
          rowKey={(v) => v.id}
          rowName={(v) => v.title || "Untitled article"}
          toolbar={
            <button
              type="button"
              className="btn"
              data-variant="secondary"
              disabled={r.loading}
              onClick={r.reload}
            >
              Refresh articles
            </button>
          }
          rowLink={(v) => ({
            to: `/admin/news/${v.id}`,
            state: { newsSearch: query.toString() },
            label: v.title || "Untitled article",
          })}
          empty={{
            title: "No articles found",
            description:
              "No articles match these filters. Clear the filters or create a private draft.",
          }}
        />
        {r.data && (
          <TablePagination
            count={r.data.items.length}
            next={r.data.next}
            noun={["article", "articles"]}
            label="Article pages"
          />
        )}
      </section>
    </div>
  );
}
