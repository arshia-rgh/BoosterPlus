import type { Configuration, Release, Service } from "../catalog/model";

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
