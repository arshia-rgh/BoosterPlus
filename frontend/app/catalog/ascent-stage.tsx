import type { ReactNode } from "react";
import { Stage } from "../scenes/stage";
import { buildAscentModel } from "../scenes/ascent-model";
import type { AscentModel } from "../scenes/types";
import type { Answers, Configuration, Service } from "./model";
import { tallConfigurator } from "./ascent-slot";

/**
 * The Rank Ascent stage (threejs-experience-spec §8, §9.1, §9.2). The CSS
 * RankStage (or the package's rank pair) is its poster, static tier and
 * fallback; the scene only mirrors the form's real answers. Selection goes
 * back through `pick`, which reuses the rank cards' own handler (§8.5).
 */
export function AscentStage({
  slug,
  service,
  config,
  values,
  mode,
  step = "goal",
  atlas,
  poster,
  className,
  pick,
  hover,
}: {
  slug: string;
  service: Service;
  config: Configuration;
  values: Answers;
  mode: AscentModel["mode"];
  step?: AscentModel["step"] | undefined;
  atlas: string;
  poster: ReactNode;
  className?: string | undefined;
  pick?: ((family: string) => void) | undefined;
  hover?: ((family: string | null) => void) | undefined;
}) {
  const model = buildAscentModel({
    slug,
    service,
    config,
    answers: values,
    mode,
    step,
    atlas,
  });
  return (
    <Stage
      kind={
        mode === "configure"
          ? "ascent"
          : mode === "fixed"
            ? "package"
            : "preview"
      }
      className={[
        "ascent-stage",
        mode === "configure" && tallConfigurator && "ascent-stage-tall",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      model={model}
      poster={poster}
      select={pick}
      hover={hover}
    />
  );
}

export { stageEnds } from "./ascent-ends";
