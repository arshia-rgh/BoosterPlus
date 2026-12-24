import { useI18n } from "../i18n/provider";
import { metadataTranslator } from "../brand/public-metadata";
import type { PublicMetaArgs } from "../brand/public-metadata";
import Identity from "../identity/identity";
import {
  DiscountsLead,
  DiscountsList,
  NewDiscountLink,
} from "../discounts/admin-list";
export function meta(args: PublicMetaArgs = {}) {
  return [
    {
      title: metadataTranslator(args)("pages.discountsAdmin", {
        defaultValue: "Discounts — PLAYORA",
      }),
    },
  ];
}
export default function Page() {
  const { t } = useI18n("metadata");
  return (
    <Identity
      title={t("discountsAdmin.discounts", { defaultValue: "Discounts" })}
      capability="admin"
      action={<NewDiscountLink />}
      afterSlot
      lead={<DiscountsLead />}
    >
      <DiscountsList />
    </Identity>
  );
}
