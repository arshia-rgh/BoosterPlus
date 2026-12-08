import { readFileSync } from "node:fs";

type Entry = { file: string; imports?: string[] };
let manifest: Record<string, Entry> | null | undefined;

/**
 * The built client files of the selected homepage tool (and the shared
 * greyed frame), from the client build's Vite manifest, for one
 * `modulepreload` each (card #456, FINAL-r2 §2.1). The manifest is read once,
 * in a production build only (dev serves sources, and an old build's files
 * would be stale); without it there is nothing to preload and the tool still
 * loads at hydration. The server denies dotfiles, so it is never served.
 */
export function toolAssets(sources: readonly string[]): string[] {
  if (manifest === undefined && !import.meta.env.PROD) manifest = null;
  if (manifest === undefined) {
    try {
      manifest = JSON.parse(
        readFileSync("build/storefront/client/.vite/manifest.json", "utf8"),
      ) as Record<string, Entry>;
    } catch {
      manifest = null;
    }
  }
  const files = new Set<string>();
  const add = (key: string) => {
    // eslint-disable-next-line security/detect-object-injection -- keys come from this module and the manifest itself.
    const entry = manifest?.[key];
    if (!entry || files.has(`/${entry.file}`)) return;
    files.add(`/${entry.file}`);
    entry.imports?.forEach(add);
  };
  sources.forEach(add);
  return [...files];
}
