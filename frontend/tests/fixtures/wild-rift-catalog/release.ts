// Test-only fixture (card #464): a Wild Rift release shaped like the one
// staff will publish (O5): tiers with divisions, marks per tier, Master and
// above without marks. The names and counts are fixture values, never staff
// supply; the configuration around them is the Mobile Legends fixture's.
import { configurationSchema, type Release } from "../../../app/catalog/model";
import prepared from "../mlbb-catalog/configuration.json";

const tiers: [name: string, marks: number][] = [
  ["Iron", 3],
  ["Bronze", 3],
  ["Silver", 3],
  ["Gold", 4],
  ["Platinum", 4],
  ["Emerald", 5],
  ["Diamond", 5],
];
const options = [
  ...tiers.flatMap(([name, units]) =>
    ["IV", "III", "II", "I"].map((division) => ({
      label: `${name} ${division}`,
      units,
    })),
  ),
  // The longest published name in the fixture is "Grandmaster".
  ...["Master", "Grandmaster", "Challenger"].map((label) => ({
    label,
    units: 0,
  })),
].map((option, index) => ({ key: `wr_${String(index)}`, ...option }));

const configuration = configurationSchema.parse({
  ...prepared.configuration,
  name: "Wild Rift",
  references: prepared.configuration.references.map((reference) =>
    reference.key === "ranks" ? { ...reference, options } : reference,
  ),
});

export const wildRiftRelease = {
  id: "release-wr",
  slug: "wild-rift",
  configuration,
} as Release;
