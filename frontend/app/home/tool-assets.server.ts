import { readFileSync } from "node:fs";

type Entry = { file: string; imports?: string[]; css?: string[] };
let manifest: Record<string, Entry> | null | undefined;
// CSS the root and home routes already link in <head> (card #461).
let routeCss: Set<string> | undefined;
const routeEntries = [
  "app/root.tsx?__react-router-build-client-route",
  "app/routes/home.tsx?__react-router-build-client-route",
];

/** Every CSS file of a manifest entry and its static imports. */
function cssOf(key: string, css: Set<string>, seen = new Set<string>()) {
  // eslint-disable-next-line security/detect-object-injection -- keys come from this module and the manifest itself.
  const entry = manifest?.[key];
  if (!entry || seen.has(key)) return css;
  seen.add(key);
  entry.css?.forEach((file) => css.add(file));
  entry.imports?.forEach((next) => cssOf(next, css, seen));
  return css;
}

/**
 * The built client files of the selected homepage tool (and the shared
 * greyed frame), from the client build's Vite manifest: one `modulepreload`
 * per script, and a stylesheet link per CSS file of those chunks that the
 * route does not already link, so a tool with its own sheet (card #461) is
 * styled in the first paint (card #456, FINAL-r2 §2.1). Linking a head sheet
 * again would move its rules after the sheets between the two copies. The
 * manifest is read once, in a production build only (dev serves sources,
 * and an old build's files would be stale); without it there is nothing to
 * preload and the tool still loads at hydration. The server denies
 * dotfiles, so it is never served.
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
  const linked = (routeCss ??= routeEntries.reduce(
    (css, key) => cssOf(key, css),
    new Set<string>(),
  ));
  const files = new Set<string>();
  const add = (key: string) => {
    // eslint-disable-next-line security/detect-object-injection -- keys come from this module and the manifest itself.
    const entry = manifest?.[key];
    if (!entry || files.has(`/${entry.file}`)) return;
    files.add(`/${entry.file}`);
    entry.imports?.forEach(add);
    // After its imports' sheets, so the tool's own rules follow them.
    entry.css?.forEach((css) => {
      if (!linked.has(css)) files.add(`/${css}`);
    });
  };
  sources.forEach(add);
  return [...files];
}
