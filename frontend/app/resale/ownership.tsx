import { localizedText } from "../i18n/message";
import type { Translator } from "../i18n/runtime";
const copy = (t: Translator | undefined, key: string, value: string) =>
  t ? t(key, { defaultValue: value }) : value;
import { useI18n } from "../i18n/provider";
import { useEffect, useRef, useState } from "react";
import { Action, ErrorNotice, Select, Text } from "../catalog/controls";
import { listingSchema as gamesSchema } from "../catalog/model";
import { APIError, post } from "../identity/api";
import { useResource } from "../orders/resource";
import { useBlocker, useNavigate } from "../portal-router";
import { ActionFields, rejectInvalidFields } from "../ui/action-fields";
import { listingSchema, type Listing, type Origin } from "./model";
import "./ownership.css";

// Ownership is derived from the immutable origin: PLAYORA owns staff-created
// and bought-first accounts; consignment accounts stay the seller's.
export const ownershipLabel = (
  ownership: Listing["ownership"],
  t?: Translator,
) =>
  ownership === "playora"
    ? copy(t, "resale:ownership.pLAYORAOwned", "PLAYORA-owned")
    : copy(t, "resale:ownership.sellerConsignment", "Seller consignment");
export const sourceLabel = (origin: Origin, t?: Translator) =>
  origin === "playora"
    ? copy(t, "resale:ownership.createdByStaff", "Created by staff")
    : origin === "buy_first"
      ? copy(t, "resale:ownership.boughtFromSeller", "Bought from seller")
      : copy(t, "resale:ownership.listedForASeller", "Listed for a seller");
/** The rule that applies when the account sells, never a status the list cannot prove. */
export const saleOutcome = (origin: Origin, t?: Translator) =>
  origin === "playora"
    ? copy(t, "resale:ownership.noSellerPayout", "No seller payout.")
    : origin === "buy_first"
      ? copy(
          t,
          "resale:ownership.noSellerPayoutTheSellerIsPaid",
          "No seller payout. The seller is paid before publication.",
        )
      : copy(
          t,
          "resale:ownership.theSellerIsPaidAfterTheBuyerS",
          "The seller is paid after the buyer's delivery and inspection.",
        );

export function OwnershipChip({ row }: { row: Listing }) {
  const { t } = useI18n("resale");
  return (
    <span className="ownership-chip" data-ownership={row.ownership}>
      {ownershipLabel(row.ownership, t)}
    </span>
  );
}

export function OwnershipPanel({ row }: { row: Listing }) {
  const { t } = useI18n("resale");
  return (
    <dl className="ownership-panel">
      <div>
        <dt>{t("ownership.ownership", { defaultValue: "Ownership" })}</dt>
        <dd>
          <OwnershipChip row={row} /> <span>{sourceLabel(row.origin, t)}</span>
        </dd>
      </div>
      <div>
        <dt>{t("ownership.whenItSells", { defaultValue: "When it sells" })}</dt>
        <dd>
          {saleOutcome(row.origin, t)}
          {row.origin === "buy_first" &&
            row.seller_payout_confirmed === false &&
            t("ownership.unconfirmedPayout", {
              defaultValue:
                " The seller payout is not confirmed yet, so this account can’t be published.",
            })}
        </dd>
      </div>
    </dl>
  );
}

