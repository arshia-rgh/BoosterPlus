import { homeDescription, siteName } from "./share";

export function BrandIdentity({
  origin,
  nonce,
}: {
  origin: string | null;
  nonce?: string | undefined;
}) {
  if (!origin) return null;
  const identity = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": origin + "/#website",
        url: origin + "/",
        name: siteName,
        alternateName: "PLAYORA",
        description: homeDescription,
        publisher: { "@id": origin + "/#organization" },
      },
      {
        "@type": "Organization",
        "@id": origin + "/#organization",
        url: origin + "/",
        name: siteName,
        alternateName: "PLAYORA",
        logo: {
          "@type": "ImageObject",
          url: origin + "/brand/playora-logo-512.png",
          width: 512,
          height: 512,
        },
      },
    ],
  };
  return (
    <script
      type="application/ld+json"
      nonce={nonce}
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(identity).replaceAll("<", "\\u003c"),
      }}
    />
  );
}
