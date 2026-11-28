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
  // R-071: the public game list is `GET /api/v1/catalog/games`.
  const games = useResource("/catalog/games", gamesSchema),
    [saved, setSaved] = useState(false);
  return (
    <section className="catalog-section">
      <h2>Account availability alerts</h2>
      <p>
        Get an email when a matching account is listed. Alerts don’t reserve
        accounts or prices.
      </p>
      {saved ? (
        <p role="status">
          Account alert saved.{" "}
          <Link to="/availability">Manage your alerts</Link>
        </p>
      ) : (
        <Form
          title="Follow account availability"
          label="Save account alert"
          submit={async (data) => {
            const amount = value(data, "amount");
            const [units, fraction = "", ...extra] = amount.split(".");
            if (
              amount &&
              (extra.length > 0 ||
                !/^\d{1,10}$/.test(units ?? "") ||
                (fraction !== "" && !/^\d{1,2}$/.test(fraction)))
            )
              throw new Error("Use a price with up to two decimal places.");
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
              Game
              <select name="game" required defaultValue="">
                <option value="" disabled>
                  Select a game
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
                label="Region (optional)"
                required={false}
                maxLength={80}
              />
              <Text
                name="rank"
                label="Rank (optional)"
                required={false}
                maxLength={80}
              />
              <Text
                name="currency"
                label="Currency (optional)"
                help="e.g. USD"
                required={false}
                maxLength={3}
              />
              <Text
                name="amount"
                label="Max price (optional)"
                help="Needs a currency."
                required={false}
                maxLength={13}
              />
            </div>
          )}
          <Confirmation name="consent">
            Email me about matching account availability. I can unsubscribe at
            any time.
          </Confirmation>
        </Form>
      )}
    </section>
  );
}
