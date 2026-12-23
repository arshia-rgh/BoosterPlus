import { useState } from "react";
import { useI18n } from "../i18n/provider";
import type { HomeContent } from "../site/model";
import { isOpen, type Game } from "../catalog/game-state";
import { Icon } from "../ui/icon";
import "./how.css";

/*
 * Two parts the home page and How it works both draw, so their words and
 * layout cannot differ (R-074, #606): the buying steps and the questions.
 */

export function BuyingSteps() {
  const { t } = useI18n("home");
  const steps = [
    [
      t("buying.choose", { defaultValue: "Choose" }),
      t("buying.chooseBody", {
        defaultValue: "A climb, a pack or an account.",
      }),
    ],
    [
      t("buying.details", { defaultValue: "Details" }),
      t("buying.detailsBody", {
        defaultValue: "Your server, preferences and game ID.",
      }),
    ],
    [
      t("buying.review", { defaultValue: "Review" }),
      t("buying.reviewBody", {
        defaultValue: "Check the order and accept its terms.",
      }),
    ],
    [
      t("buying.pay", { defaultValue: "Pay" }),
      t("buying.payBody", {
        defaultValue: "Pay from your wallet. Top up if you need to.",
      }),
    ],
  ];
  return (
    <ol className="home-steps">
      {steps.map(([title, body], index) => (
        <li className="ui-card" key={title}>
          <span className="home-step" aria-hidden="true">
            {index + 1}
          </span>
          <h3>{title}</h3>
          <p>{body}</p>
        </li>
      ))}
    </ol>
  );
}

export type Faq = {
  question: string;
  answer: string;
  /** The language staff wrote it in; ours is in the page's. */
  lang?: string | undefined;
};

/** The default questions (the canvas's four); published ones replace them. */
const defaultFaqKeys = ["pay", "signIn", "booster", "games"] as const;

/** The published questions, or ours in the visitor's language. */
export function useFaqs(
  content: Pick<HomeContent, "faqs">,
  defaultContent: boolean,
  games: readonly Game[],
): Faq[] {
  const { t, locale } = useI18n("home");
  // Published home content is authored in English; the defaults are translated.
  const authored = defaultContent ? undefined : "en";
  const list = new Intl.ListFormat(locale, { type: "conjunction" });
  const openNames = games.filter(isOpen).map((game) => game.name);
  return content.faqs.slice(0, 8).map((faq, index) => {
    const key = defaultContent ? defaultFaqKeys.at(index) : undefined;
    if (!key) return { ...faq, lang: authored };
    return {
      question: t(`faq.${key}.question`, { defaultValue: faq.question }),
      // "Which games are open?" is answered from the games' real states.
      answer:
        key === "games"
          ? openNames.length
            ? t("faq.games.answerOpen", {
                defaultValue:
                  "{{games}} is open now. Every other game shows Not open yet or Paused.",
                defaultValue_other:
                  "{{games}} are open now. Every other game shows Not open yet or Paused.",
                count: openNames.length,
                games: list.format(openNames),
              })
            : t("faq.games.answerNone", {
                defaultValue:
                  "No game is open yet. Each game shows Not open yet or Paused.",
              })
          : t(`faq.${key}.answer`, { defaultValue: faq.answer }),
    };
  });
}

export function FaqList({
  faqs,
  firstOpen = false,
}: {
  faqs: readonly Faq[];
  firstOpen?: boolean;
}) {
  const [open, setOpen] = useState<number | null>(firstOpen ? 0 : null);
  return (
    <div className="home-faq">
      {faqs.map((faq, index) => {
        const expanded = open === index;
        const id = `home-faq-${String(index)}`;
        return (
          <div className="home-faq-item" key={id}>
            <h3>
              <button
                type="button"
                id={`${id}-trigger`}
                className="home-faq-trigger"
                aria-expanded={expanded}
                aria-controls={id}
                onClick={() => {
                  setOpen(expanded ? null : index);
                }}
              >
                <bdi dir="auto" lang={faq.lang}>
                  {faq.question}
                </bdi>
                <span className="home-faq-mark" aria-hidden="true">
                  <Icon name={expanded ? "minus" : "plus"} />
                </span>
              </button>
            </h3>
            <div
              id={id}
              role="region"
              aria-labelledby={`${id}-trigger`}
              hidden={!expanded}
            >
              <p dir="auto" lang={faq.lang}>
                {faq.answer}
              </p>
            </div>
          </div>
        );
      })}
    </div>
  );
}
