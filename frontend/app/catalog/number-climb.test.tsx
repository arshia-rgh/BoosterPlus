import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { expect, it } from "vitest";
import {
  emptyConfiguration,
  emptyField,
  type Answers,
  type Service,
} from "./model";
import { BoostConfigurationFields } from "./boost-preferences";
import { goalIssues, goalSummaryValues, goalWaiting } from "./number-climb";
import { Input } from "./dynamic-form";
import { isRankGoalField } from "./rank-units";
import { PricingEditor } from "./pricing-editor";
import { NumberStepper } from "../ui/number-stepper";

// Synthetic fields and bounds: not publisher MMR ranges or prices (card #458).
const config = emptyConfiguration("Synthetic game");
const service: Service = {
  key: "mmr",
  name: "MMR",
  description: "",
  evaluator: "pricing-v1",
  fields: [
    {
      ...emptyField("mmr_from"),
      label: "Current MMR",
      type: "integer",
      max: "5999",
    },
    {
      ...emptyField("mmr_to"),
      label: "Target MMR",
      type: "integer",
      min: "1",
      max: "6000",
    },
  ],
  rules: [
    {
      key: "up",
      kind: "numeric_progression",
      message: "Choose a higher target.",
      from: "mmr_from",
      to: "mmr_to",
      from_units: "",
      to_units: "",
    },
  ],
  pricing: {
    currency: "USD",
    base_minor: "0",
    minimum_minor: "1",
    maximum_minor: "999999",
    cases: [],
    rules: [
      {
        key: "climb",
        label: "MMR climb",
        kind: "fixed",
        value: "",
        field: "",
        from: "",
        to: "",
        from_units: "",
        to_units: "",
        intervals: [],
      },
    ],
  },
};

function Pair() {
  const [values, setValues] = useState<Answers>({ mmr_from: "1900" });
  return (
    <>
      <BoostConfigurationFields
        preferences={false}
        countingHelp={false}
        issues={[]}
        fields={service.fields}
        service={service}
        config={config}
        values={values}
        slug="synthetic"
        enhanced
        renderField={(field, presentation) => (
          <Input
            key={field.key}
            presentation={presentation}
            field={field}
            config={config}
            value={values[field.key]}
            change={(value) => {
              if (typeof value === "string")
                setValues((old) => ({ ...old, [field.key]: value }));
            }}
            required={field.required}
            error={undefined}
          />
        )}
      />
      <output aria-label="Answers">{JSON.stringify(values)}</output>
    </>
  );
}

it("draws a number climb as two keyboard steppers in the goal", () => {
  expect(service.fields.every((f) => isRankGoalField(service, f))).toBe(true);
  render(<Pair />);
  const [from, to] = screen.getAllByRole("spinbutton");
  if (!from || !to) throw new Error("Missing number pair");
  expect(screen.getByLabelText(/Current MMR.*0–5,999/)).toBe(from);
  expect(screen.getByLabelText(/Target MMR.*1–6,000/)).toBe(to);
  fireEvent.keyDown(from, { key: "ArrowUp" });
  fireEvent.keyDown(to, { key: "ArrowDown" });
  // An empty stepper starts at its minimum.
  expect(
    JSON.parse(screen.getByLabelText("Answers").textContent || "{}"),
  ).toEqual({ mmr_from: "1901", mmr_to: "1" });
  fireEvent.change(to, { target: { value: "2100" } });
  fireEvent.keyDown(to, { key: "ArrowUp" });
  expect(
    JSON.parse(screen.getByLabelText("Answers").textContent || "{}"),
  ).toEqual({ mmr_from: "1901", mmr_to: "2101" });
});

