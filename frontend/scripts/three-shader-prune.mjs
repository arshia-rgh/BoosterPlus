// Three.js shader-chunk prune (BT-10b, implementation-plan BT-10b and
// docs/redesign/review-2026-11-15/implementation/BT-10b-A.md). A Vite /
// Rolldown plugin used only in the medallion review build
// (VITE_REVIEW_MEDALLIONS=1). Normal builds carry no Three.js at all
// (check-scene-budget.mjs).
//
// Why: WebGLRenderer reads every material's GLSL from two lookup tables
// (ShaderChunk, ShaderLib) by name at run time, so none of it can be
// tree-shaken; a one-coin medallion still bundles every material's shaders
// and lands above R-018's 130 KB gzip cap. The renderer only compiles the
// programs of the materials it draws, so the chunks those programs can never
// reach are emptied here, in three's prebuilt module, at build time.
//
// What is kept, computed rather than hand-listed:
// - the programs of the given material types (three's own material →
//   program map, `shaderIDs`), and every chunk they #include, inside
//   #ifdef branches too, so every define combination of those programs
//   keeps its chunks;
// - every chunk or ShaderLib program that renderer code references directly
//   (outside the two tables), e.g. PMREMGenerator's ShaderChunk.cube_vert
//   and WebGLBackground's ShaderLib.background*, and everything they
//   #include.
// Anything else (other materials, shadow and depth programs, points,
// sprites, lines) is emptied. Drawing a material type that is not listed
// would then fail to compile its shader, so the medallion code uses only
// the listed types; the shader-link check (check-medallion-shaders.mjs)
// compiles every one of them on the real GPU.
//
// The transform throws, failing the build, if three's module no longer has
// the layout it reads (after a three upgrade), rather than shipping a
// partial prune.

/** The material types the medallions draw (rim, face, RoomEnvironment). */
export const medallionMaterials = [
  "MeshStandardMaterial",
  "MeshBasicMaterial",
  "MeshLambertMaterial",
];

/**
 * Renderer programs the medallions never use, although renderer code names
 * them: WebGLBackground draws `background` and `backgroundCube` only when
 * `scene.background` is a texture or cube texture, and the medallion scenes
 * never set one (transparent canvas). The medallion code must keep it so.
 */
export const medallionUnusedPrograms = ["background", "backgroundCube"];

/**
 * Shader features the medallions never enable. A kept chunk whose whole body
 * is one `#ifdef X … #endif` (or `#if defined( X )`) with no top-level
 * `#else` / `#elif`, where X is listed here, is emptied too: three defines X
 * only when the material or renderer uses that feature, so the preprocessor
 * would drop the body anyway. The medallion code must not use any of them:
 * no fog, skinning, morphs, batching or instancing morphs, no logarithmic
 * depth buffer, and no material map other than `map` (no alpha, ao, bump,
 * displacement, emissive, light, metalness, roughness, specular or
 * object-space normal maps), no alpha hash, clearcoat, iridescence or
 * transmission. `map` and the environment map (USE_MAP, USE_ENVMAP) stay.
 */
export const medallionUnusedFeatures = [
  "USE_ALPHAHASH",
  "USE_ALPHAMAP",
  "USE_AOMAP",
  "USE_BATCHING",
  "USE_BUMPMAP",
  "USE_CLEARCOAT",
  "USE_CLEARCOAT_NORMALMAP",
  "USE_DISPLACEMENTMAP",
  "USE_EMISSIVEMAP",
  "USE_FOG",
  "USE_INSTANCING_MORPH",
  "USE_IRIDESCENCE",
  "USE_LIGHTMAP",
  "USE_LOGARITHMIC_DEPTH_BUFFER",
  "USE_METALNESSMAP",
  "USE_MORPHCOLORS",
  "USE_MORPHNORMALS",
  "USE_MORPHTARGETS",
  "USE_NORMALMAP_OBJECTSPACE",
  "USE_ROUGHNESSMAP",
  "USE_SKINNING",
  "USE_SPECULARMAP",
  "USE_TRANSMISSION",
];

/** The define a chunk's whole body is guarded by, if it is one guard. */
export function wholeGuard(text) {
  const lines = text.trim().split("\n");
  const open = /^#(?:ifdef (\w+)|if defined\( ?(\w+) ?\))\s*$/.exec(
    lines[0] ?? "",
  );
  if (!open || lines.at(-1)?.trim() !== "#endif") return;
  let depth = 0;
  for (const [index, line] of lines.entries()) {
    const directive = line.trim();
    if (/^#if/.test(directive)) depth += 1;
    else if (depth === 1 && /^#(?:else|elif)/.test(directive)) return;
    else if (/^#endif/.test(directive)) {
      depth -= 1;
      if (depth === 0 && index !== lines.length - 1) return;
    }
  }
  return depth === 0 ? (open[1] ?? open[2]) : undefined;
}

const stringLine = /^((?:var|const) ([\w$]+) = )"((?:[^"\\\n]|\\.)*)";$/gm;

/** The `start { … }` block, closed at the opening line's indentation. */
function block(code, start, label) {
  const at = code.indexOf(start);
  if (at < 0) throw new Error(`three-shader-prune: no ${label} in three`);
  const from = code.lastIndexOf("\n", at) + 1;
  const indent = code.slice(from, at);
  if (!/^\s*$/.test(indent))
    throw new Error(`three-shader-prune: ${label} is not at a line start`);
  const close = `\n${indent}};`;
  const end = code.indexOf(close, at);
  if (end < 0) throw new Error(`three-shader-prune: ${label} not closed`);
  return {
    from,
    to: end + close.length,
    text: code.slice(from, end + close.length),
  };
}

