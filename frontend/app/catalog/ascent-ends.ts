import {
  optionsFor,
  type Answers,
  type Configuration,
  type Service,
} from "./model";

/*
 * Kept apart from `ascent-slot.tsx`, which the storefront root imports on
 * every page, so the catalog model is not pulled into every route.
 */

/** The first progression's chosen ends, as the CSS RankStage draws them. */
export function stageEnds(
  service: Service,
  config: Configuration,
  values: Answers,
) {
  const rule = service.rules.find((item) => item.kind === "progression");
  const chosen = (key: string | undefined) => {
    const field = service.fields.find(
      (item) => item.key === key && item.type === "rank",
    );
    if (!field) return undefined;
    const options = optionsFor(field, config);
    const index = options.findIndex(
      (option) => option.key === values[field.key],
    );
    const option = index >= 0 ? options.at(index) : undefined;
    return option ? { label: option.label, index } : undefined;
  };
  return { from: chosen(rule?.from), to: chosen(rule?.to) };
}
