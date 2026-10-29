import { homeTitle, homeDescription, shareMetadata } from "../brand/share";
import { configuredPublicOrigin } from "../brand/origin.server";
import { loadHome } from "../site/loaders.server";
import { loadCatalog } from "../catalog/loaders.server";
import { HomePage } from "../home/page";

export function meta({
  loaderData: data,
}: { loaderData?: Awaited<ReturnType<typeof loader>> } = {}) {
  return [
    { title: homeTitle },
    ...shareMetadata(data?.shareOrigin ?? null),
    ...(data?.shareOrigin
      ? [{ tagName: "link", rel: "canonical", href: data.shareOrigin + "/" }]
      : []),
    {
      name: "description",
      content: homeDescription,
    },
  ];
}
export async function loader() {
  const [content, catalog] = await Promise.all([
    loadHome(),
    loadCatalog(new Request("https://playora.invalid/games")).catch(() => null),
  ]);
  return {
    ...content,
    catalog,
    shareOrigin: configuredPublicOrigin(),
  };
}
export default HomePage;
