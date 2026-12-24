import { useI18n } from "../i18n/provider";
import { metadataTranslator } from "../brand/public-metadata";
import type { PublicMetaArgs } from "../brand/public-metadata";
import Identity from "../identity/identity";
import AdminInbox, { InboxLead } from "../support/admin-inbox";
export function meta(args: PublicMetaArgs = {}) {
  return [
    {
      title: metadataTranslator(args)("pages.supportAdmin", {
        defaultValue: "Messages — PLAYORA",
      }),
    },
  ];
}
export default function Page() {
  const { t } = useI18n("metadata");
  return (
    <Identity
      afterSlot
      lead={<InboxLead />}
      title={t("supportAdmin.messages", { defaultValue: "Messages" })}
      capability="admin"
    >
      <AdminInbox />
    </Identity>
  );
}
