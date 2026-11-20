import { useI18n } from "../i18n/provider";
import { ListFilters, type FilterValues } from "../ui/list-filters";
import MarketGames from "./market-games";
import { maximumDisplay, maximumMinor } from "./market-price";
export default function MarketFilters({
  params,
  gameSlug,
  apply,
}: {
  params: URLSearchParams;
  gameSlug?: string | undefined;
  apply: (values: Record<string, string>) => void;
  clear: () => void;
}) {
  const { t } = useI18n("resale");
  const values = Object.fromEntries(
    [
      "search",
      "region",
      "rank",
      "currency",
      "sort",
      ...(!gameSlug ? ["slug"] : []),
    ].map((key) => [key, params.get(key) ?? (key === "sort" ? "newest" : "")]),
  );
  values.max_price = maximumDisplay(params.get("max_minor") ?? "");
  return (
    <ListFilters
      title={t("marketFilters.accountFilters", {
        defaultValue: "Account filters",
      })}
      values={values}
      defaults={{ sort: "newest" }}
      search={{
        key: "search",
        label: t("marketFilters.searchAccounts", {
          defaultValue: "Search accounts",
        }),
      }}
      fields={[
        ...(!gameSlug
          ? [
              {
                key: "slug",
                label: t("marketFilters.game", { defaultValue: "Game" }),
                render: (value: string, change: (value: string) => void) => (
                  <MarketGames value={value} change={change} />
                ),
              },
            ]
          : []),
        {
          key: "region",
          label: t("marketFilters.accountRegion", {
            defaultValue: "Account region",
          }),
          maxLength: 80,
        },
        {
          key: "rank",
          label: t("marketFilters.accountRank", {
            defaultValue: "Account rank",
          }),
          maxLength: 80,
        },
        {
          key: "currency",
          label: t("marketFilters.listingCurrency", {
            defaultValue: "Listing currency",
          }),
          maxLength: 3,
          help: t("marketFilters.currencyHelp", {
            defaultValue: "Enter a currency such as USD to filter by price.",
          }),
        },
        {
          key: "max_price",
          label: t("marketFilters.maximumPrice", {
            defaultValue: "Maximum price",
          }),
          inputMode: "decimal",
          maxLength: 13,
        },
        {
          key: "sort",
          label: t("marketFilters.sortAccounts", {
            defaultValue: "Sort accounts",
          }),
          options: [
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
          ],
        },
      ]}
      normalize={(next, changed) => {
        if (changed === "currency") {
          next.currency = next.currency?.toUpperCase() ?? "";
          if (!next.currency) {
            next.max_price = "";
            next.sort = "newest";
          }
        }
        return next;
      }}
      validate={(next) => {
        const errors: FilterValues = {};
        if (maximumMinor(next.max_price ?? "") === null)
          errors.max_price = t("marketFilters.enterAPositivePriceWithAtMost", {
            defaultValue:
              "Enter a positive price with at most two decimal places.",
          });
        if (next.currency && !/^[A-Z]{3}$/.test(next.currency))
          errors.currency = t(
            "marketFilters.enterAThreeLetterListingCurrencySuchAs",
            {
              defaultValue:
                "Enter a three-letter listing currency, such as USD.",
            },
          );
        else if (
          !next.currency &&
          (next.max_price || (next.sort && next.sort !== "newest"))
        )
          errors.currency = t(
            "marketFilters.enterAListingCurrencyToComparePrices",
            { defaultValue: "Enter a listing currency to compare prices." },
          );
        return errors;
      }}
      apply={(next) => {
        const { max_price, ...rest } = next;
        apply(
          Object.fromEntries(
            Object.entries({
              ...rest,
              max_minor: maximumMinor(max_price ?? "") ?? "",
              ...(gameSlug ? { slug: gameSlug } : {}),
            }).filter(([, value]) => !!value),
          ),
        );
      }}
    />
  );
}
