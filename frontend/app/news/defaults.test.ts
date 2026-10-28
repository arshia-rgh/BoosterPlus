import { expect, it } from "vitest";
import { articleDefaults, emptyDefinition } from "./model";

it("uses title-derived bounded URLs and a stable fallback for non-Latin titles", () => {
  for (const [title, slug] of [
    ["MLBB: New Hero & Guide!", "mlbb-new-hero-guide"],
    ["2026 Patch Notes", "article-2026-patch-notes"],
    ["راهنمای بازی", "article-fixture-id"],
    ["   ", ""],
    ["word ".repeat(30), "word-".repeat(20).replace(/-$/, "")],
  ]) {
    const result = articleDefaults(
      { ...emptyDefinition, title: title ?? "", author: "", reviewed: true },
      "fixture-id",
    );
    expect(result.slug).toBe(slug);
    expect(result.author).toBe("PLAYORA Editorial Team");
    expect(result.reviewed).toBe(false);
  }
});
it("preserves explicit URL, credit and review when no defaults are needed", () => {
  const value = {
    ...emptyDefinition,
    title: "New title",
    slug: "old-url",
    author: "Named editor",
    reviewed: true,
  };
  expect(articleDefaults(value, "fixture-id")).toEqual(value);
});
