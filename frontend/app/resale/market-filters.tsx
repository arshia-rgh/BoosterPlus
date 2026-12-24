import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { useI18n } from "../i18n/provider";
import { rankFamilies, tierName } from "../catalog/rank-emblem";
import { familyName } from "../home/climb-families";
import { useResource } from "../orders/resource";
import { z } from "../validation";
import MarketGames from "./market-games";
import { maximumDisplay, maximumMinor } from "./market-price";

const filtersSchema = z.object({
  regions: z.array(z.string()),
  ranks: z.array(z.string()),
});

/** One spelling of each value; the server compares them in any letter case. */
function distinct(values: readonly string[]) {
  const seen = values.map((value) => value.toLowerCase());
  return values.filter(
    (value, index) => seen.indexOf(value.toLowerCase()) === index,
  );
}

/**
 * The regions and ranks a buyer can choose. Mobile Legends has a fixed ladder;
 * another game offers the ranks of its accounts on sale, without divisions.
 */
export function useMarketChoices(slug: string | undefined) {
  const resource = useResource(
    `/accounts/filters?slug=${encodeURIComponent(slug ?? "")}`,
    filtersSchema,
  );
  return {
    regions: resource.data?.regions ?? [],
    ranks:
      slug === "mobile-legends"
        ? rankFamilies.map(familyName)
        : distinct((resource.data?.ranks ?? []).map(tierName)),
  };
}

export function MarketSelect({
  id,
  name,
  label,
  value,
  change,
  any,
  options,
}: {
  id: string;
  /** Set when the choice is sent with a form. */
  name?: string;
  label: string;
  value: string;
  change: (value: string) => void;
  /** The choice that filters nothing. */
  any?: string;
  options: readonly (readonly [string, string])[];
}) {
  return (
    <div className="market-filter ui-field">
      <label htmlFor={id}>{label}</label>
      <select
        id={id}
        name={name}
        value={value}
        onChange={(event) => {
          change(event.target.value);
        }}
      >
        {any !== undefined && <option value="">{any}</option>}
        {/* A value from a link stays visible when no account has it now. */}
        {value && !options.some(([key]) => key === value) && (
          <option value={value}>{value}</option>
        )}
        {options.map(([key, text]) => (
          <option key={key} value={key}>
            {text}
          </option>
        ))}
      </select>
    </div>
  );
}

