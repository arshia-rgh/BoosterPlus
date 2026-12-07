import Identity from "../identity/identity";
import AdminOrderWorkspace from "../orders/admin-workspace";
import { useParams } from "../portal-router";
import { useI18n } from "../i18n/provider";
import type { Translator } from "../i18n/runtime";
import {
  metadataTranslator,
  type PublicMetaArgs,
} from "../brand/public-metadata";

/** The record's h1 names it by ID ("Order 4f2a…", 04 §14.2). */
function orderTitle(id: string | undefined, t: Translator) {
  return id
    ? t("orderAdmin.namedOrder", {
        id: id.slice(0, 8),
        defaultValue: "Order {{id}}",
      })
    : t("orderAdmin.order", { defaultValue: "Order" });
}
export function meta({
  params,
  ...args
}: Omit<PublicMetaArgs, "params"> & { params?: { id?: string } } = {}) {
  return [
    { title: `${orderTitle(params?.id, metadataTranslator(args))} — PLAYORA` },
  ];
}
export default function Page() {
  const { t } = useI18n("metadata");
  const { id } = useParams();
  return (
    <Identity record title={orderTitle(id, t)} capability="admin">
      <AdminOrderWorkspace />
    </Identity>
  );
}
