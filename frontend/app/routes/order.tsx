import Identity from "../identity/identity";
import OrderDetail from "../orders/detail";
import {
  orderSections,
  readSection,
  sectionLocation,
} from "../ui/record-section";
export function meta() {
  return [{ title: "Order details — PLAYORA" }];
}
/**
 * Customer order sections are paths (03 §3.1): `/orders/:id?section=x`
 * from older links or components answers with a redirect to
 * `/orders/:id/x`, keeping every other query parameter.
 */
export function loader({ request }: { request?: Request } = {}) {
  if (!request) return null;
  const url = new URL(request.url);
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
  return (
    <Identity title="Order details" capability="account">
      <OrderDetail />
    </Identity>
  );
}
