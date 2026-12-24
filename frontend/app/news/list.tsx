import { articleKinds, kindLabel, stateLabel, utcTime } from "./labels";
import { useI18n } from "../i18n/provider";
import {
  ActionFields,
  rejectInvalidFields,
  requireText,
} from "../ui/action-fields";
import { useEffect, useRef, useState } from "react";
import {
  Link,
  useBlocker,
  useNavigate,
  useSearchParams,
} from "../portal-router";
import { Action, ErrorNotice, Select, Text } from "../catalog/controls";
import { listingSchema } from "../catalog/model";
import { post } from "../identity/api";
import {
  CardHead,
  StaffLead,
  Pill,
  StaffEmpty,
  StaffFilters,
  StaffPager,
} from "../admin/staff-page";
import { useWide } from "../admin/use-wide";
import { localDateTime } from "../ui/data-table";
import { PhoneEditNote } from "../ui/editor-lock";
import { RegionError } from "../ui/feedback";
import { Icon } from "../ui/icon";
import { StaffRefresh, pillText } from "../ui/list-rows";
import { Button } from "../ui/primitives";
import { Dialog } from "../ui/primitives/dialog";
import { GameTag } from "../ui/primitives/surfaces";
import { useResource } from "../orders/resource";
import { draftSchema, emptyDefinition, listSchema } from "./model";
import "../ui/leave-prompt.css";
import "../admin/shop-pages.css";
import "./news-list.css";

const filterKeys = ["q", "state", "kind", "game"] as const;
// Column widths (%), 1280 and up: the AdmNews board's, moved a little so that
// a real author and date take one or two lines.
const widths = [24, 15, 11, 11, 13, 13, 13];

/** The page's primary action (page header): opens the create dialog by URL. */
export function NewArticleLink({ secondary = false }: { secondary?: boolean }) {
  const { t } = useI18n("news");
  const [params] = useSearchParams();
  const open = params.get("new") === "1";
  const next = new URLSearchParams(params);
  next.set("new", "1");
  return (
    <Link
      data-edit-entry
      className="btn"
      data-variant={secondary ? "secondary" : "primary"}
      to={`?${next.toString()}`}
      preventScrollReset
      aria-disabled={open || undefined}
      onClick={(event) => {
        if (open) event.preventDefault();
      }}
    >
      {!secondary && <Icon name="plus" />}
      {t("list.newArticleDraft", { defaultValue: "New article draft" })}
    </Link>
  );
}

