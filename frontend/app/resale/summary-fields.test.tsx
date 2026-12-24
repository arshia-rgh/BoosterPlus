import { useState } from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { emptyConfiguration, emptyField } from "../catalog/model";
import { submissionSchema } from "../submissions/model";
import { productSchema, type Product } from "./model";
import SummaryFields, { sellerSummary } from "./summary-fields";
import { productIssues } from "./validation";
import {
  FieldValidation,
  useFormValidation,
  type FieldIssue,
} from "../ui/form-validation";

const config = emptyConfiguration("Test game");
config.intake = {
  name: "Intake",
  description: "",
  rules: [],
  fields: [
    {
      ...emptyField("skin_data"),
      type: "cosmetics",
      stage: "order",
      options: [{ key: "collector", label: "Collector", units: 0 }],
    },
  ],
  summary: {
    hero_count: "roster",
    skin_count: "total_skins",
    skin_collection: "skin_data",
    selling_point: "reason",
    has_skins: "skins_present",
  },
};
const submission = submissionSchema.parse({
  submission: {
    id: "submission",
    version: 1,
    title: "Account",
    game: "Test",
    slug: "test",
    state: "accepted",
    created_at: "",
    updated_at: "",
  },
  offer: {
    id: "release",
    game_id: "game",
    slug: "test",
    version: 1,
    paused: false,
    created_at: "",
    configuration: config,
  },
  answers: {
    roster: "125",
    total_skins: "412",
    reason: "Rare skins for EXP mains",
    skin_data: {
      groups: [
        { category: "collector", count: "2", names: ["Aldous", "Yu Zhong"] },
      ],
    },
    private_note: "Do not publish this",
  },
  ownership_notes: "Private ownership notes",
  ownership_declared: true,
  ownership_statement: "authority",
  note: "",
  conversation_id: "chat",
});
const product = productSchema.parse({
  title: "Test",
  description: "A reviewed public account description",
  region: "Europe",
  rank: "Mythic",
  attributes: [],
  media_ids: [],
  currency: "USD",
  amount_minor: "10500",
  commission: {
    version: "account_commission_v1",
    base_minor: "10000",
    fee_minor: "500",
    total_minor: "10500",
  },
  sale_terms: "Complete buyer sale terms",
  transfer_requirements: "Complete buyer transfer terms",
  dispute_terms: "Complete buyer dispute terms",
  acknowledgement_terms: "Complete acknowledgement terms",
  dispute_hours: 168,
  delivery_min_hours: 1,
  delivery_max_hours: 24,
});
it("copies only mapped seller claims after an explicit staff action", () => {
  const change = vi.fn();
  render(
    <SummaryFields product={product} submission={submission} change={change} />,
  );
  expect(change).not.toHaveBeenCalled();
  fireEvent.click(
    screen.getByRole("button", { name: "Use seller’s summary for review" }),
  );
  expect(change).toHaveBeenCalledWith({
    ...product,
    hero_count: 125,
    skin_count: 412,
    selling_point: "Rare skins for EXP mains",
    skin_collection: {
      groups: [
        { category: "Collector", count: "2", names: ["Aldous", "Yu Zhong"] },
      ],
    },
  });
  expect(JSON.stringify(change.mock.calls)).not.toContain("Private ownership");
  expect(JSON.stringify(change.mock.calls)).not.toContain("Do not publish");
});
it("preserves unknown old submissions and supports explicitly declared zero skins", () => {
  const old = structuredClone(submission);
  if (!old.offer.configuration.intake) throw new Error("Missing test intake");
  delete old.offer.configuration.intake.summary;
  expect(sellerSummary(old)).toEqual({});
  const zero = structuredClone(submission);
  delete zero.answers.skin_data;
  zero.answers.skins_present = false;
  expect(sellerSummary(zero).skin_collection).toEqual({ groups: [] });
  expect(
    productIssues({
      ...product,
      hero_count: 0,
      skin_collection: { groups: [] },
    }),
  ).toEqual([]);
});
it("returns precise repair paths for public collection count and names errors", () => {
  const invalid = {
    ...product,
    hero_count: -1,
    selling_point: "x".repeat(181),
    skin_collection: {
      groups: [
        { category: "Collector", count: "3", names: ["Aldous", "Aldous"] },
      ],
    },
  };
  expect(productIssues(invalid).map((i) => i.path)).toEqual(
    expect.arrayContaining([
      "product.hero_count",
      "product.selling_point",
      "product.skin_collection.groups.0.count",
      "product.skin_collection.groups.0.names",
    ]),
  );
});

