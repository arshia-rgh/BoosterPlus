import { useI18n } from "../i18n/provider";
import { Anchor, Link } from "../portal-router";
import {
  contactEmail,
  contactLinks,
  type ContactLinks,
} from "./contact-config";
import { Icon } from "../ui/icon";
import "./public-info.css";
import "./contact.css";

/**
 * Contact (04 §11): "Message us" and "Other ways". Email and hours come from
 * the published home content when present; social destinations are only the
 * owner-confirmed ones. No channel is invented, and no sign-in is checked
 * here: private messages keep their own sign-in guard.
 */
export default function Contact({
  links = contactLinks,
  email,
  hours = "",
}: {
  links?: ContactLinks;
  email?: string | undefined;
  hours?: string | undefined;
}) {
  const { t } = useI18n("site");
  const address = email || contactEmail;
  const at = address.indexOf("@") + 1;
  const channels = [
    { id: "discord", name: "Discord", href: links.discord },
    { id: "whatsapp", name: "WhatsApp", href: links.whatsapp },
    { id: "instagram", name: "Instagram", href: links.instagram },
  ] as const;
  return (
    <main
      id="main"
      className="page public-info contact-page"
      data-register="ledger"
    >
      <Link className="contact-back" to="/">
        <Icon name="arrow-left" size="sm" directional />
        {t("contact.backToPLAYORA", { defaultValue: "Back to PLAYORA" })}
      </Link>
      <header className="info-header">
        <h1>
          {t("contact.contactPLAYORA", { defaultValue: "Contact PLAYORA" })}
        </h1>
        <p className="reading-lead">
          {t("contact.aQuestionBeforeYouStartHelpWith", {
            defaultValue:
              "A question before you start, help with an order, or trouble signing in.",
          })}
        </p>
        {hours && (
          <p className="contact-hours">
            {t("contact.supportHours", {
              defaultValue: "Support hours: {{hours}}",
              hours,
            })}
          </p>
        )}
      </header>

      <div className="contact-panels">
        <section className="contact-panel" aria-labelledby="contact-message">
          <h2 id="contact-message">
            {t("contact.messageUs", { defaultValue: "Message us" })}
          </h2>
          <p>
            {t("contact.orderQuestionsSharedProofAndRepliesFrom", {
              defaultValue:
                "Order questions, shared proof and replies from the team stay together in your private messages.",
            })}
          </p>
          <Link className="btn" data-variant="primary" to="/support">
            {t("contact.goToYourMessages", {
              defaultValue: "Go to your messages",
            })}
          </Link>
          <p className="contact-detail">
            {t("contact.ifYouReNotSignedInYouLlSign", {
              defaultValue:
                "If you’re not signed in, you’ll sign in first and come straight back.",
            })}
          </p>
        </section>

        <section className="contact-panel" aria-labelledby="contact-other">
          <h2 id="contact-other">
            {t("contact.otherWays", { defaultValue: "Other ways" })}
          </h2>
          <ul className="contact-channels">
            <li>
              <Anchor className="contact-channel" href={`mailto:${address}`}>
                <Icon name="envelope-simple" />
                <span className="contact-channel-copy">
                  <span className="contact-channel-name">
                    {t("contact.email", { defaultValue: "Email" })}
                  </span>{" "}
                  <span className="contact-email-address" dir="ltr">
                    {address.slice(0, at)}
                    <wbr />
                    {address.slice(at)}
                  </span>
                </span>
              </Anchor>
            </li>
            {channels.map(({ id, name, href }) => (
              <li key={id}>
                {href ? (
                  <Anchor
                    className="contact-channel"
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={t("contact.openChannel", {
                      defaultValue:
                        "Open PLAYORA on {{name}} (opens in a new tab)",
                      name,
                    })}
                  >
                    <Icon name="arrow-square-out" />
                    <span className="contact-channel-copy">
                      <span className="contact-channel-name">{name}</span>
                      <span>
                        {t("contact.opensInANewTab", {
                          defaultValue: "Opens in a new tab",
                        })}
                      </span>
                    </span>
                  </Anchor>
                ) : (
                  <div className="contact-channel" data-unavailable="true">
                    <Icon name="minus-circle" />
                    <span className="contact-channel-copy">
                      <span className="contact-channel-name">{name}</span>
                      <span>
                        {t("contact.linkNotAvailableYet", {
                          defaultValue: "Link not available yet",
                        })}
                      </span>
                    </span>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </section>
      </div>

      <aside className="contact-access" aria-labelledby="contact-access-title">
        <h2 id="contact-access-title">
          {t("contact.canTSignIn", { defaultValue: "Can’t sign in?" })}
        </h2>
        <p>
          {t("contact.emailUsWithAShortDescriptionOf", {
            defaultValue:
              "Email us with a short description of the problem, from your account email if you can. Never include passwords, authenticator codes or recovery codes.",
          })}
        </p>
        <Anchor className="contact-access-link" href={`mailto:${address}`}>
          {t("contact.emailForAccountAccess", {
            defaultValue: "Email for account access",
          })}
        </Anchor>
      </aside>
    </main>
  );
}
