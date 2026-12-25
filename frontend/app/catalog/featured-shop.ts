import { createContext } from "react";
import type { DiscoveryView } from "./public-discovery";

type Offer = DiscoveryView["promotions"][number];
/** The shop offers a game features now, for its Shop page to draw as cards. */
export const FeaturedShop = createContext<{
  offers: readonly Offer[];
  now: number;
  /** The offer's sale has ended and its price is being read again. */
  expiredPrice: (offer: Offer) => boolean;
  /** An exact end in the reader's language, for a time's title. */
  exactEnd: (endsAt: string) => string;
} | null>(null);
