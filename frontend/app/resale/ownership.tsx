import { localizedText } from "../i18n/message";
import type { Translator } from "../i18n/runtime";
const copy = (t: Translator | undefined, key: string, value: string) =>
  t ? t(key, { defaultValue: value }) : value;
import { useI18n } from "../i18n/provider";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { ErrorNotice, Select, Text } from "../catalog/controls";
import { listingSchema as gamesSchema } from "../catalog/model";
import { APIError, post } from "../identity/api";
import { useResource } from "../orders/resource";
import { useNavigate } from "../portal-router";
import { ActionFields, rejectInvalidFields } from "../ui/action-fields";
import { Note } from "../ui/note";
import { Button } from "../ui/primitives";
import { Dialog } from "../ui/primitives/dialog";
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

const EDITABLE = "(min-width: 768px)";
/** R-088: staff add nothing on a phone, even from a ?new=1 link. */
export function useEditable() {
  return useSyncExternalStore(
    (changed) => {
      const media = window.matchMedia(EDITABLE);
      media.addEventListener("change", changed);
      return () => {
        media.removeEventListener("change", changed);
      };
    },
    () => window.matchMedia(EDITABLE).matches,
    () => false,
  );
}

/** Add a PLAYORA account (card #571; canvas AdmAccounts, picture 571-6). */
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
    [asking, setAsking] = useState(false);
  const games = useResource(
    `/admin/catalog/games?after=${encodeURIComponent(after)}`,
    gamesSchema,
  );
  const navigate = useNavigate();
  const lock = useRef(false),
    committed = useRef(false),
    // One request key per dialog: a retry after an uncertain result returns
    // the same draft instead of creating a second one.
    requestKey = useRef(crypto.randomUUID()),
    dialog = useRef<HTMLDialogElement>(null),
    prompt = useRef<HTMLElement>(null);
  const dirty = !!game || !!title;
  const focused = useRef(false);
  useEffect(() => {
    // The game list is disabled until its choices load; move there once ready
    // unless the person has already moved on from the heading.
    if (focused.current || !games.data) return;
    focused.current = true;
    if (document.activeElement === dialog.current?.querySelector("h2"))
      dialog.current.querySelector("select")?.focus();
  }, [games.data]);
  useEffect(() => {
    if (asking) prompt.current?.focus();
  }, [asking]);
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
  function keep() {
    setAsking(false);
    requestAnimationFrame(() =>
      dialog.current
        ?.querySelector<HTMLInputElement>('input[name="title"]')
        ?.focus(),
    );
  }
  function leave() {
    if (busy) return;
    if (dirty && !asking) setAsking(true);
    else if (asking) keep();
    else close();
  }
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
        ...(title.trim() && Array.from(title).length <= 120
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
    <Dialog
      ref={dialog}
      size="md"
      className="staff-dialog"
      title={t("inventory.addAPLAYORAAccount", {
        defaultValue: "Add a PLAYORA account",
      })}
      closeLabel={t("ui:detailDialog.close", { defaultValue: "Close" })}
      closeDisabled={busy}
      initialFocus="heading"
      returnFocus={() =>
        document.getElementById("account-inventory-add")?.focus()
      }
      onCancel={leave}
    >
      {asking && (
        <section
          role="alert"
          ref={prompt}
          tabIndex={-1}
          className="staff-dialog-actions"
        >
          <h3 className="staff-h4">
            {t("ownership.discardThisNewListing", {
              defaultValue: "Discard this new listing?",
            })}
          </h3>
          <p className="staff-muted">
            {uncertain
              ? t("ownership.theDraftMayExist", {
                  defaultValue:
                    "The draft may already exist. Check the inventory before you add this account again.",
                })
              : t("ownership.theGameAndTitleHaveNotBeen", {
                  defaultValue: "The game and title have not been saved.",
                })}
          </p>
          <div className="staff-dialog-foot">
            <Button variant="destructive" onClick={close}>
              {t("ownership.discardNewListing", {
                defaultValue: "Discard new listing",
              })}
            </Button>
            <Button variant="primary" onClick={keep}>
              {t("ownership.keepNewListing", {
                defaultValue: "Keep new listing",
              })}
            </Button>
          </div>
        </section>
      )}
      <form
        className="staff-dialog-form"
        hidden={asking}
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void create();
        }}
      >
        <p className="staff-muted">
          {t("ownership.pLAYORAMustOwnThisAccountTheDraft", {
            defaultValue:
              "PLAYORA must own this account. The draft stays private until you publish it.",
          })}
        </p>
        <ErrorNotice error={games.error} />
        {!!games.error && (
          <Button variant="secondary" data-size="sm" onClick={games.reload}>
            {t("ownership.retryGameChoices", {
              defaultValue: "Retry game choices",
            })}
          </Button>
        )}
        <ActionFields error={error} busy={busy}>
          <fieldset className="listing-form" disabled={busy}>
            <Select
              name="game_id"
              label={t("inventory.game", { defaultValue: "Game" })}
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
            {(!!games.data?.next || after) && !uncertain && (
              <div className="listing-games">
                {!!games.data?.next && (
                  <Button
                    variant="secondary"
                    data-size="sm"
                    onClick={() => {
                      setAfter(games.data?.next ?? "");
                      setGame("");
                    }}
                  >
                    {t("ownership.moreGames", { defaultValue: "More games" })}
                  </Button>
                )}
                {after && (
                  <Button
                    variant="secondary"
                    data-size="sm"
                    onClick={() => {
                      setAfter("");
                      setGame("");
                    }}
                  >
                    {t("ownership.firstGames", {
                      defaultValue: "First games",
                    })}
                  </Button>
                )}
              </div>
            )}
            <Text
              name="title"
              label={t("inventoryFields.title", {
                defaultValue: "Public account title",
              })}
              help={t("ownership.titleHelp", {
                defaultValue: "1–120 characters. You can change it later.",
              })}
              value={title}
              change={setTitle}
            />
          </fieldset>
          {uncertain && !!error ? (
            <Note tone="warning" urgent>
              {t("ownership.draftNotConfirmed", {
                defaultValue:
                  "We couldn’t confirm the draft was created. Try again; the same request won’t create a second draft.",
              })}
            </Note>
          ) : (
            <ErrorNotice error={error} hideIssues />
          )}
        </ActionFields>
        <div className="staff-dialog-foot">
          <button
            type="button"
            className="btn"
            data-variant="quiet"
            disabled={busy}
            onClick={leave}
          >
            {t("ownership.cancel", { defaultValue: "Cancel" })}
          </button>
          <Button
            type="submit"
            variant="primary"
            busy={busy}
            busyLabel={t("ownership.creatingDraft", {
              defaultValue: "Creating draft…",
            })}
          >
            {t("ownership.createPrivateDraft", {
              defaultValue: "Create private draft",
            })}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