/**
 * Prunes three's prebuilt module source. Returns the new source and what
 * was kept and emptied (ShaderChunk keys), for tests and the build log.
 */
export function pruneShaderChunks(
  code,
  materials = medallionMaterials,
  unusedPrograms = medallionUnusedPrograms,
  unusedFeatures = medallionUnusedFeatures,
) {
  const strings = new Map();
  for (const match of code.matchAll(stringLine))
    try {
      strings.set(match[2], JSON.parse(`"${match[3]}"`));
    } catch {
      /* Not a plain string literal: never touched. */
    }
  // ShaderChunk: key → variable.
  const chunkTable = block(code, "const ShaderChunk = {", "ShaderChunk table");
  const keyToVar = new Map(
    [...chunkTable.text.matchAll(/^\t(\w+): ([\w$]+),?$/gm)].map((match) => [
      match[1],
      match[2],
    ]),
  );
  // ShaderLib: program → its chunk keys (main table plus late additions
  // such as `ShaderLib.physical = { … };`).
  const libTable = block(code, "const ShaderLib = {", "ShaderLib table");
  const libParts = [libTable];
  for (const match of code.matchAll(/^ShaderLib\.(\w+) = \{$/gm))
    libParts.push(
      block(code.slice(match.index), match[0], `ShaderLib.${match[1]}`),
    );
  const programs = new Map();
  for (const part of libParts) {
    const entries = part.text.startsWith("ShaderLib.")
      ? [[/^ShaderLib\.(\w+)/.exec(part.text)?.[1], part.text]]
      : [...part.text.matchAll(/^\t(\w+): \{$([\s\S]*?)^\t\}/gm)].map(
          (match) => [match[1], match[2]],
        );
    for (const [name, body] of entries)
      if (name)
        programs.set(
          name,
          [...body.matchAll(/ShaderChunk\.(\w+)/g)].map((match) => match[1]),
        );
  }
  // shaderIDs: material type → program.
  const idTable = block(code, "const shaderIDs = {", "shaderIDs table");
  const programOf = new Map(
    [...idTable.text.matchAll(/^\s+(\w+): '(\w+)',?$/gm)].map((match) => [
      match[1],
      match[2],
    ]),
  );

  const roots = new Set();
  for (const material of materials) {
    const program = programOf.get(material);
    const keys = program ? programs.get(program) : undefined;
    if (!keys?.length)
      throw new Error(`three-shader-prune: no program for ${material}`);
    for (const key of keys) roots.add(key);
  }
  // Direct references in renderer code, outside the two tables.
  const outside =
    code.slice(0, chunkTable.from) +
    code.slice(chunkTable.to, libTable.from) +
    code.slice(libTable.to);
  const libRanges = libParts.slice(1).map((part) => part.text);
  let rest = outside;
  for (const text of libRanges) rest = rest.replace(text, "");
  // The chunk definitions themselves are not references: drop them, so a
  // template literal elsewhere can never be read as spanning them.
  const chunkVars = new Set(keyToVar.values());
  rest = rest.replace(stringLine, (line, head, name) =>
    chunkVars.has(name) ? "" : line,
  );
  for (const match of rest.matchAll(/ShaderChunk\.(\w+)/g)) roots.add(match[1]);
  for (const match of rest.matchAll(/ShaderLib\.(\w+)/g))
    if (!unusedPrograms.includes(match[1]))
      for (const key of programs.get(match[1]) ?? []) roots.add(key);
  // Inline shader strings that are not chunks (PMREMGenerator's, …) and the
  // chunks they include.
  const inline = [...strings]
    .filter(([name]) => !chunkVars.has(name))
    .map(([, text]) => text);
  for (const match of rest.matchAll(/`([^`]*#include <[^`]*)`/g))
    inline.push(match[1]);
  for (const text of inline)
    for (const include of text.matchAll(/#include <(\w+)>/g))
      roots.add(include[1]);

  const kept = new Set();
  const visit = (key) => {
    const name = keyToVar.get(key);
    if (!name || kept.has(key)) return;
    kept.add(key);
    for (const include of (strings.get(name) ?? "").matchAll(
      /#include <(\w+)>/g,
    ))
      visit(include[1]);
  };
  for (const key of roots) visit(key);

  // Kept chunks that are wholly one guard for a feature never enabled.
  const guarded = [];
  for (const key of kept) {
    const guard = wholeGuard(strings.get(keyToVar.get(key)) ?? "");
    if (guard && unusedFeatures.includes(guard)) guarded.push(key);
  }
  for (const key of guarded) kept.delete(key);
  const keepVars = new Set([...kept].map((key) => keyToVar.get(key)));
  const emptied = [];
  const pruned = code.replace(stringLine, (line, head, name) => {
    if (!chunkVars.has(name) || keepVars.has(name)) return line;
    for (const [key, value] of keyToVar) if (value === name) emptied.push(key);
    return `${head}"";`;
  });
  return {
    code: pruned,
    kept: [...kept].sort(),
    emptied: emptied.sort(),
    guarded: guarded.sort(),
  };
}

/** The Vite / Rolldown plugin. */
export default function threeShaderPrune({
  materials = medallionMaterials,
  unusedPrograms = medallionUnusedPrograms,
  unusedFeatures = medallionUnusedFeatures,
} = {}) {
  return {
    name: "three-shader-prune",
    transform(code, id) {
      if (!/[\\/]three[\\/]build[\\/]three\.module\.js$/.test(id)) return null;
      const result = pruneShaderChunks(
        code,
        materials,
        unusedPrograms,
        unusedFeatures,
      );
      this.info?.(
        `three-shader-prune: kept ${result.kept.length} shader chunks, emptied ${result.emptied.length}`,
      );
      return { code: result.code, map: null };
    },
  };
}
