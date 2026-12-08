import { resolveLocalizedText } from "../i18n/message";
import { createTranslator } from "../i18n/runtime";
import { expect, it } from "vitest";
import prepared from "../../tests/fixtures/mlbb-catalog/configuration.json";
import {
  configurationSchema,
  emptyField,
  type Release,
  type Service,
} from "../catalog/model";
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
  expect(isClimbChoice({ service: service.key, answers, example: true })).toBe(
    true,
  );
  const example = climbChoiceHandoff({
    state: { climbChoice: { service: service.key, answers, example: true } },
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
      state: { climbChoice: { service: service.key, answers, example: false } },
      hasDraft: true,
      service,
      config: configuration,
    }),
  ).toBeUndefined();
  expect(
    climbChoiceHandoff({
      state: {
        climbChoice: {
          service: service.key,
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

it("takes a homepage tool's choices only for this service, with known keys and allowed values (card #456)", () => {
  const climb = heroClimbFor(release);
  if (!climb?.example) throw new Error("expected the example climb");
  const answers = { from_rank: climb.example.from, to_rank: climb.example.to };
  const handoff = (choice: unknown) =>
    climbChoiceHandoff({
      state: { climbChoice: choice },
      hasDraft: false,
      service,
      config: configuration,
    });
  expect(isClimbChoice({ answers, example: false })).toBe(false);
  expect(
    handoff({ service: "other", answers, example: false }),
  ).toBeUndefined();
  // One unknown key or value rejects the whole hand-off.
  expect(
    handoff({
      service: service.key,
      answers: { ...answers, price: "1" },
      example: false,
    }),
  ).toBeUndefined();
  expect(
    handoff({
      service: service.key,
      answers: { ...answers, from_rank: "nope" },
      example: false,
    }),
  ).toBeUndefined();
  expect(
    handoff({
      service: service.key,
      answers: { ...answers, to_units: "-1" },
      example: false,
    }),
  ).toBeUndefined();
  expect(
    handoff({
      service: service.key,
      answers: { ...answers, to_units: ["1"] },
      example: false,
    }),
  ).toBeUndefined();
  // Choices without a rank pair still arrive, with their own notice.
  const mode = service.fields.find((field) => field.key === "fulfillment_mode");
  const option = mode?.options[0]?.key;
  if (!option) throw new Error("fixture needs a fulfilment mode");
  const filled = handoff({
    service: service.key,
    answers: { fulfillment_mode: option },
    example: false,
  });
  expect(filled?.answers).toEqual({ fulfillment_mode: option });
  expect(
    filled && resolveLocalizedText(filled.notice, createTranslator()),
  ).toBe("We filled in your choices from the homepage. Change anything below.");
});

it("accepts a tool's yes/no and decimal choices only inside the field's own range (card #456)", () => {
  const tool: Service = {
    key: "duo",
    name: "Duo",
    description: "",
    evaluator: "",
    fields: [
      { ...emptyField("together"), type: "boolean" },
      { ...emptyField("rate"), type: "decimal", min: "0", max: "100" },
    ],
    rules: [],
  };
  const handoff = (answers: Record<string, string>) =>
    climbChoiceHandoff({
      state: { climbChoice: { service: "duo", answers, example: false } },
      hasDraft: false,
      service: tool,
      config: configuration,
    });
  expect(handoff({ together: "true", rate: "55.5" })?.answers).toEqual({
    together: true,
    rate: "55.5",
  });
  expect(handoff({ together: "yes" })).toBeUndefined();
  expect(handoff({ rate: "100.01" })).toBeUndefined();
  expect(handoff({ rate: "1e2" })).toBeUndefined();
});
