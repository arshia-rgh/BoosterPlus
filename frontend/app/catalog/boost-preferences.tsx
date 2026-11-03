import { Fragment, useEffect, useRef, type ComponentProps } from "react";
import RankGoalFields from "./rank-goal-fields";
import { selectedLabel } from "../experience/selection-summary";
import { optionsFor, type Issue } from "./model";
import "./boost-preferences.css";

export function BoostConfigurationFields({
  preferences,
  countingHelp,
  issues,
  ...props
}: ComponentProps<typeof RankGoalFields> & {
  preferences: boolean;
  countingHelp: boolean;
  issues: readonly Issue[];
}) {
  const { fields, service, config, values, renderField } = props;
  const disclosure = useRef<HTMLDetailsElement>(null);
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
    .map((issue) => issue.path + issue.message)
    .join("|");
  useEffect(() => {
    if (problem && disclosure.current) disclosure.current.open = true;
  }, [problem]);
  const selected = optional.filter((field) => {
    const value = values[field.key];
    return (
      value !== undefined &&
      value !== "" &&
      (!Array.isArray(value) || value.length > 0)
    );
  });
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
                <details
                  key="lane-heroes"
                  className="boost-preference-group"
                  ref={disclosure}
                >
                  <summary>
                    <strong>Lane &amp; heroes</strong>
                    <span>
                      {problem ? "Needs attention · " : ""}
                      {selected.length
                        ? selected
                            .map((item) =>
                              selectedLabel(
                                values[item.key],
                                optionsFor(item, config),
                              ),
                            )
                            .join(" · ")
                        : "No preference"}
                    </span>
                  </summary>
                  <div>
                    {optional.map((item) => (
                      <Fragment key={item.key}>{renderField(item)}</Fragment>
                    ))}
                  </div>
                </details>
              ) : null
            ) : (
              <Fragment key={field.key}>{renderField(field)}</Fragment>
            ),
          )}
        </div>
      ) : (
        <RankGoalFields {...props} />
      )}
      {counting.length > 0 && (
        <details className="boost-counting-help">
          <summary>How to count stars</summary>
          {counting.map((field) => (
            <p key={field.key}>
              <strong>{field.label}: </strong>
              {field.help}
            </p>
          ))}
        </details>
      )}
    </>
  );
}
