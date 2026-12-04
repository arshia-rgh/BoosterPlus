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
export function shareMetadata(
  origin: string | null,
  copy: {
    title?: string;
    description?: string;
    url?: string;
    imageAlt?: string;
  } = {},
) {
  if (!origin) return [];
  return [
    { property: "og:title", content: copy.title ?? homeTitle },
    {
      property: "og:description",
      content: copy.description ?? homeDescription,
    },
    { property: "og:type", content: "website" },
    { property: "og:site_name", content: siteName },
    { property: "og:url", content: copy.url ?? origin + "/" },
    // Asset 8 (owner: "Approve it", 19 November 2026). The earlier
    // playora-share.jpg stays on disk.
    { property: "og:image", content: origin + "/brand/playora-share-v2.jpg" },
    { property: "og:image:type", content: "image/jpeg" },
    { property: "og:image:width", content: "1200" },
    { property: "og:image:height", content: "630" },
    {
      property: "og:image:alt",
      content:
        copy.imageAlt ??
        "A heap of cyan-blue gems beside a dark game account card, with a thin line of jade light, on a dark green background",
    },
    // X shows the large card only with this tag, and takes its image from
    // og:image, so no separate twitter:image is needed.
    { name: "twitter:card", content: "summary_large_image" },
  ];
}
