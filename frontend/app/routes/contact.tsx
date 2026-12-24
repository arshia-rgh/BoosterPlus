import { metadataTranslator } from "../brand/public-metadata";
import {
  publicPageMetadata,
  type PublicMetaArgs,
} from "../brand/public-metadata";
import { loadHome } from "../site/loaders.server";
import Contact from "../site/contact";

// Published home content supplies the contact email and hours (04 §11); a
// failed read falls back to the defaults inside loadHome.
export function loader({ request }: { request: Request }) {
  return loadHome(request);
}

export function meta(args: PublicMetaArgs = {}) {
  return [
    ...publicPageMetadata(args),
    {
      title: metadataTranslator(args)("pages.contact", {
        defaultValue: "Contact us — PLAYORA",
      }),
    },
    {
      name: "description",
      content: metadataTranslator(args)("contact.description", {
        defaultValue:
          "Contact the PLAYORA team by email, find our social channels, or open your private messages.",
      }),
    },
  ];
}

export default function Page({
  loaderData,
}: {
  loaderData?: Awaited<ReturnType<typeof loader>>;
}) {
  return (
    <Contact
      email={loaderData?.contact_email}
      hours={loaderData?.support_hours}
    />
  );
}
