import { useI18n } from "../i18n/provider";
import { metadataTranslator } from "../brand/public-metadata";
import type { PublicMetaArgs } from "../brand/public-metadata";
import Identity from "../identity/identity";
import BackgroundJobs from "../operations/jobs";
export function meta(args: PublicMetaArgs = {}) {
  return [
    {
      title: metadataTranslator(args)("pages.jobsAdmin", {
        defaultValue: "Jobs — PLAYORA",
      }),
    },
  ];
}
export default function Page() {
  const { t } = useI18n("metadata");
  return (
    <Identity
      title={t("jobsAdmin.jobs", { defaultValue: "Jobs" })}
      capability="admin"
    >
      <BackgroundJobs />
    </Identity>
  );
}
