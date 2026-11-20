import { useI18n } from "../i18n/provider";
import { useState, useId, useContext, useCallback } from "react";
import { FieldValidation, fieldError } from "../ui/form-validation";
import { Check, Select, Text } from "./controls";
import { optionsFor, type Configuration, type Field, type Rule } from "./model";
import { Disclosure } from "../ui/primitives/disclosure";

export default function LinkedChoicesEditor({
  rule,
  fields,
  config,
  path,
  change,
}: {
  rule: Rule;
  fields: Field[];
  config: Configuration;
  path: string;
  change: (patch: Partial<Rule>) => void;
}) {
  const { t, locale, formatNumber } = useI18n("catalogAdmin");
  const [selected, setSelected] = useState("");
  const [search, setSearch] = useState("");
  const id = useId(),
    name = `${path}.links`;
  const validation = useContext(FieldValidation),
    register = validation?.register;
  const ref = useCallback(
    (element: HTMLDivElement | null) => {
      if (element && register)
        return register({
          name,
          id,
          label: t("linkedChoicesEditor.allowedChoicesByCategory", {
            defaultValue: "Allowed choices by category",
          }),
        });
    },
    [register, name, id, t],
  );
  const error = fieldError(validation, name, t, locale);
  const parentField = fields.find((field) => field.key === rule.from);
  const childField = fields.find((field) => field.key === rule.to);
  const parents = parentField ? optionsFor(parentField, config) : [];
  const children = childField ? optionsFor(childField, config) : [];
  const parent = parents.some((option) => option.key === selected)
    ? selected
    : (parents[0]?.key ?? "");
  const row = rule.links?.find((link) => link.parent === parent);
  const unmapped = children.filter(
    (child) => !rule.links?.some((link) => link.children.includes(child.key)),
  );
  return (
    <fieldset className="catalog-item" aria-invalid={error ? true : undefined}>
      <legend>
        {t("linkedChoicesEditor.allowedChoicesByCategory", {
          defaultValue: "Allowed choices by category",
        })}
      </legend>
      <div
        id={id}
        ref={ref}
        tabIndex={-1}
        role="group"
        aria-label={t("linkedChoicesEditor.mappingCoverage", {
          defaultValue: "Mapping coverage",
        })}
        aria-describedby={error ? id + "-error" : undefined}
      >
        {error && (
          <p className="field-error" id={id + "-error"}>
            {error}
          </p>
        )}
      </div>
      <p>
        {t("linkedChoicesEditor.mapRegionsToServersOrRolesTo", {
          defaultValue:
            "Map regions to servers or roles to heroes explicitly. Customers may start with either field; a unique matching category is selected automatically.",
        })}
      </p>
      <Select
        name={`${path}.link_mode`}
        label={t("linkedChoicesEditor.relationshipBehavior", {
          defaultValue: "Relationship behavior",
        })}
        value={rule.link_mode ?? "single_parent"}
        options={[
          [
            "single_parent",
            t("linkedChoicesEditor.oneParentPerChoiceRegionServer", {
              defaultValue: "One parent per choice (region → server)",
            }),
          ],
          [
            "shared_parent",
            t("linkedChoicesEditor.sharedOptionalParentRoleHeroes", {
              defaultValue: "Shared optional parent (role → heroes)",
            }),
          ],
        ]}
        change={(link_mode) => {
          change({
            link_mode:
              link_mode === "shared_parent" ? "shared_parent" : "single_parent",
          });
        }}
      />
      <p className="quiet">
        {t("linkedChoicesEditor.useTwoChoiceFieldsAtTheSame", {
          defaultValue:
            "Use two choice fields at the same form stage. For shared roles, leave the role field optional. A field can belong to one relationship.",
        })}
      </p>
      <Select
        label={t("linkedChoicesEditor.categoryToConfigure", {
          defaultValue: "Category to configure",
        })}
        value={parent}
        change={setSelected}
        options={
          parents.length
            ? parents.map((option) => [option.key, option.label] as const)
            : [
                [
                  "",
                  t("linkedChoicesEditor.chooseTheParentFieldFirst", {
                    defaultValue: "Choose the parent field first",
                  }),
                ],
              ]
        }
      />
      <Text
        label={t("linkedChoicesEditor.findAChildOption", {
          defaultValue: "Find a child option",
        })}
        value={search}
        change={setSearch}
      />
      <div className="catalog-choices" data-scroll="contained">
        {children
          .filter((child) =>
            child.label
              .toLocaleLowerCase(locale)
              .includes(search.toLocaleLowerCase(locale)),
          )
          .map((child) => (
            <Check
              key={child.key}
              label={child.label}
              value={row?.children.includes(child.key) ?? false}
              change={(enabled) => {
                if (!parent) return;
                validation?.correct(name);
                const selectedChildren = enabled
                  ? [...(row?.children ?? []), child.key]
                  : (row?.children ?? []).filter(
                      (value) => value !== child.key,
                    );
                const others = (rule.links ?? []).filter(
                  (link) => link.parent !== parent,
                );
                change({
                  links: selectedChildren.length
                    ? [...others, { parent, children: selectedChildren }]
                    : others,
                });
              }}
            />
          ))}
      </div>
      <p role="status">
        {unmapped.length
          ? t("linkedChoicesEditor.unmapped", {
              defaultValue: "{{amount}} choices still need a category.",
              defaultValue_one: "{{amount}} choice still needs a category.",
              count: unmapped.length,
              amount: formatNumber(unmapped.length),
            })
          : t("linkedChoicesEditor.allChoicesHaveACategory", {
              defaultValue: "All choices have a category.",
            })}
      </p>
      <Disclosure
        summary={t("linkedChoicesEditor.reviewMappings", {
          defaultValue: "Review mappings ({{amount}})",
          amount: formatNumber(rule.links?.length ?? 0),
        })}
      >
        <ul>
          {rule.links?.map((link) => (
            <li key={link.parent}>
              {parents.find((p) => p.key === link.parent)?.label ??
                t("linkedChoicesEditor.unavailableOption", {
                  defaultValue: "Unavailable option: {{value}}",
                  value: link.parent,
                })}{" "}
              —{" "}
              {link.children
                .map(
                  (key) =>
                    children.find((c) => c.key === key)?.label ??
                    t("linkedChoicesEditor.unavailableOption", {
                      defaultValue: "Unavailable option: {{value}}",
                      value: key,
                    }),
                )
                .join(", ")}
            </li>
          ))}
        </ul>
      </Disclosure>
    </fieldset>
  );
}
