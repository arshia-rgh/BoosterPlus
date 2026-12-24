import { loadDiscoverySeed } from "../catalog/discovery-loader.server";
import { publicAPIHeaders } from "../portal/routing.server";
import { redirect } from "../portal-router";
import { z } from "../validation";
import { articlePath, publicPageSchema, publicSchema } from "./model";
import { configuredPublicOrigin } from "../brand/origin.server";
export async function readNews<T>(
  request: Request | undefined,
  path: string,
  schema: z.ZodType<T>,
): Promise<T> {
  try {
    const response = await fetch(
      new URL(
        `/api/v1/${path}`,
        process.env.API_ORIGIN ?? "http://127.0.0.1:8080",
      ),
      {
        cache: "no-store",
        headers: publicAPIHeaders(request),
        signal: AbortSignal.timeout(8000),
        redirect: "error",
      },
    );
    if (!response.ok)
      return failure([404, 403, 422].includes(response.status) ? 404 : 503);
    return schema.parse(await response.json());
  } catch (error) {
    if (error instanceof Response) throw error;
    return failure(503);
  }
}
function failure(status: number): never {
  // eslint-disable-next-line @typescript-eslint/only-throw-error -- React Router consumes loader Responses as HTTP errors.
  throw new Response(
    status === 404 ? "Article unavailable" : "News unavailable",
    { status, headers: { "Cache-Control": "no-store" } },
  );
}
export function newsQuery(request: Request) {
  const input = new URL(request.url).searchParams;
  const out = new URLSearchParams();
  for (const k of ["q", "kind", "after"]) {
    const v = input.get(k);
    if (v) out.set(k, v);
  }
  return out;
}
export async function loadNews({
  request,
  params,
}: {
  request: Request;
  params: Record<string, string | undefined>;
}) {
  const slug = params.slug;
  if (!slug || !/^[a-z][a-z0-9-]{0,79}$/.test(slug)) return failure(404);
  const query = newsQuery(request);
  return {
    page: await readNews(
      request,
      `games/${encodeURIComponent(slug)}/news?${query.toString()}`,
      publicPageSchema,
    ),
    slug,
    origin: configuredPublicOrigin(),
  };
}
export async function loadArticle({
  request,
  params,
}: {
  request: Request;
  params: Record<string, string | undefined>;
}) {
  const slug = params.slug,
    article = params.article;
  if (
    !slug ||
    !article ||
    !/^[a-z][a-z0-9-]{0,99}$/.test(article) ||
    !/^[a-z][a-z0-9-]{0,79}$/.test(slug)
  )
    return failure(404);
  const value = await readNews(
    request,
    `games/${encodeURIComponent(slug)}/news/${encodeURIComponent(article)}`,
    publicSchema,
  );
  if (value.redirect) {
    const query = newsQuery(request);
    const explicitLocale = new URL(request.url).searchParams.get("lang");
    if (explicitLocale) query.set("lang", explicitLocale);
    // eslint-disable-next-line @typescript-eslint/only-throw-error -- Only known same-game slugs returned by the server can redirect.
    throw redirect(
      articlePath(slug, value.definition.slug) +
        (query.size ? `?${query.toString()}` : ""),
      { status: 302, headers: { "Cache-Control": "no-store" } },
    );
  }
  // Read beside the rest: a slow or failed offer read is null, never an error.
  const offers = loadDiscoverySeed(request, slug);
  let related: z.infer<typeof publicPageSchema>["items"] = [];
  try {
    const page = await readNews(
      request,
      `games/${encodeURIComponent(slug)}/news?kind=${value.definition.kind}`,
      publicPageSchema,
    );
    related = page.items.filter((v) => v.id !== value.id).slice(0, 2);
  } catch {
    // The article still reads without "More news".
  }
  return {
    article: value,
    related,
    offers: await offers,
    origin: configuredPublicOrigin(),
  };
}
