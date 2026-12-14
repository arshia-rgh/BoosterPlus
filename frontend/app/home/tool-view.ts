import { rankArtwork, rankSheet } from "../catalog/rank-emblem";
import {
  emptyField,
  type Configuration,
  type Release,
  type Service,
} from "../catalog/model";

/**
 * The slice of a game's release a homepage tool may show (card #456, FINAL-r2
 * §2.1 "Data for every stage"): each boost service's name, its estimate-stage
 * fields and rules, and the references those fields use. The public game
 * read carries base prices in every state, so this is cut on the server and
 * holds no `pricing`, package `amount_minor`, `prices` or `service_sales`.
 * A service keeps only its description's first sentence (card #465, the
 * activity cards' line), the same lead the configurator shows above its
 * "How pricing works" detail. Nothing checks that sentence for amounts:
 * staff keep pricing out of a description's first sentence.
 */
export type ToolView = {
  slug: string;
  services: Service[];
  config: Pick<Configuration, "references">;
};

export function toolViewFor(release: Release): ToolView {
  const services = release.configuration.services.map((service): Service => ({
    key: service.key,
    name: service.name,
    description: firstSentence(service.description),
    evaluator: service.evaluator,
    fields: service.fields.filter((field) => field.stage === "estimate"),
    rules: service.rules,
  }));
  const used = new Set(
    services.flatMap((service) =>
      service.fields.map((field) => field.reference),
    ),
  );
  return {
    slug: release.slug,
    services,
    config: {
      references: release.configuration.references.filter((reference) =>
        used.has(reference.key),
      ),
    },
  };
}

/** A description's lead, up to the first sentence end; the configurator
 * (catalog/public.tsx splitIntro) leads with the same sentence. */
export function firstSentence(text: string) {
  const trimmed = text.trim();
  return (/^.*?[.!?](?=\s|$)/s.exec(trimmed)?.[0] ?? trimmed).trim();
}

/**
 * Card #548: a closed game whose catalog publishes no services (the GAMES184
 * placeholders) still shows its ranks greyed: one tier per emblem of its
 * rank art, labelled as the catalog would ("Gold"), behind one "—" service.
 * Display only: no price, no real service, nothing to order. Null for a
 * game without such a sheet.
 */
export function ladderView(slug: string): ToolView | null {
  // WoW's keystone cell is the Mythic+ mark, not a rated tier (card #559).
  const cells = (rankSheet(slug)?.cells ?? []).filter(
    (cell) => cell !== "keystone",
  );
  const options = cells.flatMap((cell) => {
    const label = cell.charAt(0).toUpperCase() + cell.slice(1);
    return rankArtwork(slug, label) === cell ? [label] : [];
  });
  // Only a sheet whose every cell is a rank named by its cell: not Mobile
  // Legends ("Mythical Honor").
  if (options.length < 2 || options.length !== cells.length) return null;
  const rank = (key: string) => ({
    ...emptyField(key),
    label: "",
    type: "rank" as const,
    options: options.map((label, units) => ({ key: label, label, units })),
  });
  return {
    slug,
    services: [
      {
        key: "ladder",
        name: "—",
        description: "",
        evaluator: "",
        fields: [rank("current"), rank("goal")],
        rules: [
          {
            key: "climb",
            kind: "progression",
            message: "",
            from: "current",
            to: "goal",
            from_units: "",
            to_units: "",
          },
        ],
      },
    ],
    config: { references: [] },
  };
}
