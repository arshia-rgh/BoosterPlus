import type { Stage } from "../stage";

export const stage: Stage = {
  sentence: {
    key: "page.heroSentence.dota2",
    defaults: "Medal boosts for <game>{{game}}</game>.",
    // #461: two lines at 14ch in every catalog, so the 4:5 picture ends on
    // the first screen at 1440 × 900.
    claims: ["boost"],
  },
  aperture: "portrait-4x5",
  aperturePlacement: "in-hero",
  art: "dota",
  copy: {},
};