export function CreatePlayoraListing({
  search,
  close,
}: {
  search: string;
  close: () => void;
}) {
  const { t } = useI18n("resale");
  const [after, setAfter] = useState(""),
    [game, setGame] = useState(""),
    [title, setTitle] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState<unknown>(null),
    [uncertain, setUncertain] = useState(false),
    [cancel, setCancel] = useState(false);
  const games = useResource(
    `/admin/catalog/games?after=${encodeURIComponent(after)}`,
    gamesSchema,
  );
  const navigate = useNavigate();
  const lock = useRef(false),
    committed = useRef(false),
    // One request key per panel: a retry after an uncertain result returns the
    // same draft instead of creating a second one.
    requestKey = useRef(crypto.randomUUID()),
    prompt = useRef<HTMLElement>(null),
    heading = useRef<HTMLLegendElement>(null),
    first = useRef<HTMLDivElement>(null);
  const dirty = !!game || !!title;
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      !committed.current &&
      (dirty || busy) &&
      currentLocation.pathname !== nextLocation.pathname,
  );
  useEffect(() => {
    heading.current?.focus();
  }, []);
  const focused = useRef(false);
  useEffect(() => {
    // The game list is disabled until its choices load; move there once ready
    // unless the user has already moved on from the panel heading.
    if (focused.current || !games.data) return;
    focused.current = true;
    if (document.activeElement === heading.current)
      first.current?.querySelector<HTMLSelectElement>("select")?.focus();
  }, [games.data]);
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
    if (lock.current || games.loading || games.error) return;
    lock.current = true;
    setBusy(true);
    setError(null);
    setUncertain(false);
    try {
      rejectInvalidFields([
        ...(game
          ? []
          : [
              {
                path: "game_id",
                message: localizedText("resale:ownership.chooseAGame", {
                  defaultValue: "Choose a game.",
                }),
              },
            ]),
        ...(title.trim() && title.length <= 120
          ? []
          : [
              {
                path: "title",
                message: localizedText(
                  "resale:ownership.enterATitleOf1120Characters",
                  {
                    defaultValue: "Enter a title of 1–120 characters.",
                  },
                ),
              },
            ]),
      ]);
      const row = await post(
        "/admin/account-listings",
        { request_key: requestKey.current, game_id: game, title },
        listingSchema,
      );
      committed.current = true;
      await navigate(`/admin/accounts/${row.id}?section=details`, {
        state: { inventorySearch: search },
      });
    } catch (cause) {
      setError(cause);
      // A network failure or timeout leaves the result unknown; keep the key.
      setUncertain(!(cause instanceof APIError) || cause.status >= 500);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  const options = games.data?.games.filter(
    (row) => !row.archived && row.published,
  );
  return (
    <ActionFields error={error} busy={busy}>
      <form
        className="ownership-new"
        aria-label={t("ownership.newPLAYORAOwnedListing", {
          defaultValue: "New PLAYORA-owned listing",
        })}
        onSubmit={(event) => {
          event.preventDefault();
          void create();
        }}
      >
        {(cancel || blocker.state === "blocked") && (
          <section role="alert" ref={prompt} tabIndex={-1}>
            <h3>
              {t("ownership.discardThisNewListing", {
                defaultValue: "Discard this new listing?",
              })}
            </h3>
            <p>
              {t("ownership.theGameAndTitleHaveNotBeen", {
                defaultValue: "The game and title have not been saved.",
              })}
            </p>
            <div className="catalog-actions">
              <Action
                onClick={() => {
                  setCancel(false);
                  if (blocker.state === "blocked") blocker.reset();
                }}
              >
                {t("ownership.keepNewListing", {
                  defaultValue: "Keep new listing",
                })}
              </Action>
              <Action
                variant="destructive"
                disabled={busy}
                onClick={() => {
                  if (blocker.state === "blocked") blocker.proceed();
                  else close();
                }}
              >
                {t("ownership.discardNewListing", {
                  defaultValue: "Discard new listing",
                })}
              </Action>
            </div>
          </section>
        )}
        <fieldset disabled={busy}>
          <legend tabIndex={-1} ref={heading}>
            {t("ownership.newPLAYORAOwnedListing", {
              defaultValue: "New PLAYORA-owned listing",
            })}
          </legend>
          <p>
            {t("ownership.pLAYORAMustOwnThisAccountTheDraft", {
              defaultValue:
                "PLAYORA must own this account. The draft stays private until you publish it.",
            })}
          </p>
          <ErrorNotice error={games.error} />
          {!!games.error && (
            <Action onClick={games.reload}>
              {t("ownership.retryGameChoices", {
                defaultValue: "Retry game choices",
              })}
            </Action>
          )}
          <div ref={first} className="ownership-new-fields">
            <Select
              name="game_id"
              label={t("ownership.gameRequired", {
                defaultValue: "Game (required)",
              })}
              value={game}
              change={setGame}
              // An uncertain create may already exist for this game; keep it
              // fixed so the retry reuses the same request.
              disabled={games.loading || !!games.error || uncertain}
              options={[
                [
                  "",
                  t("ownership.chooseGame", { defaultValue: "Choose game" }),
                ],
                ...(options?.map(
                  (row) =>
                    [
                      row.id,
                      row.paused
                        ? t("ownership.accountSalesOff", {
                            defaultValue: "{{name}} (account sales off)",
                            name: row.name,
                          })
                        : row.name,
                    ] as const,
                ) ?? []),
              ]}
            />
            <Text
              name="title"
              label={t("ownership.publicAccountTitleRequired", {
                defaultValue: "Public account title (required)",
              })}
              value={title}
              change={setTitle}
            />
          </div>
          {(!!games.data?.next || after) && (
            <div className="catalog-actions">
              {!!games.data?.next && (
                <Action
                  onClick={() => {
                    setAfter(games.data?.next ?? "");
                    setGame("");
                  }}
                >
                  {t("ownership.moreGames", { defaultValue: "More games" })}
                </Action>
              )}
              {after && (
                <Action
                  onClick={() => {
                    setAfter("");
                    setGame("");
                  }}
                >
                  {t("ownership.firstGames", { defaultValue: "First games" })}
                </Action>
              )}
            </div>
          )}
          {uncertain && !!error ? (
            <p role="alert" className="ownership-warning">
              {t("ownership.weCouldnTConfirmTheDraftWasCreated", {
                defaultValue:
                  "We couldn't confirm the draft was created. Try again; the same request won't create a second draft. To choose another game, cancel and start a new listing.",
              })}
            </p>
          ) : (
            <ErrorNotice error={error} hideIssues />
          )}
          <div className="catalog-actions">
            <button type="submit" className="button compact">
              {busy
                ? t("ownership.creatingDraft", {
                    defaultValue: "Creating draft…",
                  })
                : t("ownership.createPrivateDraft", {
                    defaultValue: "Create private draft",
                  })}
            </button>
            <button
              type="button"
              className="button secondary"
              onClick={() => {
                if (dirty) setCancel(true);
                else close();
              }}
            >
              {t("ownership.cancel", { defaultValue: "Cancel" })}
            </button>
          </div>
        </fieldset>
      </form>
    </ActionFields>
  );
}
