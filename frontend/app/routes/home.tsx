import { homeTitle, homeDescription, shareMetadata } from "../brand/share";
import { configuredPublicOrigin } from "../brand/origin.server";
import { loadHome } from "../site/loaders.server";
import { loadCatalog, loadGame } from "../catalog/loaders.server";
import { HomePage } from "../home/page";
import { heroClimbFor } from "../home/hero-climb";
import { activeServices, homeGames } from "../home/live-games";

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
  // BT-05 (R-032): the hero ladder needs the lead game's climb, cut down to
  // its rank fields on the server. Without it the hero shows no ladder.
  const lead = homeGames(catalog).live[0];
  const release =
    lead && activeServices(lead).includes("boost")
      ? await loadGame(lead.slug).catch(() => null)
      : null;
  return {
    ...content,
    catalog,
    heroClimb: release ? (heroClimbFor(release) ?? null) : null,
    shareOrigin: configuredPublicOrigin(),
  };
}
export default HomePage;
