import { useCallback, useContext, useId, useLayoutEffect } from "react";
import { FieldValidation } from "../ui/form-validation";
import { useI18n } from "../i18n/provider";
import {
  optionsFor,
  type Answers,
  type Configuration,
  type Field,
  type Option,
  type Service,
} from "./model";
import type { AnswerPatch } from "./rank-goal-fields";

/**
 * "Where you play" (owner decision D13, register R-064): one question for a
 * region field and a server field when the catalog links every server to
 * exactly one region. Choosing a server also sets its region, so the stored
 * region and server answers are the same two values as before. A catalog
 * where any server lacks exactly one region keeps the two questions; that is
 * decided per game from the catalog served, never by the game's name.
 */
export type WherePair = {
  parent: Field;
  child: Field;
  groups: { region: Option; servers: Option[] }[];
  /** The child option that stands for "somewhere else", shown last. */
  other?: Option | undefined;
  regionOf: (server: string) => string | undefined;
};

const otherLabel = /^other\b/i;

export function wherePairFor(
  service: Service,
  config: Configuration,
): WherePair | undefined {
  for (const rule of service.rules) {
    if (rule.kind !== "linked_choices" || rule.link_mode !== "single_parent")
      continue;
    const parent = service.fields.find((field) => field.key === rule.from);
    const child = service.fields.find((field) => field.key === rule.to);
    if (
      !parent ||
      !child ||
      parent.type !== "select" ||
      child.type !== "select" ||
      parent.stage !== child.stage ||
      parent.required !== child.required ||
      !!parent.visible_when ||
      !!child.visible_when
    )
      continue;
    const regions = optionsFor(parent, config);
    const servers = optionsFor(child, config);
    const owner = new Map<string, string>();
    let single = servers.length > 0;
    for (const link of rule.links ?? []) {
      if (!regions.some((region) => region.key === link.parent)) continue;
      for (const key of link.children) {
        if (owner.has(key)) single = false;
        owner.set(key, link.parent);
      }
    }
    if (!single || servers.some((server) => !owner.has(server.key))) continue;
    const other = servers.find(
      (server) =>
        otherLabel.test(server.label) &&
        otherLabel.test(
          regions.find((region) => region.key === owner.get(server.key))
            ?.label ?? "",
        ),
    );
    const groups = regions
      .map((region) => ({
        region,
        servers: servers.filter(
          (server) => server !== other && owner.get(server.key) === region.key,
        ),
      }))
      .filter((group) => group.servers.length > 0);
    return {
      parent,
      child,
      groups,
      other,
      regionOf: (server) => owner.get(server),
    };
  }
}

export default function WhereYouPlay({
  pair,
  values,
  change,
  error,
  disabled,
}: {
  pair: WherePair;
  values: Answers;
  change: (patch: AnswerPatch) => void;
  /** The checked problem with the region or the server, if any. */
  error?: string | undefined;
  disabled?: boolean | undefined;
}) {
  const { t } = useI18n("catalog");
  const label = t("whereYouPlay.label", { defaultValue: "Where you play" });
  const id = useId();
  const groupId = id + "-group",
    errorId = id + "-error";
  const validation = useContext(FieldValidation);
  const register = validation?.register;
  // The registry keys fields by id, so the region names the wrapper and the
  // server the select; focus lands on the select either way.
  useLayoutEffect(() => {
    if (!register) return;
    const off = [
      register({ name: pair.parent.key, id: groupId, label }),
      register({ name: pair.child.key, id, label }),
    ];
    return () => {
      off.forEach((item) => {
        item();
      });
    };
  }, [register, pair.parent.key, pair.child.key, groupId, id, label]);
  const value = values[pair.child.key];
  const choose = useCallback(
    (server: string) => {
      const region = server ? pair.regionOf(server) : undefined;
      validation?.correct(pair.parent.key);
      validation?.correct(pair.child.key);
      change({
        [pair.parent.key]: region,
        [pair.child.key]: server || undefined,
      });
    },
    [change, pair, validation],
  );
  const required = pair.child.required;
  return (
    <div className="catalog-input where-you-play" id={groupId}>
      <label htmlFor={id}>
        {label}
        {required ? (
          <span className="field-flag" data-flag="required">
            {" "}
            {t("dynamicForm.requiredMarker", { defaultValue: "(required)" })}
          </span>
        ) : (
          <span
            className="field-flag"
            data-flag="optional"
            aria-hidden="true"
          />
        )}
      </label>
      <select
        id={id}
        value={typeof value === "string" ? value : ""}
        disabled={disabled}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        onChange={(event) => {
          choose(event.target.value);
        }}
      >
        <option value="">
          {t("whereYouPlay.chooseServer", {
            defaultValue: "Choose your server…",
          })}
        </option>
        {pair.groups.map((group) => (
          <optgroup key={group.region.key} label={group.region.label}>
            {group.servers.map((server) => (
              <option key={server.key} value={server.key}>
                {server.label}
              </option>
            ))}
          </optgroup>
        ))}
        {pair.other && (
          <option value={pair.other.key}>
            {t("whereYouPlay.otherNotListed", {
              defaultValue: "Other / not listed",
            })}
          </option>
        )}
      </select>
      {error && (
        <p id={errorId} className="field-error">
          {error}
        </p>
      )}
    </div>
  );
}
