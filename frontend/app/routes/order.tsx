import { useI18n } from "../i18n/provider";
import { metadataTranslator } from "../brand/public-metadata";
import type { PublicMetaArgs } from "../brand/public-metadata";
import Identity from "../identity/identity";
import OrderDetail from "../orders/detail";
import { routePath } from "../i18n/locale";
import { OrderBackLink } from "../orders/back-link";
import {
  orderSections,
  readSection,
  sectionLocation,
} from "../ui/record-section";
export function meta(args: PublicMetaArgs = {}) {
  return [
    {
      title: metadataTranslator(args)("pages.order", {
        defaultValue: "Order details — PLAYORA",
      }),
    },
  ];
}
/**
 * Customer order sections are paths (03 §3.1): `/orders/:id?section=x`
 * from older links or components answers with a redirect to
 * `/orders/:id/x`, keeping every other query parameter.
 */
export function loader({ request }: { request?: Request } = {}) {
  if (!request) return null;
  const url = new URL(request.url);
  // A client-side navigation reaches this loader through React Router's
  // single fetch, whose path ends in ".data" (`/orders/:id.data`). The
  // redirect must name the page, never that data path (build 10), and never
  // the `/ar` basename, which React Router adds again.
  url.pathname = routePath(url);
  // React Router's own single-fetch parameter never reaches the address
  // (round 8, F8).
  url.searchParams.delete("_routes");
  const section = readSection(url.pathname, url.search);
  const known = orderSections.some((name) => name === section);
  // An unknown section never shows Overview under a wrong address.
  if (section && !known) {
    const overview = sectionLocation(url.pathname, url.search, "overview");
    const query = new URLSearchParams(overview.search);
    query.delete("section");
    // eslint-disable-next-line @typescript-eslint/only-throw-error -- React Router consumes thrown Responses as redirects; this is its loader contract.
    throw new Response(null, {
      status: 302,
      headers: {
        Location: overview.pathname + (query.size ? `?${query}` : ""),
      },
    });
  }
  if (!section || !url.searchParams.has("section")) return null;
  const target = sectionLocation(url.pathname, url.search, section);
  // eslint-disable-next-line @typescript-eslint/only-throw-error -- React Router consumes thrown Responses as redirects; this is its loader contract.
  throw new Response(null, {
    status: 302,
    headers: { Location: target.pathname + target.search },
  });
}
export default function Page() {
  const { t } = useI18n("metadata");
  return (
    <Identity
      title={t("order.orderDetails", { defaultValue: "Order details" })}
      capability="account"
      before={<OrderBackLink />}
      afterSlot
    >
      <OrderDetail />
    </Identity>
  );
}