it("keeps invalid hero input editable until repaired", () => {
  function Editor() {
    const [value, setValue] = useState(product);
    return (
      <SummaryFields product={value} submission={undefined} change={setValue} />
    );
  }
  render(<Editor />);
  const input = screen.getByLabelText("Hero count");
  fireEvent.change(input, { target: { value: "12.5" } });
  expect(input).toHaveValue("12.5");
  expect(input).toHaveAttribute("aria-invalid", "true");
  fireEvent.change(input, { target: { value: "125" } });
  expect(input).toHaveValue("125");
  expect(input).not.toHaveAttribute("aria-invalid");
  fireEvent.change(input, { target: { value: "" } });
  expect(input).toHaveValue("");
});

it("focuses and describes collection-wide errors before the skin groups", async () => {
  function Editor() {
    const [issues, setIssues] = useState<FieldIssue[]>([]);
    const validation = useFormValidation(issues, () => {
      setIssues([]);
    });
    return (
      <FieldValidation.Provider value={validation}>
        <SummaryFields
          product={{
            ...product,
            skin_collection: {
              groups: [
                {
                  category: "Collector",
                  count: "2",
                  names: ["Aldous", "Yu Zhong"],
                },
              ],
            },
          }}
          submission={undefined}
          change={() => {}}
        />
        <button
          onClick={() => {
            setIssues([
              {
                path: "product.skin_collection",
                message: "Use no more than 1,000 skins in total.",
              },
            ]);
          }}
        >
          Validate collection
        </button>
      </FieldValidation.Provider>
    );
  }
  render(<Editor />);
  fireEvent.click(screen.getByRole("button", { name: "Validate collection" }));
  const target = screen.getByRole("group", {
    name: "Skin collection feedback",
  });
  await waitFor(() => {
    expect(target).toHaveFocus();
  });
  expect(target).toHaveAccessibleDescription(
    "Use no more than 1,000 skins in total.",
  );
  expect(
    target.compareDocumentPosition(screen.getByLabelText("Skin category 1")) &
      Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
});

/** What the closed skin row says about the collection. */
const skins = (state: string) =>
  screen.getByRole("button", { name: `Public skin collection · ${state}` });

function Editable({
  initial,
  from,
}: {
  initial: Product;
  from?: typeof submission;
}) {
  const [value, setValue] = useState(initial);
  return (
    <>
      <SummaryFields product={value} submission={from} change={setValue} />
      <output data-testid="saved">{JSON.stringify(value.skin_count)}</output>
      <output data-testid="groups">
        {JSON.stringify(value.skin_collection)}
      </output>
    </>
  );
}
const groups = {
  groups: [
    { category: "Collector", count: "2", names: ["Aldous", "Yu Zhong"] },
  ],
};

it("copies a seller total of 0 and keeps the staff total when the seller gave none", () => {
  const zero = structuredClone(submission);
  zero.answers.total_skins = "0";
  expect(sellerSummary(zero).skin_count).toBe(0);
  const blank = structuredClone(submission);
  delete blank.answers.total_skins;
  expect(sellerSummary(blank)).not.toHaveProperty("skin_count");
  const older = structuredClone(submission);
  const map = older.offer.configuration.intake?.summary;
  if (map) delete map.skin_count;
  expect(sellerSummary(older)).not.toHaveProperty("skin_count");
  expect(sellerSummary(older).hero_count).toBe(125);
  render(<Editable initial={{ ...product, skin_count: 90 }} from={blank} />);
  fireEvent.click(
    screen.getByRole("button", { name: "Use seller’s summary for review" }),
  );
  expect(screen.getByLabelText(/^Total skins/)).toHaveValue("90");
  expect(screen.getByTestId("saved")).toHaveTextContent("90");
});

it("lets staff type a total independent from the named skins", () => {
  render(<Editable initial={{ ...product, skin_collection: groups }} />);
  expect(skins("2 named")).toBeVisible();
  fireEvent.change(screen.getByLabelText(/^Total skins/), {
    target: { value: "412" },
  });
  expect(screen.getByTestId("saved")).toHaveTextContent("412");
  expect(skins("2 of 412 named")).toBeVisible();
  fireEvent.change(screen.getByLabelText(/^Total skins/), {
    target: { value: "1" },
  });
  expect(
    screen.getByText("Total can’t be lower than the 2 skins named below."),
  ).toBeVisible();
  fireEvent.change(screen.getByLabelText(/^Total skins/), {
    target: { value: "12x" },
  });
  expect(screen.getByLabelText(/^Total skins/)).toHaveValue("12x");
  expect(
    screen.getByText("Enter a whole number from 0 to 10,000."),
  ).toBeVisible();
  expect(skins("2 named")).toBeVisible();
  fireEvent.change(screen.getByLabelText(/^Total skins/), {
    target: { value: "" },
  });
  expect(screen.getByTestId("saved")).toBeEmptyDOMElement();
});

it("says on the closed row that there are no skins, and reports quantities it cannot count", () => {
  const view = render(
    <Editable
      initial={{
        ...product,
        skin_collection: {
          groups: [{ category: "Collector", count: "3", names: ["Aldous"] }],
        },
      }}
    />,
  );
  expect(skins("check quantities")).toBeVisible();
  view.unmount();
  render(
    <Editable initial={{ ...product, skin_collection: { groups: [] } }} />,
  );
  expect(skins("no skins")).toBeVisible();
});

it("treats the two skin actions as explicit claims about the total", () => {
  const view = render(<Editable initial={product} />);
  fireEvent.click(skins("not known"));
  fireEvent.click(
    screen.getByRole("button", { name: "Confirm this account has no skins" }),
  );
  expect(screen.getByLabelText(/^Total skins/)).toHaveValue("0");
  expect(screen.getByTestId("groups")).toHaveTextContent('{"groups":[]}');
  fireEvent.click(
    screen.getByRole("button", { name: "Mark skin details as not known" }),
  );
  expect(screen.getByLabelText(/^Total skins/)).toHaveValue("");
  expect(screen.getByTestId("groups")).toBeEmptyDOMElement();
  view.unmount();
  render(
    <Editable
      initial={{ ...product, skin_count: 412, skin_collection: groups }}
    />,
  );
  fireEvent.click(skins("2 of 412 named"));
  fireEvent.click(
    screen.getByRole("button", { name: "Mark skin details as not known" }),
  );
  expect(screen.getByLabelText(/^Total skins/)).toHaveValue("412");
});

it("validates the total beside the other listing facts", () => {
  const path = "product.skin_count";
  const issue = (value: Partial<Product>) =>
    productIssues({ ...product, ...value }).find((i) => i.path === path)
      ?.message;
  expect(issue({ skin_count: 412, skin_collection: groups })).toBeUndefined();
  expect(issue({ skin_count: 2, skin_collection: groups })).toBeUndefined();
  expect(
    issue({ skin_count: 0, skin_collection: { groups: [] } }),
  ).toBeUndefined();
  expect(issue({ skin_count: 1, skin_collection: groups })).toBe(
    "Total can’t be lower than the 2 skins named below.",
  );
  for (const wrong of [-1, 10001, Number.NaN])
    expect(issue({ skin_count: wrong })).toBe(
      "Enter a whole skin total from 0 to 10,000.",
    );
});
