export { publicPageMetadata as meta } from "../brand/public-metadata";
import { loadAllGames } from "../catalog/loaders.server";
import { defaultHome } from "../site/content";
import { loadHome } from "../site/loaders.server";
import HowItWorks from "../site/how-it-works";
export async function loader({ request }: { request: Request }) {
  const [content, catalog] = await Promise.all([
    loadHome(request),
    loadAllGames(request).catch(() => null),
  ]);
  return { content, defaultContent: content === defaultHome, catalog };
}
export default function Information({
  loaderData,
}: {
  loaderData: Awaited<ReturnType<typeof loader>>;
}) {
  return <HowItWorks {...loaderData} />;
}