it("stops the Goal step on an empty or lower target number", () => {
  const enter = { path: "mmr_to", message: "Enter a value." };
  // Optional numbers raise nothing until both are answered.
  expect(goalIssues(service, config, {})).toEqual([]);
  const required = {
    ...service,
    fields: service.fields.map((field) => ({ ...field, required: true })),
  };
  expect(goalIssues(required, config, {})).toEqual([
    { path: "mmr_from", message: "Enter a value." },
    enter,
  ]);
  expect(goalIssues(required, config, { mmr_from: "10" })).toEqual([enter]);
  // The estimate card keeps its general prompt for an empty number; a
  // filled but wrong one is named there.
  expect(
    goalWaiting(goalIssues(required, config, {}), required, {}),
  ).toBeUndefined();
  expect(
    goalWaiting(
      goalIssues(required, config, { mmr_from: "10", mmr_to: "9" }),
      required,
      { mmr_from: "10", mmr_to: "9" },
    ),
  ).toBe("Choose a higher target.");
  // An empty start is skipped, so the target's own problem is named.
  const offTarget = { mmr_to: "6025" };
  expect(
    goalWaiting(goalIssues(required, config, offTarget), required, offTarget),
  ).toBe("Enter a number from 1 to 6,000.");
  // Every bad end is named at once, as on the server.
  expect(goalIssues(required, config, { mmr_from: "6000" })).toEqual([
    { path: "mmr_from", message: "Enter a number from 0 to 5,999." },
    enter,
  ]);
  for (const to of ["10", "9"])
    expect(
      goalIssues(required, config, { mmr_from: "10", mmr_to: to }),
    ).toEqual([{ path: "mmr_to", message: "Choose a higher target." }]);
  expect(
    goalIssues(required, config, { mmr_from: "10", mmr_to: "11" }),
  ).toEqual([]);
  // The summary never echoes a target that is not higher.
  for (const to of ["10", "9"])
    expect(
      goalSummaryValues(service, config, { mmr_from: "10", mmr_to: to }),
    ).toEqual({ mmr_from: "10" });
  // A number outside its bounds or step is never echoed either.
  const stepped = {
    ...service,
    fields: service.fields.map((field) =>
      field.key === "mmr_to" ? { ...field, min: "25", step: "25" } : field,
    ),
  };
  for (const to of ["6025", "60", "x"])
    expect(
      goalSummaryValues(stepped, config, { mmr_from: "10", mmr_to: to }),
    ).toEqual({ mmr_from: "10" });
  // The current number is checked against its own bounds too; a valid
  // target is then kept, since an off-bounds start is not compared.
  expect(
    goalSummaryValues(stepped, config, { mmr_from: "6000", mmr_to: "6000" }),
  ).toEqual({ mmr_to: "6000" });
  expect(
    goalSummaryValues(stepped, config, { mmr_from: "10", mmr_to: "50" }),
  ).toEqual({ mmr_from: "10", mmr_to: "50" });
  // An end outside its bounds or step is named, as the server would; the
  // climb is not compared.
  expect(
    goalIssues(required, config, { mmr_from: "6000", mmr_to: "6000" }),
  ).toEqual([{ path: "mmr_from", message: "Enter a number from 0 to 5,999." }]);
  expect(
    goalIssues(
      {
        ...required,
        fields: required.fields.map((field) =>
          field.key === "mmr_to" ? { ...field, min: "25", step: "25" } : field,
        ),
      },
      config,
      { mmr_from: "10", mmr_to: "2010" },
    ),
  ).toEqual([
    { path: "mmr_to", message: "Use steps of 25, such as 2,000 or 2,025." },
  ]);
  // Leading zeros and over 12 digits are refused by the server, never echoed.
  for (const to of ["0050", "1234567890123"])
    expect(
      goalSummaryValues(service, config, { mmr_from: "10", mmr_to: to }),
    ).toEqual({ mmr_from: "10" });
  expect(
    goalSummaryValues(service, config, { mmr_from: "10", mmr_to: "11" }),
  ).toEqual({ mmr_from: "10", mmr_to: "11" });
  // A rule whose condition does not match is skipped, as on the server.
  const conditional = {
    ...required,
    rules: required.rules.map((rule) => ({
      ...rule,
      when: { op: "eq", field: "mmr_from", values: ["99"], children: [] },
    })),
  };
  expect(
    goalIssues(conditional, config, { mmr_from: "10", mmr_to: "9" }),
  ).toEqual([]);
  expect(
    goalSummaryValues(conditional, config, { mmr_from: "10", mmr_to: "9" }),
  ).toEqual({ mmr_from: "10", mmr_to: "9" });
  // The condition gates only the comparison; required ends still count.
  expect(goalIssues(conditional, config, {})).toHaveLength(2);
  // A hidden end is not compared.
  const hidden = {
    ...required,
    fields: required.fields.map((field) =>
      field.key === "mmr_to"
        ? {
            ...field,
            visible_when: {
              op: "eq",
              field: "mmr_from",
              values: ["99"],
              children: [],
            },
          }
        : field,
    ),
  };
  expect(goalIssues(hidden, config, { mmr_from: "10", mmr_to: "9" })).toEqual(
    [],
  );
  // required_when counts as required while it matches.
  const requiredWhen = {
    ...service,
    fields: service.fields.map((field) => ({
      ...field,
      required_when: {
        op: "eq",
        field: "mmr_from",
        values: ["10"],
        children: [],
      },
    })),
  };
  expect(goalIssues(requiredWhen, config, { mmr_from: "10" })).toEqual([enter]);
  // Near the top only the lower allowed number is offered, and a value that
  // is not a number names the range.
  const steppedRequired = {
    ...required,
    fields: required.fields.map((field) =>
      field.key === "mmr_to" ? { ...field, min: "25", step: "25" } : field,
    ),
  };
  expect(
    goalIssues(
      {
        ...steppedRequired,
        fields: steppedRequired.fields.map((field) =>
          field.key === "mmr_to" ? { ...field, max: "5990" } : field,
        ),
      },
      config,
      { mmr_from: "10", mmr_to: "5980" },
    ),
  ).toEqual([{ path: "mmr_to", message: "Use steps of 25, such as 5,975." }]);
  expect(
    goalIssues(steppedRequired, config, { mmr_from: "10", mmr_to: "x" }),
  ).toEqual([{ path: "mmr_to", message: "Enter a number from 25 to 6,000." }]);
  // An order-stage pair is not checked on the Goal step; the server checks it.
  const later = {
    ...required,
    fields: required.fields.map((field) => ({
      ...field,
      stage: "order" as const,
    })),
  };
  expect(goalIssues(later, config, {})).toEqual([]);
  expect(goalIssues(later, config, { mmr_from: "10", mmr_to: "9" })).toEqual(
    [],
  );
});

