import { expect, it } from "vitest";
import { gameMetadata } from "./metadata";
import { releaseSchema, emptyConfiguration } from "./model";
it("uses only configured canonical origin and published game metadata", () => {
  const data = {
    ...releaseSchema.parse({
      id: "release",
      game_id: "game",
      slug: "game",
      version: 1,
      paused: false,
      created_at: "2026-09-28T00:00:00Z",
      configuration: emptyConfiguration("Game"),
    }),
    public_origin: "https://example.test",
  };
  expect(gameMetadata({ loaderData: data })).toContainEqual({
    tagName: "link",
    rel: "canonical",
    href: "https://example.test/games/game",
  });
  expect(
    gameMetadata({ loaderData: { ...data, public_origin: null } }).some(
      (v) => "rel" in v,
    ),
  ).toBe(false);
  expect(gameMetadata()).toContainEqual({ name: "robots", content: "noindex" });
});

it("never puts a not-open game's catalog description in the meta description (card #370)", () => {
  const off = (["boost", "accounts", "shop", "news"] as const).map(
    (service) => ({
      service,
      state: "off" as const,
      description: "",
      reason: "",
    }),
  );
  const release = (paused: boolean, state: "off" | "active") => ({
    ...releaseSchema.parse({
      id: "release",
      game_id: "game",
      slug: "game",
      version: 1,
      paused,
      created_at: "2026-09-28T00:00:00Z",
      configuration: {
        ...emptyConfiguration("Game"),
        description: "Boosting is not available for Game yet.",
        discovery: {
          capabilities: off.map((item) =>
            item.service === "news" ? { ...item, state } : item,
          ),
        },
      },
    }),
    public_origin: null,
  });
  const description = (data: ReturnType<typeof release>) =>
    gameMetadata({ loaderData: data }).find(
      (tag) => "name" in tag && tag.name === "description",
    );
  // Every service off, or news only: not open, so no description at all.
  expect(description(release(false, "off"))).toBeUndefined();
  expect(description(release(false, "active"))).toBeUndefined();
  // Paused as a whole but never opened: still no promise (review round 2).
  expect(description(release(true, "off"))).toBeUndefined();
  // A paused game that had a service keeps its description.
  const pausedOpen = release(true, "off");
  pausedOpen.configuration.discovery = {
    capabilities: off.map((item) =>
      item.service === "boost"
        ? { ...item, state: "paused" as const, reason: "Paused." }
        : item,
    ),
  };
  expect(description(pausedOpen)).toEqual({
    name: "description",
    content: "Boosting is not available for Game yet.",
  });
});
