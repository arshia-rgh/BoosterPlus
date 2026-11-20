import { metadataTranslator } from "../brand/public-metadata";
import type { PublicMetaArgs } from "../brand/public-metadata";
export { default } from "../availability/unsubscribe";
export function meta(args: PublicMetaArgs = {}) {
  return [
    {
      title: metadataTranslator(args)("pages.availabilityUnsubscribe", {
        defaultValue: "Stop availability emails — PLAYORA",
      }),
    },
  ];
}
