import {
  localizedText,
  resolveLocalizedText,
  type LocalizedText,
  type LocalizedMessage,
  type ValidationCopy,
} from "../i18n/message";
import type { Locale } from "../i18n/locale";
import type { Translator } from "../i18n/runtime";
const copy = (
  t: ValidationCopy | undefined,
  key: LocalizedMessage["key"],
  value: string,
) => (t ? t(key, { defaultValue: value }) : value);
import { useI18n } from "../i18n/provider";
import { formatDate, useTimeZone } from "../ui/format";
import { useEditorLock } from "../ui/editor-lock";
import {
  useCallback,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { Anchor, useNavigation, useSearchParams } from "../portal-router";
import { Action, ErrorNotice, Select, Text } from "../catalog/controls";
import { listingSchema } from "../catalog/model";
import { APIError, errorMessage, post } from "../identity/api";
import { useResource } from "../orders/resource";
import { ActionFields, rejectInvalidFields } from "../ui/action-fields";
import {
  FieldValidation,
  fieldError,
  type FieldIssue,
} from "../ui/form-validation";
import { RegionError } from "../ui/feedback";
import { Icon } from "../ui/icon";
import { Note } from "../ui/note";
import { Button } from "../ui/primitives";
import { Dialog } from "../ui/primitives/dialog";
import { Switch } from "../ui/primitives/switch";
import { CardHead, Pill } from "../admin/staff-page";
import { z } from "../validation";
import "./wanted-admin.css";

const entrySchema = z.object({
  id: z.string(),
  game_id: z.string(),
  title: z.string(),
  description: z.string(),
  position: z.number().int(),
  visible: z.boolean(),
  version: z.number().int(),
  updated_at: z.string(),
});
const listSchema = z.object({
  game_id: z.string(),
  game_name: z.string(),
  game_slug: z.string(),
  accepting_sales: z.boolean(),
  limit: z.number().int(),
  shown_limit: z.number().int(),
  items: z.array(entrySchema).max(20),
});
const deletedSchema = z.object({ deleted: z.literal(true) });
type Entry = z.infer<typeof entrySchema>;
type List = z.infer<typeof listSchema>;
type Draft = { title: string; description: string; visible: boolean };

export function wantedIssues(draft: Draft, t?: ValidationCopy): FieldIssue[] {
  const issues: FieldIssue[] = [];
  const title = draft.title.trim();
  if (!title || Array.from(title).length > 80 || /[\r\n]/.test(title))
    issues.push({
      path: "title",
      message: copy(
        t,
        "resale:wantedAdmin.enterATitleOf180Characters",
        "Enter a title of 1–80 characters.",
      ),
    });
  const description = draft.description.trim().replaceAll("\r\n", "\n");
  if (
    Array.from(description).length > 300 ||
    description.split("\n").length > 5
  )
    issues.push({
      path: "description",
      message: copy(
        t,
        "resale:wantedAdmin.useUpTo300CharactersAnd4",
        "Use up to 300 characters and 4 line breaks.",
      ),
    });
  return issues;
}

function conflict(error: unknown) {
  return error instanceof APIError && error.status === 409;
}

/** The update date in the viewer's zone (§2.4). */
function updated(value: string, timeZone: string, locale: Locale) {
  return formatDate(value, { style: "date", timeZone, locale });
}

/** "Show on the site" (canvas AdmWanted): the setting, its switch, its reason. */
function ShowSwitch({
  value,
  full,
  busy,
  change,
}: {
  value: boolean;
  full: boolean;
  busy: boolean;
  change: (value: boolean) => void;
}) {
  const { t, locale } = useI18n("resale");
  const id = useId();
  const validation = useContext(FieldValidation);
  const register = validation?.register;
  const label = t("wantedAdmin.showOnTheSite", {
    defaultValue: "Show on the site",
  });
  const field = useCallback(
    (element: HTMLDivElement | null) => {
      if (element && register) return register({ name: "visible", id, label });
    },
    [id, label, register],
  );
  const error = fieldError(validation, "visible", t, locale);
  const hint = full
    ? t("wantedAdmin.sixAlreadyShown", { defaultValue: "6 already shown." })
    : "";
  return (
    <div className="wanted-switch" ref={field}>
      <span className="wanted-switch-text">
        <span className="wanted-switch-label">{label}</span>
        {(hint || error) && (
          <span
            id={`${id}-why`}
            className={error ? "field-error" : "staff-small staff-muted"}
          >
            {error || hint}
          </span>
        )}
      </span>
      <Switch
        id={id}
        invalid={!!error}
        label={label}
        checked={value}
        disabled={full || busy}
        describedBy={hint || error ? `${id}-why` : undefined}
        onChange={(next) => {
          change(next);
          validation?.correct("visible");
        }}
      />
    </div>
  );
}

function WantedForm({
  legend,
  initial,
  shownFull,
  save,
  cancel,
}: {
  legend: string;
  initial: Draft;
  shownFull: boolean;
  save: (draft: Draft) => Promise<void>;
  cancel: () => void;
}) {
  const { t, locale } = useI18n("resale");
  const locked = useEditorLock();
  const [draft, setDraft] = useState(initial),
    [busy, setBusy] = useState(false),
    [error, setError] = useState<unknown>(null),
    lock = useRef(false),
    form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    form.current?.querySelector<HTMLInputElement>("input[name=title]")?.focus();
  }, []);
  const showLocked = shownFull && !initial.visible;
  async function submit() {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError(null);
    try {
      rejectInvalidFields(wantedIssues(draft, localizedText));
      await save(draft);
    } catch (cause) {
      setError(cause);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <ActionFields error={conflict(error) ? null : error} busy={busy}>
      <form
        ref={form}
        className="wanted-form"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <fieldset data-editor-region disabled={locked} aria-busy={busy}>
          <legend>{legend}</legend>
          {/* Field issues keep the linked summary; any other failure is the
              shared notice, with the text kept. */}
          {error instanceof APIError && error.issues.length
            ? !conflict(error) && <ErrorNotice error={error} />
            : !!error &&
              !conflict(error) && (
                <Note tone="danger">{errorMessage(error, t, locale)}</Note>
              )}
          <div className="wanted-fields" inert={busy || undefined}>
            <Text
              name="title"
              label={t("wantedAdmin.titleRequired", {
                defaultValue: "Title (required)",
              })}
              value={draft.title}
              help={t("wantedAdmin.enterATitleOf180Characters", {
                defaultValue: "Enter a title of 1–80 characters.",
              })}
              maxLength={80}
              change={(title) => {
                setDraft((old) => ({ ...old, title }));
              }}
            />
            <Text
              name="description"
              label={t("wantedAdmin.descriptionOptional", {
                defaultValue: "Description (optional)",
              })}
              multiline
              maxLength={300}
              help={t("wantedAdmin.useUpTo300CharactersAnd4", {
                defaultValue: "Use up to 300 characters and 4 line breaks.",
              })}
              value={draft.description}
              change={(description) => {
                setDraft((old) => ({ ...old, description }));
              }}
            />
          </div>
          <ShowSwitch
            value={showLocked ? false : draft.visible}
            full={showLocked}
            busy={busy}
            change={(visible) => {
              setDraft((old) => ({ ...old, visible }));
            }}
          />
          <div className="wanted-actions">
            <Button
              type="submit"
              busy={busy}
              busyLabel={t("wantedAdmin.saving", { defaultValue: "Saving…" })}
            >
              {t("wantedAdmin.save", { defaultValue: "Save" })}
            </Button>
            <Button variant="text" disabled={busy} onClick={cancel}>
              {t("wantedAdmin.cancel", { defaultValue: "Cancel" })}
            </Button>
          </div>
        </fieldset>
      </form>
    </ActionFields>
  );
}

