import { resolveLocalizedText } from "../i18n/message";
import { createTranslator } from "../i18n/runtime";
import { expect, it } from "vitest";
import prepared from "../../tests/fixtures/mlbb-catalog/configuration.json";
import { configurationSchema, type Release } from "../catalog/model";
import { climbChoiceHandoff } from "../catalog/climb-choice";
import { heroClimbFor, isClimbChoice } from "./hero-climb";

const configuration = configurationSchema.parse(prepared.configuration);
const release = {
  id: "release-1",
  slug: "mobile-legends",
  configuration,
} as Release;
const service = configuration.services[0];
if (!service) throw new Error("fixture needs a service");

it("cuts the climb down to its four rank fields and their option list", () => {
  const climb = heroClimbFor(release);
  expect(climb?.service.fields.map((field) => field.key)).toEqual([
    "from_rank",
    "from_units",
    "to_rank",
    "to_units",
  ]);
  expect(climb?.service.rules.map((rule) => rule.kind)).toEqual([
    "progression",
  ]);
  expect(climb?.config.references.map((ref) => ref.key)).toEqual(["ranks"]);
  expect(climb?.example).toBeDefined();
  // Region, server and hours have no default: the hero can never price.
  expect(climb?.priced).toBe(false);
  expect(climb?.defaults).toEqual({});
});

it("prices in the hero only when every other required estimate input has a default", () => {
  const relaxed = {
    ...release,
    configuration: {
      ...configuration,
      services: [
        {
          ...service,
          fields: service.fields.map((field) =>
            [
              "region",
              "server",
              "delivery_min_hours",
              "delivery_max_hours",
            ].includes(field.key)
              ? { ...field, required: false }
              : field.key === "fulfillment_mode"
                ? { ...field, default: field.options[0]?.key ?? "x" }
                : field,
          ),
        },
      ],
    },
  };
  const climb = heroClimbFor(relaxed);
  expect(climb?.priced).toBe(true);
  expect(Object.keys(climb?.defaults ?? {})).toEqual(["fulfillment_mode"]);
});

it("hands over only a valid climb, and says when it is the example", () => {
  const climb = heroClimbFor(release);
  if (!climb?.example) throw new Error("expected the example climb");
  const answers = { from_rank: climb.example.from, to_rank: climb.example.to };
  expect(isClimbChoice({ answers, example: true })).toBe(true);
  const example = climbChoiceHandoff({
    state: { climbChoice: { answers, example: true } },
    hasDraft: false,
    service,
    config: configuration,
  });
  // PR-3 (uxpro round 6 F-1): the goal stars arrive as a visible 0, as a
  // fresh pick gives them; the current stars stay empty.
  expect(example?.answers).toEqual({ ...answers, to_units: "0" });
  expect(
    example && resolveLocalizedText(example.notice, createTranslator()),
  ).toBe(
    "We filled in the example climb, Epic V to Legend V. Change anything below.",
  );
  // A saved draft wins; a goal at or below the current rank is ignored.
  expect(
    climbChoiceHandoff({
      state: { climbChoice: { answers, example: false } },
      hasDraft: true,
      service,
      config: configuration,
    }),
  ).toBeUndefined();
  expect(
    climbChoiceHandoff({
      state: {
        climbChoice: {
          answers: { from_rank: answers.to_rank, to_rank: answers.from_rank },
          example: false,
        },
      },
      hasDraft: false,
      service,
      config: configuration,
    }),
  ).toBeUndefined();
});
