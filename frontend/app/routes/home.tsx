import { homeTitle, homeDescription, shareMetadata } from "../brand/share";
import { configuredPublicOrigin } from "../brand/origin.server";
import { loadHome } from "../site/loaders.server";
import { loadCatalog, loadGame } from "../catalog/loaders.server";
import { HomePage } from "../home/page";
import { LanguageSuggestion } from "../i18n/language-suggestion";
import { defaultHome } from "../site/content";
import {
  metadataTranslator,
  publicPageMetadata,
  type PublicMetaArgs,
} from "../brand/public-metadata";
import { heroClimbFor } from "../home/hero-climb";
import { activeServices, gameGroups } from "../catalog/game-state";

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
      imageAlt: t("home.shareImageAlt", {
        defaultValue:
          "A heap of cyan-blue gems beside a dark game account card, with a thin line of jade light, on a dark green background",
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
  // BT-05 (R-032): the hero ladder needs the lead game's climb, cut down to
  // its rank fields on the server. Without it the hero shows no ladder.
  const lead = gameGroups(catalog).open[0];
  const release =
    lead && activeServices(lead).includes("boost")
      ? await loadGame(lead.slug).catch(() => null)
      : null;
  return {
    ...content,
    defaultContent: content === defaultHome,
    catalog,
    heroClimb: release ? (heroClimbFor(release) ?? null) : null,
    shareOrigin: configuredPublicOrigin(),
  };
}
export default function Home(props: Parameters<typeof HomePage>[0]) {
  return (
    <>
      <LanguageSuggestion />
      <HomePage {...props} />
    </>
  );
}
