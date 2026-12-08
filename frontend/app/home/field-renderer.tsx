import { useId } from "react";
import { useI18n } from "../i18n/provider";
import ChoiceInput from "../catalog/choice-input";
import WinRateInput from "../catalog/win-rate-input";
import { NumberStepper } from "../ui/number-stepper";
import { isWinRateField } from "../catalog/win-rate";
import {
  optionsFor,
  type Answers,
  type Configuration,
  type Field,
} from "../catalog/model";

/**
 * The shared field renderer for homepage tools (card #456, FINAL-r2 §2.1):
 * one estimate-stage field of a boost service with the configurator's own
 * controls. It never mounts DynamicForm or orders/submit, and it leaves out
 * configuration-stage preferences. A tool renders its own progression and
 * `role` fields and passes the rest here in catalog order. Inside a disabled
 * fieldset every control is disabled and nothing is selected.
 */
export function ToolField({
  field,
  config,
  value,
  change = () => undefined,
}: {
  field: Field;
  config: Pick<Configuration, "references">;
  value?: Answers[string] | undefined;
  change?: (value: Answers[string] | undefined) => void;
}) {
  const { t } = useI18n("catalog");
  const id = useId();
  const options = optionsFor(field, config);
  const scalar = typeof value === "string" ? value : "";
  if (isWinRateField(field))
    return (
      <div className="catalog-input">
        <WinRateInput
          id={id}
          label={field.label}
          value={scalar}
          change={change}
        />
      </div>
    );
  if (field.type === "radio" || field.type === "multiselect")
    return (
      <div className="catalog-input">
        <ChoiceInput
          field={field}
          options={options}
          value={value}
          change={change}
          id={id}
          label={field.label}
          describedBy={undefined}
          invalid={false}
          disabled={undefined}
        />
      </div>
    );
  if (field.type === "integer") {
    const low = Number(field.min),
      high = Number(field.max),
      step = Number(field.step);
    return (
      <div className="catalog-input">
        <label htmlFor={id} lang="en" dir="auto">
          {field.label}
        </label>
        <NumberStepper
          id={id}
          label={field.label}
          value={scalar}
          min={field.min !== "" && Number.isFinite(low) ? low : 0}
          max={field.max !== "" && Number.isFinite(high) ? high : 1_000_000}
          step={Number.isInteger(step) && step > 0 ? step : 1}
          change={change}
        />
      </div>
    );
  }
  if (
    field.type === "select" ||
    field.type === "rank" ||
    field.type === "boolean"
  )
    return (
      <div className="catalog-input">
        <label htmlFor={id} lang="en" dir="auto">
          {field.label}
        </label>
        <select
          id={id}
          value={scalar}
          onChange={(event) => {
            change(event.target.value || undefined);
          }}
        >
          <option value="">
            {t("dynamicForm.choose", { defaultValue: "Choose…" })}
          </option>
          {field.type === "boolean" ? (
            <>
              <option value="true">
                {t("dynamicForm.yes", { defaultValue: "Yes" })}
              </option>
              <option value="false">
                {t("dynamicForm.no", { defaultValue: "No" })}
              </option>
            </>
          ) : (
            options.map((option) => (
              <option key={option.key} value={option.key} lang="en" dir="auto">
                {option.label}
              </option>
            ))
          )}
        </select>
      </div>
    );
  // Text, attachments and cosmetics are never estimate inputs of a tool.
  return null;
}
