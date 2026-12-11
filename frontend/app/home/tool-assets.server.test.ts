import { expect, it, vi } from "vitest";

// Card #461: a tool's own sheet is linked in the first HTML, but a sheet the
// route already links in <head> is not linked again.
const read = vi.hoisted(
  () => () =>
    JSON.stringify({
      "app/root.tsx?__react-router-build-client-route": {
        file: "assets/root.js",
        css: ["assets/root.css"],
      },
      "app/routes/home.tsx?__react-router-build-client-route": {
        file: "assets/home.js",
        css: ["assets/home.css"],
        imports: ["_emblem.js"],
      },
      "_emblem.js": { file: "assets/emblem.js", css: ["assets/emblem.css"] },
      "_ladder.js": {
        file: "assets/ladder.js",
        css: ["assets/ladder.css"],
        imports: ["_emblem.js"],
      },
      "app/home/tools/tool-dota-2.tsx": {
        file: "assets/tool-dota-2.js",
        css: ["assets/tool-dota-2.css"],
        imports: ["_ladder.js"],
      },
    }),
);
vi.mock("node:fs", () => ({
  default: { readFileSync: read },
  readFileSync: read,
}));

it("links the tool's sheets that the route does not already link", async () => {
  vi.stubEnv("PROD", true);
  const { toolAssets } = await import("./tool-assets.server");
  expect(toolAssets(["app/home/tools/tool-dota-2.tsx"])).toEqual([
    "/assets/tool-dota-2.js",
    "/assets/ladder.js",
    "/assets/emblem.js",
    "/assets/ladder.css",
    "/assets/tool-dota-2.css",
  ]);
});
