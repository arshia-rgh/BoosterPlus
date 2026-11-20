import { useState } from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { expect, it } from "vitest";
import { I18nProvider } from "../i18n/provider";
import { localizedText } from "../i18n/message";
import { Text, Issues } from "../catalog/controls";
import { FieldValidation } from "./form-validation";
import { useEditorValidation } from "./editor-validation";

function Draft() {
  const editor = useEditorValidation();
  const [draft, setDraft] = useState("My retained private draft");
  return (
    <FieldValidation value={editor.validation}>
      <Text name="title" label="Title" value={draft} change={setDraft} />
      <button
        onClick={() =>
          editor.check([
            {
              path: "title",
              message: localizedText("ui:test.tooShort", {
                defaultValue: "Use at least {{minimum}} characters.",
                minimum: 12,
              }),
            },
            { path: "unregistered", message: "Authored server reason سبب" },
          ])
        }
      >
        Validate
      </button>
      <Issues issues={editor.issues} />
    </FieldValidation>
  );
}
it("retranslates retained field and summary messages without replacing a draft, refocusing, or translating authored text", async () => {
  const resources = {
    en: { ui: { test: { tooShort: "Use at least {{minimum}} characters." } } },
    ar: { ui: { test: { tooShort: "استخدم {{minimum}} حرفًا على الأقل." } } },
  };
  const localizedMessage = `استخدم ${new Intl.NumberFormat("ar").format(12)} حرفًا على الأقل.`;
  const view = render(
    <I18nProvider locale="en" resources={resources}>
      <Draft />
    </I18nProvider>,
  );
  const input = screen.getByRole("textbox");
  fireEvent.click(screen.getByRole("button", { name: "Validate" }));
  await waitFor(() => {
    expect(input).toHaveFocus();
  });
  expect(input).toHaveAccessibleDescription("Use at least 12 characters.");
  const button = screen.getByRole("button", { name: "Validate" });
  button.focus();
  view.rerender(
    <I18nProvider locale="ar" resources={resources}>
      <Draft />
    </I18nProvider>,
  );
  expect(screen.getByRole("textbox")).toBe(input);
  expect(input).toHaveValue("My retained private draft");
  expect(input).toHaveAccessibleDescription(localizedMessage);
  expect(
    screen.getByRole("link", { name: `Title: ${localizedMessage}` }),
  ).toBeInTheDocument();
  expect(screen.getByText("Authored server reason سبب")).toBeInTheDocument();
  expect(button).toHaveFocus();
  fireEvent.change(input, { target: { value: "Updated draft" } });
  expect(input).not.toHaveAttribute("aria-invalid");
});
