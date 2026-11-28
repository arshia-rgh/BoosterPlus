import tseslint from "typescript-eslint";
import hooks from "eslint-plugin-react-hooks";
import a11y from "eslint-plugin-jsx-a11y";
import security from "eslint-plugin-security";

const routerImports = {
  paths: [
    {
      name: "react-router",
      message: "Import routing from portal-router (audit invariant 13).",
    },
  ],
};
const markupRules = [
  {
    // Any style attribute on an element, or a style object on a component
    // (LocalTime's `style` is a format name, not CSS).
    selector:
      "JSXOpeningElement[name.name=/^[a-z]/] > JSXAttribute[name.name='style'], JSXOpeningElement:not([name.name=/^[a-z]/]) > JSXAttribute[name.name='style'] > JSXExpressionContainer > ObjectExpression",
    message:
      "No inline styles: CSP style-src 'self' (audit invariant 14). Use classes, data attributes or CSSOM after hydration.",
  },
  {
    selector:
      "CallExpression[callee.property.name=/^toLocale(Date|Time)?String$/][arguments.length=0]",
    message:
      "Argument-less toLocale*() differs between server and client; use ui/format.ts.",
  },
  {
    selector: "JSXOpeningElement[name.name='details']",
    message:
      "Use the Disclosure primitive instead of raw <details> (DESIGN §6.5).",
  },
];
const showModalRule = {
  selector: "CallExpression[callee.property.name='showModal']",
  message:
    "Open dialogs through the shared Dialog primitive (ui/primitives/dialog.tsx, DESIGN §6.4).",
};

export default tseslint.config(
  {
    ignores: [
      "build/**",
      // The medallion review build's output (BT-10b), kept on disk for the
      // owner's side-by-side; generated code, like build/.
      "build-review-medallions/**",
      ".cache/**",
      ".react-router/**",
      "coverage/**",
      "playwright-report/**",
      "test-results/**",
    ],
  },
  ...tseslint.configs.strictTypeChecked,
  {
    files: ["**/*.{ts,tsx}"],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
  { files: ["**/*.{js,mjs}"], extends: [tseslint.configs.disableTypeChecked] },
  {
    files: [
      "app/**/*.{ts,tsx}",
      "admin-app/**/*.{ts,tsx}",
      "booster-app/**/*.{ts,tsx}",
    ],
    plugins: { "react-hooks": hooks, "jsx-a11y": a11y, security },
    rules: {
      ...hooks.configs.recommended.rules,
      ...a11y.flatConfigs.recommended.rules,
      ...security.configs.recommended.rules,
    },
  },
  {
    // Direction C enforcement (DESIGN §13.2) for all product code. Tests keep
    // their own routers and dialog stubs.
    files: [
      "app/**/*.{ts,tsx}",
      "admin-app/**/*.{ts,tsx}",
      "booster-app/**/*.{ts,tsx}",
    ],
    ignores: ["**/*.test.{ts,tsx}"],
    rules: {
      "no-restricted-imports": ["error", routerImports],
      "no-restricted-syntax": ["error", ...markupRules, showModalRule],
    },
  },
  {
    // Scene modules import no order, payment, wallet, identity or API
    // module (threejs-experience-spec §14.6); they receive view models only.
    files: ["app/scenes/**/*.{ts,tsx}"],
    ignores: ["**/*.test.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          ...routerImports,
          patterns: [
            {
              group: [
                "**/orders/**",
                "**/payments/**",
                "**/wallet/**",
                "**/identity/**",
                "**/api/**",
              ],
              message:
                "Scene code receives view models only (threejs-experience-spec §14.6).",
            },
          ],
        },
      ],
    },
  },
  {
    // The shared dialog primitive is the one owner of showModal() (§6.4).
    files: ["app/ui/primitives/dialog.tsx"],
    rules: { "no-restricted-syntax": ["error", ...markupRules] },
  },
  {
    // portal-router.tsx wraps react-router. entry.server.tsx is React
    // Router's server entry: it renders the framework's ServerRouter itself
    // and holds no portal links.
    files: ["app/portal-router.tsx", "app/entry.server.tsx"],
    rules: { "no-restricted-imports": "off" },
  },
  {
    files: ["app/reports/pages.tsx"],
    rules: {
      // This named overflow region needs keyboard focus for horizontal table scrolling.
      // Browser tests verify focus and arrow-key scrolling; other noninteractive elements stay restricted.
      "jsx-a11y/no-noninteractive-tabindex": [
        "error",
        { roles: ["tabpanel", "region"] },
      ],
    },
  },
);
