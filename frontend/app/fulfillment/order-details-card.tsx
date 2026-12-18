import { useI18n } from "../i18n/provider";
import type { Locale } from "../i18n/locale";
import type { SharedField } from "./model";

/** "Epic III → Legend V". Stars and points stay with the rank they belong to. */
export function goalLine(
  fields: readonly SharedField[],
  locale: Locale = "en",
) {
  const ranked = fields.some((field) => field.type === "rank");
  const parts: string[] = [];
  for (const field of fields) {
    const last = parts.at(-1);
    if (ranked && field.type !== "rank" && last !== undefined)
      parts[parts.length - 1] = `${last}, ${field.display}`;
    else parts.push(field.display);
  }
  // Latin rank names in an RTL line: isolate each end (FSI…PDI) so stars
  // and points stay with their rank and the arrow points start → goal.
  return locale === "ar"
    ? parts.map((part) => `\u2068${part}\u2069`).join(" ← ")
    : parts.join(" → ");
}

function Facts({ fields }: { fields: readonly SharedField[] }) {
  return (
    <dl className="order-details-grid">
      {fields.map((field) => (
        <div key={field.key}>
          <dt dir="auto">{field.label}</dt>
          <dd dir="auto">{field.display}</dd>
        </div>
      ))}
    </dl>
  );
}

/** What was ordered, in public names, grouped for someone doing the work. */
export function OrderDetailsCard({
  shared,
  caption,
}: {
  shared: readonly SharedField[];
  caption?: string;
}) {
  const { t, locale } = useI18n("fulfillment");
  const answered = shared.filter((field) => field.display);
  if (!answered.length) return null;
  const group = (name: SharedField["group"]) =>
    answered.filter((field) => field.group === name);
  const goal = group("goal");
  const player = group("player");
  const options = group("options");
  const notes = group("notes");
  return (
    <section
      className="order-details-card"
      aria-label={t("orderDetailsCard.orderDetails", {
        defaultValue: "Order details",
      })}
    >
      {/* Card #713: an h2 under the record's h1 (D2); it keeps its h3 look. */}
      <h2 className="section-heading">
        {t("orderDetailsCard.orderDetails", { defaultValue: "Order details" })}
      </h2>
      {caption && <p className="order-details-caption">{caption}</p>}
      {!!goal.length && (
        <div className="order-details-group">
          <h3 className="subsection-heading">
            {t("orderDetailsCard.theGoal", { defaultValue: "The goal" })}
          </h3>
          <p className="order-goal">{goalLine(goal, locale)}</p>
        </div>
      )}
      {!!player.length && (
        <div className="order-details-group">
          <h3 className="subsection-heading">
            {t("orderDetailsCard.player", { defaultValue: "Player" })}
          </h3>
          <Facts fields={player} />
        </div>
      )}
      {!!options.length && (
        <div className="order-details-group">
          <h3 className="subsection-heading">
            {t("orderDetailsCard.optionsAndAddOns", {
              defaultValue: "Options and add-ons",
            })}
          </h3>
          <Facts fields={options} />
        </div>
      )}
      {!!notes.length && (
        <div className="order-details-group">
          <h3 className="subsection-heading">
            {t("orderDetailsCard.customerSNotes", {
              defaultValue: "Customer's notes",
            })}
          </h3>
          {notes.map((field) => (
            <p className="order-details-note preserve-lines" key={field.key}>
              {field.display}
            </p>
          ))}
        </div>
      )}
    </section>
  );
}
