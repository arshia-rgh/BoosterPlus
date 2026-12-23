import { useI18n } from "../i18n/provider";
import { Anchor, Link } from "../portal-router";
import {
  contactEmail,
  contactLinks,
  type ContactLinks,
} from "./contact-config";
import { Icon } from "../ui/icon";
import discord from "../brand/social/discord.svg";
import whatsapp from "../brand/social/whatsapp.svg";
import instagram from "../brand/social/instagram.svg";
import "../ui/primitives/surfaces.css";
import "./contact.css";

/**
 * Contact (the canvas Contact board): "Message us", "Other ways" and account
 * access. Email and hours come from the published home content when present;
 * social destinations are only the owner-confirmed ones. No channel is
 * invented, and no sign-in is checked here: private messages keep their own
 * sign-in guard.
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
  const { t: ui } = useI18n("ui");
  const address = email || contactEmail;
  const at = address.indexOf("@") + 1;
  // Published hours that say otherwise replace the round-the-clock line.
  const limited = hours !== "" && !/24\s*\/\s*7/.test(hours);
  const channels = [
    {
      id: "discord",
      name: "Discord",
      icon: discord,
      href: links.discord,
      note: t("contact.chatWithSupport", { defaultValue: "Chat with support" }),
    },
    {
      id: "whatsapp",
      name: "WhatsApp",
      icon: whatsapp,
      href: links.whatsapp,
      note: t("contact.messageUs", { defaultValue: "Message us" }),
    },
    {
      id: "instagram",
      name: "Instagram",
      icon: instagram,
      href: links.instagram,
      note: (
        <bdi dir="ltr">
          @
          {links.instagram &&
            new URL(links.instagram).pathname.replaceAll("/", "")}
        </bdi>
      ),
    },
  ] as const;
  return (
    <main id="main" className="contact-page">
      <Link className="ui-link contact-back" to="/">
        <Icon name="arrow-left" size="sm" directional />
        {t("contact.backToPLAYORA", { defaultValue: "Back to PLAYORA" })}
      </Link>
      <h1>
        {t("contact.contactPLAYORA", { defaultValue: "Contact PLAYORA" })}
      </h1>
      <p className="contact-lead">
        {limited
          ? t("contact.supportHours", {
              defaultValue: "Support hours: {{hours}}",
              hours,
            })
          : ui("navigation.footerSupport", {
              defaultValue: "Support answers 24/7.",
            })}
      </p>
      <div className="contact-panels">
        <section className="ui-card" aria-labelledby="contact-message">
          <Icon name="chats-circle" className="contact-icon" />
          <h2 id="contact-message">
            {t("contact.messageUs", { defaultValue: "Message us" })}
          </h2>
          <p className="contact-copy">
            {t("contact.fastestWay", {
              defaultValue:
                "The fastest way. Your messages stay with your account and orders.",
            })}
          </p>
          <Link className="btn" data-variant="primary" to="/support">
            {t("contact.goToYourMessages", {
              defaultValue: "Go to your messages",
            })}
          </Link>
        </section>
        <section className="ui-card" aria-labelledby="contact-other">
          <Icon name="globe-simple" className="contact-icon" />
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
                  <span className="contact-channel-note">
                    <bdi dir="ltr">
                      {address.slice(0, at)}
                      <wbr />
                      {address.slice(at)}
                    </bdi>
                  </span>
                </span>
              </Anchor>
            </li>
            {channels.map(({ id, name, icon, href, note }) => {
              const words = (
                <>
                  <img src={icon} alt="" width="24" height="24" />
                  <span className="contact-channel-copy">
                    <span className="contact-channel-name">{name}</span>
                    <span className="contact-channel-note">
                      {href
                        ? note
                        : t("contact.linkNotAvailableYet", {
                            defaultValue: "Link not available yet",
                          })}
                    </span>
                  </span>
                </>
              );
              return (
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
                      {words}
                      <Icon name="arrow-square-out" size="sm" directional />
                    </Anchor>
                  ) : (
                    <div className="contact-channel" data-unavailable="true">
                      {words}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      </div>
      <section className="ui-card" aria-labelledby="contact-access-title">
        <h2 id="contact-access-title">
          {t("contact.canTSignIn", { defaultValue: "Can’t sign in?" })}
        </h2>
        <p className="contact-copy">
          {t("contact.accountAccessHelp", {
            defaultValue:
              "Email us from the address on your account and we will help you get back in. Never include passwords, authenticator codes or recovery codes.",
          })}
        </p>
        <Anchor
          className="btn contact-access-link"
          data-variant="secondary"
          href={`mailto:${address}`}
        >
          {t("contact.emailForAccountAccess", {
            defaultValue: "Email for account access",
          })}
        </Anchor>
      </section>
    </main>
  );
}
