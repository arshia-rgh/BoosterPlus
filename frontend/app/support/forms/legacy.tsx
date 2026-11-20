import { useI18n } from "../../i18n/provider";
import { z } from "../../validation";
import { useResource } from "../../orders/resource";
import { SecretReveal } from "../../resale/secret";
import { Disclosure } from "../../ui/primitives/disclosure";
const schema = z.object({
  links: z.array(
    z.object({
      label: z.string(),
      path: z
        .string()
        .regex(
          /^\/(?:admin\/seller-offers|account-orders|(?:admin|booster)\/fulfillment)\/[a-zA-Z0-9-]+\/secret\/reveal$/,
        ),
    }),
  ),
});
export function LegacyChatAccess({ base }: { base: string }) {
  const { t } = useI18n("support");
  const resource = useResource(base + "/forms/legacy", schema);
  if (resource.error || !resource.data?.links.length) return null;
  return (
    <Disclosure
      className="chat-legacy-access"
      summary={t("support:copy.previouslySharedAccess", {
        defaultValue: "Previously shared access",
      })}
    >
      {resource.data.links.map((link) => (
        <section key={link.path}>
          <h3>{link.label}</h3>
          <SecretReveal path={link.path} />
        </section>
      ))}
    </Disclosure>
  );
}
