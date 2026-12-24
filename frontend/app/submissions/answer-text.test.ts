import { expect, it } from "vitest";
import { emptyConfiguration, emptyField } from "../catalog/model";
import { createTranslator, loadResources } from "../i18n/runtime";
import { answerText } from "./answer-text";

const field = { ...emptyField("skins"), key: "skins", options: [] };
const french = createTranslator(
  "fr",
  await loadResources("fr", ["experience", "submissions"]),
);
const english = createTranslator();
const config = emptyConfiguration("Game");
type Answer = Parameters<typeof answerText>[1];
const en = (answer: Answer) => answerText(field, answer, config, english, "en");
const fr = (answer: Answer) => answerText(field, answer, config, french, "fr");

it("never leaves a saved answer without words", () => {
  expect(en({ groups: [] })).toBe("No skin groups");
  expect(fr({ groups: [] })).toBe("Aucun groupe de skins");
  expect(en("   ")).toBe("Not provided");
  expect(en("Mythic")).toBe("Mythic");
});

it("reads a yes or no and a count in the page's language", () => {
  const skins = {
    groups: [{ category: "Epic", count: "1234", names: ["Ling"] }],
  };
  expect(en(true)).toBe("Yes");
  expect(fr(true)).toBe("Oui");
  expect(en(skins)).toBe("Epic: 1,234 · Ling");
  expect(fr(skins)).toMatch(/^Epic: 1\s234 · Ling$/);
});
