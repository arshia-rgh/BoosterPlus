import type { SharedField } from "./model";

/** "Epic III → Legend V". Stars and points stay with the rank they belong to. */
export function goalLine(fields: readonly SharedField[]) {
  const ranked = fields.some((field) => field.type === "rank");
  const parts: string[] = [];
  for (const field of fields) {
    const last = parts.at(-1);
    if (ranked && field.type !== "rank" && last !== undefined)
      parts[parts.length - 1] = `${last}, ${field.display}`;
    else parts.push(field.display);
  }
  return parts.join(" → ");
}

function Facts({ fields }: { fields: readonly SharedField[] }) {
  return (
    <dl className="order-details-grid">
      {fields.map((field) => (
        <div key={field.key}>
          <dt>{field.label}</dt>
          <dd>{field.display}</dd>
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
  const answered = shared.filter((field) => field.display);
  if (!answered.length) return null;
  const group = (name: SharedField["group"]) =>
    answered.filter((field) => field.group === name);
  const goal = group("goal");
  const player = group("player");
  const options = group("options");
  const notes = group("notes");
  return (
    <section className="order-details-card" aria-label="Order details">
      <h3>Order details</h3>
      {caption && <p className="order-details-caption">{caption}</p>}
      {!!goal.length && (
        <div className="order-details-group">
          <h4>The goal</h4>
          <p className="order-goal">{goalLine(goal)}</p>
        </div>
      )}
      {!!player.length && (
        <div className="order-details-group">
          <h4>Player</h4>
          <Facts fields={player} />
        </div>
      )}
      {!!options.length && (
        <div className="order-details-group">
          <h4>Options and add-ons</h4>
          <Facts fields={options} />
        </div>
      )}
      {!!notes.length && (
        <div className="order-details-group">
          <h4>Customer's notes</h4>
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