export function WantedAccountsAdmin() {
  const { t } = useI18n("resale");
  const [params, setParams] = useSearchParams();
  const { state: navigationState } = useNavigation();
  const slug = params.get("game") ?? "";
  const [after, setAfter] = useState("");
  const resource = useResource(
    `/admin/catalog/games?after=${encodeURIComponent(after)}`,
    listingSchema,
  );
  const [known, setKnown] = useState<
    { id: string; slug: string; name: string }[]
  >([]);
  const [page, setPage] = useState<typeof resource.data>(null);
  if (resource.data && page !== resource.data) {
    const data = resource.data;
    setPage(data);
    setKnown((previous) => [
      ...previous,
      ...data.games
        .filter(
          (row) => !row.archived && !previous.some((old) => old.id === row.id),
        )
        .map((row) => ({ id: row.id, slug: row.slug, name: row.name })),
    ]);
  }
  const next = page?.next ?? "";
  const game = known.find((row) => row.slug === slug);
  const first = known[0]?.slug ?? "";
  useEffect(() => {
    if (navigationState === "idle" && !slug && first)
      setParams({ game: first }, { replace: true });
  }, [navigationState, slug, first, setParams]);
  // A bookmarked game on a later catalog page loads the following pages.
  if (slug && !game && next && page === resource.data && after !== next)
    setAfter(next);
  // The top card belongs to the page, so the game select keeps its focus
  // while each game's workspace fills in its own lines.
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  return (
    <div className="staff-page wanted-admin">
      <section
        className="ui-card"
        aria-label={t("wantedAdmin.game", { defaultValue: "Game" })}
      >
        <div className="wanted-game">
          <Select
            label={t("wantedAdmin.game", { defaultValue: "Game" })}
            value={game ? slug : ""}
            disabled={!known.length}
            change={(value) => {
              setParams({ game: value });
            }}
            options={[
              ...(game
                ? []
                : [
                    [
                      "",
                      known.length
                        ? t("wantedAdmin.chooseGame", {
                            defaultValue: "Choose game",
                          })
                        : t("wantedAdmin.loadingGames", {
                            defaultValue: "Loading games…",
                          }),
                    ] as const,
                  ]),
              ...known.map((row) => [row.slug, row.name] as const),
            ]}
          />
          {!!next && !(slug && !game) && (
            <Action
              onClick={() => {
                setAfter(next);
              }}
            >
              {t("wantedAdmin.moreGames", { defaultValue: "More games" })}
            </Action>
          )}
          {game && (
            <Anchor
              className="staff-card-link wanted-site"
              href={`/games/${encodeURIComponent(game.slug)}/accounts#wanted-accounts`}
              target="_blank"
              rel="noreferrer"
            >
              <span>
                {t("wantedAdmin.viewOnSite", {
                  defaultValue: "View on site \u2197",
                })}
                <span className="sr-only">
                  {" "}
                  {t("wantedAdmin.opensInANewTab", {
                    defaultValue: "(opens in a new tab)",
                  })}
                </span>
              </span>
            </Anchor>
          )}
          {/* Holds the link's place while the games load. */}
          {!game && (!page || first) && (
            <span className="wanted-site" aria-hidden="true" />
          )}
        </div>
        <p className="wanted-summary staff-small staff-muted">
          <span>
            {t("wantedAdmin.shownOnEachGameSAccountsPageUp", {
              defaultValue:
                "Shown on each game's Accounts page. Up to 6 per game.",
            })}
          </span>
          <span className="wanted-slot" ref={setSlot} />
        </p>
        {!!resource.error && (
          <RegionError
            error={resource.error}
            message={t("submissions:pages.couldNotLoadGames", {
              defaultValue: "We couldn’t load the games.",
            })}
            retry={resource.reload}
            busy={resource.loading}
          />
        )}
      </section>
      {game ? (
        <Workspace key={game.id} gameID={game.id} slot={slot} />
      ) : (
        slug &&
        !resource.error && (
          <section className="ui-card" aria-labelledby="wanted-list">
            <CardHead id="wanted-list" title={listTitle(t)} />
            {next || !page ? (
              <LoadingList />
            ) : (
              <p className="staff-panel-line">
                {t("wantedAdmin.thisGameIsNotAvailable", {
                  defaultValue: "This game is not available.",
                })}
              </p>
            )}
          </section>
        )
      )}
    </div>
  );
}

