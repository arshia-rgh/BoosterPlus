import { configuredPublicOrigin } from "../brand/origin.server";
import { unavailable } from "../brand/sitemap.server";
export function loader() {
  const origin = configuredPublicOrigin();
  if (!origin) return unavailable();
  // Private pages keep their noindex headers and authentication. Do not block
  // crawling those URLs here: crawlers need to see the noindex instruction.
  return new Response(
    `User-agent: *\nAllow: /\n\nSitemap: ${origin}/sitemap.xml\n`,
    {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-store",
      },
    },
  );
}
