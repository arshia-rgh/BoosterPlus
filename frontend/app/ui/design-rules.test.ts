import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";

// DESIGN §13.2 for stylesheets written under Direction C. Files still inside
// `@layer legacy` are being retired family by family and are exempt until
// rebuilt; tokens.css is the one place hex values may appear.
function stylesheets(dir: string): string[] {
  // eslint-disable-next-line security/detect-non-literal-fs-filename -- walks the repository's own app directories
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    // eslint-disable-next-line security/detect-non-literal-fs-filename -- same walk
    if (statSync(path).isDirectory()) return stylesheets(path);
    return path.endsWith(".css") ? [path] : [];
  });
}
const files = ["app", "admin-app", "booster-app"]
  .flatMap(stylesheets)
  .filter((path) => {
    // eslint-disable-next-line security/detect-non-literal-fs-filename -- paths from the walk above
    const css = readFileSync(path, "utf8");
    return css.includes("@layer") && !css.includes("@layer legacy");
  });

it("finds the Direction C stylesheets", () => {
  expect(files).toContain("app/ui/site-chrome.css");
  expect(files).toContain("app/home/home.css");
});

it.each(files)("%s follows the design rules", (path) => {
  // eslint-disable-next-line security/detect-non-literal-fs-filename -- paths from the walk above
  const css = readFileSync(path, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  if (!/ui\/(?:world-)?tokens\.css$/.test(path))
    expect(css.match(/#[0-9a-f]{3,8}\b/gi) ?? [], "hex colour").toEqual([]);
  expect(css, "uppercase").not.toMatch(/text-transform:\s*uppercase/);
  const media = [...css.matchAll(/(?:min|max)-width:\s*(\d+)px/g)].map(
    (match) => Number(match[1]),
  );
  // 1200 (plan §9.2 PR-1) and 1440 (D2: ladder ≥ 84 px pitch; the
  // configurator's 8/4 split starts there, BT-03 round 2).
  for (const width of media)
    expect(
      [
        ...[480, 768, 1024, 1200, 1280, 1440],
        // The sign-in stage beside its card, and nowhere else (#1126).
        ...(path.endsWith("identity/sign-in-gate.css") ? [1120] : []),
      ],
      `media ${String(width)}px`,
    ).toContain(width);
  expect(css, "max-width media query").not.toMatch(/@media[^{]*max-width/);
  if (!path.endsWith("ui/base.css"))
    expect(css, "!important").not.toMatch(/!important/);
});

it("never defines a custom property in terms of itself", async () => {
  // `--line: var(--line)` is a cycle: the property becomes invalid and every
  // border reading it disappears (found during M7).
  const { readFileSync, readdirSync, statSync } = await import("node:fs");
  const { join } = await import("node:path");
  const roots = ["app", "admin-app", "booster-app"];
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) walk(path);
      else if (path.endsWith(".css")) files.push(path);
    }
  };
  for (const root of roots) walk(root);
  const cycle = /--([a-z0-9-]+)\s*:\s*var\(\s*--\1\s*[,)]/;
  expect(
    files.filter((file) => cycle.test(readFileSync(file, "utf8"))),
  ).toEqual([]);
});

it("keeps champagne on money and review stars only (D1)", async () => {
  // Rules that paint with the money colour must name a money thing:
  // price, amount, total, fee, balance, wallet, discount and the like. Review
  // stars carry it too (DESIGN §3.5, owner, 13 December 2026; card #572).
  const { readFileSync, readdirSync, statSync } = await import("node:fs");
  const { join } = await import("node:path");
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) walk(path);
      else if (path.endsWith(".css")) files.push(path);
    }
  };
  walk("app");
  const moneyish =
    /price|money|amount|total|fee|cost|balance|wallet|earning|payout|refund|credit|cash|usd|sum|figure|discount|offer|sale|estimate|quote|commission|deposit|withdraw|ledger|pay|\.review-(?:stars|rating)(?![\w-])/i;
  const offenders: string[] = [];
  for (const file of files) {
    if (file.endsWith("tokens.css") || file.endsWith("price.css")) continue;
    const css = readFileSync(file, "utf8");
    for (const [, selector = "", body = ""] of css.matchAll(
      /([^{}]+)\{([^{}]*)\}/g,
    )) {
      if (
        /var\(--(money|money-soft|champagne[a-z-]*)\)/.test(body) &&
        !moneyish.test(selector)
      )
        offenders.push(`${file}: ${selector.trim().slice(-80)}`);
    }
  }
  expect(offenders).toEqual([]);
});

