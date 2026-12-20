import { useI18n } from "../i18n/provider";
import { FlaggedLabel } from "../ui/form-validation";
import { useRef, useState } from "react";
import { Action, Select, Text } from "./controls";
import {
  cosmeticsSchema,
  optionsFor,
  type Answers,
  type Configuration,
  type Field,
  type Cosmetics,
} from "./model";

export default function CosmeticsInput({
  field,
  config,
  value,
  change,
  name,
  label,
  describedBy,
  invalid,
  publicReview = false,
}: {
  field: Field;
  config: Configuration;
  value: Answers[string] | undefined;
  change: (value: Answers[string]) => void;
  name: string;
  label: string;
  describedBy?: string | undefined;
  invalid: boolean;
  publicReview?: boolean;
}) {
  const { t } = useI18n("catalog");
  const groups = cosmeticsSchema.safeParse(value).data?.groups ?? [];
  const [keys, setKeys] = useState(() => groups.map((_, i) => String(i)));
  const sequence = useRef(groups.length),
    root = useRef<HTMLFieldSetElement>(null);
  function update(index: number, patch: Partial<Cosmetics["groups"][number]>) {
    change({
      groups: groups.map((row, i) =>
        i === index ? { ...row, ...patch } : row,
      ),
    });
  }
  function focus(index: number) {
    requestAnimationFrame(() => {
      (
        root.current?.querySelector<HTMLElement>(
          `[data-skin-row="${String(index)}"] ${publicReview ? "input" : "select"}`,
        ) ?? root.current?.querySelector<HTMLElement>("[data-add-skin]")
      )?.focus();
    });
  }
  return (
    <fieldset
      ref={root}
      aria-describedby={describedBy}
      aria-invalid={invalid || undefined}
      className="cosmetic-collection"
    >
      <legend>
        <FlaggedLabel text={label} />
      </legend>
      <p>
        {t("cosmeticsInput.groupInstructions", {
          defaultValue:
            "Group skins by category. Enter how many, then name each skin or its hero on its own line. The number of names must match the quantity.",
        })}{" "}
        {publicReview
          ? t("cosmeticsInput.publicReview", {
              defaultValue:
                "These reviewed details will be public after publication.",
            })
          : t("cosmeticsInput.privateReview", {
              defaultValue: "This is private review information.",
            })}
      </p>
      {groups.map((group, i) => (
        <fieldset
          className="catalog-item"
          key={keys.at(i) ?? String(i)}
          data-skin-row={i}
        >
          <legend>
            {t("cosmeticsInput.group", {
              defaultValue: "Skin group {{number}}",
              number: i + 1,
            })}
          </legend>
          {publicReview ? (
            <Text
              name={`${name}.groups.${String(i)}.category`}
              label={t("cosmeticsInput.category", {
                defaultValue: "Skin category {{number}}",
                number: i + 1,
              })}
              value={group.category}
              change={(category) => {
                update(i, { category });
              }}
            />
          ) : (
            <Select
              name={`${name}.groups.${String(i)}.category`}
              label={t("cosmeticsInput.category", {
                defaultValue: "Skin category {{number}}",
                number: i + 1,
              })}
              value={group.category}
              options={[
                [
                  "",
                  t("cosmeticsInput.chooseCategory", {
                    defaultValue: "Choose a category",
                  }),
                ],
                ...optionsFor(field, config).map(
                  (option) => [option.key, option.label] as const,
                ),
                ...(group.category &&
                !optionsFor(field, config).some(
                  (option) => option.key === group.category,
                )
                  ? [
                      [
                        group.category,
                        t("cosmeticsInput.unavailable", {
                          defaultValue: "Unavailable: {{category}}",
                          category: group.category,
                        }),
                      ] as const,
                    ]
                  : []),
              ]}
              change={(category) => {
                update(i, { category });
              }}
            />
          )}
          <Text
            name={`${name}.groups.${String(i)}.count`}
            label={t("cosmeticsInput.quantity", {
              defaultValue: "Quantity in group {{number}}",
              number: i + 1,
            })}
            inputMode="numeric"
            value={group.count}
            change={(count) => {
              update(i, { count });
            }}
            help={t("cosmeticsInput.1500ThisMustEqualTheNumberOf", {
              defaultValue: "1–500. This must equal the number of names below.",
            })}
          />
          <Text
            name={`${name}.groups.${String(i)}.names`}
            label={t("cosmeticsInput.names", {
              defaultValue: "Skin or hero names in group {{number}}",
              number: i + 1,
            })}
            multiline
            value={group.names.join("\n")}
            change={(names) => {
              update(i, { names: names.split("\n") });
            }}
            help={t("cosmeticsInput.oneItemPerLineUpTo120", {
              defaultValue:
                "One per line, up to 120 characters each. Use the skin or hero name so our team can check the collection.",
            })}
          />
          <Action
            // Round 14 (S3): removing is not a primary; a row removal is a
            // quiet secondary, red is for record-level actions (#695).
            variant="secondary"
            onClick={() => {
              setKeys((old) => old.filter((_, index) => index !== i));
              change({ groups: groups.filter((_, index) => index !== i) });
              focus(Math.min(i, groups.length - 2));
            }}
          >
            {t("cosmeticsInput.removeGroup", {
              defaultValue: "Remove skin group {{number}}",
              number: i + 1,
            })}
          </Action>
        </fieldset>
      ))}
      <button
        type="button"
        className={publicReview ? "button secondary" : "button"}
        data-add-skin
        aria-describedby={describedBy}
        disabled={groups.length >= 60}
        onClick={() => {
          setKeys((old) => [...old, String(sequence.current++)]);
          change({
            groups: [...groups, { category: "", count: "", names: [] }],
          });
          focus(groups.length);
        }}
      >
        {t("cosmeticsInput.addSkinGroup", { defaultValue: "Add skin group" })}
      </button>
    </fieldset>
  );
}
