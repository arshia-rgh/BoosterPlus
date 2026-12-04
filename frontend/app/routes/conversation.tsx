import { useI18n } from "../i18n/provider";
import { metadataTranslator } from "../brand/public-metadata";
import type { PublicMetaArgs } from "../brand/public-metadata";
import Identity from "../identity/identity";
import Thread from "../support/thread";
export function meta(args: PublicMetaArgs = {}) {
  return [
    {
      title: metadataTranslator(args)("pages.conversation", {
        defaultValue: "Conversation — PLAYORA",
      }),
    },
  ];
}
export default function Page() {
  const { t } = useI18n("metadata");
  return (
    <Identity
      record
      title={t("conversation.conversation", { defaultValue: "Conversation" })}
      capability="account"
    >
      <Thread />
    </Identity>
  );
}
