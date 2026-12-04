import { useI18n } from "../i18n/provider";
import { useRef, type RefObject } from "react";
import { Link } from "../portal-router";
import { useResource } from "../orders/resource";
import { z } from "../validation";
import { motionReduced } from "../ui/reduced-motion";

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

// Non-essential promotion: empty and failed reads render no list. "settled"
// keeps the request block from flashing the wrong variant while loading.
export function useWantedAccounts(slug: string) {
  const resource = useResource(
    `/games/${encodeURIComponent(slug)}/wanted-accounts`,
    wantedPublicSchema,
  );
  return {
    settled: !!resource.error || !!resource.data,
    items: !resource.error && resource.data ? resource.data.items : [],
  };
}

function requestPath(slug: string) {
  return `/support?account_request=${encodeURIComponent(slug)}`;
}

// Buyers ask staff for an account; staff may later publish it as wanted.
export function AccountRequest({ slug }: { slug: string }) {
  const { t } = useI18n("resale");
  return (
    <section
      className="account-request"
      aria-labelledby="account-request-title"
    >
      <h2 id="account-request-title">
        {t("wanted.lookingForASpecificAccount", {
          defaultValue: "Looking for a specific account?",
        })}
      </h2>
      <p>
        {t("wanted.messageOurTeamWithWhatYouWant", {
          defaultValue: "Message our team with what you want to buy.",
        })}
      </p>
      <Link className="button secondary" to={requestPath(slug)}>
        {t("wanted.requestAnAccount", { defaultValue: "Request an account" })}
      </Link>
    </section>
  );
}

export function useWantedSection() {
  return useRef<HTMLElement>(null);
}

export function WantedTeaser({
  section,
}: {
  section: RefObject<HTMLElement | null>;
}) {
  const { t } = useI18n("resale");
  return (
    <a
      href="#wanted-accounts"
      onClick={(event) => {
        const target = section.current;
        if (!target) return;
        event.preventDefault();
        // Round 9 (G8): the device or the "Reduce motion" setting.
        const reduced = motionReduced();
        target.scrollIntoView({
          block: "start",
          behavior: reduced ? "auto" : "smooth",
        });
        target.focus({ preventScroll: true });
      }}
    >
      {t("wanted.wantedAccounts", { defaultValue: "Wanted accounts ↓" })}
    </a>
  );
}

export function WantedAccounts({
  slug,
  items,
  section,
}: {
  slug: string;
  items: WantedPublic["items"];
  section: RefObject<HTMLElement | null>;
}) {
  const { t } = useI18n("resale");
  if (!items.length) return null;
  return (
    <section
      ref={section}
      id="wanted-accounts"
      className="wanted-accounts"
      aria-labelledby="wanted-accounts-title"
      tabIndex={-1}
    >
      <p className="eyebrow">
        {t("wanted.sellToPLAYORA", { defaultValue: "Sell to PLAYORA" })}
      </p>
      <h2 id="wanted-accounts-title">
        {t("wanted.wantedAccounts2", { defaultValue: "Wanted accounts" })}
      </h2>
      <p className="wanted-intro">
        {t("wanted.ownAMatchingAccountStartASale", {
          defaultValue:
            "Own a matching account? Start a sale and we'll review it.",
        })}
      </p>
      <ul className="wanted-list">
        {items.map((item) => (
          <li key={item.id}>
            <article aria-labelledby={`wanted-${item.id}`}>
              <h3 id={`wanted-${item.id}`}>{item.title}</h3>
              {item.description && <p>{item.description}</p>}
            </article>
          </li>
        ))}
      </ul>
      <div className="wanted-actions">
        <Link
          className="button"
          to={`/sell/new?slug=${encodeURIComponent(slug)}`}
        >
          {t("wanted.sellYourAccount", { defaultValue: "Sell your account" })}
        </Link>
      </div>
      <div className="account-request-row">
        <p>
          {t("wanted.lookingForADifferentAccountMessageOur", {
            defaultValue:
              "Looking for a different account? Message our team with what you want to buy.",
          })}
        </p>
        <Link className="button secondary" to={requestPath(slug)}>
          {t("wanted.requestAnAccount", { defaultValue: "Request an account" })}
        </Link>
      </div>
    </section>
  );
}
