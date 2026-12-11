import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { expect, it, vi } from "vitest";
import prepared from "../../tests/fixtures/mlbb-catalog/configuration.json";
import DynamicForm from "./dynamic-form";
import { configurationSchema, optionsFor, type Service } from "./model";

vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  post: vi.fn(() => new Promise(() => undefined)),
}));

const config = configurationSchema.parse(prepared.configuration);
const service = config.services[0] as Service;
const rank = service.fields.find((field) => field.key === "from_rank");
if (!rank) throw new Error("Missing rank field");
const key = (label: string) =>
  optionsFor(rank, config).find((option) => option.label === label)?.key ?? "";
const group = (name: string) => screen.getByRole("region", { name });

it("keeps what the estimate needs on Goal and optional preferences for Details (R-062)", () => {
  render(
    <MemoryRouter>
      <DynamicForm
        config={config}
        service={service}
        releaseID="r"
        slug="mobile-legends"
        journey={{ review: vi.fn(), invalidate: vi.fn(), edit: vi.fn() }}
      />
    </MemoryRouter>,
  );
  expect(group("Your goal")).toBeInTheDocument();
  expect(
    within(group("Play mode")).getByText("How would you like to play?"),
  ).toBeInTheDocument();
  const where = group("Where and when");
  expect(within(where).getByLabelText(/Where you play/)).toBeInTheDocument();
  expect(within(where).queryByLabelText(/^Region/)).toBeNull();
  expect(
    within(where).getByLabelText(/Earliest preferred completion/),
  ).toBeInTheDocument();
  // Optional estimate preferences are not on Goal (the summary and the
  // privacy note may still name them).
  const groups = [...document.querySelectorAll(".configuration-group")];
  expect(groups.map((element) => element.getAttribute("aria-label"))).toEqual([
    "Your goal",
    "Play mode",
    "Where and when",
  ]);
  for (const element of groups)
    expect(element).not.toHaveTextContent(/Win-rate preference|Preferred lane/);
  expect(screen.queryByRole("region", { name: "Your preferences" })).toBeNull();
  // One Continue, no details sheet.
  expect(
    screen.queryByRole("button", { name: /Price & selections/ }),
  ).toBeNull();
  // The only Continues are the summary card's and the bar's.
  for (const button of screen.getAllByRole("button", { name: "Continue" }))
    expect(button.className).toMatch(/selection-(card|bar)-continue/);
});

it("updates a submitted climb error when the current rank changes and clears it when the goal is repaired", () => {
  render(
    <MemoryRouter>
      <DynamicForm
        config={config}
        service={service}
        releaseID="r"
        slug="mobile-legends"
        initialAnswers={{
          from_rank: key("Epic V"),
          from_units: "0",
          to_rank: key("Epic V"),
          to_units: "0",
        }}
        journey={{ review: vi.fn(), invalidate: vi.fn(), edit: vi.fn() }}
      />
    </MemoryRouter>,
  );
  const ladder = group("Your goal");
  const next = within(
    screen.getByRole("complementary", { name: "Selection summary" }),
  ).getByRole("button", { name: "Continue" });
  fireEvent.click(next);
  const summary = screen.getByRole("alert");
  expect(summary).toHaveTextContent(
    "Your goal must be above \u2068Epic V\u2069",
  );
  fireEvent.click(within(ladder).getByRole("radio", { name: "Now" }));
  fireEvent.click(within(ladder).getByRole("option", { name: "Legend" }));
  expect(next).toHaveAccessibleDescription(
    "Your goal must be above \u2068Legend V\u2069",
  );
  expect(summary).toHaveTextContent(
    "Your goal must be above \u2068Legend V\u2069",
  );
  expect(summary).not.toHaveTextContent("Epic V");
  fireEvent.click(
    within(ladder).getByRole("button", { name: "Set goal to Legend IV" }),
  );
  expect(next).not.toHaveAttribute("aria-disabled", "true");
  expect(summary).not.toHaveTextContent("Your goal must be above");
  expect(summary).toHaveTextContent("Choose where you play.");
});

it("opens Details with the climb recap, the order's fields first, then preferences (R-060)", () => {
  const edit = vi.fn();
  render(
    <MemoryRouter>
      <DynamicForm
        config={config}
        service={service}
        releaseID="r"
        slug="mobile-legends"
        stage="order"
        initialAnswers={{
          from_rank: key("Epic V"),
          from_units: "0",
          to_rank: key("Mythic"),
          to_units: "2",
        }}
        journey={{ review: vi.fn(), invalidate: vi.fn(), edit }}
      />
    </MemoryRouter>,
  );
  const recap = document.querySelector(".configuration-recap");
  expect(recap).toHaveTextContent("Epic V ★0 → Mythic ★2");
  expect(recap).toHaveTextContent(
    "Your goal: Epic V, 0 stars to Mythic, 2 stars.",
  );
  fireEvent.click(screen.getByRole("button", { name: "Edit goal" }));
  expect(edit).toHaveBeenCalledOnce();
  const groups = [...document.querySelectorAll(".configuration-group")].map(
    (element) => element.getAttribute("aria-label"),
  );
  expect(groups).toEqual(["Order details", "Your preferences"]);
  expect(
    within(group("Order details")).getByRole("combobox", {
      name: /Your timezone/,
    }),
  ).toBeInTheDocument();
});
