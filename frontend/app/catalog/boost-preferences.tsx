import type { FieldIssue } from "../ui/form-validation";
import { useI18n } from "../i18n/provider";
import { Fragment, useState, type ComponentProps } from "react";
import { Disclosure } from "../ui/primitives/disclosure";
import RankGoalFields from "./rank-goal-fields";
import { selectedLabel } from "../experience/selection-summary";
import { optionsFor } from "./model";
import "./boost-preferences.css";

export function BoostConfigurationFields({
  preferences,
  countingHelp,
  issues,
  ...props
}: ComponentProps<typeof RankGoalFields> & {
  preferences: boolean;
  countingHelp: boolean;
  issues: readonly FieldIssue[];
}) {
  const { t, locale } = useI18n("catalog");
  const { fields, service, config, values, renderField } = props;
  // Only the reviewed optional lane/hero pair is grouped. Required and unrelated fields stay in view.
  const pair = preferences
    ? service.rules.find(
        (rule) =>
          rule.kind === "linked_choices" &&
          rule.link_mode === "shared_parent" &&
          fields.some(
            (field) =>
              field.key === rule.from &&
              /lane|role/i.test(field.label) &&
              !field.required &&
              !field.required_when,
          ) &&
          fields.some(
            (field) =>
              field.key === rule.to &&
              /hero/i.test(field.label) &&
              !field.required &&
              !field.required_when,
          ),
      )
    : undefined;
  const optional = pair
    ? fields.filter((field) => field.key === pair.from || field.key === pair.to)
    : [];
  const problem = issues
    .filter((issue) => optional.some((field) => field.key === issue.path))
    .map((issue) => JSON.stringify([issue.path, issue.message]))
    .join("|");
  // A new problem in the grouped fields opens the group so it is visible.
  const [open, setOpen] = useState(Boolean(problem));
  const [shownProblem, setShownProblem] = useState(problem);
  if (problem !== shownProblem) {
    setShownProblem(problem);
    if (problem) setOpen(true);
  }
  const selected = optional.filter((field) => {
    const value = values[field.key];
    return (
      value !== undefined &&
      value !== "" &&
      (!Array.isArray(value) || value.length > 0)
    );
  });
  // A number climb (card #458): current and target as a pair of steppers
  // whose labels show their bounds; the server checks to > from.
  const numbers = service.rules.flatMap((rule) => {
    const pair = [rule.from, rule.to].flatMap((key) =>
      fields.filter((field) => field.key === key && field.type === "integer"),
    );
    return rule.kind === "numeric_progression" &&
      rule.from !== rule.to &&
      pair.length === 2
      ? [{ key: rule.key, pair }]
      : [];
  });
  const paired = new Set(numbers.flatMap(({ pair }) => pair));
  const counting = countingHelp
    ? fields.filter(
        (field) =>
          field.help &&
          service.rules.some(
            (rule) =>
              rule.kind === "progression" &&
              [rule.from_units, rule.to_units].includes(field.key),
          ),
      )
    : [];
  return (
    <>
      {optional.length === 2 ? (
        <div className="configuration-fields">
          {fields.map((field) =>
            optional.includes(field) ? (
              field === optional[0] ? (
                <Disclosure
                  key="lane-heroes"
                  className="boost-preference-group"
                  open={open}
                  onToggle={setOpen}
                  summary={
                    <>
                      <strong>
                        {t("boostPreferences.laneHeroes", {
                          defaultValue: "Lane & heroes",
                        })}
                      </strong>
                      <span>
                        {problem
                          ? t("boostPreferences.needsAttention", {
                              defaultValue: "Needs attention · ",
                            })
                          : ""}
                        {selected.length
                          ? selected
                              .map((item) =>
                                selectedLabel(
                                  values[item.key],
                                  optionsFor(item, config),
                                  t,
                                  locale,
                                ),
                              )
                              .join(" · ")
                          : t("boostPreferences.noPreference", {
                              defaultValue: "No preference",
                            })}
                      </span>
                    </>
                  }
                >
                  <div>
                    {optional.map((item) => (
                      <Fragment key={item.key}>{renderField(item)}</Fragment>
                    ))}
                  </div>
                </Disclosure>
              ) : null
            ) : (
              <Fragment key={field.key}>{renderField(field)}</Fragment>
            ),
          )}
        </div>
      ) : (
        <>
          {numbers.map(({ key, pair }) => (
            <div key={key} className="configuration-fields">
              {pair.map((field) => (
                <Fragment key={field.key}>
                  {renderField(field, { kind: "stepper" })}
                </Fragment>
              ))}
            </div>
          ))}
          <RankGoalFields
            {...props}
            fields={fields.filter((field) => !paired.has(field))}
          />
        </>
      )}
      {counting.length > 0 && (
        <Disclosure
          className="boost-counting-help"
          summary={t("boostPreferences.howToCountStars", {
            defaultValue: "How to count stars",
          })}
        >
          {counting.map((field) => (
            <p key={field.key}>
              <strong>{field.label}: </strong>
              {field.help}
            </p>
          ))}
        </Disclosure>
      )}
    </>
  );
}
