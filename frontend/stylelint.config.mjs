// DESIGN.md §13.2, enforced on every stylesheet of the three applications.
// Legacy stylesheets (`@layer legacy`, retired family by family at M13)
// carry scoped `stylelint-disable … -- legacy …` comments naming only the
// rules they still break; `--report-needless-disables` keeps those honest.
import designRules from "./scripts/stylelint-design-rules.mjs";

const mediaWidths = ["480px", "768px", "1024px", "1280px"];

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
    },
  },
  overrides: [
    {
      // The token layer is the one place for raw colour and scale values.
      files: ["app/ui/tokens.css"],
      rules: {
        "color-no-hex": null,
        "color-named": null,
        "playora/token-values": null,
      },
    },
  ],
};
