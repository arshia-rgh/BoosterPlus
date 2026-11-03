import { render, screen } from "@testing-library/react";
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
  const details = container.querySelector("details");
  if (!details) throw new Error("Missing preference disclosure");
  expect(details.open).toBe(false);
  expect(screen.getByLabelText("Region").closest("details")).toBeNull();
  const lane = screen.getByLabelText("Preferred lane");
  expect(lane.closest("details")).toBe(details);
  rerender(
    <Fixture
      issues={[{ path: "role", message: "Choose a compatible lane." }]}
    />,
  );
  expect(details.open).toBe(true);
  expect(lane).toHaveValue("Retained selection");
  details.open = false;
  rerender(<Fixture />);
  expect(lane).toHaveValue("Retained selection");
  expect(details.open).toBe(false);
});
it("does not collapse the pair when a required lane must be completed", () => {
  const { container } = render(<Fixture required />);
  expect(container.querySelector("details")).toBeNull();
  expect(screen.getByLabelText("Preferred lane")).toBeVisible();
});