it("keeps the ↗ arrow for links that leave the app (§6.2)", async () => {
  const { readFileSync, readdirSync, statSync } = await import("node:fs");
  const { join } = await import("node:path");
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) walk(path);
      else if (path.endsWith(".tsx") && !path.endsWith(".test.tsx"))
        files.push(path);
    }
  };
  walk("app");
  const offenders = files.filter((file) =>
    /<(?:Link|NavLink)\b[^>]*>[^<{]*↗/.test(readFileSync(file, "utf8")),
  );
  expect(offenders).toEqual([]);
});

it("keeps corner radii on the scale: single radii only through tokens (§5.1)", async () => {
  const { readFileSync, readdirSync, statSync } = await import("node:fs");
  const { join } = await import("node:path");
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) walk(path);
      else if (path.endsWith(".css") && !path.endsWith("tokens.css"))
        files.push(path);
    }
  };
  walk("app");
  const offenders: string[] = [];
  for (const file of files)
    for (const [, value = "0", unit = "px"] of readFileSync(
      file,
      "utf8",
    ).matchAll(/border-radius:\s*([0-9.]+)(rem|px)\s*;/g)) {
      const px = Number(value) * (unit === "rem" ? 16 : 1);
      if (px > 0 && px < 100) offenders.push(`${file}: ${value}${unit}`);
    }
  expect(offenders).toEqual([]);
});

it("uses the Disclosure primitive, never raw details (§6.5, §13)", async () => {
  const { readFileSync, readdirSync, statSync } = await import("node:fs");
  const { join } = await import("node:path");
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) walk(path);
      else if (/\.(tsx|css)$/.test(path) && !/\.test\.tsx$/.test(path))
        files.push(path);
    }
  };
  for (const dir of ["app", "admin-app", "booster-app"]) walk(dir);
  const offenders: string[] = [];
  for (const file of files) {
    const text = readFileSync(file, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    const pattern = file.endsWith(".css")
      ? /(?:^|[\s,(>+~])(?:details|summary)(?=[\s,):[>.{#+~]|$)/m
      : /<(?:details|summary)\b/;
    if (pattern.test(text)) offenders.push(file);
  }
  expect(offenders).toEqual([]);
});

it("sets type only in Mona Sans and Geist Mono, never a serif stack (§4)", async () => {
  const { readFileSync, readdirSync, statSync } = await import("node:fs");
  const { join } = await import("node:path");
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) walk(path);
      else if (path.endsWith(".css")) files.push(path);
    }
  };
  walk("app");
  const offenders = files.filter((file) =>
    /\b(?:Georgia|Times|serif)\b(?<!sans-serif)/.test(
      readFileSync(file, "utf8").replace(/\/\*[\s\S]*?\*\//g, ""),
    ),
  );
  expect(offenders).toEqual([]);
});

it("formats dates through the SSR-safe helpers, never argument-less toLocale* (§2.4)", async () => {
  const { readFileSync, readdirSync, statSync } = await import("node:fs");
  const { join } = await import("node:path");
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) walk(path);
      else if (/\.tsx?$/.test(path) && !/\.test\.tsx?$/.test(path))
        files.push(path);
    }
  };
  for (const dir of ["app", "admin-app", "booster-app"]) walk(dir);
  // The browser's own locale or zone, or none at all, also bypasses the
  // viewer-zone helpers: toLocale*(undefined, …) and Intl.DateTimeFormat
  // (undefined, …). format.ts owns the one Intl formatter.
  const offenders = files.filter((file) => {
    const source = readFileSync(file, "utf8");
    return (
      /\.toLocale(?:String|DateString|TimeString)\(\)/.test(source) ||
      /\.toLocale(?:Date|Time)?String\(\s*undefined\b/.test(source) ||
      (!file.endsWith("ui/format.ts") &&
        /new Intl\.DateTimeFormat\(\s*undefined\b/.test(source))
    );
  });
  expect(offenders).toEqual([]);
});

