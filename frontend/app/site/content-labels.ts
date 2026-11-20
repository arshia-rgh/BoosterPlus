import { createTranslator, type Translator } from "../i18n/runtime";

// Known product fields have labels. Unknown extension fields remain literal
// identifiers, so a preview never invents an interpretation of authored data.
export const contentLabels: Record<string, string> = {
  home: "Home",
  notifications: "Notifications",
  legal: "Legal",
  retention: "Retention",
  headline: "Headline",
  accent: "Accent",
  description: "Description",
  notice: "Notice",
  start_rank: "Start rank",
  end_rank: "End rank",
  scene_description: "Scene description",
  artwork: "Artwork",
  show_scene: "Show scene",
  show_pathways: "Show pathways",
  show_steps: "Show steps",
  contact_email: "Contact email",
  support_hours: "Support hours",
  faqs: "FAQs",
  question: "Question",
  answer: "Answer",
  featured: "Featured",
  label: "Label",
  href: "Href",
  introductions: "Introductions",
  kind: "Kind",
  title: "Title",
  metrics: "Metrics",
  window_days: "Window days",
  minimum_sample: "Minimum sample",
  maximum_age_seconds: "Maximum age seconds",
  enabled: "Enabled",
  text: "Text",
  sections: "Sections",
  financial_days: "Financial days",
  dispute_days: "Dispute days",
  audit_days: "Audit days",
  support_days: "Support days",
  grace_days: "Grace days",
  policy_text: "Policy text",
  backup_policy: "Backup policy",
  preserve_evidence: "Preserve evidence",
  activity_subject: "Activity subject",
  activity_intro: "Activity intro",
  availability_subject: "Availability subject",
  availability_intro: "Availability intro",
  footer: "Footer",
};

const fields = new Map(Object.entries(contentLabels));
export function contentLabel(key: string, t: Translator = createTranslator()) {
  const label = fields.get(key);
  return label ? t(`site:contentLabels.${key}`, { defaultValue: label }) : key;
}

export const serviceLabels: Record<string, string> = {
  boost: "Boosting",
  accounts: "Accounts",
  shop: "Shop",
  payment: "Payment",
  news: "News",
};
const services = new Map(Object.entries(serviceLabels));
export function serviceLabel(kind: string, t: Translator = createTranslator()) {
  return t(`site:serviceLabels.${kind}`, {
    defaultValue: services.get(kind) ?? kind,
  });
}
