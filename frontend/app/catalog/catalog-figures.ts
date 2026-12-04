import { z } from "../validation";

const timestamp = z.iso.datetime({ offset: true });
const lowerBound = z.number().int().positive().optional();
const catalogFigures = z.object({
  as_of: timestamp,
  stale_at: timestamp,
  services: z
    .array(z.enum(["boost", "accounts", "shop", "news"]))
    .max(4)
    .refine((services) => new Set(services).size === services.length),
  region_examples: z.array(z.string().min(1)).max(3),
  offer_floor: lowerBound,
  region_floor: lowerBound,
  // Optional so a page still reads figures from a server that predates it.
  service_floors: z
    .object({ boost: lowerBound, shop: lowerBound, accounts: lowerBound })
    .optional(),
  support_24_7: z.boolean(),
  activity: z
    .object({
      window_days: z.number().int().min(1).max(366),
      stale_at: timestamp,
      orders_floor: lowerBound,
      customers_floor: lowerBound,
    })
    .optional(),
});

export const siteFiguresSchema = catalogFigures.extend({
  game_id: z.never().optional(),
  release_id: z.never().optional(),
});
export const gameFiguresSchema = catalogFigures.extend({
  game_id: z.string().min(1),
  release_id: z.string().min(1),
  activity: z.never().optional(),
});
export type CatalogFigures = z.infer<typeof catalogFigures>;
export type GameFigures = z.infer<typeof gameFiguresSchema>;
