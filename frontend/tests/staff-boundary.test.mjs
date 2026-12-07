// #344: the lint boundary that keeps staff code out of customer bundles.
import assert from "node:assert/strict";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { ESLint } from "eslint";
import tseslint from "typescript-eslint";
import config from "../eslint.config.js";

const boundary = config.filter((block) =>
  block.rules?.["no-restricted-imports"]?.[1]?.patterns?.some(
    (pattern) => pattern.allowTypeImports,
  ),
);
// The boundary block itself, without the type-aware rules a probe file
// outside the TypeScript project cannot satisfy.
const eslint = new ESLint({
  cwd: fileURLToPath(new URL("../", import.meta.url)),
  overrideConfigFile: true,
  overrideConfig: [
    {
      files: ["**/*.{ts,tsx}"],
      languageOptions: { parser: tseslint.parser },
    },
    ...boundary,
  ],
});
const lint = async (filePath, code) =>
  (await eslint.lintText(code, { filePath }))[0].messages.map(
    (message) => message.message,
  );

test("a customer or shared module cannot import a staff module", async () => {
  for (const [file, specifier] of [
    ["app/orders/probe.tsx", "./admin-workspace"],
    ["app/orders/probe.tsx", "./order-clarity"],
    ["app/support/probe.tsx", "./staff-controls"],
    ["app/support/probe.tsx", "../admin/directory-filters"],
    ["app/shop/probe.tsx", "./supplier-attention"],
    ["app/shop/probe.tsx", "../suppliers/model"],
    ["app/fulfillment/probe.tsx", "./booster-workspace"],
    ["app/routes/probe.tsx", "../orders/admin-list"],
    ["app/catalog/probe.tsx", "../operations/overview"],
    ["app/support/forms/probe.tsx", "../staff-controls"],
    ["app/scenes/probe.ts", "../suppliers/model"],
  ]) {
    const messages = await lint(
      file,
      `import probe from "${specifier}";\nexport default probe;\n`,
    );
    assert.equal(messages.length, 1, `${file} importing ${specifier}`);
    assert.match(messages[0], /Staff code stays out of customer bundles/);
  }
  // A dynamic import is caught by check-customer-bundle.mjs instead.
});

test("scene modules keep their own boundary next to the staff one", async () => {
  for (const specifier of ["../identity/api", "../orders/model"])
    assert.match(
      (
        await lint(
          "app/scenes/probe.ts",
          `import probe from "${specifier}";\nexport default probe;\n`,
        )
      ).join(),
      /Scene code receives view models only/,
      specifier,
    );
});

test("type imports, the shared purchase contract and staff modules stay allowed", async () => {
  for (const [file, code] of [
    [
      "app/portal/probe.ts",
      'import type ThreadControls from "../support/staff-controls";\nexport type Probe = typeof ThreadControls;\n',
    ],
    [
      "app/shop/probe.tsx",
      'import { clearPriceIssues } from "../suppliers/feedback";\nexport default clearPriceIssues;\n',
    ],
    [
      "app/orders/probe.tsx",
      'import { clarityOrder } from "./order-clarity-shared";\nexport default clarityOrder;\n',
    ],
    // A same-folder name that is staff only in another folder.
    [
      "app/discounts/probe.tsx",
      'import probe from "./admin-model";\nexport default probe;\n',
    ],
    [
      "app/orders/admin-probe.tsx",
      'import probe from "./admin-workspace";\nexport default probe;\n',
    ],
    [
      "app/admin/probe.ts",
      'import probe from "../support/staff-controls";\nexport default probe;\n',
    ],
  ])
    assert.deepEqual(await lint(file, code), [], file);
});
