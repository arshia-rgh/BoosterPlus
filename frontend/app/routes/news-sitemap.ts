import { configuredPublicOrigin } from "../brand/origin.server";
import { readNews } from "../news/loaders.server";
import { z } from "../validation";
import { articlePath } from "../news/model";
import { localizedUrlSet } from "../brand/sitemap.server";
import { normalizeLocale } from "../i18n/locale";
const schema = z.object({
  items: z
    .array(
      z.object({
        slug: z.string().regex(/^[a-z][a-z0-9-]{0,99}$/),
        updated_at: z.string(),
      }),
    )
    .max(50000),
});
export async function loader({
  params,
  request,
}: {
  params: Record<string, string | undefined>;
  request?: Request;
}) {
  const origin = configuredPublicOrigin(),
    slug = params.slug;
  if (!origin)
    return new Response("Public site origin is not configured", {
      status: 503,
      headers: { "Cache-Control": "no-store" },
    });
  if (!slug || !/^[a-z][a-z0-9-]{0,79}$/.test(slug))
    return new Response("Not found", { status: 404 });
  const page = await readNews(
    `games/${encodeURIComponent(slug)}/news-sitemap`,
    schema,
  );
  // Each locale has its own sitemap so the 50,000-URL bound stays unchanged.
  // Sitemap content is public and must never depend on a visitor's cookie.
  const locale =
    normalizeLocale(
      request ? new URL(request.url).searchParams.get("lang") : null,
    ) ?? "en";
  return localizedUrlSet(
    origin,
    locale,
    page.items.map((item) => ({
      path: articlePath(slug, item.slug),
      updatedAt: item.updated_at,
    })),
  );
}
