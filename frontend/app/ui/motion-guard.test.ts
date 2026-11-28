import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Round 9, G8 (threejs F-4): the "Reduce motion" setting must stop every
 * motion the device setting stops. Motion that follows only the device
 * request (`prefers-reduced-motion`) ignores the setting, so this guard
 * fails on any use of that request that the setting does not pair:
 *
 * - script: only ui/reduced-motion.ts reads the request (and ui/motion.ts
 *   may name it); everything else asks motionReduced() or
 *   useMotionPreference(), which count the setting too;
 * - CSS, `@media (prefers-reduced-motion: reduce)`: every rule inside has a
 *   twin outside it, the same selector under html[data-motion="reduce"],
 *   with every one of its declarations;
 * - CSS, `@media (prefers-reduced-motion: no-preference)` (motion only the
 *   device allows): every selector inside also requires
 *   :not([data-motion="reduce"]), so the setting turns it off.
 *
 * Exempt: tests, and the preserved, unimported experiments (AGENTS.md:
 * app/home/world-depth/ and app/preview3d/ stay on disk as evidence).
 */
const app = join(process.cwd(), "app");
const scriptAllowed = new Set(["ui/reduced-motion.ts", "ui/motion.ts"]);
const exempt = [/^home\/world-depth\//, /^preview3d\//, /\.test\.[jt]sx?$/];
const request = "prefers-reduced-motion";

function files(dir: string): string[] {
  // eslint-disable-next-line security/detect-non-literal-fs-filename -- paths under app/, listed by this test
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    return entry.isDirectory() ? files(path) : [path];
  });
}
const sources = files(app)
  .map((path) => relative(app, path))
  .filter((path) => !exempt.some((pattern) => pattern.test(path)));

type Rule = { kind: "rule"; selector: string; decls: string[] };
type At = { kind: "at"; params: string; children: Node[] };
type Node = Rule | At;

