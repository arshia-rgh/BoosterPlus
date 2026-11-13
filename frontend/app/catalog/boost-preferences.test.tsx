import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import prepared from "../../tests/fixtures/mlbb-catalog/configuration.json";
import { configurationSchema, type Issue } from "./model";
import { BoostConfigurationFields } from "./boost-preferences";
const config = configurationSchema.parse(prepared.configuration);
const service = (() => {
  const value = config.services[0];
  if (!value) throw new Error("Missing fixture service");
  return value;
})();
function Fixture({
  issues = [],
  required = false,
}: {
  issues?: Issue[];
  required?: boolean;
}) {
  const fields = service.fields
    .filter((field) => field.stage === "estimate")
    .map((field) =>
      field.key === "role" && required ? { ...field, required: true } : field,
    );
  return (
    <BoostConfigurationFields
      preferences
      countingHelp={false}
      issues={issues}
      fields={fields}
      service={service}
      config={config}
      values={{ role: "option_1" }}
      slug="mobile-legends"
      enhanced={false}
      renderField={(field) => (
        <label>
          {field.label}
          <input defaultValue="Retained selection" />
        </label>
      )}
    />
  );
}
it("retains mounted optional choices, shows required fields and reveals a rejected hidden choice", () => {
  const { container, rerender } = render(<Fixture />);
  const details = container.querySelector<HTMLElement>(".disclosure");
  if (!details) throw new Error("Missing preference disclosure");
  const trigger = screen.getByRole("button", { name: /Lane & heroes/ });
  expect(trigger).toHaveAttribute("aria-expanded", "false");
  expect(screen.getByLabelText("Region").closest(".disclosure")).toBeNull();
  const lane = screen.getByLabelText("Preferred lane");
  expect(lane.closest(".disclosure")).toBe(details);
  rerender(
    <Fixture
      issues={[{ path: "role", message: "Choose a compatible lane." }]}
    />,
  );
  expect(trigger).toHaveAttribute("aria-expanded", "true");
  expect(details).toHaveAttribute("data-open");
  expect(lane).toHaveValue("Retained selection");
  fireEvent.click(trigger);
  rerender(<Fixture />);
  expect(lane).toHaveValue("Retained selection");
  expect(trigger).toHaveAttribute("aria-expanded", "false");
});
it("does not collapse the pair when a required lane must be completed", () => {
  const { container } = render(<Fixture required />);
  expect(container.querySelector(".disclosure")).toBeNull();
  expect(screen.getByLabelText("Preferred lane")).toBeVisible();
});
