export const siteName = "PLAYORA Games";
export const homeTitle = "PLAYORA Games | Game Top-Ups, Boosting & Accounts";
export const homeDescription =
  "Shop game top-ups, explore boosting services and browse game accounts at PLAYORA Games. See available games, prices and delivery details.";

export function publicOrigin(value: string | undefined): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (
      url.protocol !== "https:" ||
      url.username ||
      url.password ||
      url.pathname !== "/" ||
      url.search ||
      url.hash
    )
      return null;
    return url.origin;
  } catch {
    return null;
  }
}
export function shareMetadata(origin: string | null) {
  if (!origin) return [];
  return [
    { property: "og:title", content: homeTitle },
    { property: "og:description", content: homeDescription },
    { property: "og:type", content: "website" },
    { property: "og:site_name", content: siteName },
    { property: "og:url", content: origin + "/" },
    { property: "og:image", content: origin + "/brand/playora-share.jpg" },
    { property: "og:image:type", content: "image/jpeg" },
    { property: "og:image:width", content: "1200" },
    { property: "og:image:height", content: "675" },
    {
      property: "og:image:alt",
      content:
        "Miya, Illidan and Ahri in PLAYORA’s green fantasy temple artwork",
    },
  ];
}
