import { homeTitle, homeDescription, shareMetadata } from "../brand/share";
import { configuredPublicOrigin } from "../brand/origin.server";
import { loadHome } from "../site/loaders.server";
import { loadCatalog } from "../catalog/loaders.server";
import { HomePage } from "../home/page";
import { defaultHome } from "../site/content";
import {
  metadataTranslator,
  publicPageMetadata,
  type PublicMetaArgs,
} from "../brand/public-metadata";

export function meta({
  loaderData: data,
  ...args
}: Omit<PublicMetaArgs, "loaderData"> & {
  loaderData?: Awaited<ReturnType<typeof loader>>;
} = {}) {
  const t = metadataTranslator(args);
  const title = t("home.title", { defaultValue: homeTitle });
  const description = t("home.description", { defaultValue: homeDescription });
  const links = publicPageMetadata(args, {
    origin: data?.shareOrigin ?? null,
    path: "/",
  });
  const canonical = links.find(
    (link) => "rel" in link && link.rel === "canonical",
  );
  return [
    { title },
    ...shareMetadata(data?.shareOrigin ?? null, {
      title,
      description,
      ...(canonical && "href" in canonical ? { url: canonical.href } : {}),
      imageAlt: t("home.imageAlt", {
        defaultValue:
          "Miya, Illidan and Ahri in PLAYORA’s green fantasy temple artwork",
      }),
    }),
    ...links,
    {
      name: "description",
      content: description,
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
    defaultContent: content === defaultHome,
    catalog,
    shareOrigin: configuredPublicOrigin(),
  };
}
export default HomePage;
