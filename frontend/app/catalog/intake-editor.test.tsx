import { useState } from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { expect, it } from "vitest";
import IntakeEditor from "./intake-editor";
import { emptyConfiguration, type Configuration } from "./model";
function Editor() {
  const [config, setConfig] = useState<Configuration>(
    emptyConfiguration("Synthetic game"),
  );
  return (
    <>
      <IntakeEditor
        config={config}
        change={(intake) => {
          setConfig({ ...config, intake });
        }}
      />
      <output aria-label="Saved intake">{JSON.stringify(config.intake)}</output>
    </>
  );
}
it("lets administrators declare ordinary intake fields without credential or attachment stages", () => {
  render(<Editor />);
  fireEvent.click(screen.getByLabelText("Accept account submissions"));
  fireEvent.change(screen.getByLabelText("Intake form name"), {
    target: { value: "Account ownership review" },
  });
  fireEvent.click(
    screen.getByRole("button", { name: "Add account attribute" }),
  );
  fireEvent.click(screen.getByText(/Account attribute:/));
  const stage = screen.getByLabelText("Collection stage"),
    type = screen.getByLabelText("Field type");
  expect(within(stage).getAllByRole("option")).toHaveLength(1);
  expect(stage).toHaveValue("order");
  expect(
    within(type).queryByRole("option", { name: /attachment/i }),
  ).not.toBeInTheDocument();
  expect(
    within(type).queryByRole("option", { name: /password/i }),
  ).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Field key"), {
    target: { value: "region" },
  });
  fireEvent.change(screen.getByLabelText("Field label"), {
    target: { value: "Account region" },
  });
  expect(screen.getByLabelText("Saved intake")).toHaveTextContent(
    '"key":"region"',
  );
  expect(screen.getByLabelText("Saved intake")).toHaveTextContent(
    '"name":"Account ownership review"',
  );
  fireEvent.click(screen.getByLabelText("Accept account submissions"));
  expect(screen.queryByLabelText("Collection stage")).not.toBeInTheDocument();
});

it("maps the seller's total skins to an integer intake field", () => {
  render(<Editor />);
  fireEvent.click(screen.getByLabelText("Accept account submissions"));
  fireEvent.click(
    screen.getByRole("button", { name: "Add account attribute" }),
  );
  fireEvent.click(screen.getByText(/Account attribute:/));
  fireEvent.change(screen.getByLabelText("Field key"), {
    target: { value: "total" },
  });
  fireEvent.change(screen.getByLabelText("Field label"), {
    target: { value: "Total skins" },
  });
  const map = screen.getByLabelText("Total skins field");
  expect(within(map).queryByRole("option", { name: "Total skins" })).toBeNull();
  fireEvent.change(screen.getByLabelText("Field type"), {
    target: { value: "integer" },
  });
  fireEvent.change(screen.getByLabelText("Total skins field"), {
    target: { value: "total" },
  });
  expect(screen.getByLabelText("Saved intake")).toHaveTextContent(
    '"skin_count":"total"',
  );
});
it("isolates the staff-typed attribute label in its summary, for Arabic", () => {
  render(<Editor />);
  fireEvent.click(screen.getByLabelText("Accept account submissions"));
  fireEvent.click(
    screen.getByRole("button", { name: "Add account attribute" }),
  );
  expect(screen.getByText(/Account attribute:/).textContent).toMatch(
    /Account attribute: \u2068.*\u2069$/,
  );
});

it("keeps the intake editor's add controls secondary (#636)", () => {
  render(<Editor />);
  fireEvent.click(screen.getByLabelText("Accept account submissions"));
  for (const name of ["Add account attribute", "Add account rule"])
    expect(screen.getByRole("button", { name })).toHaveClass("secondary");
  // No control in the section is drawn as the jade primary.
  expect(
    screen
      .getAllByRole("button")
      .filter(
        (button) =>
          button.classList.contains("button") &&
          !button.classList.contains("secondary"),
      )
      .map((button) => button.textContent),
  ).toEqual([]);
});
