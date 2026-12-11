// Test-only fixture (card #461): a medal catalog shaped like Dota 2's, with
// invented names (publisher names are staff supply, never code). Eight
// medals with stars 1-5, the last without stars, a `role` reference and one
// other estimate-stage field. No prices.
import {
  emptyField,
  type Configuration,
  type Field,
  type Reference,
  type Service,
} from "../../../app/catalog/model";
import type { ToolView } from "../../../app/home/tool-view";

export const medalNames = [
  "Wanderer",
  "Sentinel",
  "Vanguard",
  "Paragon",
  "Champion",
  "Exalted",
  "Celestial Warden",
  "Ascendant",
];

const field = (key: string, extra: Partial<Field>): Field => ({
  ...emptyField(key),
  label: key,
  ...extra,
});

export function medalService(role = true): Service {
  return {
    key: "medal_boost",
    name: "Medal boost",
    description: "",
    evaluator: "rank-v1",
    fields: [
      field("from_medal", {
        label: "Current medal",
        type: "rank",
        reference: "medals",
      }),
      field("from_stars", {
        label: "Current stars",
        type: "integer",
        min: "0",
        max: "5",
        required: true,
      }),
      field("to_medal", {
        label: "Goal medal",
        type: "rank",
        reference: "medals",
      }),
      field("to_stars", {
        label: "Goal stars",
        type: "integer",
        min: "0",
        max: "5",
      }),
      ...(role
        ? [
            field("position", {
              label: "Position",
              type: "radio",
              reference: "positions",
            }),
          ]
        : []),
      field("region", {
        label: "Region",
        type: "select",
        options: [
          { key: "eu", label: "Europe", units: 0 },
          { key: "sea", label: "Southeast Asia", units: 0 },
        ],
      }),
    ],
    rules: [
      {
        key: "climb",
        kind: "progression",
        message: "",
        from: "from_medal",
        to: "to_medal",
        from_units: "from_stars",
        to_units: "to_stars",
      },
    ],
  };
}

export const medalReferences: Reference[] = [
  {
    key: "medals",
    label: "Medals",
    kind: "rank",
    options: medalNames.map((label, index) => ({
      key: `medal_${String(index + 1)}`,
      label,
      units: index === medalNames.length - 1 ? 0 : 5,
      unit_start: 1,
    })),
  },
  {
    key: "positions",
    label: "Positions",
    kind: "role",
    options: ["Carry", "Mid", "Offlane", "Support"].map((label) => ({
      key: label.toLowerCase(),
      label,
      units: 0,
    })),
  },
];

export function medalView(role = true): ToolView {
  return {
    slug: "dota-2",
    services: [medalService(role)],
    config: { references: medalReferences },
  };
}

/** The configuration the configurator reads, for the hand-off. */
export function medalConfiguration(): Configuration {
  return {
    schema_version: 1,
    name: "Dota 2",
    description: "",
    asset: "",
    asset_alt: "",
    reviewed: true,
    references: medalReferences,
    services: [medalService()],
    packages: [],
    faqs: [],
  };
}