function CreateForm({
  search,
  close,
  suspended,
}: {
  search: string;
  close: () => void;
  suspended: boolean;
}) {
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
  const committed = useRef(false);
  const [cancel, setCancel] = useState(false);
  const dirty = !!game || !!title;
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      // A suspended dialog could not show the leave prompt, so a phone may leave.
      !suspended &&
      !committed.current &&
      (dirty || busy) &&
      (currentLocation.pathname !== nextLocation.pathname ||
        // Browser Back closes the dialog by dropping `new` from the address.
        new URLSearchParams(nextLocation.search).get("new") !== "1"),
  );
  useEffect(() => {
    if (suspended && blocker.state === "blocked") blocker.reset();
  }, [suspended, blocker]);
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
      if (!game)
        rejectInvalidFields(
          [
            {
              path: "game_id",
              message: t("list.chooseAGame", {
                defaultValue: "Choose a game.",
              }),
            },
          ],
          t,
        );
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
  const requestClose = () => {
    if (busy) return;
    if (dirty) setCancel(true);
    else close();
  };
  const keep = () => {
    setCancel(false);
    if (blocker.state === "blocked") blocker.reset();
  };
  return (
    <>
      <Dialog
        size="md"
        className="staff-dialog news-create"
        data-edit-entry
        title={t("list.createAnArticle", { defaultValue: "Create an article" })}
        closeLabel={t("ui:detailDialog.close", { defaultValue: "Close" })}
        closeDisabled={busy}
        initialFocus="heading"
        returnFocus
        // R-088: below 768 the dialog leaves the top layer, keeping the draft.
        suspended={suspended}
        onCancel={requestClose}
      >
        <p className="staff-small staff-muted">
          {t("list.chooseAnExistingGameThenDefineIts", {
            defaultValue:
              "Choose an existing game, then define its editorial content and publication details.",
          })}
        </p>
        <ActionFields error={error} busy={busy}>
          <form
            className="staff-dialog-form"
            onSubmit={(event) => {
              event.preventDefault();
              void create();
            }}
          >
            <fieldset disabled={busy || resource.loading || !!resource.error}>
              <Select
                name="game_id"
                label={t("list.articleGame", { defaultValue: "Article game" })}
                value={game}
                change={setGame}
                options={[
                  [
                    "",
                    t("news:copy.chooseGame", { defaultValue: "Choose game" }),
                  ],
                  ...(resource.data?.games
                    .filter((row) => !row.archived)
                    .map((row) => [row.id, row.name] as const) ?? []),
                ]}
              />
              {(!!resource.data?.next || after) && (
                <div className="staff-row-buttons">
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
                </div>
              )}
              <Text
                name="title"
                label={t("list.newArticleTitle", {
                  defaultValue: "New article title",
                })}
                value={title}
                change={setTitle}
              />
            </fieldset>
            <ErrorNotice error={resource.error ?? error} />
            {!!resource.error && (
              <Action onClick={resource.reload}>
                {t("list.retryGameChoices", {
                  defaultValue: "Retry game choices",
                })}
              </Action>
            )}
            <div className="staff-dialog-foot">
              <button
                type="button"
                className="btn"
                data-variant="quiet"
                disabled={busy}
                onClick={requestClose}
              >
                {t("list.cancelNewArticle", {
                  defaultValue: "Cancel new article",
                })}
              </button>
              <Button
                type="submit"
                className="btn"
                disabled={resource.loading || !!resource.error}
                busy={busy}
                busyLabel={t("news:copy.creatingDraft", {
                  defaultValue: "Creating draft…",
                })}
              >
                {t("news:copy.createArticleDraft", {
                  defaultValue: "Create article draft",
                })}
              </Button>
            </div>
          </form>
        </ActionFields>
      </Dialog>
      {!suspended && (cancel || blocker.state === "blocked") && (
        <Dialog
          size="sm"
          role="alertdialog"
          className="leave-prompt"
          aria-labelledby="news-discard-title"
          aria-describedby="news-discard-text"
          initialFocus="heading"
          returnFocus
          onCancel={keep}
        >
          <h2 id="news-discard-title" tabIndex={-1}>
            {t("list.discardThisNewArticle", {
              defaultValue: "Discard this new article?",
            })}
          </h2>
          <p id="news-discard-text">
            {t("list.theGameChoiceAndTitleHaveNot", {
              defaultValue: "The game choice and title have not been saved.",
            })}
          </p>
          <div className="leave-prompt-actions">
            <button
              type="button"
              className="btn"
              data-variant="primary"
              onClick={keep}
            >
              {t("list.keepNewArticle", { defaultValue: "Keep new article" })}
            </button>
            <button
              type="button"
              className="btn leave-prompt-leave"
              data-variant="secondary"
              disabled={busy}
              onClick={() => {
                if (blocker.state === "blocked") blocker.proceed();
                else {
                  committed.current = true;
                  close();
                }
              }}
            >
              {t("list.discardNewArticle", {
                defaultValue: "Discard new article",
              })}
            </button>
          </div>
        </Dialog>
      )}
    </>
  );
}

const stateTone = (state: string) =>
  state === "published" ? "done" : state === "scheduled" ? "working" : "closed";

export function ArticlesLead() {
  const { t } = useI18n("news");
  return (
    <StaffLead wide>
      {t("list.createGameUpdatesPatchNotesAndGuides", {
        defaultValue:
          "Create game updates, patch notes and guides. Drafts stay private until you publish.",
      })}
    </StaffLead>
  );
}

