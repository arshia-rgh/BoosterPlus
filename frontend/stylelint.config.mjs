// DESIGN.md §13.2, enforced on every stylesheet of the three applications.
// Legacy stylesheets (`@layer legacy`, retired family by family at M13)
// carry scoped `stylelint-disable … -- legacy …` comments naming only the
// rules they still break; `--report-needless-disables` keeps those honest.
import designRules from "./scripts/stylelint-design-rules.mjs";

// 1200px was added for BT-03 (implementation plan §9.2 PR-1). 1440px was
// added in BT-03 round 2 for owner decision D2 (ladder ≥ 84 px pitch): the
// configurator keeps one column with the bottom bar below 1440 and starts
// the 8/4 split at 1440, where ten stops get ≥ 84 px each.
// 1120px: the sign-in stage and card stand side by side (560 + 560), #1126.
const mediaWidths = [
  "480px",
  "768px",
  "1024px",
  "1120px",
  "1200px",
  "1280px",
  "1440px",
];
// Round 34: 100–600 (550, 560 included), and the keywords that inherit.
const weights = /^(?:[1-5]\d\d|600|normal|inherit)$/;

export default {
  plugins: designRules,
  reportNeedlessDisables: true,
  reportDescriptionlessDisables: true,
  reportInvalidScopeDisables: true,
  rules: {
    "color-no-hex": true,
    "color-named": "never",
    "playora/declaration-no-important": true,
    "playora/token-values": true,
    "media-feature-name-value-allowed-list": {
      "/^(?:min-|max-)?width$/": mediaWidths,
    },
    "media-feature-name-disallowed-list": ["max-width"],
    "selector-max-specificity": "0,3,0",
    "playora/selector-element-outside-base": true,
    "declaration-property-value-disallowed-list": {
      "text-transform": ["uppercase"],
      // DESIGN §2.2: no weight above 600 in the shorthand either.
      font: [/\b(?:bold|bolder|6\d[1-9]|6[1-9]\d|[7-9]\d\d)\b/],
    },
    // DESIGN §2.2: weights stop at 600 (the Playora Sans face is 400–600).
    "declaration-property-value-allowed-list": {
      "font-weight": [weights],
    },
  },
  overrides: [
    {
      // The token layer is the one place for raw colour and scale values.
      files: ["app/ui/tokens.css", "app/ui/world-tokens.css"],
      rules: {
        "color-no-hex": null,
        "color-named": null,
        "playora/token-values": null,
        // The @font-face descriptors declare each face's weight range.
        "declaration-property-value-allowed-list": {
          "font-weight": [weights, /^\d{3} \d{3}$/],
        },
      },
    },
  ],
};
