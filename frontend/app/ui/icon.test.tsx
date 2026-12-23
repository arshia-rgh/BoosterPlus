import { render } from "@testing-library/react";
import { expect, it } from "vitest";
import { readFileSync } from "node:fs";
import names from "./icon-names.json";
import { Icon, type IconName } from "./icon";

it("keeps the sprite, the name list and the type in step", () => {
  const sprite = readFileSync("app/ui/icons.svg", "utf8");
  const ids = [...sprite.matchAll(/<symbol id="([a-z0-9-]+)"/g)].map(
    (match) => match[1],
  );
  expect(ids).toEqual(names);
  // DESIGN.md: 24 px stroke icons, painted on each symbol so <use> gets it.
  const symbols = [...sprite.matchAll(/<symbol [^>]*>/g)].map((m) => m[0]);
  for (const symbol of symbols) {
    expect(symbol).toContain('viewBox="0 0 24 24"');
    expect(symbol).toMatch(
      symbol.includes('-fill"')
        ? /fill="currentColor" stroke="currentColor" stroke-width="1.6"/
        : /fill="none" stroke="currentColor" stroke-width="1.8"/,
    );
  }
  const source = readFileSync("app/ui/icon.tsx", "utf8");
  const block = /export type IconName =([^;]+);/.exec(source)?.[1] ?? "";
  const union = [...block.matchAll(/"([a-z0-9-]+)"/g)].map((m) => m[1]);
  expect(union).toEqual(names);
  // DESIGN §6.10: only the icons the product uses, under 25 KB.
  expect(sprite.length).toBeLessThan(25_000);
});

it("hides decorative icons and names meaningful ones", () => {
  const { container, rerender } = render(<Icon name="house" />);
  const svg = container.querySelector("svg");
  expect(svg).toHaveAttribute("aria-hidden", "true");
  expect(svg?.querySelector("use")?.getAttribute("href")).toMatch(/#house$/);
  rerender(<Icon name={"wallet" satisfies IconName} label="Wallet" />);
  expect(container.querySelector("svg")).toHaveAttribute(
    "aria-label",
    "Wallet",
  );
  expect(container.querySelector("svg")).not.toHaveAttribute("aria-hidden");
});
