import { expect, it } from "vitest";
import kit from "./game-art.json";
import { bannerSources } from "../home/pictures";
import { bandPicture } from "./page-pictures";

// Phones took the 1920 file for the picture at the top (#1118). Which file a
// browser picks is checked in tests/e2e/phone-header-pictures.spec.ts.
it("offers a phone file for every game's header picture (#1118)", () => {
  const games = Object.entries(kit).filter(([, art]) => art.banner);
  expect(games.length).toBeGreaterThan(0);
  for (const [slug, art] of games) {
    const band = bandPicture(slug, true);
    expect(band?.avif, slug).toMatch(/-960\S*\.avif 960w/);
    expect(band?.webp, slug).toMatch(/-960\S*\.webp 960w/);
    // The hub's taller band has its own slice.
    expect(band?.hub.avif, slug).toMatch(/-hub\S*\.avif$/);
    expect(band?.hub.webp, slug).toMatch(/-hub\S*\.webp$/);
    const phone = bannerSources(slug, true)?.phone;
    expect(phone?.avif, slug).toContain(`${art.name}-banner-phone`);
    expect(phone?.webp, slug).toContain(`${art.name}-banner-phone`);
    expect(bannerSources(slug, false)).toBeUndefined();
  }
});
