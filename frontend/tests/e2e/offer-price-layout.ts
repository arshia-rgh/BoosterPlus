import type { Page } from "@playwright/test";

/**
 * #1038 (DESIGN §6.7, §6.8): on an offer staff picked, no amount breaks
 * between currency and figure, each amount stays inside its card, the new
 * price keeps the card's last line, and the struck old price is
 * `--text-subtle` at regular weight. Returns what is wrong; empty passes.
 */
export async function offerPriceProblems(
  page: Page,
  prefix: "game" | "home",
  // A one-column card too narrow for an amount: only its number stays whole.
  lastResort = false,
) {
  await page.evaluate(() => document.fonts.ready);
  return page.evaluate(
    ([prefix, lastResort]) => {
      const problems: string[] = [];
      const rows = [
        ...document.querySelectorAll(`.${prefix}-offer-money[data-picked]`),
      ];
      if (!rows.length) problems.push("no picked offer on the page");
      const probe = document.createElement("span");
      probe.style.color = "var(--text-subtle)";
      document.body.append(probe);
      const subtle = getComputedStyle(probe).color;
      probe.remove();
      // The lines an amount's visible text takes; a flex item is one box
      // however it wraps, so count the text's own line boxes.
      const lines = (amount: Element) => {
        const tops = new Set<number>();
        const walker = document.createTreeWalker(amount, NodeFilter.SHOW_TEXT);
        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
          if (node.parentElement?.closest(".visually-hidden")) continue;
          const range = document.createRange();
          range.selectNodeContents(node);
          for (const rect of range.getClientRects())
            if (rect.width > 0) tops.add(Math.round(rect.top));
        }
        return tops.size;
      };
      for (const row of rows) {
        const amounts = [...row.querySelectorAll(`.${prefix}-amount`)];
        const now = amounts[0];
        if (!now) {
          problems.push(`no amount in "${row.textContent}"`);
          continue;
        }
        const card = row.closest("li")?.getBoundingClientRect();
        for (const amount of amounts) {
          const whole = lastResort
            ? amount.querySelector(".ui-money-number")
            : amount;
          if (!whole || lines(whole) !== 1)
            problems.push(`amount breaks: "${amount.textContent}"`);
          const box = amount.getBoundingClientRect();
          if (card && (box.left < card.left || box.right > card.right))
            problems.push(`amount outside its card: "${amount.textContent}"`);
        }
        const last = now.getBoundingClientRect().bottom;
        for (const part of row.querySelectorAll(
          `.${prefix}-amount, .${prefix}-offer-meta`,
        ))
          // 2 px: baseline alignment leaves smaller text a little higher.
          if (part.getBoundingClientRect().bottom > last + 2)
            problems.push(`below the price: "${part.textContent}"`);
        const old = row.querySelector("del");
        if (old) {
          const style = getComputedStyle(old);
          if (style.color !== subtle)
            problems.push(`old price colour ${style.color}, not ${subtle}`);
          if (style.fontWeight !== "400")
            problems.push(`old price weight ${style.fontWeight}`);
        }
      }
      return problems;
    },
    [prefix, lastResort] as const,
  );
}

/**
 * The offer grid's columns, and what DESIGN §12 expects from its row's
 * width: the drawn count, two below 36rem and one below 18rem (#1038).
 */
export async function offerColumns(page: Page, grid: string, drawn: number) {
  return page.locator(grid).evaluate((element, drawn) => {
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
    // The container query measures the row's content box.
    const parent = element.parentElement;
    const style = parent ? getComputedStyle(parent) : null;
    const row =
      parent && style
        ? parent.clientWidth -
          parseFloat(style.paddingInlineStart) -
          parseFloat(style.paddingInlineEnd)
        : 0;
    return {
      columns: getComputedStyle(element).gridTemplateColumns.split(" ").length,
      expected: row < 18 * rem ? 1 : row < 36 * rem ? 2 : drawn,
    };
  }, drawn);
}
