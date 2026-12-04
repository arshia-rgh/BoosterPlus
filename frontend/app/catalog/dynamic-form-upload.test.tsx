import { fireEvent, render, screen } from "@testing-library/react";
import { useEffect } from "react";
import { afterEach, expect, it, vi } from "vitest";
import DynamicForm from "./dynamic-form";
import {
  emptyConfiguration,
  emptyField,
  type Configuration,
  type Service,
} from "./model";

// A chosen image that is still being checked: the control reports busy.
vi.mock("../media/intake-image", () => ({
  default: function BusyImage({
    pending,
  }: {
    pending: (busy: boolean) => void;
  }) {
    useEffect(() => {
      pending(true);
    }, [pending]);
    return <p>Image being checked</p>;
  },
}));
afterEach(() => {
  sessionStorage.clear();
});

const service: Service = {
  key: "boost",
  name: "Boost",
  description: "",
  evaluator: "manual-review-v1",
  rules: [],
  fields: [
    {
      ...emptyField("proof"),
      type: "attachment",
      label: "Rank screenshot",
      stage: "order",
    },
  ],
};
const config: Configuration = {
  ...emptyConfiguration("Test game"),
  services: [service],
};

it("keeps the summary's Review order disabled while a chosen image is still being checked (build-36 run)", async () => {
  render(
    <DynamicForm
      config={config}
      service={service}
      slug="test"
      releaseID="release"
      stage="order"
      journey={{ review: vi.fn(), invalidate: vi.fn(), edit: vi.fn() }}
    />,
  );
  await screen.findByText("Image being checked");
  expect(
    await screen.findByText(
      "Finish checking or remove the selected image before continuing.",
    ),
  ).toBeInTheDocument();
  const continues = screen.getAllByRole("button", { name: "Review order" });
  expect(continues.length).toBeGreaterThan(0);
  for (const button of continues) expect(button).toBeDisabled();
});

it("keeps a field that an optional preference reveals and requires beside it on Details (build-36 run)", async () => {
  const preferences: Service = {
    key: "duo",
    name: "Duo boost",
    description: "",
    evaluator: "manual-review-v1",
    rules: [],
    fields: [
      {
        ...emptyField("mode"),
        label: "Play mode",
        required: true,
        options: [{ key: "solo", label: "Solo", units: 0 }],
      },
      { ...emptyField("restrict"), label: "Single hero", type: "boolean" },
      {
        ...emptyField("hero"),
        label: "Hero",
        options: [{ key: "alpha", label: "Alpha", units: 0 }],
        visible_when: {
          op: "eq",
          field: "restrict",
          values: ["true"],
          children: [],
        },
        required_when: {
          op: "eq",
          field: "restrict",
          values: ["true"],
          children: [],
        },
      },
    ],
  };
  render(
    <DynamicForm
      config={{ ...emptyConfiguration("Test game"), services: [preferences] }}
      service={preferences}
      slug="test"
      releaseID="release"
      stage="order"
      journey={{ review: vi.fn(), invalidate: vi.fn(), edit: vi.fn() }}
    />,
  );
  fireEvent.change(await screen.findByLabelText(/^Single hero/), {
    target: { value: "true" },
  });
  expect(await screen.findByLabelText(/^Hero/)).toBeInTheDocument();
  // Play mode is a Goal answer: it isn't repeated on Details.
  expect(screen.queryByLabelText(/^Play mode/)).not.toBeInTheDocument();
});
