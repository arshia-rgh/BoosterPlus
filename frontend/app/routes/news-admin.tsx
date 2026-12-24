import { useI18n } from "../i18n/provider";
import { metadataTranslator } from "../brand/public-metadata";
import type { PublicMetaArgs } from "../brand/public-metadata";
import Identity from "../identity/identity";
import { Articles, ArticlesLead, NewArticleLink } from "../news/list";
export function meta(args: PublicMetaArgs = {}) {
  return [
    {
      title: metadataTranslator(args)("pages.newsAdmin", {
        defaultValue: "News — PLAYORA",
      }),
    },
  ];
}
export default function Page() {
  const { t } = useI18n("metadata");
  return (
    <Identity
      title={t("newsAdmin.news", { defaultValue: "News" })}
      capability="admin"
      action={<NewArticleLink />}
      afterSlot
      lead={<ArticlesLead />}
    >
      <Articles />
    </Identity>
  );
}
