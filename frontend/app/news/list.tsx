import { articleKinds, kindLabel, stateLabel } from "./labels";
import { useI18n } from "../i18n/provider";
import type { Translator } from "../i18n/runtime";
import type { Locale } from "../i18n/locale";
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
import { draftSchema, emptyDefinition, listSchema } from "./model";
import "../shop/shop.css";
import "./news.css";
/** The page's primary action (page header): opens the create panel. */
export function NewArticleLink() {
  const { t } = useI18n("news");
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
      {t("list.newArticleDraft", { defaultValue: "New article draft" })}
    </Link>
  );
}
/**
 * The create panel, opened by `?new=1` from the page header. It stays open
 * (with its draft) when a filter later drops the parameter; only Cancel or
 * Discard closes it.
 */
function CreateArticle({ search }: { search: string }) {
  const { t } = useI18n("news");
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
      aria-label={t("list.createAnArticle", {
        defaultValue: "Create an article",
      })}
      data-edit-entry
    >
      <div className="news-create-panel">
        <h2 ref={heading} tabIndex={-1}>
          {t("list.createAnArticle", { defaultValue: "Create an article" })}
        </h2>
        <p>
          {t("list.chooseAnExistingGameThenDefineIts", {
            defaultValue:
              "Choose an existing game, then define its editorial content and publication details.",
          })}
        </p>
        <CreateForm
          search={search}
          close={() => {
            setOpen(false);
            setParams(
              (next) => {
                next.delete("new");
                return next;
              },
              { replace: true, preventScrollReset: true },
            );
          }}
        />
      </div>
    </section>
  );
}
function CreateForm({ search, close }: { search: string; close: () => void }) {
  const { t } = useI18n("news");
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
      requireText("game_id", game, 1, 100, t);
      requireText("title", title, 1, 160, t);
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
            <h3>
              {t("list.discardThisNewArticle", {
                defaultValue: "Discard this new article?",
              })}
            </h3>
            <p>
              {t("list.theGameChoiceAndTitleHaveNot", {
                defaultValue: "The game choice and title have not been saved.",
              })}
            </p>
            <div className="catalog-actions">
              <Action
                onClick={() => {
                  setCancel(false);
                  if (blocker.state === "blocked") blocker.reset();
                }}
              >
                {t("list.keepNewArticle", { defaultValue: "Keep new article" })}
              </Action>
              <Action
                variant="destructive"
                disabled={busy}
                onClick={() => {
                  if (blocker.state === "blocked") blocker.proceed();
                  else close();
                }}
              >
                {t("list.discardNewArticle", {
                  defaultValue: "Discard new article",
                })}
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
          {t("list.cancelNewArticle", { defaultValue: "Cancel new article" })}
        </Action>
        <ErrorNotice error={resource.error ?? error} />
        {!!resource.error && (
          <Action onClick={resource.reload}>
            {t("list.retryGameChoices", { defaultValue: "Retry game choices" })}
          </Action>
        )}
        <fieldset disabled={busy || resource.loading || !!resource.error}>
          <legend>
            {t("list.newPrivateDraft", { defaultValue: "New private draft" })}
          </legend>
          <Select
            name="game_id"
            label={t("list.articleGame", { defaultValue: "Article game" })}
            value={game}
            change={setGame}
            options={[
              ["", t("news:copy.chooseGame", { defaultValue: "Choose game" })],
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
              {t("list.moreGames", { defaultValue: "More games" })}
            </Action>
          )}
          {after && (
            <Action
              onClick={() => {
                setAfter("");
                setGame("");
              }}
            >
              {t("list.firstGames", { defaultValue: "First games" })}
            </Action>
          )}
          <Text
            name="title"
            label={t("list.newArticleTitle", {
              defaultValue: "New article title",
            })}
            value={title}
            change={setTitle}
          />
          <button type="submit" className="button compact" disabled={busy}>
            {busy
              ? t("news:copy.creatingDraft", {
                  defaultValue: "Creating draft…",
                })
              : t("news:copy.createArticleDraft", {
                  defaultValue: "Create article draft",
                })}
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
  const { t } = useI18n("news");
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
      name:
        selectedName ??
        t("news:copy.selectedGameFromAnotherPage", {
          defaultValue: "Selected game from another page",
        }),
    });
  }, [selected, selectedName, reportChoice, t]);
  return (
    <fieldset className="catalog-item">
      <legend>
        {t("list.filterByGame", { defaultValue: "Filter by game" })}
      </legend>
      <ErrorNotice error={resource.error} />
      {!!resource.error && (
        <Action onClick={resource.reload}>
          {t("list.retryGameFilters", { defaultValue: "Retry game filters" })}
        </Action>
      )}
      <Select
        label={t("list.gameFilter", { defaultValue: "Game filter" })}
        value={selected}
        change={change}
        disabled={resource.loading || !!resource.error}
        options={[
          ["", t("news:copy.allGames", { defaultValue: "All games" })],
          ...(selected && !current
            ? [
                [
                  selected,
                  t("news:copy.selectedGameFromAnotherPage", {
                    defaultValue: "Selected game from another page",
                  }),
                ] as const,
              ]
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
          {t("list.moreFilterGames", { defaultValue: "More filter games" })}
        </Action>
      )}
      {after && (
        <Action
          onClick={() => {
            setAfter("");
          }}
        >
          {t("list.firstFilterGames", { defaultValue: "First filter games" })}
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
function articleColumns(t: Translator, locale: Locale): Column<Article>[] {
  return [
    {
      key: "title",
      header: t("news:copy.article", { defaultValue: "Article" }),
      cell: (v) => v.title,
    },
    {
      key: "game",
      header: t("news:copy.game", { defaultValue: "Game" }),
      cell: (v) => v.game_name,
      sortValue: (v) => v.game_name,
    },
    {
      key: "kind",
      header: t("news:copy.type", { defaultValue: "Type" }),
      cell: (v) => kindLabel(v.kind, t),
    },
    {
      key: "state",
      header: t("news:copy.state", { defaultValue: "State" }),
      cell: (v) => (
        <ListPill tone={stateTone(v.state)}>{stateLabel(v.state, t)}</ListPill>
      ),
      sortValue: (v) => v.state,
    },
    {
      key: "author",
      header: t("news:copy.author", { defaultValue: "Author" }),
      cell: (v) =>
        v.author || (
          <span className="data-table-quiet">
            {t("news:copy.authorNotSet", { defaultValue: "Author not set" })}
          </span>
        ),
    },
    {
      key: "updated",
      header: t("news:copy.updated", { defaultValue: "Updated" }),
      cell: (v) => (
        <time dateTime={v.updated_at}>
          {localDateTime(v.updated_at, locale)}
        </time>
      ),
      sortValue: (v) => v.updated_at,
    },
    {
      key: "scheduled",
      header: t("news:copy.scheduled", { defaultValue: "Scheduled" }),
      defaultHidden: true,
      cell: (v) =>
        v.scheduled_at ? (
          <time dateTime={v.scheduled_at}>
            {localDateTime(v.scheduled_at, locale)}
          </time>
        ) : (
          ""
        ),
    },
  ];
}
const noChoice = () => undefined;
export function Articles() {
  const { t, locale } = useI18n("news");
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
        {t("list.createGameUpdatesPatchNotesAndGuides", {
          defaultValue:
            "Create game updates, patch notes and guides. Drafts stay private until you publish.",
        })}
      </p>
      <CreateArticle
        search={new URLSearchParams([
          ...query,
          ...(params.has("lang")
            ? [["lang", params.get("lang") ?? ""] as [string, string]]
            : []),
        ]).toString()}
      />
      <section
        aria-label={t("list.findArticles", { defaultValue: "Find articles" })}
      >
        <h2>{t("list.articles", { defaultValue: "Articles" })}</h2>
        {/* ListFilters (§6.9): search, grouped filters in a dialog, applied
            chips with Clear all; state in the URL. */}
        <ListFilters
          title={t("list.filterArticles", { defaultValue: "Filter articles" })}
          values={Object.fromEntries(
            ["q", "game", "state", "kind", "author"].flatMap((key) => {
              const value = params.get(key);
              return value ? [[key, value]] : [];
            }),
          )}
          search={{
            key: "q",
            label: t("news:copy.searchArticleTitleOrReference", {
              defaultValue: "Search article title or reference",
            }),
          }}
          fields={[
            {
              key: "game",
              label: t("news:copy.game", { defaultValue: "Game" }),
              render: (value, change) => (
                <GameFilter
                  selected={value}
                  reportChoice={noChoice}
                  change={change}
                />
              ),
            },
            {
              key: "author",
              label: t("news:copy.author", { defaultValue: "Author" }),
              maxLength: 120,
            },
            {
              key: "state",
              label: t("news:copy.articleState", {
                defaultValue: "Article state",
              }),
              options: [
                ["", t("news:copy.anyState", { defaultValue: "Any state" })],
                ["draft", t("news:copy.draft", { defaultValue: "Draft" })],
                [
                  "scheduled",
                  t("news:copy.scheduled", { defaultValue: "Scheduled" }),
                ],
                [
                  "published",
                  t("news:copy.published", { defaultValue: "Published" }),
                ],
                [
                  "unpublished",
                  t("news:copy.unpublished", { defaultValue: "Unpublished" }),
                ],
                [
                  "archived",
                  t("news:copy.archived", { defaultValue: "Archived" }),
                ],
              ],
            },
            {
              key: "kind",
              label: t("news:copy.articleType", {
                defaultValue: "Article type",
              }),
              options: [
                ["", t("news:copy.allTypes", { defaultValue: "All types" })],
                ...articleKinds(t),
              ],
            },
          ]}
          apply={(next) => {
            setParams({
              ...next,
              ...(params.has("lang") ? { lang: params.get("lang") ?? "" } : {}),
            });
          }}
        />
        <DataTable<Article>
          id="admin-news"
          label={t("list.articles", { defaultValue: "Articles" })}
          columns={articleColumns(t, locale)}
          rows={r.data?.items ?? null}
          loading={r.loading}
          error={r.error ? errorMessage(r.error, t, locale) : null}
          onRetry={r.reload}
          rowKey={(v) => v.id}
          rowName={(v) =>
            v.title ||
            t("news:copy.untitledArticle", { defaultValue: "Untitled article" })
          }
          toolbar={
            <button
              type="button"
              className="btn"
              data-variant="secondary"
              disabled={r.loading}
              onClick={r.reload}
            >
              {t("list.refreshArticles", { defaultValue: "Refresh articles" })}
            </button>
          }
          rowLink={(v) => ({
            to: `/admin/news/${v.id}`,
            state: { newsSearch: query.toString() },
            label:
              v.title ||
              t("news:copy.untitledArticle", {
                defaultValue: "Untitled article",
              }),
          })}
          empty={{
            title: t("news:copy.noArticlesFound", {
              defaultValue: "No articles found",
            }),
            description: t(
              "news:copy.noArticlesMatchTheseFiltersClearTheFiltersOrCreateAPrivateDraft",
              {
                defaultValue:
                  "No articles match these filters. Clear the filters or create a private draft.",
              },
            ),
          }}
        />
        {r.data && (
          <TablePagination
            count={r.data.items.length}
            next={r.data.next}
            noun={["article", "articles"]}
            label={t("list.articlePages", { defaultValue: "Article pages" })}
          />
        )}
      </section>
    </div>
  );
}
