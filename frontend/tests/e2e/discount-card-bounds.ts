import { expect, type Locator } from "@playwright/test";

/** Measure actual glyph ranges, including any ancestor that can clip them. */
export async function expectAccountTextFits(card: Locator) {
  const issues = await card.evaluate((node) => {
    const tokens = [
      ...node.querySelectorAll(
        ".ui-money-number, .ui-money-currency, .account-key-facts dt",
      ),
    ];
    const issues: string[] = [];
    if (!node.querySelector(".ui-money-number"))
      issues.push("Missing numeric price token");
    const copy = node.querySelector(".immersive-copy");
    if (!copy) return ["Missing card copy"];
    const copyBox = copy.getBoundingClientRect();
    const copyStyle = getComputedStyle(copy);
    const left = copyBox.left + parseFloat(copyStyle.paddingLeft);
    const right = copyBox.right - parseFloat(copyStyle.paddingRight);
    for (const token of tokens) {
      const range = document.createRange();
      range.selectNodeContents(token);
      const rects = [...range.getClientRects()];
      if (rects.length !== 1) issues.push(`${token.textContent}: split token`);
      for (const rect of rects) {
        if (rect.left < left - 1 || rect.right > right + 1)
          issues.push(`${token.textContent}: outside copy bounds`);
        for (
          let ancestor = token.parentElement;
          ancestor;
          ancestor = ancestor.parentElement
        ) {
          const style = getComputedStyle(ancestor);
          const box = ancestor.getBoundingClientRect();
          const clipLeft = box.left + ancestor.clientLeft;
          const clipRight = clipLeft + ancestor.clientWidth;
          const clipTop = box.top + ancestor.clientTop;
          const clipBottom = clipTop + ancestor.clientHeight;
          if (
            /(hidden|clip|auto|scroll)/.test(style.overflowX) &&
            (rect.left < clipLeft - 1 || rect.right > clipRight + 1)
          )
            issues.push(
              `${token.textContent}: horizontally clipped by ${ancestor.className}`,
            );
          if (
            /(hidden|clip)/.test(style.overflowY) &&
            (rect.top < clipTop - 1 || rect.bottom > clipBottom + 1)
          )
            issues.push(
              `${token.textContent}: vertically clipped by ${ancestor.className}`,
            );
        }
      }
    }
    return issues;
  });
  expect(issues).toEqual([]);
}
