import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

// Card #632: one shared rule colours every placeholder; the browser grey fails
// contrast on --surface-sunken. `--text-subtle` is measured in DESIGN §3.4.
it("draws every placeholder in --text-subtle", () => {
  expect(readFileSync("app/ui/base.css", "utf8")).toMatch(
    /\n {2}::placeholder \{\s*color: var\(--text-subtle\);\s*opacity: 1;\s*\}/,
  );
});
