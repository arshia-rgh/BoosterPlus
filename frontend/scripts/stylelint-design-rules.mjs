// DESIGN.md §13.2 rules that stylelint's own rules cannot express because
// they depend on the cascade layer or on token-only values.
import stylelint from "stylelint";

const {
  createPlugin,
  utils: { report, ruleMessages, validateOptions },
} = stylelint;

// The cascade layers (and @media blocks) that enclose a node.
function enclosing(node) {
  const layers = [];
  const media = [];
  for (let parent = node.parent; parent; parent = parent.parent) {
    if (parent.type !== "atrule") continue;
    const name = parent.name.toLowerCase();
    if (name === "layer") layers.push(parent.params.trim());
    else if (name === "media") media.push(parent.params);
  }
  return { layers, media };
}

const ruleOptions = { actual: true, possible: [true] };

// `!important` only in the overrides layer and in forced-colors blocks
// (§13.2, §14).
const importantName = "playora/declaration-no-important";
const important = createPlugin(importantName, (primary) => (root, result) => {
  if (
    !validateOptions(result, importantName, { ...ruleOptions, actual: primary })
  )
    return;
  root.walkDecls((decl) => {
    if (!decl.important) return;
    const { layers, media } = enclosing(decl);
    if (layers.includes("overrides")) return;
    if (media.some((params) => /forced-colors/.test(params))) return;
    report({
      ruleName: importantName,
      result,
      node: decl,
      word: "!important",
      message: ruleMessages(importantName, {
        rejected: () =>
          "Unexpected !important outside the overrides layer or a forced-colors block",
      }).rejected(),
    });
  });
});

// Type scale, radius, stacking and duration come from tokens (§2.2, §5.1,
// §9, §13.2).
// `--fs-title` (24 px) is the games directory row name (R-037, round 6).
// `--fs-kpi` (28 px) is the KPI and staff queue-tile value (DESIGN §6.6).
// `--fs-numeral` is the P-2 tile plate numeral (proposals spec, build 27).
const fontSize =
  /^(?:var\(--fs-(?:display|h1|h2|h3|title|kpi|numeral|lead|body|control|small|micro)\)|inherit|0)$/;
const radiusPart = /^(?:var\(--radius-[a-z-]+\)|0|50%|inherit)$/;
const zIndex = /^(?:var\(--z-[a-z]+\)|auto|inherit)$/;
const duration = /^(?:var\(--dur-[a-z]+\)|0s|0ms|inherit)$/;
const literalTime = /(?<![\w-])\d*\.?\d+m?s(?![\w-])/;
const tokensName = "playora/token-values";
const tokens = createPlugin(tokensName, (primary) => (root, result) => {
  if (!validateOptions(result, tokensName, { ...ruleOptions, actual: primary }))
    return;
  const messages = ruleMessages(tokensName, {
    rejected: (property, value) =>
      `Unexpected value "${value}" for ${property}: use a design token`,
  });
  root.walkDecls((decl) => {
    const property = decl.prop.toLowerCase();
    if (property.startsWith("--")) return;
    const value = decl.value.trim();
    let valid = true;
    if (property === "font-size") valid = fontSize.test(value);
    else if (/^border(?:-[a-z]+)*-radius$/.test(property))
      valid = value
        .replace(/\s*\/\s*/g, " ")
        .split(/\s+(?![^(]*\))/)
        .every((part) => radiusPart.test(part));
    else if (property === "z-index") valid = zIndex.test(value);
    else if (
      property === "transition-duration" ||
      property === "animation-duration"
    )
      valid = value.split(/\s*,\s*/).every((part) => duration.test(part));
    else if (property === "transition" || property === "animation")
      valid = !literalTime.test(value.replace(/var\([^)]*\)/g, ""));
    if (valid) return;
    report({
      ruleName: tokensName,
      result,
      node: decl,
      word: value,
      message: messages.rejected(property, value),
    });
  });
});

// Element selectors belong to the base (and reset) layer: nothing else
// starts from `html` or qualifies an element with a class or id (§13.2).
// The tokens layer keeps the root-level reduced-motion mechanism (§14).
const selectorName = "playora/selector-element-outside-base";
const elementSelectors = createPlugin(
  selectorName,
  (primary) => (root, result) => {
    if (
      !validateOptions(result, selectorName, {
        ...ruleOptions,
        actual: primary,
      })
    )
      return;
    const messages = ruleMessages(selectorName, {
      html: (selector) =>
        `Unexpected html selector "${selector}" outside the base layer`,
      qualified: (selector) =>
        `Unexpected element-qualified selector "${selector}" outside the base layer`,
    });
    root.walkRules((rule) => {
      if (
        rule.parent?.type === "atrule" &&
        /keyframes$/i.test(rule.parent.name)
      )
        return;
      const { layers } = enclosing(rule);
      if (layers.some((layer) => ["base", "reset", "tokens"].includes(layer)))
        return;
      for (const selector of rule.selectors) {
        // Compound selectors: split on combinators outside parentheses.
        const flat = selector.replace(/\([^()]*(?:\([^()]*\)[^()]*)*\)/g, "()");
        const compounds = flat.split(/\s*[\s>+~]\s*/).filter(Boolean);
        const html = compounds.some((compound) =>
          /^html(?![\w-])/i.test(compound),
        );
        const qualified = compounds.some((compound) =>
          /^[a-z][a-z0-9]*(?:[.#])/i.test(compound),
        );
        if (!html && !qualified) continue;
        report({
          ruleName: selectorName,
          result,
          node: rule,
          word: selector,
          message: html
            ? messages.html(selector)
            : messages.qualified(selector),
        });
      }
    });
  },
);

export default [important, tokens, elementSelectors];
