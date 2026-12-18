import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { expect, it, vi } from "vitest";
import {
  RoutingReview,
  type RoutingReviewProps,
  type RoutingProductReview,
} from "./routing-review";

function fixture(): RoutingReviewProps {
  const fields = [
    {
      id: "player",
      label: "Customer Player ID",
      kind: "text" as const,
      required: true,
      secret: false,
    },
    {
      id: "zone",
      label: "Customer Server ID",
      kind: "text" as const,
      required: true,
      secret: false,
    },
  ] as const;
  const match = (value: string) => ({
    product: value,
    offer: value,
    state: "matches" as const,
  });
  return {
    viewer: { identityKey: "staff-one", portal: "admin", role: "owner" },
    snapshotKey: "catalog-review-7",
    offer: {
      id: "offer-86",
      revision: 7,
      source: "fazercards",
      title: "86 Diamonds · Global",
      fields: [
        { ...fields[0], id: "player_id", label: "Player ID" },
        { ...fields[1], id: "server_id", label: "Server ID" },
      ],
    },
    products: [
      {
        id: "product-86",
        revision: 4,
        title: "86 Diamonds · Global",
        fields,
        comparison: {
          game: match("Mobile Legends"),
          edition: match("Bang Bang"),
          benefit: match("Diamonds"),
          units: match("86"),
          region: match("Global"),
          delivery: match("Instant top-up"),
          conditions: match("Standard purchase; no first-purchase bonus"),
          quantity: match("One pack"),
        },
        pricing: {
          mode: "markup",
          markupBPS: 1500,
          overrideMinor: "",
          highestReviewedUnitCostUSD: "4.00",
          publishedMinor: "500",
        },
      },
    ],
    onCancel: vi.fn(),
    onSave: vi.fn().mockResolvedValue("saved"),
  };
}
function product(value: RoutingReviewProps) {
  const first = value.products[0];
  if (!first) throw new Error("Fixture needs a product");
  return first;
}
function compare() {
  fireEvent.change(screen.getByLabelText("PLAYORA product"), {
    target: { value: "product-86" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Continue" }));
}
function mapInputs() {
  for (const checkbox of screen.getAllByRole("checkbox")) {
    if (!(checkbox as HTMLInputElement).disabled) fireEvent.click(checkbox);
  }
  fireEvent.change(screen.getByLabelText(/^Player ID/), {
    target: { value: "player" },
  });
  fireEvent.change(screen.getByLabelText(/^Server ID/), {
    target: { value: "zone" },
  });
}
function reviewPrice() {
  compare();
  mapInputs();
  fireEvent.click(screen.getByRole("button", { name: "Continue" }));
}
function save() {
  fireEvent.click(
    screen.getByRole("checkbox", { name: /I reviewed this offer/ }),
  );
  fireEvent.click(screen.getByRole("button", { name: "Save private review" }));
}

it("allows a positive sub-dollar unit override when its minimum-quantity total covers source cost", async () => {
  const props = fixture(),
    original = product(props);
  props.products = [
    {
      ...original,
      pricing: {
        ...original.pricing,
        mode: "fixed",
        overrideMinor: "25",
        highestReviewedUnitCostUSD: "0.20",
        catalogQuantity: "10",
      },
    },
  ];
  render(<RoutingReview {...props} />);
  reviewPrice();
  expect(screen.getByText("Imported total · quantity 10")).toBeVisible();
  expect(screen.getByText("USD 2.50")).toBeVisible();
  save();
  await waitFor(() => {
    expect(props.onSave).toHaveBeenCalledWith(
      expect.objectContaining({
        pricing: { mode: "fixed", markupBPS: 1500, overrideMinor: "25" },
      }),
    );
  });
});

it("does not let a bounded fixed unit price create an over-limit total", () => {
  const props = fixture(),
    original = product(props);
  props.products = [
    {
      ...original,
      pricing: {
        ...original.pricing,
        mode: "fixed",
        overrideMinor: "999999999999",
        highestReviewedUnitCostUSD: "0.20",
        catalogQuantity: "10",
      },
    },
  ];
  render(<RoutingReview {...props} />);
  reviewPrice();
  save();
  expect(screen.getByRole("alert")).toHaveTextContent(
    "reference total cannot exceed",
  );
  expect(props.onSave).not.toHaveBeenCalled();
});

it.each([
  null,
  { identityKey: "customer", portal: "customer", role: "owner" },
  { identityKey: "booster", portal: "booster", role: "booster" },
  { identityKey: "staff", portal: "admin", role: "support" },
  { identityKey: "", portal: "admin", role: "owner" },
])(
  "does not render private source or cost evidence for an unauthorized viewer: %j",
  (viewer) => {
    const props = fixture();
    const { container } = render(<RoutingReview {...props} viewer={viewer} />);
    expect(container).toBeEmptyDOMElement();
    expect(props.onSave).not.toHaveBeenCalled();
  },
);

it("starts with no guessed product or inputs and separates link review from purchasing", () => {
  render(<RoutingReview {...fixture()} />);
  expect(screen.getByLabelText("PLAYORA product")).toHaveValue("");
  expect(screen.getByText("Purchasing is managed separately")).toBeVisible();
  expect(
    screen.getByText(/FazerCards digital codes are not enabled for purchase/),
  ).toBeVisible();
  expect(
    screen.queryByRole("button", { name: /publish|enable|purchase/i }),
  ).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Continue" }));
  expect(screen.getByRole("alert")).toHaveTextContent(
    "Choose the PLAYORA product",
  );
  expect(screen.getByRole("alert")).toHaveFocus();
  compare();
  expect(screen.getByLabelText(/^Player ID/)).toHaveValue("");
  expect(
    screen.getByRole("checkbox", { name: "Confirm game" }),
  ).not.toBeChecked();
});

it("saves exact reviewed revisions, renamed fields and one product markup without publishing", async () => {
  const props = fixture();
  render(<RoutingReview {...props} />);
  reviewPrice();
  expect(screen.getByText("USD 4.60")).toBeVisible();
  expect(screen.getByText("USD 5.00")).toBeVisible();
  fireEvent.click(screen.getByText("How purchasing works"));
  expect(
    screen.getByText(/selected source is never replaced automatically/),
  ).toBeVisible();
  save();
  await waitFor(() =>
    expect(screen.getByText("Private review saved")).toBeVisible(),
  );
  expect(props.onSave).toHaveBeenCalledExactlyOnceWith({
    snapshotKey: "catalog-review-7",
    productID: "product-86",
    productRevision: 4,
    offerID: "offer-86",
    offerRevision: 7,
    confirmedFacts: [
      "game",
      "edition",
      "benefit",
      "units",
      "region",
      "delivery",
      "conditions",
      "quantity",
    ],
    inputs: [
      { fieldID: "player", providerFieldID: "player_id" },
      { fieldID: "zone", providerFieldID: "server_id" },
    ],
    pricing: { mode: "markup", markupBPS: 1500, overrideMinor: "" },
  });
  expect(
    screen.getByText("Publication and purchasing controls are unchanged."),
  ).toBeVisible();
});

it.each(["different", "unknown"] as const)(
  "blocks %s region evidence rather than permitting an equivalence override",
  (state) => {
    const props = fixture(),
      original = product(props);
    props.products = [
      {
        ...original,
        comparison: {
          ...original.comparison,
          region: {
            product: "Global",
            offer: "Indonesia",
            state,
            explanation: "The source region is not the product region.",
          },
        },
      },
    ];
    render(<RoutingReview {...props} />);
    compare();
    expect(
      screen.getByText("The source region is not the product region."),
    ).toBeVisible();
    expect(
      screen.getByRole("checkbox", { name: "Confirm region" }),
    ).toBeDisabled();
    mapInputs();
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Region needs review");
    expect(props.onSave).not.toHaveBeenCalled();
  },
);

it("requires a bijection and keeps duplicate field mapping errors actionable", () => {
  render(<RoutingReview {...fixture()} />);
  compare();
  mapInputs();
  fireEvent.change(screen.getByLabelText(/^Server ID/), {
    target: { value: "player" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Continue" }));
  expect(screen.getByRole("alert")).toHaveTextContent(
    "Use each customer field only once",
  );
  fireEvent.change(screen.getByLabelText(/^Server ID/), {
    target: { value: "zone" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Continue" }));
  expect(screen.getByLabelText("Markup (%)")).toBeVisible();
});

it("never maps an unprotected customer field into a protected supplier input", () => {
  const props = fixture();
  props.offer = {
    ...props.offer,
    fields: props.offer.fields.map((field) => ({ ...field, secret: true })),
  };
  render(<RoutingReview {...props} />);
  compare();
  const options = within(screen.getByLabelText(/^Player ID/)).getAllByRole(
    "option",
  );
  expect(options).toHaveLength(1);
  expect(options[0]).toHaveTextContent("Choose customer field");
  expect(
    screen.getByText(/constants and transformations are not supported/),
  ).toBeVisible();
});

it("holds different form shapes, including optional fields", () => {
  const props = fixture();
  props.offer = {
    ...props.offer,
    fields: [
      ...props.offer.fields,
      {
        id: "username",
        label: "Username",
        kind: "text",
        required: false,
        secret: false,
      },
    ],
  };
  render(<RoutingReview {...props} />);
  compare();
  mapInputs();
  fireEvent.click(screen.getByRole("button", { name: "Continue" }));
  expect(screen.getByRole("alert")).toHaveTextContent("different fields");
  expect(props.onSave).not.toHaveBeenCalled();
});

it("preserves a fixed override and prevents a private price below known source cost", async () => {
  const props = fixture(),
    original = product(props);
  props.products = [
    {
      ...original,
      pricing: { ...original.pricing, mode: "fixed", overrideMinor: "625" },
    },
  ];
  render(<RoutingReview {...props} />);
  reviewPrice();
  expect(screen.getByLabelText("Price rule")).toHaveValue("fixed");
  expect(screen.getByLabelText("Unit price (USD)")).toHaveValue("6.25");
  fireEvent.change(screen.getByLabelText("Unit price (USD)"), {
    target: { value: "3.99" },
  });
  save();
  expect(screen.getByRole("alert")).toHaveTextContent("at least USD 4.00");
  expect(screen.getByLabelText("Unit price (USD)")).toHaveAttribute(
    "aria-invalid",
    "true",
  );
  expect(props.onSave).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText("Unit price (USD)"), {
    target: { value: "4.00" },
  });
  save();
  await waitFor(() => {
    expect(props.onSave).toHaveBeenCalledOnce();
  });
  expect(props.onSave).toHaveBeenCalledWith(
    expect.objectContaining({
      pricing: { mode: "fixed", markupBPS: 1500, overrideMinor: "400" },
    }),
  );
});

it("requires reviewed cost evidence without treating the reference as a live quote", () => {
  const props = fixture(),
    original = product(props);
  props.products = [
    {
      ...original,
      pricing: { ...original.pricing, highestReviewedUnitCostUSD: null },
    },
  ];
  render(<RoutingReview {...props} />);
  reviewPrice();
  save();
  expect(screen.getByRole("alert")).toHaveTextContent(
    "Refresh reviewed source costs",
  );
  expect(props.onSave).not.toHaveBeenCalled();
});

it("shows exact decimal markup changes and validates malformed or excessive percentages", () => {
  render(<RoutingReview {...fixture()} />);
  reviewPrice();
  fireEvent.change(screen.getByLabelText("Markup (%)"), {
    target: { value: "12.50" },
  });
  expect(screen.getByText("USD 4.50")).toBeVisible();
  fireEvent.change(screen.getByLabelText("Markup (%)"), {
    target: { value: "1001" },
  });
  save();
  expect(screen.getByRole("alert")).toHaveTextContent("0 to 1,000%");
});

it("saves an exact positive sub-dollar markup total without raising it to USD 1", async () => {
  const props = fixture(),
    original = product(props);
  props.products = [
    {
      ...original,
      pricing: {
        ...original.pricing,
        highestReviewedUnitCostUSD: "0.120000",
        markupBPS: 0,
      },
    },
  ];
  render(<RoutingReview {...props} />);
  reviewPrice();
  expect(screen.getByText("USD 0.12")).toBeVisible();
  save();
  await waitFor(() => {
    expect(props.onSave).toHaveBeenCalledWith(
      expect.objectContaining({
        pricing: { mode: "markup", markupBPS: 0, overrideMinor: "" },
      }),
    );
  });
  expect(screen.queryByText("USD 1.00")).not.toBeInTheDocument();
});

it("saves a sub-dollar fixed total that covers the exact source cost", async () => {
  const props = fixture(),
    original = product(props);
  props.products = [
    {
      ...original,
      pricing: {
        ...original.pricing,
        mode: "fixed",
        overrideMinor: "40",
        highestReviewedUnitCostUSD: "0.345",
      },
    },
  ];
  render(<RoutingReview {...props} />);
  reviewPrice();
  expect(screen.getByText("USD 0.40")).toBeVisible();
  save();
  await waitFor(() => {
    expect(props.onSave).toHaveBeenCalledWith(
      expect.objectContaining({
        pricing: { mode: "fixed", markupBPS: 1500, overrideMinor: "40" },
      }),
    );
  });
});

it.each(["0", "0.34"])(
  "rejects a zero or below-cost fixed total of USD %s",
  (fixed) => {
    const props = fixture(),
      original = product(props);
    props.products = [
      {
        ...original,
        pricing: {
          ...original.pricing,
          mode: "fixed",
          overrideMinor: "40",
          highestReviewedUnitCostUSD: "0.345",
        },
      },
    ];
    render(<RoutingReview {...props} />);
    reviewPrice();
    fireEvent.change(screen.getByLabelText("Unit price (USD)"), {
      target: { value: fixed },
    });
    save();
    expect(screen.getByRole("alert")).toHaveTextContent(
      fixed === "0" ? "Enter a USD price" : "must be at least USD 0.35",
    );
    expect(props.onSave).not.toHaveBeenCalled();
  },
);

it.each([
  ["0.004", "USD 0.01"],
  ["0.401", "USD 0.41"],
])("rejects sub-dollar markup rounding below cost %s", (cost, minimum) => {
  const props = fixture(),
    original = product(props);
  props.products = [
    {
      ...original,
      pricing: {
        ...original.pricing,
        highestReviewedUnitCostUSD: cost,
        markupBPS: 0,
      },
    },
  ];
  render(<RoutingReview {...props} />);
  reviewPrice();
  save();
  expect(screen.getByRole("alert")).toHaveTextContent(`total below ${minimum}`);
  expect(props.onSave).not.toHaveBeenCalled();
});

it("rejects rounding below exact supplier cost instead of changing the markup result", () => {
  const props = fixture(),
    original = product(props);
  props.products = [
    {
      ...original,
      pricing: {
        ...original.pricing,
        highestReviewedUnitCostUSD: "4.001",
        markupBPS: 0,
      },
    },
  ];
  render(<RoutingReview {...props} />);
  reviewPrice();
  save();
  expect(screen.getByRole("alert")).toHaveTextContent("total below USD 4.01");
  expect(props.onSave).not.toHaveBeenCalled();
});

it("preserves 18 fractional digits in a unit-cost reference", () => {
  const props = fixture(),
    original = product(props);
  props.products = [
    {
      ...original,
      pricing: {
        ...original.pricing,
        highestReviewedUnitCostUSD: "4.000000000000000001",
      },
    },
  ];
  render(<RoutingReview {...props} />);
  reviewPrice();
  expect(screen.getByText("USD 4.000000000000000001")).toBeVisible();
  expect(screen.getByText("USD 4.60")).toBeVisible();
  expect(screen.getByText("Imported total · quantity 1")).toBeVisible();
  expect(
    screen.getByText(
      /stated minimum quantity and imported costs, not a live quote/,
    ),
  ).toBeVisible();
});

it.each([Number.NaN, Number.POSITIVE_INFINITY, -1, 100001, 1500.5])(
  "rejects malformed retained markup in fixed mode: %s",
  (markupBPS) => {
    const props = fixture(),
      original = product(props);
    props.products = [
      {
        ...original,
        pricing: {
          ...original.pricing,
          mode: "fixed",
          overrideMinor: "600",
          markupBPS,
        },
      },
    ];
    render(<RoutingReview {...props} />);
    reviewPrice();
    save();
    expect(screen.getByRole("alert")).toHaveTextContent(
      "saved markup is invalid",
    );
    expect(props.onSave).not.toHaveBeenCalled();
  },
);

it("rejects a markup-derived amount exceeding the backend minor-unit limit", () => {
  const props = fixture(),
    original = product(props);
  props.products = [
    {
      ...original,
      pricing: {
        ...original.pricing,
        highestReviewedUnitCostUSD: "9999999999.99",
      },
    },
  ];
  render(<RoutingReview {...props} />);
  reviewPrice();
  save();
  expect(screen.getByRole("alert")).toHaveTextContent(
    "cannot exceed USD 9999999999.99",
  );
  expect(props.onSave).not.toHaveBeenCalled();
});

it("bounds fixed prices at twelve positive minor digits", async () => {
  const props = fixture(),
    original = product(props);
  props.products = [
    {
      ...original,
      pricing: { ...original.pricing, mode: "fixed", overrideMinor: "600" },
    },
  ];
  render(<RoutingReview {...props} />);
  reviewPrice();
  expect(screen.getByLabelText("Unit price (USD)")).toHaveAttribute(
    "maxlength",
    "13",
  );
  fireEvent.change(screen.getByLabelText("Unit price (USD)"), {
    target: { value: "10000000000" },
  });
  save();
  expect(screen.getByRole("alert")).toHaveTextContent(
    "cannot exceed USD 9999999999.99",
  );
  expect(props.onSave).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText("Unit price (USD)"), {
    target: { value: "9999999999.99" },
  });
  save();
  await waitFor(() => {
    expect(props.onSave).toHaveBeenCalledWith(
      expect.objectContaining({
        pricing: {
          mode: "fixed",
          markupBPS: 1500,
          overrideMinor: "999999999999",
        },
      }),
    );
  });
});

it("resets selections for refreshed evidence or another staff identity", () => {
  const props = fixture();
  const { rerender } = render(<RoutingReview {...props} />);
  reviewPrice();
  rerender(<RoutingReview {...props} snapshotKey="catalog-review-8" />);
  expect(screen.getByLabelText("PLAYORA product")).toHaveValue("");
  compare();
  rerender(
    <RoutingReview
      {...props}
      snapshotKey="catalog-review-8"
      viewer={{
        identityKey: "another-admin",
        portal: "admin",
        role: "administrator",
      }}
    />,
  );
  expect(screen.getByLabelText("PLAYORA product")).toHaveValue("");
  rerender(<RoutingReview {...props} viewer={null} />);
  expect(screen.queryByText("Private supplier review")).not.toBeInTheDocument();
});

it("retains Back navigation but clears confirmations and mappings when the chosen product changes", () => {
  const props = fixture(),
    other: RoutingProductReview = {
      ...product(props),
      id: "another-product",
      title: "Another private draft",
    };
  props.products = [...props.products, other];
  render(<RoutingReview {...props} />);
  reviewPrice();
  fireEvent.click(screen.getByRole("button", { name: "Back" }));
  expect(screen.getByRole("checkbox", { name: "Confirm game" })).toBeChecked();
  fireEvent.click(screen.getByRole("button", { name: "Back" }));
  fireEvent.change(screen.getByLabelText("PLAYORA product"), {
    target: { value: "another-product" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Continue" }));
  expect(
    screen.getByRole("checkbox", { name: "Confirm game" }),
  ).not.toBeChecked();
  expect(screen.getByLabelText(/^Player ID/)).toHaveValue("");
});

it("allows one save at a time, announces stale revisions and retains review selections", async () => {
  let finish: (value: "saved" | "stale" | "failed") => void = () => {};
  const props = fixture();
  props.onSave = vi.fn(
    () =>
      new Promise<"saved" | "stale" | "failed">((resolve) => {
        finish = resolve;
      }),
  );
  render(<RoutingReview {...props} />);
  reviewPrice();
  save();
  expect(
    screen.getByRole("button", { name: "Saving review…" }),
  ).toHaveAttribute("aria-disabled", "true");
  fireEvent.click(screen.getByRole("button", { name: "Saving review…" }));
  expect(props.onSave).toHaveBeenCalledOnce();
  await act(async () => {
    finish("stale");
    await Promise.resolve();
  });
  expect(screen.getByRole("alert")).toHaveTextContent(
    "reload the latest offer",
  );
  expect(screen.getByLabelText("Markup (%)")).toHaveValue("15");
});

it("does not reveal exception bodies or private transport diagnostics", async () => {
  const props = fixture();
  props.onSave = vi
    .fn()
    .mockRejectedValue(new Error("private-provider-token-example"));
  render(<RoutingReview {...props} />);
  reviewPrice();
  save();
  await waitFor(() =>
    expect(screen.getByRole("alert")).toHaveTextContent(
      "save could not be confirmed",
    ),
  );
  expect(
    screen.queryByText(/private-provider-token-example/),
  ).not.toBeInTheDocument();
});