it("never blurs what sits behind a dialog or surface (§6.4, §13.1)", async () => {
  // Dialog backdrops are the --scrim colour only; no glass or blur anywhere.
  const { readFileSync, readdirSync, statSync } = await import("node:fs");
  const { join } = await import("node:path");
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) walk(path);
      else if (/\.(css|tsx?)$/.test(path) && !/\.test\.tsx?$/.test(path))
        files.push(path);
    }
  };
  for (const dir of ["app", "admin-app", "booster-app"]) walk(dir);
  const offenders = files.filter((file) =>
    /backdrop-filter\s*:\s*[^;]*blur\(/i.test(
      readFileSync(file, "utf8").replace(/\/\*[\s\S]*?\*\//g, ""),
    ),
  );
  expect(offenders).toEqual([]);
});

it("sizes Direction C text with the type tokens only: the eight of §2.2 plus the R-037 row title (§13.2)", async () => {
  // Every `@layer features` block, including the rebuilt parts of files that
  // still carry a legacy layer: font-size is a --fs-* token (or inherit / 0
  // for visually hidden text), never a raw or clamped value.
  const { readFileSync, readdirSync, statSync } = await import("node:fs");
  const { join } = await import("node:path");
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) walk(path);
      else if (path.endsWith(".css")) files.push(path);
    }
  };
  for (const root of ["app", "admin-app", "booster-app"]) walk(root);
  const offenders: string[] = [];
  for (const file of files) {
    const css = readFileSync(file, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    for (const start of css.matchAll(/@layer\s+features\s*\{/g)) {
      const open = start.index + start[0].length;
      let depth = 1,
        end = open;
      for (; end < css.length && depth; end++) {
        const char = css.charAt(end);
        if (char === "{") depth++;
        else if (char === "}") depth--;
      }
      for (const [, value = ""] of css
        .slice(open, end)
        .matchAll(/font-size:\s*([^;]+);/g))
        if (
          // `--fs-numeral`: the P-2 tile plate numeral (build 27).
          // `--fs-face-*`: the aperture's typographic face (§2.2, card #456).
          // `--fs-kpi`: KPI and staff queue-tile values (§6.6, card #573).
          // `min(…cqi)`: an accepted account's large total fits its card (#976);
          // a failed offer picture's amount keeps its drawn size in the
          // article's 96 px box (#1114).
          !/^(?:var\(--fs-(?:display|h1|h2|h3|title|kpi|numeral|lead|body|control|small|micro|face-short|face-medium|face-long)\)|inherit|0|min\(var\(--fs-h1\), (?:12|4\.8)cqi\)|min\(var\(--fs-h3\), 25cqi\)|min\(var\(--fs-micro\), 16\.25cqi\))$/.test(
            value.trim(),
          )
        )
          offenders.push(`${file}: ${value.trim()}`);
    }
  }
  expect(offenders).toEqual([]);
});

it("keeps the older account layout off the public account page (card #948)", async () => {
  const { readFileSync } = await import("node:fs");
  for (const file of ["account-page", "account-product", "account-blocks"])
    expect(readFileSync(`app/resale/${file}.tsx`, "utf8")).not.toMatch(
      /from "\.\/account-presentation"/,
    );
});

