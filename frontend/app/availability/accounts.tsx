import { Trans } from "react-i18next";
import { useI18n } from "../i18n/provider";
import { Confirmation } from "../ui/form-validation";
import { useState } from "react";
import { Link } from "../portal-router";
import { Form, Text, value } from "../identity/identity";
import { post } from "../identity/api";
import { listingSchema as gamesSchema } from "../catalog/model";
import { useResource } from "../orders/resource";
import { consentVersion, subscriptionSchema } from "./model";

export default function AccountAlerts({
  slug = "",
  listingID = "",
}: {
  slug?: string;
  listingID?: string;
}) {
  const { t, i18n } = useI18n("availability");
  // R-071: the public game list is `GET /api/v1/catalog/games`.
  const games = useResource("/catalog/games", gamesSchema),
    [saved, setSaved] = useState(false);
  return (
    <section className="catalog-section">
      <h2>
        {t("accounts.accountAvailabilityAlerts", {
          defaultValue: "Account availability alerts",
        })}
      </h2>
      <p>
        {t("accounts.getAnEmailWhenAMatchingAccount", {
          defaultValue:
            "Get an email when a matching account is listed. Alerts don’t reserve accounts or prices.",
        })}
      </p>
      {saved ? (
        <p role="status">
          <Trans
            i18n={i18n}
            t={t}
            i18nKey="availability:accounts.saved"
            defaults="Account alert saved. <manage>Manage your alerts</manage>"
            components={{ manage: <Link to="/availability" /> }}
          />
        </p>
      ) : (
        <Form
          title={t("accounts.followAccountAvailability", {
            defaultValue: "Follow account availability",
          })}
          label={t("accounts.saveAccountAlert", {
            defaultValue: "Save account alert",
          })}
          submit={async (data) => {
            const amount = value(data, "amount");
            const [units, fraction = "", ...extra] = amount.split(".");
            if (
              amount &&
              (extra.length > 0 ||
                !/^\d{1,10}$/.test(units ?? "") ||
                (fraction !== "" && !/^\d{1,2}$/.test(fraction)))
            )
              throw new Error(
                t("availability:copy.useAPriceWithUpToTwoDecimalPlaces", {
                  defaultValue: "Use a price with up to two decimal places.",
                }),
              );
            const minor = amount
              ? Number(units) * 100 + Number(fraction.padEnd(2, "0"))
              : 0;
            await post(
              "/availability",
              {
                slug: slug || value(data, "game"),
                package: "",
                variant: "",
                account: {
                  listing_id: listingID,
                  region: value(data, "region"),
                  rank: value(data, "rank"),
                  currency: value(data, "currency").toUpperCase(),
                  max_amount_minor: minor,
                },
                accept: data.get("consent") === "on",
                consent_version: consentVersion,
              },
              subscriptionSchema,
            );
            setSaved(true);
          }}
        >
          {!slug && (
            <label>
              {t("availability:accounts.game", { defaultValue: "Game" })}
              <select name="game" required defaultValue="">
                <option value="" disabled>
                  {t("accounts.selectAGame", { defaultValue: "Select a game" })}
                </option>
                {games.data?.games
                  .filter((g) => g.published && !g.archived)
                  .map((g) => (
                    <option key={g.id} value={g.slug}>
                      {g.name}
                    </option>
                  ))}
              </select>
            </label>
          )}
          {!listingID && (
            <div className="form-grid">
              <Text
                name="region"
                label={t("accounts.regionOptional", {
                  defaultValue: "Region (optional)",
                })}
                required={false}
                maxLength={80}
              />
              <Text
                name="rank"
                label={t("accounts.rankOptional", {
                  defaultValue: "Rank (optional)",
                })}
                required={false}
                maxLength={80}
              />
              <Text
                name="currency"
                label={t("accounts.currencyOptional", {
                  defaultValue: "Currency (optional)",
                })}
                help={t("accounts.eGUSD", { defaultValue: "e.g. USD" })}
                required={false}
                maxLength={3}
              />
              <Text
                name="amount"
                label={t("accounts.maxPriceOptional", {
                  defaultValue: "Max price (optional)",
                })}
                help={t("accounts.needsACurrency", {
                  defaultValue: "Needs a currency.",
                })}
                required={false}
                maxLength={13}
              />
            </div>
          )}
          <Confirmation name="consent">
            {t("accounts.emailMeAboutMatchingAccountAvailabilityI", {
              defaultValue:
                "Email me about matching account availability. I can unsubscribe at any time.",
            })}
          </Confirmation>
        </Form>
      )}
    </section>
  );
}
