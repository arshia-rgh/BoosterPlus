/**
 * Scene palette (threejs-experience-spec §5.2). Every scene colour is one of
 * these token primitives from `ui/tokens.css`; `palette.test.ts` checks each
 * value against the token file, so no new hex value can enter a scene. No
 * champagne (money) and no violet are listed, so neither can be used.
 */
export const scenePalette = {
  "green-1000": "#030a07",
  "green-950": "#06110d",
  "green-900": "#0c1a15",
  "green-850": "#12241d",
  "green-800": "#1a3027",
  "green-700": "#2a4237",
  "green-300": "#86a094",
  "green-200": "#a9bdb1",
  "green-50": "#eef3ec",
  "jade-400": "#5be3a0",
} as const;

export type SceneColor = keyof typeof scenePalette;

/** `--canvas`: fog and the transparent ground the stage dissolves into. */
export const canvasColor = scenePalette["green-950"];

export function hex(name: SceneColor) {
  // eslint-disable-next-line security/detect-object-injection -- Typed key or numeric index from scene code, never user input.
  return Number.parseInt(scenePalette[name].slice(1), 16);
}
