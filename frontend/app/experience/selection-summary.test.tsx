import { act, render, screen, within } from "@testing-library/react";
import { expect, it } from "vitest";
import SelectionSummary, { selectedLabel } from "./selection-summary";
import { emptyConfiguration, emptyField, type Service } from "../catalog/model";
const service: Service = {
  key: "boost",
  name: "Boost",
  description: "",
  evaluator: "manual-review-v1",
  fields: [],
  rules: [],
};
it("has one card with the estimate, a pricing link and no details sheet (R-062)", () => {
  render(
    <SelectionSummary
      config={emptyConfiguration("Game")}
      service={service}
      values={{}}
      stage="estimate"
      fixed={false}
      compact
      price={<p>Estimate USD 23.75</p>}
      pricingHref="#how-pricing-works"
      barAction="Continue"
      barEstimate="USD 23.75"
      barAmount={{ currency: "USD", minor: "2375" }}
    />,
  );
  const card = screen.getByRole("complementary", { name: "Selection summary" });
  expect(within(card).getByText("Estimate USD 23.75")).toBeInTheDocument();
  expect(
    within(card).getByRole("link", { name: "How pricing works" }),
  ).toHaveAttribute("href", "#how-pricing-works");
  expect(
    screen.queryByRole("button", { name: /Price & selections/ }),
  ).toBeNull();
  expect(screen.queryByRole("dialog")).toBeNull();
  // The card's Continue (shown from 1200 px) and the bar's (below it).
  expect(screen.getAllByRole("button", { name: "Continue" })).toHaveLength(2);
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

it("draws the 64 px bar with the estimate and the step's Continue (R-061)", () => {
  const { container } = render(
    <SelectionSummary
      config={emptyConfiguration("Game")}
      service={service}
      values={{}}
      stage="estimate"
      fixed={false}
      compact
      barAction="Continue"
      barEstimate="No estimate yet"
    />,
  );
  const bar = container.querySelector(".selection-bar");
  expect(bar).not.toBeNull();
  // The card's live region speaks the estimate; the bar is for sight.
  expect(bar?.querySelector(".selection-bar-estimate")).toHaveAttribute(
    "aria-hidden",
    "true",
  );
  expect(bar).toHaveTextContent("Estimate · staff confirmNo estimate yet");
  expect(bar?.querySelector("[data-money]")).toBeNull();
  expect(
    within(bar as HTMLElement).getByRole("button", { name: "Continue" }),
  ).toHaveAttribute("type", "submit");
});

it("shows the API's figure in the bar as is, in champagne (H-BT03-2)", () => {
  const { container } = render(
    <SelectionSummary
      config={emptyConfiguration("Game")}
      service={service}
      values={{}}
      stage="estimate"
      fixed={false}
      compact
      barAction="Continue"
      barEstimate="USD 23.75"
      barAmount={{ currency: "USD", minor: "2375" }}
    />,
  );
  const figure = container.querySelector(".selection-bar-figure");
  expect(figure).toHaveAttribute("data-money", "true");
  expect(figure).toHaveTextContent("USD 23.75");
  expect(container.querySelector(".money-settle")).toBeNull();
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
          barEstimate="No estimate yet"
        />
      </>,
    );
    const bar = document.querySelector(".selection-bar");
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

it("keeps the bar's Continue pressable but names why it cannot advance (D1)", () => {
  const service = {
    key: "boost",
    name: "Boost",
    description: "",
    evaluator: "manual-review-v1",
    fields: [],
    rules: [],
  };
  render(
    <SelectionSummary
      config={emptyConfiguration("Game")}
      service={service}
      values={{}}
      stage="estimate"
      fixed={false}
      compact
      barEstimate="No estimate yet"
      barAction="Continue"
      barBlocked="climb-reason"
    />,
  );
  // Both Continues (the card's and the bar's; one shows at a time).
  for (const button of screen.getAllByRole("button", { name: "Continue" })) {
    expect(button).toHaveAttribute("aria-disabled", "true");
    expect(button).not.toBeDisabled();
    expect(button).toHaveAttribute("aria-describedby", "climb-reason");
  }
});

it("puts the action right under the estimate and the answers in a closed list (R-061)", () => {
  const climb: Service = {
    ...service,
    fields: [
      {
        ...emptyField("from"),
        label: "Starting rank / division",
        type: "rank",
      },
      { ...emptyField("to"), label: "Target rank / division", type: "rank" },
    ],
    rules: [
      {
        key: "climb",
        kind: "progression",
        message: "",
        from: "from",
        to: "to",
        from_units: "",
        to_units: "",
      },
    ],
  };
  render(
    <SelectionSummary
      config={emptyConfiguration("Game")}
      service={climb}
      values={{}}
      stage="estimate"
      fixed={false}
      compact
      state="checking"
      price={<p>Estimate USD 23.75</p>}
      barAction="Continue"
      barEstimate="USD 23.75"
    />,
  );
  const card = screen.getByRole("complementary", { name: "Selection summary" });
  const order = [...card.querySelectorAll("p, button")].map(
    (node) => node.textContent,
  );
  expect(order.indexOf("Continue")).toBeLessThan(
    order.findIndex((text) => text.startsWith("Your selections")),
  );
  // One short status line in its own slot.
  expect(within(card).getByText("Checking your selections…")).toHaveClass(
    "selection-status",
  );
  const answers = within(card).getByRole("button", {
    name: /Your selections · 0 of 2/,
  });
  expect(answers).toHaveAttribute("aria-expanded", "false");
  act(() => {
    answers.click();
  });
  // The ladder's words, not the catalog's.
  expect(within(card).getByText("Current rank")).toBeInTheDocument();
  expect(within(card).getByText("Goal rank")).toBeInTheDocument();
});
