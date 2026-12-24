import { useI18n } from "../i18n/provider";
import { localizedText } from "../i18n/message";
import {
  Confirmation,
  FieldValidation,
  fieldError,
} from "../ui/form-validation";
import {
  useCallback,
  useContext,
  useId,
  useState,
  type ReactNode,
} from "react";
import { Form, Text, value } from "../identity/identity";
import { post } from "../identity/api";
import { listingSchema as gamesSchema } from "../catalog/model";
import { useResource } from "../orders/resource";
import { maximumMinor } from "../resale/market-price";
import { MarketSelect, useMarketChoices } from "../resale/market-filters";
import { consentVersion, subscriptionSchema } from "./model";

/** The filters an alert starts from; the person can change each of them. */
export type AlertCriteria = { region: string; rank: string; price: string };

/** The one account an alert is about, as its dialog shows it. */
export type AlertListing = { id: string; title: string; facts: string };

/** Saves an email alert for one account, or for accounts that match filters. */
export default function AccountAlerts({
  slug = "",
  listing,
  initial = { region: "", rank: "", price: "" },
  saved,
  cancel,
}: {
  slug?: string;
  listing?: AlertListing | undefined;
  initial?: AlertCriteria | undefined;
  saved: () => void;
  /** The dialog's Cancel button. */
  cancel: ReactNode;
}) {
  const { t } = useI18n("availability");
  return (
    <div className="market-alert">
      <Form
        compact
        title={t("accounts.followAccountAvailability", {
          defaultValue: "Follow account availability",
        })}
        label={t("accounts.saveAccountAlert", {
          defaultValue: "Save account alert",
        })}
        cancel={cancel}
        check={(data) =>
          maximumMinor(value(data, "amount")) === null
            ? [
                {
                  path: "amount",
                  message: localizedText(
                    "availability:copy.useAPriceWithUpToTwoDecimalPlaces",
                    {
                      defaultValue:
                        "Use a price with up to two decimal places.",
                    },
                  ),
                },
              ]
            : []
        }
        submit={async (data) => {
          const maximum = maximumMinor(value(data, "amount"));
          await post(
            "/availability",
            {
              slug: slug || value(data, "game"),
              package: "",
              variant: "",
              account: {
                listing_id: listing?.id ?? "",
                region: value(data, "region"),
                rank: value(data, "rank"),
                // Accounts are sold in USD; a price needs its currency.
                currency: maximum ? "USD" : "",
                max_amount_minor: Number(maximum),
              },
              accept: data.get("consent") === "on",
              consent_version: consentVersion,
            },
            subscriptionSchema,
          );
          saved();
        }}
      >
        {listing ? (
          <div className="market-account-panel">
            <strong>
              <bdi>{listing.title}</bdi>
            </strong>
            <span>
              <bdi>{listing.facts}</bdi>
            </span>
          </div>
        ) : (
          <Criteria slug={slug} initial={initial} />
        )}
        <Confirmation
          name="consent"
          missing={t("ui:consentCheckbox.tickThisBoxToContinue", {
            defaultValue: "Tick this box to continue.",
          })}
        >
          {listing
            ? t("accounts.emailMeAboutThisAccount", {
                defaultValue:
                  "Email me about this account. I can unsubscribe at any time.",
              })
            : t("accounts.emailMeWhenAnAccountMatches", {
                defaultValue:
                  "Email me when an account matches. I can unsubscribe at any time.",
              })}
        </Confirmation>
      </Form>
    </div>
  );
}

function Criteria({ slug, initial }: { slug: string; initial: AlertCriteria }) {
  const { t } = useI18n("availability");
  const id = useId();
  const [game, setGame] = useState(slug);
  const [region, setRegion] = useState(initial.region);
  const [rank, setRank] = useState(initial.rank);
  const choices = useMarketChoices(game);
  const rankLabel = t("resale:marketFilters.accountRank", {
    defaultValue: "Account rank",
  });
  const anyRank = t("resale:marketFilters.anyRank", {
    defaultValue: "Any rank",
  });
  return (
    <div className="market-alert-fields">
      {!slug && (
        <GameField
          value={game}
          change={(next) => {
            // Ranks and regions belong to the game chosen before.
            setGame(next);
            setRank("");
            setRegion("");
          }}
        />
      )}
      <MarketSelect
        id={`${id}-region`}
        name="region"
        label={t("resale:marketFilters.accountRegion", {
          defaultValue: "Account region",
        })}
        any={t("resale:marketFilters.anyRegion", {
          defaultValue: "Any region",
        })}
        value={region}
        change={setRegion}
        options={choices.regions.map((item) => [item, item] as const)}
      />
      {game ? (
        <MarketSelect
          id={`${id}-rank`}
          name="rank"
          label={rankLabel}
          any={anyRank}
          value={rank}
          change={setRank}
          options={choices.ranks.map((item) => [item, item] as const)}
        />
      ) : (
        <Text
          name="rank"
          label={rankLabel}
          placeholder={anyRank}
          defaultValue={rank}
          required={false}
          maxLength={80}
        />
      )}
      <Text
        name="amount"
        label={t("accounts.maximumPriceUSD", {
          defaultValue: "Maximum price (USD)",
        })}
        help={t("accounts.upToTwoDecimalPlaces", {
          defaultValue: "Up to two decimal places.",
        })}
        defaultValue={initial.price}
        inputMode="decimal"
        required={false}
        maxLength={13}
      />
    </div>
  );
}

function GameField({
  value: slug,
  change,
}: {
  value: string;
  change: (slug: string) => void;
}) {
  const { t, locale } = useI18n("availability");
  const id = useId();
  const label = t("availability:accounts.game", { defaultValue: "Game" });
  const validation = useContext(FieldValidation);
  const register = validation?.register;
  const field = useCallback(
    (select: HTMLSelectElement | null) => {
      if (select && register) return register({ name: "game", id, label });
    },
    [register, id, label],
  );
  const error = fieldError(validation, "game", t, locale);
  // R-071: the public game list is `GET /api/v1/catalog/games`.
  const games = useResource("/catalog/games", gamesSchema);
  return (
    <div className="market-filter market-alert-game ui-field">
      <label htmlFor={id}>{label}</label>
      <select
        ref={field}
        id={id}
        name="game"
        required
        data-missing={t("accounts.selectAGameError", {
          defaultValue: "Select a game.",
        })}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        value={slug}
        onChange={(event) => {
          change(event.target.value);
          validation?.correct("game");
        }}
      >
        <option value="" disabled>
          {t("accounts.selectAGame", { defaultValue: "Select a game" })}
        </option>
        {games.data?.games
          .filter((game) => game.published && !game.archived)
          .map((game) => (
            <option key={game.id} value={game.slug}>
              {game.name}
            </option>
          ))}
      </select>
      {error && (
        <p className="field-error" id={`${id}-error`}>
          {error}
        </p>
      )}
    </div>
  );
}
