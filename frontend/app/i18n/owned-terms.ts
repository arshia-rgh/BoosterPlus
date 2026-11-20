import original from "./locales/en/terms.json";
import type { Translator } from "./runtime";

// Match complete repository-owned clauses. Custom details and historical versions
// must retain their exact wording, including spacing and punctuation.
const clauses = new Map<string, string>([
  ...Object.entries(original.shop).map(
    ([key, text]) => [text, `terms:shop.${key}`] as const,
  ),
  [original.reviewPolicy, "terms:reviewPolicy"],
  [original.boost, "terms:boost"],
]);

export function ownedTerm(value: string, t: Translator): string {
  const key = clauses.get(value);
  return key ? t(key, { defaultValue: value }) : value;
}
