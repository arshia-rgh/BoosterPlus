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

/**
 * Card #573 layout fit for the staff ledger tables (`.staff-t` in
 * `.staff-table-wrap`; tableFitProblems covers the older `.data-table`):
 * nothing scrolls sideways or pokes past the viewport, no table is wider
 * than its wrapper (whose scrollbar is hidden), no cell clips its text, and
 * column heads wrap only between words. Returns every problem found.
 */
export function staffFitProblems(page: Page) {
  return page.evaluate(() => {
    const problems: string[] = [];
    const describe = (element: Element) =>
      `${element.tagName.toLowerCase()}.${(element.getAttribute("class") ?? "").trim().split(/\s+/).join(".")}`;
    if (document.documentElement.scrollWidth > innerWidth)
      problems.push("page scrolls sideways");
    for (const wrap of document.querySelectorAll<HTMLElement>(
      ".staff-table-wrap",
    ))
      if (wrap.scrollWidth > wrap.clientWidth + 1)
        problems.push(
          `table wider than its wrapper by ${String(wrap.scrollWidth - wrap.clientWidth)} px`,
        );
    for (const cell of document.querySelectorAll<HTMLElement>(
      "table.staff-t td",
    ))
      if (
        cell.getClientRects().length &&
        cell.scrollWidth > cell.clientWidth + 1
      )
        problems.push(
          `cell "${cell.dataset.label ?? ""}" clips "${cell.textContent.trim().slice(0, 40)}"`,
        );
    for (const head of document.querySelectorAll("table.staff-t thead th")) {
      if (!head.getClientRects().length) continue;
      const walker = document.createTreeWalker(head, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        for (const match of (node.textContent ?? "").matchAll(/\S+/g)) {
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
    for (const element of document.querySelectorAll("main *")) {
      // Tab rows and table wrappers scroll on purpose; captions are clipped.
      if (element.closest(".staff-tabs, .staff-table-wrap, caption")) continue;
      const rect = element.getBoundingClientRect();
      if (rect.width < 2 || rect.height < 2) continue;
      if (rect.right > innerWidth + 1 || rect.left < -1)
        problems.push(`${describe(element)} spills past the viewport`);
    }
    return [...new Set(problems)];
  });
}
