import { Icon } from "../ui/icon";
import { useI18n } from "../i18n/provider";
import { metadataTranslator } from "../brand/public-metadata";
import type { PublicMetaArgs } from "../brand/public-metadata";
import Identity from "../identity/identity";
import { Link } from "../portal-router";
import { NewSubmission } from "../submissions/pages";
export function meta(args: PublicMetaArgs = {}) {
  return [
    {
      title: metadataTranslator(args)("pages.submissionNew", {
        defaultValue: "Submit an account — PLAYORA",
      }),
    },
  ];
}
export default function Page() {
  const { t } = useI18n("metadata");
  return (
    <Identity
      title={t("submissionNew.submitAnAccount", {
        defaultValue: "Submit an account",
      })}
      capability="account"
      // Round 8 (F4, uxpro N-7): the back link sits above the h1.
      before={
        <Link className="context-back" to="/sell">
          <Icon name="arrow-left" directional />{" "}
          {t("submissionNew.backToSelling", { defaultValue: "Selling" })}
        </Link>
      }
    >
      <NewSubmission />
    </Identity>
  );
}
