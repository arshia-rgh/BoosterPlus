import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";

// Card #461: a sheet that can load before the root sheet repeats the layer
// order from tokens.css; every copy must stay the same.
const statement = /^@layer reset,[^;]*;$/m;

function sheets(dir: string): string[] {
  // eslint-disable-next-line security/detect-non-literal-fs-filename -- walks the repository's own app folder.
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory()
      ? sheets(join(dir, entry.name))
      : entry.name.endsWith(".css")
        ? [join(dir, entry.name)]
        : [],
  );
}

it("repeats the layer order exactly as tokens.css declares it", () => {
  const order = statement.exec(readFileSync("app/ui/tokens.css", "utf8"))?.[0];
  expect(order).toBeDefined();
  const copies = sheets("app")
    // eslint-disable-next-line security/detect-non-literal-fs-filename -- files listed from the app folder.
    .map((file) => [file, statement.exec(readFileSync(file, "utf8"))?.[0]])
    .filter(([, found]) => found);
  // tokens.css and locale-scripts.css; the homepage tool sheets that also
  // carried it went with the tools (card #559).
  expect(copies.map(([file]) => file).sort()).toEqual([
    join("app", "i18n", "locale-scripts.css"),
    join("app", "ui", "tokens.css"),
  ]);
  for (const [file, found] of copies) expect(found, file).toBe(order);
});
