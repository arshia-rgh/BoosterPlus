import { Fragment, useState, type ReactNode } from "react";
import { ServiceIcon } from "../ui/service-icon";
import {
  optionsFor,
  type Answers,
  type Configuration,
  type Field,
  type Service,
} from "./model";
import "./rank-goal-fields.css";

// One decoded sheet keeps switching ranks independent of the network.
export const rankSprite = "/artwork/mlbb-ranks/ranks-176-v1.webp";
const rankFamilies = [
  "warrior",
  "elite",
  "master",
  "grandmaster",
  "epic",
  "legend",
  "mythic",
  "honor",
  "glory",
  "immortal",
] as const;
type RankFamily = (typeof rankFamilies)[number];

/** Labels, not opaque catalog keys, identify art. Unknown games/ranks stay neutral. */
export function rankArtwork(
  slug: string,
  label: string,
): RankFamily | undefined {
  if (slug !== "mobile-legends") return;
  const normalized = label.trim().toLowerCase().replace(/\s+/g, " ");
  const parts = normalized.split(" ");
  const first = parts[0] ?? "";
  const lower =
    ["warrior", "elite", "master", "grandmaster", "epic", "legend"].includes(
      first,
    ) &&
    (parts.length === 1 ||
      (parts.length === 2 &&
        ["i", "ii", "iii", "iv", "v"].includes(parts[1] ?? "")))
      ? first
      : undefined;
  const family =
    lower ??
    new Map([
      ["mythic", "mythic"],
      ["mythical honor", "honor"],
      ["mythical glory", "glory"],
      ["mythical immortal", "immortal"],
    ]).get(normalized);
  return rankFamilies.find((rank) => rank === family);
}

export function RankEmblem({ source }: { source: RankFamily | undefined }) {
  const [failedSource, setFailedSource] = useState<RankFamily>();
  // A new selection may retry a failed request without remounting healthy images.
  if (failedSource && failedSource !== source) setFailedSource(undefined);
  return (
    <span className="rank-goal-emblem" aria-hidden="true">
      {source && source !== failedSource ? (
        <img
          src={rankSprite}
          alt=""
          width={1760}
          height={176}
          decoding="async"
          style={{
            transform: `translateX(-${String(rankFamilies.indexOf(source) * 10)}%)`,
          }}
          onError={() => {
            setFailedSource(source);
          }}
        />
      ) : (
        <ServiceIcon kind="boost" />
      )}
    </span>
  );
}

/** Only complete visible progression pairs are grouped; no answers are inferred. */
export default function RankGoalFields({
  fields,
  service,
  config,
  values,
  slug,
  enhanced,
  renderField,
}: {
  fields: Field[];
  service: Service;
  config: Configuration;
  values: Answers;
  slug: string;
  enhanced: boolean;
  renderField: (field: Field) => ReactNode;
}) {
  const used = new Set<string>();
  const pairs = enhanced
    ? service.rules.flatMap((rule) => {
        if (rule.kind !== "progression") return [];
        const from = fields.find(
          (field) => field.key === rule.from && field.type === "rank",
        );
        const to = fields.find(
          (field) => field.key === rule.to && field.type === "rank",
        );
        if (!from || !to || from === to) return [];
        const current = [
          from,
          ...fields.filter(
            (field) =>
              field.key === rule.from_units && field !== from && field !== to,
          ),
        ];
        const target = [
          to,
          ...fields.filter(
            (field) =>
              field.key === rule.to_units && field !== from && field !== to,
          ),
        ];
        const keys = [...current, ...target].map((field) => field.key);
        if (
          new Set(keys).size !== keys.length ||
          keys.some((key) => used.has(key))
        )
          return [];
        keys.forEach((key) => used.add(key));
        return [{ key: rule.key, current, target }];
      })
    : [];
  const other = fields.filter((field) => !used.has(field.key));
  return (
    <>
      {pairs.length > 0 && slug === "mobile-legends" && (
        <link rel="preload" as="image" href={rankSprite} />
      )}
      {pairs.map((pair) => (
        <div className="rank-goal-pair" key={pair.key}>
          {[pair.current, pair.target].map((side, index) => {
            const rank = side[0];
            if (!rank) return null;
            const selected = optionsFor(rank, config).find(
              (option) => option.key === values[rank.key],
            );
            const source = rankArtwork(slug, selected?.label ?? "");
            const title = index === 0 ? "Current rank" : "Target rank";
            return (
              <Fragment key={rank.key}>
                {index === 1 && (
                  <span className="rank-goal-connector" aria-hidden="true">
                    →
                  </span>
                )}
                <section
                  className="rank-goal-card"
                  data-side={index === 0 ? "current" : "target"}
                  aria-label={title}
                >
                  <div className="rank-goal-heading">
                    <RankEmblem source={source} />
                    <div>
                      <h3>{title}</h3>
                      <p>{selected?.label ?? "Choose your rank"}</p>
                    </div>
                  </div>
                  <div className="configuration-fields rank-goal-controls">
                    {side.map(renderField)}
                  </div>
                </section>
              </Fragment>
            );
          })}
        </div>
      ))}
      {other.length > 0 && (
        <div className="configuration-fields">{other.map(renderField)}</div>
      )}
    </>
  );
}
