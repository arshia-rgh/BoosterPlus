import { fieldIssueMessage } from "../../ui/form-validation";
import type { LocalizedText } from "../../i18n/message";
import { useI18n } from "../../i18n/provider";
import {
  useEffect,
  useId,
  useState,
  useRef,
  useContext,
  useCallback,
} from "react";
import { FieldValidation, fieldError } from "../../ui/form-validation";
import type { FormField } from "./model";
export function AnswerInput({
  field,
  value,
  change,
  error: suppliedError,
  disabled = false,
}: {
  disabled?: boolean;
  field: FormField;
  value: string;
  change: (v: string) => void;
  error?: LocalizedText | undefined;
}) {
  const { t, locale } = useI18n("support");
  const id = useId();
  const validation = useContext(FieldValidation);
  const register = validation?.register;
  const name = "answers." + field.key;
  const error = suppliedError
    ? fieldIssueMessage(suppliedError, t, locale)
    : fieldError(validation, name, t, locale);
  const fieldRef = useCallback(
    (node: HTMLElement | null) => {
      if (node && register) return register({ name, id, label: field.label });
    },
    [name, id, field.label, register],
  );
  const [show, setShow] = useState(false);
  const editor = useRef<HTMLTextAreaElement>(null);
  const editorRef = useCallback(
    (node: HTMLTextAreaElement | null) => {
      editor.current = node;
      return fieldRef(node);
    },
    [fieldRef],
  );
  useEffect(() => {
    if (show) editor.current?.focus();
  }, [show]);
  useEffect(() => {
    const hide = () => {
      setShow(false);
    };
    window.addEventListener("blur", hide);
    document.addEventListener("visibilitychange", hide);
    return () => {
      window.removeEventListener("blur", hide);
      document.removeEventListener("visibilitychange", hide);
    };
  }, []);
  const props = {
    id,
    ref: fieldRef,
    disabled,
    value,
    name: "answers." + field.key,
    required: field.required,
    maxLength: 2000,
    autoComplete: "off",
    spellCheck: !field.secure,
    "aria-invalid": error ? true : undefined,
    "aria-describedby":
      [field.secure ? id + "-help" : "", error ? id + "-error" : ""]
        .filter(Boolean)
        .join(" ") || undefined,
    onChange: (
      e: React.ChangeEvent<
        HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
      >,
    ) => {
      change(e.target.value);
      validation?.correct(name);
    },
  };
  return (
    <div className="catalog-label">
      <label htmlFor={id}>
        {field.label}
        <span className="field-flag">
          {field.required
            ? t("support:answers.required", { defaultValue: " (required)" })
            : t("support:answers.optional", { defaultValue: " (optional)" })}
        </span>
        {field.secure && (
          <span className="form-secure-badge">
            {t("answers.protected", { defaultValue: "Protected" })}
          </span>
        )}
      </label>
      {field.kind === "select" ? (
        <select {...props}>
          <option value="">
            {t("answers.choose", { defaultValue: "Choose…" })}
          </option>
          {field.options?.map((option) => (
            <option key={option}>{option}</option>
          ))}
        </select>
      ) : field.kind === "multiline" && field.secure ? (
        <>
          <button
            className="chat-text-button"
            ref={show ? undefined : fieldRef}
            id={show ? undefined : id}
            name={show ? undefined : "answers." + field.key}
            aria-describedby={props["aria-describedby"]}
            aria-label={
              show
                ? t("support:answers.hideField", {
                    defaultValue: "Hide {{field}}",
                    field: field.label,
                  })
                : t("support:answers.editField", {
                    defaultValue: "Edit {{field}}",
                    field: field.label,
                  })
            }
            type="button"
            disabled={disabled}
            onClick={() => {
              setShow((v) => !v);
            }}
          >
            {show
              ? t("support:copy.hideProtectedText", {
                  defaultValue: "Hide protected text",
                })
              : value
                ? t("support:copy.editProtectedText", {
                    defaultValue: "Edit protected text",
                  })
                : t("support:copy.enterProtectedText", {
                    defaultValue: "Enter protected text",
                  })}
          </button>
          {show ? (
            <textarea {...props} ref={editorRef} rows={4} />
          ) : (
            <span>
              {value
                ? t("support:answers.protectedEntered", {
                    defaultValue: "Protected text entered",
                  })
                : t("support:answers.protectedMissing", {
                    defaultValue: "Protected text not entered",
                  })}
            </span>
          )}
        </>
      ) : field.kind === "multiline" ? (
        <textarea {...props} rows={3} />
      ) : (
        <input {...props} type={field.secure ? "password" : "text"} />
      )}
      {field.secure && (
        <small id={id + "-help"}>
          {t("answers.encryptedNeverShownInMessagePreviews", {
            defaultValue: "Encrypted; never shown in message previews.",
          })}
        </small>
      )}
      {error && (
        <p id={id + "-error"} className="field-error">
          {error}
        </p>
      )}
    </div>
  );
}
