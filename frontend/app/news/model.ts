import { z } from "../validation";
import { validArtwork } from "../artwork/model";
export const kinds = [
  ["update", "Updates"],
  ["patch", "Patch notes"],
  ["guide", "Guides"],
] as const;
export const blockKinds = [
  "paragraph",
  "heading",
  "quote",
  "code",
  "link",
  "image",
  "gallery",
  "list",
  "table",
  "video",
] as const;
/** Y7: an API key as a sentence-case label ("draft" → "Draft"). */
export function keyLabel(key: string) {
  const words = key.replaceAll("_", " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}
export function blockKindLabel(kind: string) {
  return kind === "gallery" ? "Image row" : keyLabel(kind);
}
export const blockSchema = z.object({
  kind: z.enum(blockKinds),
  text: z.string(),
  level: z.number().int(),
  url: z.string(),
  alt: z.string(),
  source: z.string(),
  items: z.array(z.string()).nullable(),
  headers: z.array(z.string()).nullable(),
  rows: z.array(z.array(z.string())).nullable(),
  images: z
    .array(
      z.object({
        url: z.string(),
        alt: z.string(),
        source: z.string(),
        caption: z.string(),
      }),
    )
    .optional(),
});
export const definitionSchema = z.object({
  title: z.string(),
  slug: z.string(),
  kind: z.enum(["update", "patch", "guide"]),
  summary: z.string(),
  author: z.string(),
  source: z.string(),
  source_url: z.string(),
  game_version: z.string(),
  asset: z.string(),
  asset_alt: z.string(),
  asset_source: z.string(),
  reviewed: z.boolean(),
  blocks: z.array(blockSchema),
});
export const draftSchema = z.object({
  game_name: z.string(),
  schedule_state: z.string(),
  id: z.string(),
  game_id: z.string(),
  version: z.number().int(),
  state: z.string(),
  revision_id: z.string(),
  current_revision: z.string(),
  scheduled_revision: z.string(),
  scheduled_at: z.string().nullable(),
  published_at: z.string().nullable(),
  updated_at: z.string(),
  definition: definitionSchema,
});
export const listSchema = z.object({
  items: z.array(
    z.object({
      id: z.string(),
      game_id: z.string(),
      game_name: z.string(),
      title: z.string(),
      kind: z.string(),
      author: z.string(),
      state: z.string(),
      version: z.number().int(),
      updated_at: z.string(),
      scheduled_at: z.string().nullable(),
    }),
  ),
  next: z.string(),
});
export const publicSchema = z.object({
  id: z.string(),
  game_slug: z.string(),
  revision_id: z.string(),
  definition: definitionSchema,
  published_at: z.string(),
  updated_at: z.string(),
  redirect: z.boolean(),
});
export const publicPageSchema = z.object({
  items: z.array(publicSchema),
  next: z.string(),
});
export const issueSchema = z.object({ path: z.string(), message: z.string() });
export const previewSchema = z.object({
  definition: definitionSchema,
  issues: z.array(issueSchema),
});
export const historySchema = z.object({
  items: z.array(
    z.object({
      version: z.number().int(),
      action: z.string(),
      revision_id: z.string(),
      at: z.string(),
    }),
  ),
  next: z.number().int(),
});
export type Definition = z.infer<typeof definitionSchema>;
export type Block = z.infer<typeof blockSchema>;
export type ArticleImage = { url: string; alt: string; caption: string };
const credited = (text = "", source = "") =>
  text && source ? `${text} · ${source}` : text || source;
/** Every article picture in reading order; only usable artwork gets a position. */
export function articleImages(value: Definition) {
  const items: ArticleImage[] = [];
  const add = (url: string, alt: string, caption: string) => {
    if (!validArtwork(url)) return undefined;
    items.push({ url, alt, caption });
    return items.length - 1;
  };
  const hero = value.asset
    ? add(value.asset, value.asset_alt, value.asset_source)
    : undefined;
  const blocks = value.blocks.map((block): (number | undefined)[] =>
    block.kind === "image"
      ? [add(block.url, block.alt, credited(block.text, block.source))]
      : block.kind === "gallery"
        ? (block.images ?? []).map((image) =>
            add(image.url, image.alt, credited(image.caption, image.source)),
          )
        : [],
  );
  return { items, hero, blocks };
}
export type Draft = z.infer<typeof draftSchema>;
export const emptyDefinition: Definition = {
  title: "",
  slug: "",
  kind: "guide",
  summary: "",
  author: "PLAYORA Editorial Team",
  source: "",
  source_url: "",
  game_version: "",
  asset: "",
  asset_alt: "",
  asset_source: "",
  reviewed: false,
  blocks: [],
};
// Keep the same bounded ASCII URL rules as the saved-revision defaults.
export function articleDefaults(value: Definition, id: string): Definition {
  let slug = value.slug;
  if (!slug.trim() && value.title.trim()) {
    slug = value.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
    if (!slug) slug = `article-${id}`;
    else if (/^[0-9]/.test(slug)) slug = `article-${slug}`;
    slug = slug.slice(0, 100).replace(/-+$/g, "");
  }
  const author = value.author.trim() ? value.author : emptyDefinition.author;
  return {
    ...value,
    slug,
    author,
    reviewed:
      slug !== value.slug || author !== value.author ? false : value.reviewed,
  };
}
export function emptyBlock(kind: Block["kind"]): Block {
  return {
    kind,
    text: "",
    level: kind === "heading" ? 2 : 0,
    url: "",
    alt: "",
    source: "",
    items: [],
    headers: [],
    rows: [],
    ...(kind === "gallery"
      ? { images: [{ url: "", alt: "", source: "", caption: "" }] }
      : {}),
  };
}
/** A news video block references a ready staff video by its public stream. */
export const videoPath = (id: string) => `/api/v1/videos/${id}`;
export function videoBlockID(url: string): string {
  return /^\/api\/v1\/videos\/([0-9a-f-]{36})$/.exec(url)?.[1] ?? "";
}
export function articlePath(game: string, slug: string) {
  return `/games/${encodeURIComponent(game)}/news/${encodeURIComponent(slug)}`;
}
export function safeLink(value: string) {
  try {
    const u = new URL(value);
    return (
      u.protocol === "https:" &&
      !u.username &&
      !u.password &&
      !/[\r\n\t\\]/.test(value)
    );
  } catch {
    return false;
  }
}
