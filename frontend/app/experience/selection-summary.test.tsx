import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { expect, it } from "vitest";
import SelectionSummary, { selectedLabel } from "./selection-summary";
import { emptyConfiguration, emptyField, type Service } from "../catalog/model";
it("opens compact details with a named native modal and a close control", () => {
  const beforeShow = Object.getOwnPropertyDescriptor(
    HTMLDialogElement.prototype,
    "showModal",
  );
  const beforeClose = Object.getOwnPropertyDescriptor(
    HTMLDialogElement.prototype,
    "close",
  );
  Object.defineProperty(HTMLDialogElement.prototype, "showModal", {
    configurable: true,
    value: function (this: HTMLDialogElement) {
      this.open = true;
    },
  });
  Object.defineProperty(HTMLDialogElement.prototype, "close", {
    configurable: true,
    value: function (this: HTMLDialogElement) {
      this.open = false;
    },
  });
  try {
    render(
      <SelectionSummary
        config={emptyConfiguration("Game")}
        service={{
          key: "boost",
          name: "Boost",
          description: "",
          evaluator: "manual-review-v1",
          fields: [],
          rules: [],
        }}
        values={{}}
        stage="estimate"
        fixed={false}
        compact
        state="estimated"
        priceDetails={<p>USD 25.00</p>}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Price & selections" }));
    const modal = screen.getByRole("dialog", { name: "Price & selections" });
    expect(modal).toHaveTextContent("USD 25.00");
    expect(modal).toHaveTextContent("Your provisional estimate is shown here");
    fireEvent.click(
      within(modal).getByRole("button", { name: "Close details" }),
    );
    expect(screen.queryByRole("dialog")).toBeNull();
  } finally {
    for (const [name, descriptor] of [
      ["showModal", beforeShow],
      ["close", beforeClose],
    ] as const) {
      if (descriptor)
        Object.defineProperty(HTMLDialogElement.prototype, name, descriptor);
      else Reflect.deleteProperty(HTMLDialogElement.prototype, name);
    }
  }
});
it("uses labels, handles false and zero, and does not duplicate private or hidden fields", () => {
  const config = emptyConfiguration("Any game");
  const service: Service = {
    key: "boost",
    name: "Boost",
    description: "",
    evaluator: "manual-review-v1",
    rules: [],
    fields: [
      {
        ...emptyField("rank"),
        type: "rank",
        label: "Starting rank",
        options: [{ key: "low", label: "Entry tier", units: 0 }],
      },
      { ...emptyField("solo"), type: "boolean", label: "Single hero" },
      { ...emptyField("stars"), type: "integer", label: "Stars" },
      {
        ...emptyField("hidden"),
        label: "Hidden hero",
        visible_when: {
          op: "eq",
          field: "solo",
          values: ["true"],
          children: [],
        },
      },
      {
        ...emptyField("note"),
        type: "short_text",
        label: "Private note",
        stage: "order",
      },
      {
        ...emptyField("player"),
        type: "short_text",
        label: "Player ID",
        stage: "fulfillment",
      },
    ],
  };
  render(
    <SelectionSummary
      config={config}
      service={service}
      values={{
        rank: "low",
        solo: false,
        stars: "0",
        hidden: "Secret",
        note: "Private message",
        player: "Account identifier",
      }}
      stage="order"
      fixed={false}
    />,
  );
  const summary = within(
    screen.getByRole("complementary", { name: "Selection summary" }),
  );
  expect(summary.getByText("Entry tier")).toBeVisible();
  expect(summary.getByText("No")).toBeVisible();
  expect(summary.getByText("0")).toBeVisible();
  expect(summary.getByRole("progressbar")).toHaveAttribute("value", "4");
  expect(summary.getByRole("progressbar")).toHaveAttribute("max", "4");
  for (const text of [
    "Secret",
    "Hidden hero",
    "Private message",
    "Private note",
    "Account identifier",
    "Player ID",
  ])
    expect(summary.queryByText(text)).not.toBeInTheDocument();
});
it("formats multiselect labels and empty values without inventing choices", () => {
  expect(selectedLabel(["a", "b"], [{ key: "a", label: "Alpha" }])).toBe(
    "Alpha, b",
  );
  expect(selectedLabel([], [])).toBe("Not selected");
  expect(selectedLabel(undefined, [])).toBe("Not selected");
  expect(selectedLabel("", [])).toBe("Not selected");
  expect(selectedLabel(true, [])).toBe("Yes");
});

it("counts only the buyer's editable delivery details for a fixed package and does not repeat its presets", () => {
  render(
    <SelectionSummary
      config={emptyConfiguration("Game")}
      service={{
        key: "boost",
        name: "Boost",
        description: "",
        evaluator: "manual-review-v1",
        rules: [],
        fields: [
          {
            ...emptyField("rank"),
            type: "rank",
            label: "Fixed rank",
            options: [{ key: "high", label: "High rank", units: 1 }],
          },
          {
            ...emptyField("region"),
            type: "select",
            label: "Delivery region",
            stage: "order",
            options: [{ key: "eu", label: "Europe", units: 0 }],
          },
          {
            ...emptyField("player"),
            type: "short_text",
            label: "Player ID",
            stage: "order",
          },
        ],
      }}
      values={{ rank: "high", region: "eu", player: "" }}
      stage="order"
      fixed
      editableFields={["region", "player"]}
    />,
  );
  expect(screen.getByText("1 of 2 details added")).toBeVisible();
  expect(
    screen.getByRole("progressbar", { name: "Details added" }),
  ).toHaveAttribute("max", "2");
  expect(screen.queryByText("High rank")).toBeNull();
  expect(screen.queryByText("Fixed rank")).toBeNull();
  expect(screen.queryByText("Europe")).toBeNull();
});

it("lets phones open the details from the estimate itself (04 §5.2)", () => {
  const before = Object.getOwnPropertyDescriptor(
    HTMLDialogElement.prototype,
    "showModal",
  );
  Object.defineProperty(HTMLDialogElement.prototype, "showModal", {
    configurable: true,
    value: function (this: HTMLDialogElement) {
      this.open = true;
    },
  });
  const service = {
    key: "boost",
    name: "Boost",
    description: "",
    evaluator: "manual-review-v1",
    fields: [],
    rules: [],
  };
  try {
    const view = render(
      <SelectionSummary
        config={emptyConfiguration("Game")}
        service={service}
        values={{}}
        stage="estimate"
        fixed={false}
        compact
        barEstimate="USD 23.75"
        barAction="Continue"
      />,
    );
    const estimate = screen.getByRole("button", {
      name: /Estimate · staff confirm\s*USD 23.75/,
    });
    // Champagne marks only a real amount (D1).
    expect(estimate.querySelector(".selection-bar-figure")).toHaveAttribute(
      "data-money",
      "true",
    );
    fireEvent.click(estimate);
    expect(
      screen.getByRole("dialog", { name: "Price & selections" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Continue" })).toHaveAttribute(
      "type",
      "submit",
    );
    view.unmount();
    render(
      <SelectionSummary
        config={emptyConfiguration("Game")}
        service={service}
        values={{}}
        stage="estimate"
        fixed={false}
        compact
        barEstimate="No estimate yet"
      />,
    );
    const empty = screen.getByRole("button", { name: "No estimate yet" });
    expect(empty.querySelector("[data-money]")).toBeNull();
    // A real amount settles to its value ("Money settles", DESIGN §10.3);
    // the button keeps one stable accessible name.
    render(
      <SelectionSummary
        config={emptyConfiguration("Game")}
        service={service}
        values={{}}
        stage="estimate"
        fixed={false}
        compact
        barEstimate="USD 23.75"
        barAmount={{ currency: "USD", minor: "2375" }}
      />,
    );
    const settling = screen.getByRole("button", {
      name: /Estimate · staff confirm\s*USD 23.75$/,
    });
    expect(settling.querySelector(".money-settle")).toHaveAttribute(
      "data-final",
      "USD 23.75",
    );
  } finally {
    if (before)
      Object.defineProperty(HTMLDialogElement.prototype, "showModal", before);
  }
});

it("marks the phone bar while the on-screen keyboard is open (§7.5)", () => {
  const viewport = Object.assign(new EventTarget(), { height: 800, scale: 1 });
  const before = Object.getOwnPropertyDescriptor(window, "visualViewport");
  Object.defineProperty(window, "visualViewport", {
    configurable: true,
    value: viewport,
  });
  Object.defineProperty(window, "innerHeight", {
    configurable: true,
    value: 800,
  });
  try {
    render(
      <>
        <input aria-label="Zone ID" />
        <SelectionSummary
          config={emptyConfiguration("Game")}
          service={{
            key: "boost",
            name: "Boost",
            description: "",
            evaluator: "manual-review-v1",
            fields: [],
            rules: [],
          }}
          values={{}}
          stage="estimate"
          fixed={false}
          compact
          barAction="Continue"
        />
      </>,
    );
    const bar = screen.getByRole("complementary", {
      name: "Selection summary",
    });
    expect(bar).not.toHaveAttribute("data-keyboard-open");
    act(() => {
      screen.getByLabelText("Zone ID").focus();
      viewport.height = 400;
      viewport.dispatchEvent(new Event("resize"));
    });
    expect(bar).toHaveAttribute("data-keyboard-open", "true");
    act(() => {
      screen.getByLabelText("Zone ID").blur();
    });
    expect(bar).not.toHaveAttribute("data-keyboard-open");
  } finally {
    if (before) Object.defineProperty(window, "visualViewport", before);
    else Reflect.deleteProperty(window, "visualViewport");
  }
});
