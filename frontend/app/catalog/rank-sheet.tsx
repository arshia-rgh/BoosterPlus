import { useRef } from "react";
import { Dialog } from "../ui/primitives/dialog";
import { useI18n } from "../i18n/provider";
import { RankEmblem, longRankName, type RankFamilyGroup } from "./rank-emblem";
import type { LadderSide } from "./rank-ladder";

/**
 * The phone rank sheet (plan §9.2 PR-6, owner D16 "5 × 2 grid"): the ten
 * rank families as native radios, 48 px emblems with their names under
 * them, every cell at least 44 × 44 px and the chosen one ringed in jade.
 * Dialog owns the focus trap, Escape and the return of focus to its row.
 */
export function RankSheet({
  slug,
  open,
  side,
  stops,
  selected,
  disabled,
  choose,
  close,
}: {
  slug: string;
  open: boolean;
  side: LadderSide;
  stops: readonly {
    group: RankFamilyGroup;
    art: string | undefined;
  }[];
  selected: number;
  disabled: (index: number) => boolean;
  choose: (index: number) => void;
  close: () => void;
}) {
  const { t } = useI18n("catalog");
  const initial = useRef<HTMLInputElement>(null);
  const name = side === "current" ? "rank-sheet-current" : "rank-sheet-goal";
  const first = stops.findIndex((_, index) => !disabled(index));
  const focusIndex = selected >= 0 ? selected : first;
  return (
    <Dialog
      open={open}
      inert={!open}
      returnFocus
      initialFocus={initial}
      className="rank-sheet"
      title={
        side === "current"
          ? t("rankSheet.yourCurrentRank", {
              defaultValue: "Your current rank",
            })
          : t("rankSheet.yourGoalRank", { defaultValue: "Your goal rank" })
      }
      closeLabel={t("rankSheet.closeRankList", {
        defaultValue: "Close rank list",
      })}
      onClose={(event) => {
        if (!event.currentTarget.open) close();
      }}
      onCancel={close}
    >
      <fieldset className="rank-sheet-grid">
        <legend className="sr-only">
          {side === "current"
            ? t("rankGoalFields.currentRank", { defaultValue: "Current rank" })
            : t("rankGoalFields.goalRank", { defaultValue: "Goal rank" })}
        </legend>
        {stops.map((stop, index) => {
          const off = disabled(index);
          return (
            <label
              key={stop.group.entries[0]?.option.key ?? stop.group.name}
              className="rank-sheet-cell"
              data-checked={index === selected || undefined}
              data-off={off || undefined}
            >
              <input
                ref={index === focusIndex ? initial : undefined}
                type="radio"
                name={name}
                value={String(index)}
                checked={index === selected}
                disabled={off}
                aria-label={stop.group.name}
                onChange={() => {
                  choose(index);
                }}
                onClick={() => {
                  // Choosing the selected family again still closes the sheet.
                  if (index === selected) close();
                }}
              />
              <RankEmblem
                slug={slug}
                source={stop.art}
                name={stop.group.name}
                fit={stops.map((item) => item.group.name)}
              />
              <span
                className="rank-sheet-name"
                data-long={longRankName(stop.group.name) || undefined}
              >
                {stop.group.name}
              </span>
            </label>
          );
        })}
      </fieldset>
    </Dialog>
  );
}
