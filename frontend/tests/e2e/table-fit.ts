import type { Page } from "@playwright/test";

/**
 * D7 and round 29: from 1280 an admin table fits its region (no sideways
 * scroll region there), keeps its sticky header under the page header, and
 * its headers and reference buttons wrap only between words. Returns every
 * problem found, so a failing check names them all.
 */
export function tableFitProblems(page: Page) {
  return page.evaluate(() => {
    const problems: string[] = [];
    if (document.documentElement.scrollWidth > innerWidth)
      problems.push("page scrolls sideways");
    const tables = [...document.querySelectorAll(".data-table table")];
    if (!tables.length) problems.push("no data table");
    for (const table of tables) {
      const region = table.closest(".data-table-region");
      if (!region) {
        problems.push("table outside its region");
        continue;
      }
      const spill =
        table.getBoundingClientRect().right -
        region.getBoundingClientRect().right;
      if (spill > 1)
        problems.push(`table spills ${String(Math.round(spill))} px`);
      const head = table.querySelector<HTMLElement>("thead th");
      if (head && getComputedStyle(head).position !== "sticky")
        problems.push("header not sticky");
      for (const cell of table.querySelectorAll(
        "thead th, .identity-ref-button",
      )) {
        const walker = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT);
        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
          const text = node.textContent ?? "";
          for (const match of text.matchAll(/\S+/g)) {
            const range = document.createRange();
            range.setStart(node, match.index);
            range.setEnd(node, match.index + match[0].length);
            const lines = new Set(
              [...range.getClientRects()].map((rect) => Math.round(rect.top)),
            );
            if (lines.size > 1) problems.push(`"${match[0]}" breaks mid-word`);
          }
        }
      }
    }
    return problems;
  });
}
