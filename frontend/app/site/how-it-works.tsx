import { useI18n } from "../i18n/provider";
import { Link } from "../portal-router";
import type { Listing } from "../catalog/model";
import { BoardPicture } from "../catalog/board-picture";
import { GameCollage } from "../catalog/game-collage";
import { bandPicture, servicePicture } from "../catalog/page-pictures";
import { homeGames } from "../home/home-games";
import { BuyingSteps, FaqList, useFaqs } from "../home/how";
import type { HomeContent } from "./model";
import "../ui/primitives/surfaces.css";
import "./how-it-works.css";

/**
 * How PLAYORA works (card #563, the canvas HowItWorks board): the band with
 * every game, the home page's buying steps (#606), the four services and the
 * questions. A published service introduction shows on English pages; other
 * languages keep the translated line, as on the game hub.
 */
export default function HowItWorks({
  content,
  defaultContent = false,
  catalog = null,
}: {
  content: HomeContent;
  defaultContent?: boolean;
  catalog?: Listing | null;
}) {
  const { t, locale } = useI18n("site");
  const { t: game } = useI18n("catalog");
  const games = homeGames(catalog);
  const lead = games.find((item) => item.slug === "mobile-legends");
  const services = [
    {
      kind: "boost",
      title: game("hub.boost.title", { defaultValue: "Boosting" }),
      body: game("hub.boost.body", {
        defaultValue: "Fixed packages, or a custom climb to the rank you want.",
      }),
    },
    {
      kind: "shop",
      title: game("hub.shop.title", { defaultValue: "Shop" }),
      body: game("hub.shop.body", {
        defaultValue: "Top-ups, passes and bundles for your game account.",
      }),
    },
    {
      kind: "accounts",
      title: game("hub.accounts.title", { defaultValue: "Accounts" }),
      body: game("hub.accounts.body", {
        defaultValue:
          "Ready accounts, with what each one includes listed before you buy.",
      }),
    },
    {
      kind: "news",
      title: game("hub.news.title", { defaultValue: "News" }),
      body: game("hub.news.body", {
        defaultValue: "Patch notes, news and guides for the games we serve.",
      }),
    },
  ] as const;
  const faqs = [
    ...useFaqs(content, defaultContent, games),
    {
      question: t("howItWorks.refunds.question", {
        defaultValue: "How do refunds work?",
      }),
      answer: t("howItWorks.refunds.answer", {
        defaultValue:
          "Refunds and seller payments follow the terms accepted with the order. To ask about a refund, use Help on the order.",
      }),
    },
    {
      question: t("howItWorks.selling.question", {
        defaultValue: "How do I sell my account?",
      }),
      answer: t("howItWorks.selling.answer", {
        defaultValue:
          "Selling an account starts with a private review by the PLAYORA team. Submit the account privately with the details and media we ask for. Our team reviews it and sends an offer with the price, fees and payment timing. Accept the offer only when its terms work for you.",
      }),
    },
  ];
  return (
    <main id="main" className="how-page" data-register="world">
      <title>
        {t("howItWorks.howPLAYORAWorksPLAYORA", {
          defaultValue: "How it works — PLAYORA",
        })}
      </title>
      <section className="how-band">
        <div className="wrap how-band-wrap">
          <div className="how-band-copy">
            <h1 className="game-h1">
              {t("howItWorks.howPLAYORAWorks", {
                defaultValue: "How PLAYORA works",
              })}
            </h1>
            <p className="game-lead">
              {t("howItWorks.lead", {
                defaultValue:
                  "Choose what you want, add your details, review and pay from your wallet. Then follow every step in your order chat.",
              })}
            </p>
          </div>
          <GameCollage games={games} />
        </div>
      </section>
      <div className="wrap how-body">
        <h2 id="how-buying" className="game-h2">
          {t("howItWorks.howBuyingWorks", {
            defaultValue: "How buying works",
          })}
        </h2>
        <BuyingSteps />
        <ul className="how-services">
          {services.map(({ kind, title, body }) => {
            const written =
              locale === "en"
                ? content.introductions?.find((item) => item.kind === kind)
                : undefined;
            // The collage above already shows the hub's boosting picture.
            const picture =
              lead &&
              (kind === "boost"
                ? bandPicture(lead.slug, lead.art_approved)
                : servicePicture(lead.slug, lead.art_approved, kind));
            return (
              <li key={kind} className="ui-card">
                {picture && (
                  <span className="how-service-art" aria-hidden="true">
                    <BoardPicture
                      sources={picture}
                      sizes="172px"
                      width={96}
                      height={96}
                    />
                  </span>
                )}
                <div>
                  <h3 className="game-h3">{written?.title ?? title}</h3>
                  <p>{written?.description ?? body}</p>
                </div>
              </li>
            );
          })}
        </ul>
        <h2 className="game-h2">
          {t("howItWorks.questions", { defaultValue: "Questions" })}
        </h2>
        <FaqList faqs={faqs} firstOpen />
        <div className="how-actions">
          <Link className="btn" data-variant="primary" to="/games">
            {t("howItWorks.chooseYourGame", {
              defaultValue: "Choose your game",
            })}
          </Link>
          <Link className="btn" data-variant="secondary" to="/contact">
            {t("howItWorks.contactPLAYORA", {
              defaultValue: "Contact PLAYORA",
            })}
          </Link>
          <Link className="btn" data-variant="quiet" to="/terms">
            {t("howItWorks.termsAndPolicies", {
              defaultValue: "Terms and policies",
            })}
          </Link>
        </div>
      </div>
    </main>
  );
}