export function Articles() {
  const { t } = useI18n("news");
  const [params, setParams] = useSearchParams();
  const wide = useWide();
  const query = new URLSearchParams();
  // `author` has no control on the board; an old link with it still works.
  for (const key of [...filterKeys, "author", "after"]) {
    const value = params.get(key);
    if (value) query.set(key, value);
  }
  const resource = useResource(`/admin/news?${query.toString()}`, listSchema);
  const [gamesAfter, setGamesAfter] = useState("");
  const games = useResource(
    `/admin/catalog/games?after=${encodeURIComponent(gamesAfter)}`,
    listingSchema,
  );
  const game = params.get("game") ?? "";
  const returnQuery = new URLSearchParams(query);
  const lang = params.get("lang");
  if (lang) returnQuery.set("lang", lang);
  return (
    <div className="staff-page">
      <PhoneEditNote />
      {params.get("new") === "1" && (
        <CreateForm
          search={returnQuery.toString()}
          suspended={!wide}
          close={() => {
            setParams(
              (next) => {
                next.delete("new");
                return next;
              },
              { replace: true, preventScrollReset: true },
            );
          }}
        />
      )}
      <section
        className="ui-card shop-filter-card news-articles"
        aria-labelledby="news-articles"
      >
        <CardHead
          id="news-articles"
          title={t("list.articles", { defaultValue: "Articles" })}
        >
          <StaffRefresh
            label={t("list.refreshArticles", {
              defaultValue: "Refresh articles",
            })}
            loading={resource.loading}
            reload={resource.reload}
          />
        </CardHead>
        <StaffFilters
          label={t("list.filterArticles", { defaultValue: "Filter articles" })}
          search={{
            key: "q",
            label: t("news:copy.searchArticleTitleOrReference", {
              defaultValue: "Search article title or reference",
            }),
            value: params.get("q") ?? "",
          }}
          selects={[
            {
              key: "state",
              label: t("news:copy.articleState", {
                defaultValue: "Article state",
              }),
              value: params.get("state") ?? "",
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
              value: params.get("kind") ?? "",
              options: [
                ["", t("news:copy.allTypes", { defaultValue: "All types" })],
                ...articleKinds(t),
              ],
            },
            {
              key: "game",
              label: t("list.filterByGame", { defaultValue: "Filter by game" }),
              value: game,
              disabled: games.loading || !!games.error,
              options: [
                ["", t("news:copy.allGames", { defaultValue: "All games" })],
                ...(game && !games.data?.games.some((row) => row.id === game)
                  ? [
                      [
                        game,
                        t("news:copy.selectedGameFromAnotherPage", {
                          defaultValue: "Selected game from another page",
                        }),
                      ] as const,
                    ]
                  : []),
                ...(games.data?.games.map(
                  (row) => [row.id, row.name] as const,
                ) ?? []),
              ],
            },
          ]}
          apply={(key, value) => {
            // A filter returns to the first page and keeps an open dialog.
            setParams((previous) => {
              const next = new URLSearchParams(previous);
              next.delete("after");
              if (value) next.set(key, value);
              else next.delete(key);
              return next;
            });
          }}
        />
        {(!!games.error || !!games.data?.next || !!gamesAfter) && (
          <div className="staff-row-buttons">
            {!!games.error && (
              <>
                <ErrorNotice error={games.error} />
                <Action onClick={games.reload}>
                  {t("list.retryGameFilters", {
                    defaultValue: "Retry game filters",
                  })}
                </Action>
              </>
            )}
            {!!games.data?.next && (
              <Action
                disabled={games.loading}
                onClick={() => {
                  setGamesAfter(games.data?.next ?? "");
                }}
              >
                {t("list.moreFilterGames", {
                  defaultValue: "More filter games",
                })}
              </Action>
            )}
            {gamesAfter && (
              <Action
                onClick={() => {
                  setGamesAfter("");
                }}
              >
                {t("list.firstFilterGames", {
                  defaultValue: "First filter games",
                })}
              </Action>
            )}
          </div>
        )}
        <ArticleTable
          resource={resource}
          filters={[...filterKeys, "author"].some((key) => query.has(key))}
          slugs={
            new Map(games.data?.games.map((row) => [row.id, row.slug] as const))
          }
          newsSearch={returnQuery.toString()}
          clear={() => {
            setParams((next) => {
              for (const key of [...filterKeys, "author", "after"])
                next.delete(key);
              return next;
            });
          }}
        />
      </section>
    </div>
  );
}

