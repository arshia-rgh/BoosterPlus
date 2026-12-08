import { expect, it } from "vitest";
import { newsGridLayout } from "./grid-layout";

const pictured = (count: number) => Array.from({ length: count }, () => true);

/** Track spans from 1024 px, with L for the lead's treatment. */
function rows(covers: boolean[], firstPage = true) {
  return newsGridLayout(covers, { firstPage })
    .map((c) => `${c.lead ? "L" : ""}${String(c.span ?? (c.lead ? 8 : 4))}`)
    .join(" ");
}

it("lays out 1 to 8 articles with no empty column before the last row (#115)", () => {
  expect(rows(pictured(1))).toBe("L12");
  expect(rows(pictured(2))).toBe("6 6");
  expect(rows(pictured(3))).toBe("L8 4 4");
  expect(rows(pictured(4))).toBe("6 6 6 6");
  expect(rows(pictured(5))).toBe("L8 4 4 6 6");
  expect(rows(pictured(6))).toBe("L8 4 4 4 4 4");
  expect(rows(pictured(7))).toBe("L8 4 4 6 6 6 6");
  expect(rows(pictured(8))).toBe("L8 4 4 4 4 4 6 6");
});

it("never reshapes a loaded page when the next one is appended", () => {
  const first = newsGridLayout(pictured(24), { firstPage: true });
  expect(first.filter((c) => c.span).length).toBe(0);
  for (const count of [25, 26, 28, 31, 48]) {
    const cells = newsGridLayout(pictured(count), { firstPage: true });
    expect(cells.slice(0, 24)).toEqual(first);
    expect(cells.filter((c) => c.lead && c.span !== 12)).toHaveLength(1);
  }
  // A lone card on a new page is full width with the lead's treatment.
  expect(rows(pictured(25)).split(" ").at(-1)).toBe("L12");
  expect(rows(pictured(26)).split(" ").slice(-2)).toEqual(["6", "6"]);
});

it("keeps the full-width single card for a search, a later page and More news", () => {
  expect(rows(pictured(1), false)).toBe("L12");
  expect(rows([false], false)).toBe("12");
  expect(rows(pictured(6), false)).toBe("4 4 4 4 4 4");
  expect(rows([false, true, true, true, true])).toBe("4 4 4 6 6");
});

it("lets an odd last card span both tracks at 768 px", () => {
  const wide = (count: number, firstPage = true) =>
    newsGridLayout(pictured(count), { firstPage }).map((c) => c.wideMedium);
  expect(wide(3)).toEqual([true, false, false]);
  expect(wide(4)).toEqual([false, false, false, false]);
  expect(wide(6)).toEqual([true, false, false, false, false, true]);
  expect(wide(3, false)).toEqual([false, false, true]);
  // Page one (lead + 23) ends on a wide card that stays wide after Load more.
  expect(
    newsGridLayout(pictured(48), { firstPage: true })[23]?.wideMedium,
  ).toBe(true);
});
