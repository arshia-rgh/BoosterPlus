import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { describe, expect, it } from "vitest";
// The plugin is plain JavaScript outside every tsconfig project, so it is
// loaded by URL at run time and typed here (a .d.mts beside it would be
// linted without type information and stop `npm run lint`).
type PruneModule = {
  default: (options?: {
    materials?: string[];
    unusedPrograms?: string[];
    unusedFeatures?: string[];
  }) => {
    name: string;
    transform: (code: string, id: string) => { code: string } | null;
  };
  medallionMaterials: string[];
  medallionUnusedFeatures: string[];
  pruneShaderChunks: (
    code: string,
    materials?: string[],
  ) => { code: string; kept: string[]; emptied: string[]; guarded: string[] };
  wholeGuard: (text: string) => string | undefined;
};
// A file URL from the working directory (frontend/, as for three below):
// under jsdom, import.meta.url is an http URL.
const pluginUrl = pathToFileURL(resolve("scripts/three-shader-prune.mjs")).href;
const {
  default: threeShaderPrune,
  medallionMaterials,
  medallionUnusedFeatures,
  pruneShaderChunks,
  wholeGuard,
} = (await import(/* @vite-ignore */ pluginUrl)) as PruneModule;

// The installed three, as the medallion review build bundles it.
const source = readFileSync("node_modules/three/build/three.module.js", "utf8");

/** ShaderChunk key → its GLSL, from a module's source. */
function chunks(code: string) {
  const strings = new Map<string, string>();
  for (const match of code.matchAll(
    /^(?:var|const) ([\w$]+) = "((?:[^"\\\n]|\\.)*)";$/gm,
  ))
    strings.set(match[1] ?? "", JSON.parse(`"${match[2] ?? ""}"`) as string);
  const table = code.slice(code.indexOf("const ShaderChunk = {"));
  const result = new Map<string, string>();
  for (const match of table
    .slice(0, table.indexOf("\n};"))
    .matchAll(/^\t(\w+): ([\w$]+),?$/gm))
    result.set(match[1] ?? "", strings.get(match[2] ?? "") ?? "");
  return result;
}
const includes = (glsl: string) =>
  [...glsl.matchAll(/#include <(\w+)>/g)].map((match) => match[1] ?? "");

const before = chunks(source);
const result = pruneShaderChunks(source);
const after = chunks(result.code);

describe("three shader-chunk prune (BT-10b)", () => {
  it("keeps every chunk the medallion programs can reach", () => {
    // standard → physical, basic, lambert (three's shaderIDs).
    const roots = [
      "meshphysical_vert",
      "meshphysical_frag",
      "meshbasic_vert",
      "meshbasic_frag",
      "meshlambert_vert",
      "meshlambert_frag",
      // PMREMGenerator reads this one directly.
      "cube_vert",
    ];
    const reach = new Set<string>();
    const visit = (key: string) => {
      if (reach.has(key) || !before.has(key)) return;
      reach.add(key);
      for (const include of includes(before.get(key) ?? "")) visit(include);
    };
    roots.forEach(visit);
    for (const key of reach) {
      // Either kept unchanged, or a whole-guard chunk for an unused feature.
      if (result.guarded.includes(key)) {
        const guard = wholeGuard(before.get(key) ?? "");
        expect(guard && medallionUnusedFeatures.includes(guard)).toBeTruthy();
        expect(after.get(key)).toBe("");
      } else expect(after.get(key)).toBe(before.get(key));
    }
    for (const key of roots) expect(result.kept).toContain(key);
  });

  it("every include in a kept chunk resolves to a chunk that still exists", () => {
    for (const key of result.kept)
      for (const include of includes(after.get(key) ?? ""))
        expect(after.has(include)).toBe(true);
  });

  it("empties the programs the medallions never compile", () => {
    for (const key of [
      "meshtoon_frag",
      "meshphong_frag",
      "meshmatcap_frag",
      "meshnormal_frag",
      "points_frag",
      "sprite_frag",
      "linedashed_frag",
      "depth_frag",
      "distance_frag",
      "shadow_frag",
      "background_frag",
      "backgroundCube_frag",
      "equirect_frag",
    ])
      expect(after.get(key)).toBe("");
    expect(result.emptied.length).toBeGreaterThan(0);
    // Only shader strings change: the rest of three is untouched.
    const strip = (code: string) =>
      code.replace(/^((?:var|const) [\w$]+ = )"(?:[^"\\\n]|\\.)*";$/gm, "$1");
    expect(strip(result.code)).toBe(strip(source));
  });

  it("keeps the map and environment-map paths the medallion uses", () => {
    for (const key of [
      "map_fragment",
      "map_pars_fragment",
      "envmap_fragment",
      "envmap_physical_pars_fragment",
      "lights_physical_fragment",
      "lights_lambert_fragment",
      "normal_fragment_maps",
      "tonemapping_pars_fragment",
      "colorspace_fragment",
    ])
      expect(after.get(key)).toBe(before.get(key));
  });

  it("fails the build when three's layout changes", () => {
    expect(() => pruneShaderChunks("const x = 1;")).toThrow(
      /no ShaderChunk table/,
    );
    expect(() => pruneShaderChunks(source, ["MeshUnknownMaterial"])).toThrow(
      /no program for MeshUnknownMaterial/,
    );
  });

  it("the plugin rewrites only three's prebuilt module", () => {
    const plugin = threeShaderPrune();
    expect(plugin.transform(source, "/x/node_modules/three/src/Three.js")).toBe(
      null,
    );
    const out = plugin.transform(
      source,
      "/x/node_modules/three/build/three.module.js",
    );
    expect(out?.code).toBe(result.code);
    expect(medallionMaterials).toEqual([
      "MeshStandardMaterial",
      "MeshBasicMaterial",
      "MeshLambertMaterial",
    ]);
  });
});

describe("wholeGuard", () => {
  it("names the define of a chunk that is one guard", () => {
    expect(wholeGuard("#ifdef USE_FOG\n\tfog();\n#endif")).toBe("USE_FOG");
    expect(wholeGuard("#if defined( USE_SKINNING )\n\tskin();\n#endif")).toBe(
      "USE_SKINNING",
    );
    expect(
      wholeGuard("#ifdef USE_X\n#ifdef USE_Y\n\ty();\n#endif\n\tx();\n#endif"),
    ).toBe("USE_X");
  });
  it("refuses branches, trailing code and unguarded chunks", () => {
    expect(wholeGuard("#ifdef USE_X\n\tx();\n#else\n\ty();\n#endif")).toBe(
      undefined,
    );
    expect(wholeGuard("#ifdef USE_X\n\tx();\n#elif defined( Y )\n#endif")).toBe(
      undefined,
    );
    expect(wholeGuard("#ifdef USE_X\n\tx();\n#endif\nvec3 y;")).toBe(undefined);
    expect(wholeGuard("vec3 y;\n#ifdef USE_X\n#endif")).toBe(undefined);
  });
});
