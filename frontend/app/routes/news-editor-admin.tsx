import { useI18n } from "../i18n/provider";
import { metadataTranslator } from "../brand/public-metadata";
import type { PublicMetaArgs } from "../brand/public-metadata";
import Identity from "../identity/identity";
import { ArticleEditor } from "../news/editor";
export function meta(args: PublicMetaArgs = {}) {
  return [
    {
      title: metadataTranslator(args)("pages.newsEditorAdmin", {
        defaultValue: "Article editor — PLAYORA",
      }),
    },
  ];
}
export default function Page() {
  const { t } = useI18n("metadata");
  return (
    <Identity
      title={t("newsEditorAdmin.articleEditor", {
        defaultValue: "Article editor",
      })}
      capability="admin"
      afterSlot
    >
      <ArticleEditor />
    </Identity>
  );
}