const listTitle = (t: Translator) =>
  t("resale:wantedAdmin.wantedAccountsInOrder", {
    defaultValue: "Wanted accounts in order",
  });

function LoadingList() {
  const { t } = useI18n("resale");
  return (
    <p className="staff-panel-line wanted-loading" role="status">
      <Icon name="hourglass-medium" />
      <span>
        {t("wantedAdmin.loadingWantedAccounts", {
          defaultValue: "Loading wanted accounts…",
        })}
      </span>
    </p>
  );
}

function Workspace({
  gameID,
  slot,
}: {
  gameID: string;
  slot: HTMLElement | null;
}) {
  const { t, locale, formatNumber } = useI18n("resale");
  const locked = useEditorLock();
  const timeZone = useTimeZone();
  const resource = useResource(
    `/admin/wanted-accounts?game=${encodeURIComponent(gameID)}`,
    listSchema,
  );
  const [source, setSource] = useState<List | null>(null),
    [list, setList] = useState<List | null>(null),
    [editing, setEditing] = useState<string | null>(null),
    [confirming, setConfirming] = useState<string | null>(null),
    [busy, setBusy] = useState<string | null>(null),
    [status, setStatus] = useState<LocalizedText>(""),
    [stale, setStale] = useState(false),
    [error, setError] = useState<unknown>(null),
    [focus, setFocusTarget] = useState<{ key: string } | null>(null),
    [requestKey, setRequestKey] = useState(() => crypto.randomUUID()),
    [reloading, setReloading] = useState(false);
  if (resource.data && source !== resource.data) {
    setSource(resource.data);
    setList(resource.data);
    setStale(false);
    if (reloading) {
      setReloading(false);
      setStatus(
        localizedText("resale:wantedAdmin.listReloaded", {
          defaultValue: "List reloaded.",
        }),
      );
      setFocusTarget({ key: editing ? "form-title" : "heading" });
    }
  }
  const root = useRef<HTMLDivElement>(null);
  const keep = useRef<HTMLButtonElement>(null);
  const about = useId();
  // A new object each time refocuses even the same control after a change.
  const setFocus = (key: string) => {
    setFocusTarget({ key });
  };
  useEffect(() => {
    if (!focus) return;
    const target =
      root.current?.querySelector<HTMLElement>(
        focus.key === "form-title"
          ? ".wanted-form input[name=title]"
          : `[data-focus="${focus.key}"]`,
      ) ?? root.current?.querySelector<HTMLElement>('[data-focus="heading"]');
    target?.focus();
  }, [focus]);
  const frame = (children: ReactNode) => (
    <section className="ui-card" aria-labelledby="wanted-list">
      <CardHead id="wanted-list" title={listTitle(t)} />
      {children}
    </section>
  );
  if (resource.error)
    return frame(
      <RegionError
        error={resource.error}
        message={t("wantedAdmin.couldNotLoad", {
          defaultValue: "We couldn’t load the wanted accounts.",
        })}
        retry={resource.reload}
        busy={resource.loading}
      />,
    );
  if (!list) return frame(<LoadingList />);
  const shown = list.items.filter((item) => item.visible).length;
  const full = list.items.length >= list.limit;
  // Keyboard users keep their place: a conflict focuses its recovery action,
  // any other row failure focuses the error notice.
  function stale409() {
    setStale(true);
    setFocus("reload");
  }
  function failed(cause: unknown) {
    if (conflict(cause)) {
      setConfirming(null);
      stale409();
    } else if (confirming) setError(cause);
    else {
      setError(cause);
      setFocus("error");
    }
  }
  function replace(entry: Entry) {
    setList((old) =>
      old
        ? {
            ...old,
            items: old.items.map((item) =>
              item.id === entry.id ? entry : item,
            ),
          }
        : old,
    );
  }
  async function run(key: string, action: () => Promise<void>) {
    if (busy) return;
    setBusy(key);
    setError(null);
    try {
      await action();
    } catch (cause) {
      failed(cause);
    } finally {
      setBusy(null);
    }
  }
  async function create(draft: Draft) {
    if (!list) return;
    const entry = await post(
      "/admin/wanted-accounts",
      {
        request_key: requestKey,
        game_id: list.game_id,
        title: draft.title,
        description: draft.description,
        visible: draft.visible,
      },
      entrySchema,
    ).catch((cause: unknown) => {
      if (conflict(cause)) stale409();
      throw cause;
    });
    setRequestKey(crypto.randomUUID());
    setList((old) =>
      old && !old.items.some((item) => item.id === entry.id)
        ? { ...old, items: [...old.items, entry] }
        : old,
    );
    setEditing(null);
    setStatus(
      localizedText("resale:wantedAdmin.saved", { defaultValue: "Saved." }),
    );
    setFocus(`title:${entry.id}`);
  }
  async function update(entry: Entry, draft: Draft) {
    const saved = await post(
      `/admin/wanted-accounts/${entry.id}`,
      { version: entry.version, ...draft },
      entrySchema,
    ).catch((cause: unknown) => {
      if (conflict(cause)) stale409();
      throw cause;
    });
    replace(saved);
    setEditing(null);
    setStatus(
      localizedText("resale:wantedAdmin.saved", { defaultValue: "Saved." }),
    );
    setFocus(`title:${saved.id}`);
  }
  // Below 768 the list is for reading (DESIGN §7.4).
  const blocked = (key: string) =>
    (busy !== null && busy !== key) || locked || !!editing;
  const deleting = list.items.find((entry) => entry.id === confirming);
  async function remove(entry: Entry) {
    const index = list?.items.indexOf(entry) ?? -1;
    const next = list?.items[index + 1] ?? list?.items[index - 1];
    await post(
      `/admin/wanted-accounts/${entry.id}/delete`,
      { version: entry.version },
      deletedSchema,
    );
    setList((old) =>
      old
        ? { ...old, items: old.items.filter((item) => item.id !== entry.id) }
        : old,
    );
    setConfirming(null);
    setStatus(
      localizedText("resale:wantedAdmin.deleted", {
        defaultValue: "Deleted.",
      }),
    );
    setFocus(next ? `title:${next.id}` : "heading");
  }
  const said = resolveLocalizedText(status, t, locale);
  return (
    <div className="wanted-workspace" ref={root}>
      {slot &&
        createPortal(
          <Pill tone="closed">
            {t("wantedAdmin.ofShown", {
              defaultValue: "{{shown}} of {{shownLimit}} shown",
              shown: formatNumber(shown),
              shownLimit: formatNumber(list.shown_limit),
            })}
          </Pill>,
          slot,
        )}
      {!list.accepting_sales && (
        <Note tone="warning">
          {t("wantedAdmin.notShownOnTheSiteThisGame", {
            defaultValue:
              "Not shown on the site: this game isn't accepting account sales.",
          })}
        </Note>
      )}
      {stale && (
        <Note
          tone="warning"
          urgent
          action={
            <Button
              variant="secondary"
              data-size="sm"
              data-focus="reload"
              busy={reloading && resource.loading}
              onClick={() => {
                setStatus("");
                setReloading(true);
                resource.reload();
              }}
            >
              {t("wantedAdmin.reloadList", { defaultValue: "Reload list" })}
            </Button>
          }
        >
          {t("wantedAdmin.thisListChangedInAnotherSession", {
            defaultValue: "This list changed in another session.",
          })}
        </Note>
      )}
      <section className="ui-card" aria-labelledby="wanted-list">
        <div className="staff-card-head">
          <h2
            id="wanted-list"
            className="staff-h3"
            data-focus="heading"
            tabIndex={-1}
          >
            {listTitle(t)}
          </h2>
          <div className="staff-card-tools wanted-add" data-edit-entry>
            <Button
              data-size="sm"
              data-focus="add"
              disabled={full || !!editing || locked}
              onClick={() => {
                setStatus("");
                setEditing("new");
              }}
            >
              <Icon name="plus" size="sm" />
              {t("wantedAdmin.addWantedAccount", {
                defaultValue: "Add wanted account",
              })}
            </Button>
          </div>
        </div>
        {full && (
          <Note tone="info">
            {t("wantedAdmin.upTo20PerGameDeleteOne", {
              defaultValue: "Up to 20 per game. Delete one to add another.",
            })}
          </Note>
        )}
        <p className="wanted-live" role="status" aria-live="polite">
          {said && (
            <>
              <Icon name="check" size="sm" />
              <span>{said}</span>
            </>
          )}
        </p>
        {!!error && !confirming && (
          <div data-focus="error" tabIndex={-1} className="wanted-error">
            <Note tone="danger">{errorMessage(error, t, locale)}</Note>
          </div>
        )}
        {editing === "new" && (
          <div className="wanted-panel wanted-new" data-edit-entry>
            <WantedForm
              legend={t("wantedAdmin.addWantedAccount", {
                defaultValue: "Add wanted account",
              })}
              initial={{ title: "", description: "", visible: shown < 6 }}
              shownFull={shown >= list.shown_limit}
              save={create}
              cancel={() => {
                setEditing(null);
                setFocus("add");
              }}
            />
          </div>
        )}
        {!list.items.length && editing !== "new" && (
          <p className="staff-panel-line">
            {t("wantedAdmin.noWantedAccountsForYet", {
              defaultValue: "No wanted accounts for {{gameName}} yet.",
              gameName: list.game_name,
            })}
          </p>
        )}
        {list.items.length > 0 && (
          <ol
            className="wanted-admin-list"
            aria-label={t("wantedAdmin.wantedAccountsInOrder", {
              defaultValue: "Wanted accounts in order",
            })}
          >
            {list.items.map((entry, index) => {
              const last = index === list.items.length - 1;
              const moveTo = async (direction: "up" | "down") => {
                const moved = await post(
                  `/admin/wanted-accounts/${entry.id}/move`,
                  { version: entry.version, direction },
                  listSchema,
                );
                setList(moved);
                const position = moved.items.findIndex(
                  (item) => item.id === entry.id,
                );
                const atEdge =
                  (direction === "up" && position === 0) ||
                  (direction === "down" && position === moved.items.length - 1);
                setFocus(
                  `${atEdge ? (direction === "up" ? "down" : "up") : direction}:${entry.id}`,
                );
                setStatus(
                  localizedText("resale:wantedAdmin.movedToPositionOf", {
                    defaultValue: "Moved to position {{value}} of {{value1}}.",
                    value: position + 1,
                    value1: moved.items.length,
                  }),
                );
              };
              if (editing === entry.id)
                return (
                  <li key={entry.id} className="wanted-panel is-editing">
                    <WantedForm
                      legend={t("wantedAdmin.editWantedAccount", {
                        defaultValue: "Edit wanted account",
                      })}
                      initial={{
                        title: entry.title,
                        description: entry.description,
                        visible: entry.visible,
                      }}
                      shownFull={shown >= list.shown_limit}
                      save={(draft) => update(entry, draft)}
                      cancel={() => {
                        setEditing(null);
                        setFocus(`title:${entry.id}`);
                      }}
                    />
                  </li>
                );
              return (
                <li
                  key={entry.id}
                  className="wanted-panel wanted-row"
                  data-state={entry.visible ? "shown" : "hidden"}
                >
                  <div className="wanted-row-text">
                    <strong data-focus={`title:${entry.id}`} tabIndex={-1}>
                      <bdi>{entry.title}</bdi>
                    </strong>
                    {entry.description && (
                      <p className="wanted-row-description staff-small staff-muted">
                        <bdi>{entry.description}</bdi>
                      </p>
                    )}
                    <p className="wanted-row-meta staff-small staff-subtle">
                      <Pill tone={entry.visible ? "done" : "closed"}>
                        {entry.visible
                          ? t("wantedAdmin.shown", { defaultValue: "Shown" })
                          : t("wantedAdmin.hidden", { defaultValue: "Hidden" })}
                      </Pill>
                      {updated(entry.updated_at, timeZone, locale) && (
                        <span>
                          {t("wantedAdmin.updated", {
                            defaultValue: "Updated {{value}}",
                            value: updated(entry.updated_at, timeZone, locale),
                          })}
                        </span>
                      )}
                    </p>
                  </div>
                  <div className="wanted-row-actions" data-edit-entry>
                    {/* Every action sends once: a held Enter is ignored and the
                      pressed button stays focused while it works. */}
                    <Button
                      variant="text"
                      data-size="sm"
                      data-focus={`up:${entry.id}`}
                      aria-label={t("wantedAdmin.moveUp2", {
                        defaultValue: "Move up: {{title}}",
                        title: entry.title,
                      })}
                      busy={busy === `up:${entry.id}`}
                      disabled={index === 0 || blocked(`up:${entry.id}`)}
                      onClick={() => {
                        void run(`up:${entry.id}`, () => moveTo("up"));
                      }}
                    >
                      {t("wantedAdmin.moveUp", { defaultValue: "Move up" })}
                    </Button>
                    <Button
                      variant="text"
                      data-size="sm"
                      data-focus={`down:${entry.id}`}
                      aria-label={t("wantedAdmin.moveDown2", {
                        defaultValue: "Move down: {{title}}",
                        title: entry.title,
                      })}
                      busy={busy === `down:${entry.id}`}
                      disabled={last || blocked(`down:${entry.id}`)}
                      onClick={() => {
                        void run(`down:${entry.id}`, () => moveTo("down"));
                      }}
                    >
                      {t("wantedAdmin.moveDown", { defaultValue: "Move down" })}
                    </Button>
                    <Button
                      variant="secondary"
                      data-size="sm"
                      aria-label={t("wantedAdmin.editAccount", {
                        defaultValue: "Edit: {{title}}",
                        title: entry.title,
                      })}
                      disabled={blocked("")}
                      onClick={() => {
                        setStatus("");
                        setEditing(entry.id);
                      }}
                    >
                      {t("wantedAdmin.edit", { defaultValue: "Edit" })}
                    </Button>
                    <Button
                      variant="secondary"
                      data-size="sm"
                      data-focus={`visible:${entry.id}`}
                      aria-label={
                        entry.visible
                          ? t("wantedAdmin.hideAccount", {
                              defaultValue: "Hide: {{title}}",
                              title: entry.title,
                            })
                          : t("wantedAdmin.showAccount", {
                              defaultValue: "Show: {{title}}",
                              title: entry.title,
                            })
                      }
                      busy={busy === `visible:${entry.id}`}
                      disabled={
                        blocked(`visible:${entry.id}`) ||
                        (!entry.visible && shown >= list.shown_limit)
                      }
                      onClick={() => {
                        void run(`visible:${entry.id}`, async () => {
                          const saved = await post(
                            `/admin/wanted-accounts/${entry.id}`,
                            {
                              version: entry.version,
                              title: entry.title,
                              description: entry.description,
                              visible: !entry.visible,
                            },
                            entrySchema,
                          );
                          replace(saved);
                          setStatus(
                            saved.visible
                              ? localizedText("resale:wantedAdmin.shown2", {
                                  defaultValue: "Shown.",
                                })
                              : localizedText("resale:wantedAdmin.hidden2", {
                                  defaultValue: "Hidden.",
                                }),
                          );
                          setFocus(`visible:${entry.id}`);
                        });
                      }}
                    >
                      {entry.visible
                        ? t("wantedAdmin.hide", { defaultValue: "Hide" })
                        : t("wantedAdmin.show", { defaultValue: "Show" })}
                    </Button>
                    <Button
                      variant="destructive"
                      data-size="sm"
                      aria-label={t("wantedAdmin.deleteAccount", {
                        defaultValue: "Delete: {{title}}",
                        title: entry.title,
                      })}
                      disabled={blocked("")}
                      onClick={() => {
                        setStatus("");
                        setError(null);
                        setConfirming(entry.id);
                      }}
                    >
                      {t("wantedAdmin.delete", { defaultValue: "Delete" })}
                    </Button>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </section>
      {deleting && (
        <Dialog
          role="alertdialog"
          aria-describedby={about}
          size="md"
          className="staff-dialog"
          title={t("wantedAdmin.confirmDelete", {
            defaultValue: "Confirm delete",
          })}
          closeLabel={t("ui:detailDialog.close", { defaultValue: "Close" })}
          closeDisabled={busy !== null}
          initialFocus={keep}
          returnFocus
          onCancel={() => {
            if (!busy) setConfirming(null);
          }}
        >
          <p className="staff-muted" id={about}>
            {t("wantedAdmin.deleteThisCanAposTBeUndone", {
              defaultValue: "Delete “{{title}}”? This can’t be undone.",
              title: deleting.title,
            })}
          </p>
          {!!error && (
            <Note tone="danger">{errorMessage(error, t, locale)}</Note>
          )}
          <div className="staff-dialog-foot">
            <button
              ref={keep}
              type="button"
              className="btn"
              data-variant="quiet"
              disabled={busy !== null}
              onClick={() => {
                setConfirming(null);
              }}
            >
              {t("wantedAdmin.keep", { defaultValue: "Keep" })}
            </button>
            <Button
              variant="destructive"
              busy={busy !== null}
              onClick={() => {
                void run(`delete:${deleting.id}`, () => remove(deleting));
              }}
            >
              {t("wantedAdmin.delete", { defaultValue: "Delete" })}
            </Button>
          </div>
        </Dialog>
      )}
    </div>
  );
}
