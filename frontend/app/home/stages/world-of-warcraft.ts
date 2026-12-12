import type { Stage } from "../stage";

export const stage: Stage = {
  sentence: {
    key: "page.heroSentence.worldOfWarcraft",
    defaults: "Raid, dungeon and leveling boosts for <game>{{game}}</game>.",
    claims: ["boost"],
  },
  aperture: "cinema-21x9",
  aperturePlacement: "in-hero",
  art: "wow",
  // Card #465: WoW's own custom-boost answer and first sell step.
  copy: {
    "page.defaultFaq.customBoost.answer":
      "page.gameCopy.worldOfWarcraft.customBoostAnswer",
    "page.submitItWithScreenshotsAndASkins":
      "page.gameCopy.worldOfWarcraft.sellStep1",
  },
};
