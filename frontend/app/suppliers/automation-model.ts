import type { Translator } from "../i18n/runtime";
import { z } from "../validation";
export const templateKinds = [
  ["diamonds", "Diamonds"],
  ["weekly_pass", "Weekly passes"],
  ["twilight_pass", "Twilight passes"],
  ["code", "Digital codes"],
] as const;
export type TemplateKind = (typeof templateKinds)[number][0];
const templates = z.object({
  diamonds: z.string().optional(),
  weekly_pass: z.string().optional(),
  twilight_pass: z.string().optional(),
  code: z.string().optional(),
});
export const automationRuleSchema = z.object({
  game_id: z.string(),
  game: z.string(),
  supported: z.boolean(),
  version: z.number().int(),
  enabled: z.boolean(),
  markup_bps: z.number().int(),
  templates,
  template_titles: templates.optional(),
  updated_at: z.string(),
  last_run_at: z.string().nullish(),
  summary: z
    .object({
      published: z.number().int(),
      updated: z.number().int(),
      exceptions: z.number().int(),
      nexus_updated: z.number().int().optional(),
    })
    .nullish(),
  issue: z.string(),
});
export const automationRulesSchema = z.object({
  rules: z.array(automationRuleSchema),
});
export type AutomationRule = z.infer<typeof automationRuleSchema>;

export function templateKindLabel(kind: string, t?: Translator) {
  const label = templateKinds.find(([key]) => key === kind)?.[1];
  return label && t
    ? t(`suppliers:templateKinds.${kind}`, { defaultValue: label })
    : (label ?? kind);
}
export function getTemplateKinds(t?: Translator): [TemplateKind, string][] {
  return templateKinds.map(([kind]) => [kind, templateKindLabel(kind, t)]);
}