it("snaps an off-step number to its neighbours by keyboard", () => {
  function Stepper({ start, min }: { start: string; min: number }) {
    const [value, setValue] = useState(start);
    return (
      <NumberStepper
        id={`target-${String(min)}`}
        label="Target"
        value={value}
        min={min}
        max={6000}
        step={25}
        change={setValue}
      />
    );
  }
  const { unmount } = render(<Stepper start="2010" min={25} />);
  const input = screen.getByRole("spinbutton");
  fireEvent.keyDown(input, { key: "ArrowUp" });
  expect(input).toHaveProperty("value", "2025");
  fireEvent.keyDown(input, { key: "ArrowUp" });
  expect(input).toHaveProperty("value", "2050");
  fireEvent.change(input, { target: { value: "2010" } });
  fireEvent.keyDown(input, { key: "ArrowDown" });
  expect(input).toHaveProperty("value", "2000");
  unmount();
  // Steps count from the minimum, as on the server: 10, 35, 60…
  render(<Stepper start="30" min={10} />);
  const offset = screen.getByRole("spinbutton");
  fireEvent.keyDown(offset, { key: "ArrowUp" });
  expect(offset).toHaveProperty("value", "35");
  fireEvent.change(offset, { target: { value: "30" } });
  fireEvent.keyDown(offset, { key: "ArrowDown" });
  expect(offset).toHaveProperty("value", "10");
});

it("edits contiguous price bands and keeps prices exact", () => {
  function Editor() {
    const [current, setCurrent] = useState(service);
    return (
      <>
        <PricingEditor
          service={current}
          config={config}
          path="services.0"
          change={(patch) => {
            setCurrent({ ...current, ...patch });
          }}
        />
        <output aria-label="Saved pricing">
          {JSON.stringify(current.pricing?.rules[0])}
        </output>
      </>
    );
  }
  render(<Editor />);
  fireEvent.click(screen.getByText("MMR climb · fixed"));
  const saved = () =>
    JSON.parse(screen.getByLabelText("Saved pricing").textContent || "{}") as {
      kind: string;
      from: string;
      to: string;
      bands: { from: number; to: number; point_minor: string }[];
    };
  fireEvent.change(screen.getByLabelText("Price operation"), {
    target: { value: "numeric_bands" },
  });
  fireEvent.change(screen.getByLabelText("Starting number field"), {
    target: { value: "mmr_from" },
  });
  fireEvent.change(screen.getByLabelText("Target number field"), {
    target: { value: "mmr_to" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Add band" }));
  fireEvent.change(screen.getByLabelText("Band end"), {
    target: { value: "2000" },
  });
  fireEvent.change(screen.getByLabelText(/Price per point/), {
    target: { value: "0.015" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Add band" }));
  expect(saved()).toMatchObject({
    kind: "numeric_bands",
    from: "mmr_from",
    to: "mmr_to",
    bands: [
      { from: 0, to: 2000, point_minor: "1.5" },
      { from: 2000, to: 2001, point_minor: "" },
    ],
  });
  fireEvent.click(screen.getByRole("button", { name: "Remove band 2" }));
  expect(saved().bands).toHaveLength(1);
  fireEvent.change(screen.getByLabelText("Price operation"), {
    target: { value: "fixed" },
  });
  expect(saved().bands).toBeUndefined();
});
