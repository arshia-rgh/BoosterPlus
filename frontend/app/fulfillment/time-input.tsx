import { useI18n } from "../i18n/provider";
import { Select, Text } from "../catalog/controls";
import type { LocalTime } from "./calendar-model";
import "./time-input.css";
export default function TimeInput({
  name,
  label,
  value,
  change,
  split = false,
  plain = false,
}: {
  name?: string;
  label: string;
  value: LocalTime;
  change: (value: LocalTime) => void;
  split?: boolean;
  /**
   * One date-and-time field named by `label` alone, without the repeated
   * clock hour (card #567 boards); the review step still asks for that.
   */
  plain?: boolean;
}) {
  const { t } = useI18n("fulfillment");
  if (plain)
    return (
      <Text
        name={name ? `${name}.local` : undefined}
        label={label}
        type="datetime-local"
        value={value.local}
        change={(local) => {
          change({ ...value, local });
        }}
      />
    );
  return (
    <div className="catalog-grid time-input">
      {split ? (
        <>
          <Text
            name={name ? `${name}.date` : undefined}
            label={t("fulfillment:sentences.date", {
              defaultValue: "{{label}} date",
              label: label,
            })}
            type="date"
            value={value.local.split("T")[0] ?? ""}
            change={(date) => {
              change({
                ...value,
                local: `${date}T${value.local.split("T")[1] ?? ""}`,
              });
            }}
          />
          <Text
            name={name ? `${name}.time` : undefined}
            label={t("fulfillment:sentences.time", {
              defaultValue: "{{label}} time",
              label: label,
            })}
            type="time"
            value={value.local.split("T")[1] ?? ""}
            change={(time) => {
              change({
                ...value,
                local: `${value.local.split("T")[0] ?? ""}T${time}`,
              });
            }}
          />
        </>
      ) : (
        <Text
          name={name ? `${name}.local` : undefined}
          label={t("fulfillment:sentences.localTime", {
            defaultValue: "{{label}} (local time)",
            label: label,
          })}
          type="datetime-local"
          value={value.local}
          change={(local) => {
            change({ ...value, local });
          }}
        />
      )}
      {value.zone !== "UTC" && (
        <Select
          name={name ? `${name}.occurrence` : undefined}
          label={t("fulfillment:sentences.repeatedClockHour", {
            defaultValue: "{{label}}: repeated clock hour",
            label: label,
          })}
          value={value.occurrence}
          options={[
            [
              "",
              t("fulfillment:copy.notRepeated", {
                defaultValue: "Not repeated",
              }),
            ],
            ["first", t("fulfillment:copy.first", { defaultValue: "First" })],
            [
              "second",
              t("fulfillment:copy.second", { defaultValue: "Second" }),
            ],
          ]}
          change={(occurrence) => {
            change({
              ...value,
              occurrence:
                occurrence === "first"
                  ? "first"
                  : occurrence === "second"
                    ? "second"
                    : "",
            });
          }}
        />
      )}
    </div>
  );
}