/** A small CSS reader: nested blocks, rules and their declarations. */
export function parseCss(css: string): Node[] {
  const text = css.replace(/\/\*[\s\S]*?\*\//g, "");
  let index = 0;
  function block(): Node[] {
    const nodes: Node[] = [];
    let start = index;
    while (index < text.length) {
      const char = text.charAt(index);
      if (char === "{") {
        const head = text.slice(start, index).trim();
        index += 1;
        const bodyStart = index;
        const children = block();
        const body = text.slice(bodyStart, index - 1);
        if (head.startsWith("@"))
          nodes.push({ kind: "at", params: head, children });
        else {
          // The rule's own declarations: its body without nested blocks.
          let own = "";
          let depth = 0;
          for (const piece of body) {
            if (piece === "{") depth += 1;
            if (depth === 0) own += piece;
            if (piece === "}") depth -= 1;
          }
          nodes.push({
            kind: "rule",
            selector: head,
            decls: own
              .split(";")
              .map((decl) => normalize(decl))
              .filter((decl) => decl.includes(":")),
          });
          nodes.push(...children);
        }
        start = index;
      } else if (char === "}") {
        index += 1;
        return nodes;
      } else if (char === ";") {
        index += 1;
        start = index;
      } else index += 1;
    }
    return nodes;
  }
  return block();
}

function normalize(text: string) {
  return text
    .replace(/'/g, '"')
    .replace(/\s+/g, " ")
    .replace(/\s*([>+~:;,])\s*/g, (_, mark: string) =>
      mark === ":" ? ":" : mark,
    )
    .trim();
}
/** Top-level comma parts of a selector list. */
function parts(selector: string) {
  const out: string[] = [];
  let depth = 0;
  let current = "";
  for (const char of selector) {
    if (char === "(") depth += 1;
    if (char === ")") depth -= 1;
    if (char === "," && depth === 0) {
      out.push(normalize(current));
      current = "";
    } else current += char;
  }
  out.push(normalize(current));
  return out;
}
// The root under the setting: html[data-motion="reduce"],
// html:where([data-motion="reduce"]) (no added specificity),
// :where(html[data-motion="reduce"]), the same with :root, or the bare
// attribute.
const settingRoot = [
  '(?:html|:root)\\[data-motion="reduce"\\]',
  '(?:html|:root):where\\(\\[data-motion="reduce"\\]\\)',
  ':where\\((?:html|:root)?\\[data-motion="reduce"\\]\\)',
  '\\[data-motion="reduce"\\]',
].join("|");
// eslint-disable-next-line security/detect-non-literal-regexp -- built from the constant list above
const settingPrefix = new RegExp(`^(?:${settingRoot})(?=$|[\\s:])`);
/** The selector a setting rule pairs with, or null if it is not one. */
function paired(part: string) {
  const normal = normalize(part);
  if (!settingPrefix.test(normal)) return null;
  return normal.replace(settingPrefix, "").trim();
}
/** A device rule's selector without its root (`html .a` and `.a` pair). */
function rootless(part: string) {
  return part === "html" || part === ":root"
    ? ""
    : part.replace(/^(?:html|:root)\s+/, "");
}
const reduceMedia = (params: string) =>
  params.includes(request) && /reduce\s*\)/.test(params);
const deviceAllowsMedia = (params: string) =>
  params.includes(request) && !reduceMedia(params);

/** Every unpaired use of the device request in one CSS source. */
export function cssViolations(css: string): string[] {
  const nodes = parseCss(css);
  const outside: Rule[] = [];
  const reduce: Rule[] = [];
  const allow: Rule[] = [];
  function walk(list: Node[], into: "outside" | "reduce" | "allow") {
    for (const node of list) {
      if (node.kind === "rule") {
        if (into === "outside") outside.push(node);
        else if (into === "reduce") reduce.push(node);
        else allow.push(node);
      } else
        walk(
          node.children,
          reduceMedia(node.params)
            ? "reduce"
            : deviceAllowsMedia(node.params)
              ? "allow"
              : into,
        );
    }
  }
  walk(nodes, "outside");
  const violations: string[] = [];
  for (const rule of reduce)
    for (const part of parts(rule.selector)) {
      const twins = outside.filter((other) =>
        parts(other.selector).some((candidate) => {
          const target = paired(candidate);
          return target !== null && target === rootless(part);
        }),
      );
      const have = new Set(twins.flatMap((twin) => twin.decls));
      const missing = rule.decls.filter((decl) => !have.has(decl));
      if (!twins.length)
        violations.push(
          `${part}: no html[data-motion="reduce"] twin for its reduced-motion rule`,
        );
      else if (missing.length)
        violations.push(
          `${part}: html[data-motion="reduce"] twin lacks ${missing.join("; ")}`,
        );
    }
  for (const rule of allow)
    for (const part of parts(rule.selector))
      if (!part.includes(':not([data-motion="reduce"])'))
        violations.push(
          `${part}: motion the device allows is not gated on :not([data-motion="reduce"])`,
        );
  return violations;
}

describe('"Reduce motion" covers every device-only motion (round 9, G8)', () => {
  it("reads the device request only in ui/reduced-motion.ts", () => {
    const found = sources.filter(
      (path) =>
        /\.[jt]sx?$/.test(path) &&
        !scriptAllowed.has(path) &&
        // eslint-disable-next-line security/detect-non-literal-fs-filename -- paths under app/, listed by this test
        readFileSync(join(app, path), "utf8").includes(request),
    );
    expect(found).toEqual([]);
  });

  it("pairs every reduced-motion CSS rule with the setting", () => {
    const found = sources
      .filter((path) => path.endsWith(".css"))
      .flatMap((path) =>
        // eslint-disable-next-line security/detect-non-literal-fs-filename -- paths under app/, listed by this test
        cssViolations(readFileSync(join(app, path), "utf8")).map(
          (violation) => `${path}: ${violation}`,
        ),
      );
    expect(found).toEqual([]);
  });
});

describe("the guard's CSS reader", () => {
  it("accepts a reduced-motion rule with its setting twin", () => {
    expect(
      cssViolations(`
        @layer features {
          .a { animation: spin 2s; }
          @media (prefers-reduced-motion: reduce) {
            .a, .b > .c { animation: none; }
          }
          html[data-motion="reduce"] .a,
          html[data-motion='reduce'] .b>.c { animation: none; color: red; }
        }
        @media (prefers-reduced-motion: reduce) { :root { --dur: 0.01ms; } }
        html[data-motion="reduce"] { --dur: 0.01ms; }
        @media (prefers-reduced-motion: reduce) {
          html .e, ::view-transition-old(*) { transition: none; }
        }
        html:where([data-motion="reduce"]) .e { transition: none; }
        html[data-motion="reduce"]::view-transition-old(*) { transition: none; }
        @media (prefers-reduced-motion: no-preference) {
          html:not([data-motion="reduce"]) .d { scroll-behavior: smooth; }
        }
      `),
    ).toEqual([]);
  });

  it("names a missing twin, a missing declaration and an ungated allow", () => {
    expect(
      cssViolations(`
        @media (prefers-reduced-motion: reduce) {
          .a { animation: none; transition: none; }
          .b { animation: none; }
        }
        html[data-motion="reduce"] .a { animation: none; }
        @media (prefers-reduced-motion: no-preference) {
          .d { scroll-behavior: smooth; }
        }
      `),
    ).toEqual([
      '.a: html[data-motion="reduce"] twin lacks transition:none',
      '.b: no html[data-motion="reduce"] twin for its reduced-motion rule',
      '.d: motion the device allows is not gated on :not([data-motion="reduce"])',
    ]);
  });
});
