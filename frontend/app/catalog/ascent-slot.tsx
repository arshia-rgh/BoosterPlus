import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ComponentProps,
} from "react";
import type { AscentStage } from "./ascent-stage";

/**
 * The Rank Ascent slot (threejs-experience-spec §8, §14.6, §15.5). The rank
 * fields and the configuration form are shared with the admin build, so they
 * never import scene code: the storefront root provides the real stage and
 * every other build renders the CSS poster exactly as before.
 */
export type AscentStageProps = ComponentProps<typeof AscentStage>;
type AscentModule = { AscentStage: typeof AscentStage };
const resolved = new WeakMap<() => Promise<AscentModule>, AscentModule>();

/** The storefront root provides the loader; other builds leave it null. */
export const AscentStageContext = createContext<
  (() => Promise<AscentModule>) | null
>(null);

/**
 * Until the stage module has loaded (after hydration), render the same
 * markup the Stage renders for its Static tier, so nothing shifts.
 */
/**
 * 3D builds (dev server, VITE_3D_PREVIEW=1) give the configurator a taller
 * stage on desktop, decided at build time so the shell and the live stage
 * match and nothing shifts. Inlined: this file is shared with the admin
 * build and must not import scene code.
 */
export const tallConfigurator =
  (import.meta.env.DEV && import.meta.env.MODE !== "test") ||
  import.meta.env.VITE_3D_PREVIEW === "1";

function AscentShell(props: AscentStageProps) {
  const kind =
    props.mode === "configure"
      ? "ascent"
      : props.mode === "fixed"
        ? "package"
        : "preview";
  return (
    <div
      className={[
        "stage",
        "ascent-stage",
        kind === "ascent" && tallConfigurator && "ascent-stage-tall",
        props.className,
      ]
        .filter(Boolean)
        .join(" ")}
      data-kind={kind}
    >
      <div className="stage-poster" aria-hidden="true">
        {props.poster}
      </div>
    </div>
  );
}

function LazyAscentStage({
  load,
  props,
}: {
  load: () => Promise<AscentModule>;
  props: AscentStageProps;
}) {
  // Resolved once per loader, so a remount never flashes back to the shell.
  const [loaded, setLoaded] = useState<AscentModule | null>(
    () => resolved.get(load) ?? null,
  );
  useEffect(() => {
    let active = true;
    load()
      .then((module) => {
        resolved.set(load, module);
        if (active) setLoaded(module);
      })
      .catch(() => {
        /* The CSS poster stays (§8.6). */
      });
    return () => {
      active = false;
    };
  }, [load]);
  return loaded ? (
    <loaded.AscentStage {...props} />
  ) : (
    <AscentShell {...props} />
  );
}

export function AscentStageSlot(props: AscentStageProps) {
  const load = useContext(AscentStageContext);
  if (load) return <LazyAscentStage load={load} props={props} />;
  // Without scenes the Details step had no stage; the goal keeps its CSS one.
  return props.step === "details" ? null : <>{props.poster}</>;
}
