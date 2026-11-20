import { useI18n } from "../i18n/provider";
import { Action, Select } from "./controls";
import { deliveryClockText } from "./delivery-hours";
import type { Service } from "./model";

export default function DeliveryRequestEditor({
  service,
  path,
  change,
}: {
  service: Service;
  path: string;
  change: (value: Partial<Service>) => void;
}) {
  const { t } = useI18n("catalogAdmin");
  const request = service.delivery_request;
  if (!request) return null;
  const fields = service.fields.filter(
    (field) => field.type === "integer" && field.stage !== "fulfillment",
  );
  return (
    <fieldset className="catalog-item">
      <legend>
        {t("deliveryRequestEditor.requestedDeliveryTiming", {
          defaultValue: "Requested delivery timing",
        })}
      </legend>
      <p>
        {t("deliveryRequestEditor.clockReferences", {
          defaultValue:
            "{{clock}} These field references also identify the request in quote review.",
          clock: deliveryClockText(t),
        })}
      </p>
      {(
        [
          { bound: "minimum", value: request.minimum },
          { bound: "maximum", value: request.maximum },
        ] as const
      ).map(({ bound, value }) => (
        <Select
          key={bound}
          name={`${path}.${bound}`}
          label={
            bound === "minimum"
              ? t("deliveryRequestEditor.minimumRequestedHoursField", {
                  defaultValue: "Minimum requested hours field",
                })
              : t("deliveryRequestEditor.maximumRequestedHoursField", {
                  defaultValue: "Maximum requested hours field",
                })
          }
          value={value}
          options={[
            [
              "",
              t("deliveryRequestEditor.chooseAnIntegerHoursField", {
                defaultValue: "Choose an integer hours field",
              }),
            ],
            ...fields.map((field) => [field.key, field.label] as const),
            ...(value && !fields.some((field) => field.key === value)
              ? [
                  [
                    value,
                    t("deliveryRequestEditor.unavailableField", {
                      defaultValue: "Unavailable field: {{field}}",
                      field: value,
                    }),
                  ] as const,
                ]
              : []),
          ]}
          change={(key) => {
            change({ delivery_request: { ...request, [bound]: key } });
          }}
        />
      ))}
      <Action
        onClick={() => {
          change({ delivery_request: undefined });
        }}
      >
        {t("deliveryRequestEditor.removeTimingDeclaration", {
          defaultValue: "Remove timing declaration",
        })}
      </Action>
      <p className="quiet">
        {t("deliveryRequestEditor.removingTheDeclarationKeepsItsFieldsAnd", {
          defaultValue:
            "Removing the declaration keeps its fields and rules for you to review separately.",
        })}
      </p>
    </fieldset>
  );
}