it("keeps storefront stylesheets on the type tokens in every layer (§2.2)", async () => {
  // Storefront pages' own stylesheets, legacy layers included: anything a
  // storefront visitor reads is one of the eight sizes (or inherits one).
  const { readFileSync } = await import("node:fs");
  const storefront = [
    "app/catalog/boosting-list.css",
    "app/catalog/catalog-snapshot.css",
    "app/catalog/choice-cards.css",
    "app/catalog/configurator.css",
    "app/catalog/detail-breadcrumb.css",
    "app/catalog/discovery.css",
    "app/catalog/form-rhythm.css",
    "app/catalog/game-shell.css",
    "app/catalog/package-detail.css",
    "app/catalog/public-discovery.css",
    "app/catalog/rank-goal-fields.css",
    "app/catalog/rank-stage.css",
    "app/catalog/service-tiles.css",
    "app/home/home.css",
    "app/news/news.css",
    "app/resale/account-blocks.css",
    "app/resale/account-direction.css",
    "app/resale/account-presentation.css",
    "app/resale/marketplace.css",
    "app/resale/owned-terms.css",
    "app/reviews/stars.css",
    "app/shop/product-notices.css",
    "app/shop/shop.css",
    "app/site/contact.css",
    "app/ui/forms.css",
    "app/ui/immersive-card.css",
    "app/ui/price-range.css",
    "app/ui/price.css",
    "app/ui/type-scale.css",
  ];
  const offenders: string[] = [];
  for (const file of storefront) {
    const css = readFileSync(file, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    for (const [, value = ""] of css.matchAll(/font-size:\s*([^;]+);/g))
      if (
        // `--fs-face-*`: the aperture's typographic face, aria-hidden (§2.2, card #456).
        // `min(…cqi)`: an accepted account's large total fits its card (#976).
        !/^(?:var\(--fs-(?:display|h1|h2|h3|title|lead|body|control|small|micro|face-short|face-medium|face-long)\)|inherit|0|min\(var\(--fs-h1\), (?:12|4\.8)cqi\))$/.test(
          value.trim(),
        )
      )
        offenders.push(`${file}: ${value.trim()}`);
  }
  expect(offenders).toEqual([]);
});

it("never reads a custom property that nothing defines (a silent fallback)", async () => {
  const { readFileSync, readdirSync, statSync } = await import("node:fs");
  const { join } = await import("node:path");
  const css: string[] = [];
  const code: string[] = [];
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) walk(path);
      else if (path.endsWith(".css")) css.push(path);
      else if (/\.tsx?$/.test(path)) code.push(path);
    }
  };
  for (const dir of ["app", "admin-app", "booster-app"]) walk(dir);
  const defined = new Set<string>();
  for (const file of css)
    for (const [, name = ""] of readFileSync(file, "utf8").matchAll(
      /(--[\w-]+)\s*:/g,
    ))
      defined.add(name);
  // Properties set from script (CSSOM) count as defined.
  for (const file of code)
    for (const [, name = ""] of readFileSync(file, "utf8").matchAll(
      /["'`](--[\w-]+)["'`]/g,
    ))
      defined.add(name);
  const offenders: string[] = [];
  for (const file of css)
    for (const [, name = ""] of readFileSync(file, "utf8").matchAll(
      /var\(\s*(--[\w-]+)/g,
    ))
      if (!defined.has(name)) offenders.push(`${file}: ${name}`);
  expect(offenders).toEqual([]);
});

it("keeps the done green a status dot only (register R-004)", async () => {
  // Green is never a fill, pill, text colour, icon or button: only the
  // status mark in list-rows.css reads it.
  const { readFileSync, readdirSync, statSync } = await import("node:fs");
  const { join } = await import("node:path");
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) walk(path);
      else if (/\.(css|tsx?)$/.test(path) && !/\.test\.tsx?$/.test(path))
        files.push(path);
    }
  };
  for (const dir of ["app", "admin-app", "booster-app"]) walk(dir);
  const offenders = files.filter(
    (file) =>
      !file.endsWith("ui/tokens.css") &&
      !file.endsWith("ui/list-rows.css") &&
      // The status dot itself (DESIGN §6.6, card #555).
      !file.endsWith("ui/primitives/surfaces.css") &&
      // The done check of a declared or saved record (DESIGN §3.6; canvas
      // AdmSubmission, AdmAccount and AdmWanted, card #571).
      !file.endsWith("submissions/admin-record.css") &&
      !file.endsWith("submissions/admin-readiness.css") &&
      !file.endsWith("resale/wanted-admin.css") &&
      // The green tick of a done notice and of a finished check (card #563).
      !file.endsWith("ui/note.css") &&
      !file.endsWith("news/news-editor.css") &&
      /var\(--(?:success|status-done|green-dot)\)/.test(
        readFileSync(file, "utf8"),
      ),
  );
  expect(offenders).toEqual([]);
});
