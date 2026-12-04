import { useI18n } from "../i18n/provider";
import { Anchor } from "../portal-router";
import type { HomeContent } from "./model";
import { BuyingSteps } from "./buying-steps";
import "./public-info.css";

// Working text (DESIGN §15.2 item 9). 04 §11 asks for this copy to come from
// the CMS; the published home content has no fields for it yet, so the
// current wording stays here as the initial content.
const sections = [
  {
    id: "paying",
    title: "Paying",
    lead: "You pay from your PLAYORA wallet in USD.",
    points: [
      "Top up your wallet with crypto through NOWPayments.",
      "Once a top-up is confirmed, pay for orders from your available balance.",
      "Track every payment in your wallet and request a withdrawal there.",
    ],
  },
  {
    id: "safety",
    title: "Safety",
    lead: "Private details stay protected from order to delivery.",
    points: [
      "Game sign-in details go only through protected forms in your order chat.",
      "Sensitive actions ask you to confirm it’s you with a code.",
    ],
  },
  {
    id: "refunds",
    title: "Refunds",
    lead: "Refunds and seller payments follow the terms accepted with the order.",
    points: ["To ask about a refund, use Help on the order."],
  },
  {
    id: "selling",
    title: "Selling",
    lead: "Selling an account starts with a private review by the PLAYORA team.",
    points: [
      "Submit the account privately with the details and media we ask for.",
      "Our team reviews it and sends an offer with the price, fees and payment timing.",
      "Accept the offer only when its terms work for you.",
    ],
  },
] as const;

export default function HowItWorks({ content }: { content: HomeContent }) {
  const { t } = useI18n("site");
  return (
    <main id="main" className="page public-info" data-register="ledger">
      <title>
        {t("howItWorks.howPLAYORAWorksPLAYORA", {
          defaultValue: "How it works — PLAYORA",
        })}
      </title>
      <header className="info-header">
        <h1>
          {t("howItWorks.howPLAYORAWorks", {
            defaultValue: "How PLAYORA works",
          })}
        </h1>
        <p className="reading-lead">
          {t("howItWorks.chooseYourGameReviewTheDetailsAnd", {
            defaultValue:
              "Each service shows its terms before you commit. Here’s what happens when you buy, pay or sell.",
          })}
        </p>
      </header>
      {/* R-074: the same four-step track as home, then two-column rows
          with 1 px rules; single sentences are paragraphs, not bullets. */}
      <section className="info-buying" aria-labelledby="info-buying">
        <h2 id="info-buying">
          {t("howItWorks.howBuyingWorks", {
            defaultValue: "How buying works",
          })}
        </h2>
        <BuyingSteps />
      </section>
      <div className="info-rows">
        {sections.map((section) => (
          <section
            key={section.id}
            className="info-row"
            aria-labelledby={`info-${section.id}`}
          >
            <h2 id={`info-${section.id}`}>
              {t(`howItWorks.sections.${section.id}.title`, {
                defaultValue: section.title,
              })}
            </h2>
            <div className="info-row-body">
              <p className="info-row-lead">
                {t(`howItWorks.sections.${section.id}.lead`, {
                  defaultValue: section.lead,
                })}
              </p>
              {section.points.map((point, index) => (
                <p key={point}>
                  {t(
                    `howItWorks.sections.${section.id}.point${String(index + 1)}`,
                    { defaultValue: point },
                  )}
                </p>
              ))}
            </div>
          </section>
        ))}
      </div>
      <section className="info-section" aria-labelledby="info-contact">
        <h2 id="info-contact">
          {t("howItWorks.questions", { defaultValue: "Questions" })}
        </h2>
        <p>
          {t("howItWorks.privateQuestions", {
            defaultValue:
              "Use your account’s messages for private order questions.",
          })}
          {content.support_hours && (
            <>
              {" "}
              {t("contact.supportHours", {
                defaultValue: "Support hours: {{hours}}",
                hours: content.support_hours,
              })}
            </>
          )}
        </p>
        {content.contact_email && (
          <p>
            {t("howItWorks.emailLabel", { defaultValue: "Email:" })}{" "}
            <Anchor dir="ltr" href={`mailto:${content.contact_email}`}>
              {content.contact_email}
            </Anchor>
          </p>
        )}
        <div className="info-actions">
          <Anchor className="btn" data-variant="primary" href="/games">
            {t("howItWorks.chooseYourGame", {
              defaultValue: "Choose your game",
            })}
          </Anchor>
          <Anchor href="/contact">
            {t("howItWorks.contactPLAYORA", {
              defaultValue: "Contact PLAYORA",
            })}
          </Anchor>
          <Anchor href="/terms">
            {t("howItWorks.termsAndPolicies", {
              defaultValue: "Terms and policies",
            })}
          </Anchor>
        </div>
      </section>
    </main>
  );
}