export default function MarketFilters({
  params,
  gameSlug,
  apply,
}: {
  params: URLSearchParams;
  gameSlug?: string | undefined;
  /** Only the filters that are set; a new filter starts at the first page. */
  apply: (values: Record<string, string>) => void;
}) {
  const { t } = useI18n("resale");
  const id = useId();
  const slug = gameSlug ?? params.get("slug") ?? "";
  const choices = useMarketChoices(slug);
  const values = {
    search: params.get("search") ?? "",
    region: params.get("region") ?? "",
    rank: params.get("rank") ?? "",
    max_minor: params.get("max_minor") ?? "",
    sort: params.get("sort") ?? "",
    slug,
  };
  const applied = {
    search: values.search,
    rank: values.rank,
    price: maximumDisplay(values.max_minor),
  };
  const [draft, setDraft] = useState(applied),
    [shown, setShown] = useState(applied),
    [priceError, setPriceError] = useState(false);
  // Back, forward and "Clear filters" change the address, then the fields. A
  // field whose own value stayed the same keeps what is being typed in it.
  if (
    shown.search !== applied.search ||
    shown.rank !== applied.rank ||
    shown.price !== applied.price
  ) {
    setShown(applied);
    setDraft({
      search: shown.search === applied.search ? draft.search : applied.search,
      rank: shown.rank === applied.rank ? draft.rank : applied.rank,
      price:
        shown.price === applied.price && !priceError
          ? draft.price
          : applied.price,
    });
    setPriceError(false);
  }
  const price = useRef<HTMLInputElement>(null);
  const [pressed, setPressed] = useState(0);
  useEffect(() => {
    if (pressed) price.current?.focus();
  }, [pressed]);
  // Typed text applies on Enter or on leaving the field, never while typing.
  const submit = () => {
    const minor = maximumMinor(draft.price);
    setPriceError(minor === null);
    if (minor === null) return false;
    const typed = {
      search: draft.search.trim(),
      // With a game the rank is a list, which applies on its own.
      rank: slug ? values.rank : draft.rank.trim(),
      max_minor: minor,
    };
    const changes = Object.fromEntries(
      Object.entries(typed).filter(
        ([key, value]) => value !== values[key as keyof typeof typed],
      ),
    );
    if (Object.keys(changes).length) apply(changes);
    return true;
  };
  // Without a button, a form with two text fields ignores Enter.
  const enter = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter" && !event.nativeEvent.isComposing)
      event.currentTarget.form?.requestSubmit();
  };
  return (
    <form
      className="market-filters-card"
      role="search"
      noValidate
      aria-label={t("marketFilters.accountFilters", {
        defaultValue: "Account filters",
      })}
      onSubmit={(event) => {
        event.preventDefault();
        if (!submit()) setPressed((value) => value + 1);
      }}
    >
      {!gameSlug && (
        <div className="market-filter">
          <MarketGames
            value={slug}
            change={(next) => {
              // Regions and ranks belong to the game chosen before.
              setDraft({ ...draft, rank: "" });
              apply({ slug: next, region: "", rank: "" });
            }}
          />
        </div>
      )}
      <div className="market-filter market-filter-search ui-field">
        <label htmlFor="market-search">
          {t("marketFilters.searchAccounts", {
            defaultValue: "Search accounts",
          })}
        </label>
        <input
          id="market-search"
          type="search"
          maxLength={120}
          placeholder={t("marketFilters.searchPlaceholder", {
            defaultValue: "Title, hero or skin",
          })}
          value={draft.search}
          onChange={(event) => {
            setDraft({ ...draft, search: event.target.value });
          }}
          onBlur={submit}
          onKeyDown={enter}
        />
      </div>
      <MarketSelect
        id={`${id}-region`}
        label={t("marketFilters.accountRegion", {
          defaultValue: "Account region",
        })}
        value={values.region}
        any={t("marketFilters.anyRegion", { defaultValue: "Any region" })}
        change={(region) => {
          apply({ region });
        }}
        options={choices.regions.map((region) => [region, region] as const)}
      />
      {slug ? (
        <MarketSelect
          id={`${id}-rank`}
          label={t("marketFilters.accountRank", {
            defaultValue: "Account rank",
          })}
          value={values.rank}
          any={t("marketFilters.anyRank", { defaultValue: "Any rank" })}
          change={(rank) => {
            apply({ rank });
          }}
          options={choices.ranks.map((rank) => [rank, rank] as const)}
        />
      ) : (
        // Every game has its own ranks, so without a game it is typed.
        <div className="market-filter ui-field">
          <label htmlFor={`${id}-rank`}>
            {t("marketFilters.accountRank", { defaultValue: "Account rank" })}
          </label>
          <input
            id={`${id}-rank`}
            type="text"
            maxLength={80}
            placeholder={t("marketFilters.anyRank", {
              defaultValue: "Any rank",
            })}
            value={draft.rank}
            onChange={(event) => {
              setDraft({ ...draft, rank: event.target.value });
            }}
            onBlur={submit}
            onKeyDown={enter}
          />
        </div>
      )}
      <div className="market-filter ui-field">
        <label htmlFor={`${id}-price`}>
          {t("marketFilters.maximumPrice", { defaultValue: "Maximum price" })}
        </label>
        <input
          ref={price}
          id={`${id}-price`}
          type="text"
          inputMode="decimal"
          maxLength={13}
          placeholder="USD"
          value={draft.price}
          aria-invalid={priceError || undefined}
          aria-describedby={priceError ? `${id}-price-error` : undefined}
          onChange={(event) => {
            setDraft({ ...draft, price: event.target.value });
            setPriceError(false);
          }}
          onBlur={submit}
          onKeyDown={enter}
        />
        {priceError && (
          <p id={`${id}-price-error`} className="field-error" role="alert">
            {t("marketFilters.enterAPositivePriceWithAtMost", {
              defaultValue:
                "Enter a positive price with at most two decimal places.",
            })}
          </p>
        )}
      </div>
      <MarketSelect
        id={`${id}-sort`}
        label={t("marketFilters.sort", { defaultValue: "Sort" })}
        value={values.sort || "newest"}
        change={(sort) => {
          apply({ sort: sort === "newest" ? "" : sort });
        }}
        options={[
          [
            "newest",
            t("marketFilters.newestFirst", { defaultValue: "Newest first" }),
          ],
          [
            "price_asc",
            t("marketFilters.priceLowToHigh", {
              defaultValue: "Price: low to high",
            }),
          ],
          [
            "price_desc",
            t("marketFilters.priceHighToLow", {
              defaultValue: "Price: high to low",
            }),
          ],
        ]}
      />
    </form>
  );
}
