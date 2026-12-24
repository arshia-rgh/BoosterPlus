import { useI18n } from "../i18n/provider";
import { metadataTranslator } from "../brand/public-metadata";
import type { PublicMetaArgs } from "../brand/public-metadata";
import Identity from "../identity/identity";
import Reports, { ReportsLead } from "../reports/pages";
export function meta(args: PublicMetaArgs = {}) {
  return [
    {
      title: metadataTranslator(args)("pages.reportsAdmin", {
        defaultValue: "Reports — PLAYORA",
      }),
    },
  ];
}
export default function Page() {
  const { t } = useI18n("metadata");
  return (
    <Identity
      title={t("reportsAdmin.reports", { defaultValue: "Reports" })}
      capability="admin"
      afterSlot
      lead={<ReportsLead />}
    >
      <Reports />
    </Identity>
  );
}
