import Identity from "../identity/identity";
import Finance, { FinanceLead } from "../payments/finance";
import {
  financeDocumentTitle,
  financeRedirect,
  financeTitle,
} from "../payments/finance-views";
import { useParams } from "../portal-router";
import { useI18n } from "../i18n/provider";
import {
  metadataTranslator,
  type PublicMetaArgs,
} from "../brand/public-metadata";

export function meta({
  params,
  ...args
}: Omit<PublicMetaArgs, "params"> & { params?: { view?: string } } = {}) {
  return [
    {
      title: `${financeDocumentTitle(params?.view, metadataTranslator(args))} — PLAYORA`,
    },
  ];
}
/**
 * Finance views are sub-routes (03 §3.1): `/admin/finance?view=x` from older
 * links or bookmarks answers with a redirect to `/admin/finance/x`, keeping
 * every other query parameter.
 */
export function loader({ request }: { request?: Request } = {}) {
  if (!request) return null;
  const url = new URL(request.url);
  const target = financeRedirect(url.pathname, url.search);
  if (target === null) return null;
  // eslint-disable-next-line @typescript-eslint/only-throw-error -- React Router consumes thrown Responses as redirects; this is its loader contract.
  throw new Response(null, { status: 302, headers: { Location: target } });
}
export default function Page() {
  const { t } = useI18n("metadata");
  const { view } = useParams();
  return (
    <Identity
      title={financeTitle(undefined, t)}
      documentTitle={financeDocumentTitle(view, t)}
      capability="admin"
      afterSlot
      lead={<FinanceLead />}
    >
      <Finance />
    </Identity>
  );
}
