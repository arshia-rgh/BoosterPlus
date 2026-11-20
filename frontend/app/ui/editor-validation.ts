import { localizedText, type ValidationCopy } from "../i18n/message";
import { createTranslator } from "../i18n/runtime";
import { useState } from "react";
import { useFormValidation, type FieldIssue } from "./form-validation";

export function boundedTextIssue(
  path: string,
  value: string,
  min: number,
  max: number,
  t: ValidationCopy = createTranslator(),
  defer = false,
): FieldIssue[] {
  const valid =
    !value.includes("\0") &&
    Array.from(value.trim()).length >= min &&
    Array.from(value).length <= max;
  return valid
    ? []
    : [
        {
          path,
          message: (defer ? localizedText : t)("ui:formValidation.characters", {
            defaultValue: "Use {{min}}–{{max, number}} characters.",
            min,
            max,
          }),
        },
      ];
}

/** Editable command forms keep values and expose each failed validation attempt. */
export function useEditorValidation() {
  const [issues, setIssues] = useState<FieldIssue[]>([]);
  const validation = useFormValidation(issues, (name) => {
    setIssues((old) => {
      const next = old.filter((issue) => issue.path !== name);
      return next.length === old.length ? old : next;
    });
  });
  function check(next: FieldIssue[]) {
    setIssues(next);
    return next.length === 0;
  }
  return { issues, validation, check };
}
