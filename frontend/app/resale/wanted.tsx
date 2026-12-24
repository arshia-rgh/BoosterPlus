import { useI18n } from "../i18n/provider";
import { MarketHelpCard } from "../availability/account-alert-card";
import { Link } from "../portal-router";
import { useResource } from "../orders/resource";
import { z } from "../validation";

// Staff-authored plain text. React renders it as text; markup is never parsed.
export const wantedPublicSchema = z.object({
  items: z
    .array(
      z.object({
        id: z.string().max(36),
        title: z.string().min(1).max(80),
        description: z.string().max(300),
      }),
    )
    .max(6),
});
export type WantedPublic = z.infer<typeof wantedPublicSchema>;

/** Buyers ask staff for an account; staff may later publish it as wanted. */
export function AccountRequest({ slug }: { slug: string }) {
  const { t } = useI18n("resale");
  return (
    <MarketHelpCard
      icon="magnifying-glass"
      title={t("wanted.lookingForASpecificAccount", {
        defaultValue: "Looking for a specific account?",
      })}
      text={t("wanted.messageOurTeamWithWhatYouWant", {
        defaultValue: "Message our team with what you want to buy.",
      })}
    >
      <Link
        className="button secondary"
        to={
          // A request names its game; without one the contact page asks.
          slug
            ? `/support?account_request=${encodeURIComponent(slug)}`
            : "/contact"
        }
      >
        {t("wanted.requestAnAccount", { defaultValue: "Request an account" })}
      </Link>
    </MarketHelpCard>
  );
}

export function WantedAccounts({ slug }: { slug: string }) {
  const { t } = useI18n("resale");
  const { data, error } = useResource(
    `/games/${encodeURIComponent(slug)}/wanted-accounts`,
    wantedPublicSchema,
  );
  // A promotion: an empty or failed read shows nothing.
  if (error || !data?.items.length) return null;
  return (
    <section
      id="wanted-accounts"
      className="market-section"
      aria-labelledby="wanted-accounts-title"
    >
      <div className="market-section-head">
        <div>
          <h2 id="wanted-accounts-title" className="game-h2">
            {t("wanted.wantedAccounts2", { defaultValue: "Wanted accounts" })}
          </h2>
          <p>
            {t("wanted.ownAMatchingAccountStartASale", {
              defaultValue:
                "Own a matching account? Start a sale and we’ll review it.",
            })}
          </p>
        </div>
        <Link
          className="button secondary"
          to={`/sell/new?slug=${encodeURIComponent(slug)}`}
        >
          {t("wanted.sellYourAccount", { defaultValue: "Sell your account" })}
        </Link>
      </div>
      <ul className="market-wanted">
        {data.items.map((item) => (
          <li key={item.id}>
            <h3 dir="auto">{item.title}</h3>
            {item.description && <p dir="auto">{item.description}</p>}
          </li>
        ))}
      </ul>
    </section>
  );
}