function ArticleTable({
  resource,
  filters,
  slugs,
  newsSearch,
  clear,
}: {
  resource: ReturnType<typeof useResource<ReturnType<typeof listSchema.parse>>>;
  filters: boolean;
  /** The colour of a game's tag comes from its slug. */
  slugs: ReadonlyMap<string, string>;
  newsSearch: string;
  clear: () => void;
}) {
  const { t, locale } = useI18n("news");
  const rows = resource.data?.items;
  const pager = (
    <StaffPager
      label={t("list.articlePages", { defaultValue: "Article pages" })}
      count={rows?.length ?? 0}
      next={resource.data?.next ?? ""}
      nextLabel={t("ui:dataTable.next", { defaultValue: "Next" })}
    />
  );
  if (resource.error)
    return (
      <RegionError
        error={resource.error}
        message={t("list.loadFailed", {
          defaultValue: "News could not be loaded.",
        })}
        retry={resource.reload}
        busy={resource.loading}
      />
    );
  if (!rows)
    return (
      <p className="staff-panel-line" role="status">
        {t("list.loadingArticles", { defaultValue: "Loading articles…" })}
      </p>
    );
  if (!rows.length)
    return (
      <>
        {filters ? (
          <StaffEmpty
            title={t("news:copy.noArticlesFound", {
              defaultValue: "No articles found",
            })}
            action={
              <button
                type="button"
                className="btn"
                data-variant="secondary"
                onClick={clear}
              >
                {t("public.clearFilters", { defaultValue: "Clear filters" })}
              </button>
            }
          >
            {/* A phone can't make a draft (#930). */}
            <span data-edit-entry>
              {t(
                "news:copy.noArticlesMatchTheseFiltersClearTheFiltersOrCreateAPrivateDraft",
                {
                  defaultValue:
                    "No articles match these filters. Clear the filters or create a private draft.",
                },
              )}
            </span>
            <span data-phone-only>
              {t("news:copy.noArticlesMatchTheseFilters", {
                defaultValue: "No articles match these filters.",
              })}
            </span>
          </StaffEmpty>
        ) : (
          <StaffEmpty
            icon="newspaper"
            title={t("public.none", { defaultValue: "No articles yet" })}
            action={<NewArticleLink secondary />}
          >
            {t("list.articlesWillAppear", {
              defaultValue: "Drafts and published articles will appear here.",
            })}
          </StaffEmpty>
        )}
        {pager}
      </>
    );
  const heads = [
    t("news:copy.article", { defaultValue: "Article" }),
    t("news:copy.game", { defaultValue: "Game" }),
    t("news:copy.type", { defaultValue: "Type" }),
    t("news:copy.state", { defaultValue: "State" }),
    t("news:copy.author", { defaultValue: "Author" }),
    t("news:copy.updated", { defaultValue: "Updated" }),
    t("news:copy.scheduled", { defaultValue: "Scheduled" }),
  ];
  const time = (value: string, text: string) => (
    <time className="staff-small staff-subtle staff-num" dateTime={value}>
      {text}
    </time>
  );
  return (
    <>
      <div className="staff-table-wrap">
        <table className="staff-t">
          <caption>{t("list.articles", { defaultValue: "Articles" })}</caption>
          <thead>
            <tr>
              {heads.map((head, index) => (
                <th key={head} scope="col" data-w={widths.at(index)}>
                  {head}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <td data-label={heads[0]}>
                  <Link to={`/admin/news/${row.id}`} state={{ newsSearch }}>
                    <bdi dir="auto">
                      {row.title ||
                        t("news:copy.untitledArticle", {
                          defaultValue: "Untitled article",
                        })}
                    </bdi>
                  </Link>
                </td>
                <td data-label={heads[1]}>
                  <GameTag game={slugs.get(row.game_id) ?? ""}>
                    {row.game_name}
                  </GameTag>
                </td>
                <td data-label={heads[2]}>{kindLabel(row.kind, t)}</td>
                <td data-label={heads[3]}>
                  <Pill tone={stateTone(row.state)}>
                    {pillText(stateLabel(row.state, t))}
                  </Pill>
                </td>
                <td data-label={heads[4]}>
                  {row.author ? (
                    <bdi dir="auto">{row.author}</bdi>
                  ) : (
                    <span className="staff-subtle">—</span>
                  )}
                </td>
                <td data-label={heads[5]}>
                  {time(row.updated_at, localDateTime(row.updated_at, locale))}
                </td>
                <td data-label={heads[6]}>
                  {row.scheduled_at ? (
                    time(row.scheduled_at, utcTime(row.scheduled_at, t, locale))
                  ) : (
                    <span className="staff-subtle">—</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {pager}
    </>
  );
}
