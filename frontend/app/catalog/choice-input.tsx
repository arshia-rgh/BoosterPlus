import { useI18n } from "../i18n/provider";
import { FlaggedLabel } from "../ui/form-validation";
import { Icon } from "../ui/icon";
import "./choice-cards.css";
import { useRef, useState } from "react";
import type { Answers, Field, Option } from "./model";

/** Native choices retain keyboard behavior; large catalogs get a bounded search view. */
export default function ChoiceInput({
  field,
  options,
  value,
  change,
  id,
  label,
  describedBy,
  invalid,
  disabled,
  cards = false,
}: {
  field: Field;
  options: Option[];
  value: Answers[string] | undefined;
  change: (value: Answers[string] | undefined) => void;
  id: string;
  label: string;
  describedBy: string | undefined;
  invalid: boolean;
  disabled: boolean | undefined;
  /** Radio cards (DESIGN §6.3): the same native inputs, drawn as cards. */
  cards?: boolean;
}) {
  const { t, locale, formatNumber } = useI18n("catalog");
  const [search, setSearch] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);
  const multiple = field.type === "multiselect";
  const selected = Array.isArray(value) ? value : [];
  const searchable = options.length > 12 || search.length > 0;
  const matches = options.filter((option) =>
    option.label
      .toLocaleLowerCase(locale)
      .includes(search.trim().toLocaleLowerCase(locale)),
  );
  const full =
    multiple &&
    field.max_selections > 0 &&
    selected.length >= field.max_selections;
  const countId = id + "-count";
  const description =
    [describedBy, multiple ? countId : undefined].filter(Boolean).join(" ") ||
    undefined;
  return (
    <fieldset
      className={`catalog-choices catalog-choice-control${searchable ? " catalog-choices-searchable" : ""}`}
      disabled={disabled}
      aria-describedby={description}
    >
      <legend>
        <FlaggedLabel text={label} />
      </legend>
      {multiple && (
        <p
          id={countId}
          className="quiet catalog-choice-count"
          aria-live="polite"
          aria-atomic="true"
        >
          {field.max_selections > 0
            ? t("choiceInput.selectedOf", {
                defaultValue: "{{selected}} of {{maximum}} selected",
                selected: formatNumber(selected.length),
                maximum: formatNumber(field.max_selections),
              })
            : t("choiceInput.selectedCount", {
                defaultValue: "{{amount}} selected",
                count: selected.length,
                amount: formatNumber(selected.length),
              })}
          {full
            ? t("choiceInput.removeToChoose", {
                defaultValue: ". Remove a selection to choose another.",
              })
            : ""}
        </p>
      )}
      {searchable && (
        <>
          <label htmlFor={id + "-search"}>
            {t("choiceInput.searchField", {
              defaultValue: "Search {{field}}",
              field: field.label.toLocaleLowerCase(locale),
            })}
          </label>
          <div className="catalog-choice-search">
            <input
              ref={searchRef}
              id={id + "-search"}
              type="search"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
              }}
              aria-controls={id + "-options"}
              aria-describedby={description}
              aria-invalid={invalid || undefined}
              autoComplete="off"
            />
            {search && (
              <button
                type="button"
                className="button secondary"
                onClick={() => {
                  setSearch("");
                  searchRef.current?.focus();
                }}
              >
                {t("choiceInput.clearSearch", { defaultValue: "Clear search" })}
              </button>
            )}
          </div>
          {!multiple && typeof value === "string" && value && (
            <p>
              {t("choiceInput.selectedValue", {
                defaultValue: "Selected: {{value}}",
                value:
                  options.find((option) => option.key === value)?.label ??
                  value,
              })}
            </p>
          )}
          {multiple && selected.length > 0 && (
            <ul
              className="catalog-choice-selected"
              aria-label={t("choiceInput.selectedChoices", {
                defaultValue: "Selected choices",
              })}
            >
              {selected.map((key) => (
                <li key={key}>
                  <button
                    type="button"
                    className="button secondary"
                    onClick={() => {
                      change(selected.filter((item) => item !== key));
                      searchRef.current?.focus();
                    }}
                    aria-label={t("choiceInput.removeValue", {
                      defaultValue: "Remove {{value}}",
                      value:
                        options.find((option) => option.key === key)?.label ??
                        key,
                    })}
                  >
                    {options.find((option) => option.key === key)?.label ?? key}
                    <span aria-hidden="true"> ×</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      <div
        id={id + "-options"}
        className={
          cards
            ? "catalog-choice-options choice-cards"
            : "catalog-choice-options"
        }
      >
        {matches.map((option) => (
          <label
            key={option.key}
            className={cards ? "choice-card" : undefined}
            data-checked={(cards && value === option.key) || undefined}
          >
            <input
              type={multiple ? "checkbox" : "radio"}
              name={id}
              aria-invalid={invalid || undefined}
              aria-describedby={description}
              value={option.key}
              checked={
                multiple ? selected.includes(option.key) : value === option.key
              }
              disabled={full && !selected.includes(option.key)}
              onChange={(event) => {
                if (!multiple) change(option.key);
                else
                  change(
                    event.target.checked
                      ? [...selected, option.key]
                      : selected.filter((key) => key !== option.key),
                  );
              }}
            />
            {cards ? <span>{option.label}</span> : option.label}
            {cards && value === option.key && <Icon name="check" size="sm" />}
          </label>
        ))}
      </div>
      {searchable && (
        <p role="status">
          {!search.trim()
            ? ""
            : matches.length
              ? t("choiceInput.matchingChoices", {
                  defaultValue: "{{amount}} matching choices",
                  defaultValue_one: "{{amount}} matching choice",
                  count: matches.length,
                  amount: formatNumber(matches.length),
                })
              : t("choiceInput.noMatchesTryAnotherNameOrClear", {
                  defaultValue:
                    "No matches. Try another name or clear the search.",
                })}
        </p>
      )}
    </fieldset>
  );
}
