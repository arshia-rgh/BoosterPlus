import pictures from "../catalog/game-pictures.json";

// Card #556 (owner, 13 December 2026): the canvas SignIn board's six game
// pictures cross-fade behind the form. Order and framing as the canvas draws
// them; each has a 2:3 phone band. Positions are classes (style-src 'self').
// Every game's picture shows: all of them are approved (owner, 13 December 2026, #558).
const art = [
  "mlbb-gusion-night-owl",
  "dota-moonlit-dolmen-landscape",
  "lol-summoners-rift-infernal-drake-pit",
  "valorant-icebox",
  "wildrift-elemental-dragons-river",
  "wow-midnight-eclipse-city",
] as const;
const files = new Map(
  Object.entries(
    import.meta.glob<string>(
      "../catalog/pictures/{mlbb-gusion-night-owl,dota-moonlit-dolmen-landscape,lol-summoners-rift-infernal-drake-pit,valorant-icebox,wildrift-elemental-dragons-river,wow-midnight-eclipse-city}-*.{avif,webp}",
      { eager: true, query: "?url", import: "default" },
    ),
  ),
);
type Picture = {
  ratio: number[];
  widths: number[];
  portrait: { widths: number[] };
};
const record = new Map(
  Object.entries(pictures as unknown as Record<string, Picture>),
);
function srcSet(name: string, widths: number[], type: string) {
  return widths
    .map((width) => {
      const url = files.get(
        `../catalog/pictures/${name}-${String(width)}.${type}`,
      );
      return `${url ?? ""} ${String(width)}w`;
    })
    .join(", ");
}

/** The pictures under their overlay: decorative, so hidden. */
export default function SignInArt({
  paused,
  still,
}: {
  paused: boolean;
  still: boolean;
}) {
  return (
    <div
      className="sign-in-art"
      aria-hidden="true"
      data-paused={paused || undefined}
      data-still={still || undefined}
    >
      {art.map((name, index) => {
        const { ratio, widths, portrait } = record.get(name) as Picture;
        const [width = 16, height = 9] = ratio;
        // object-fit: cover draws at max(box width, box height × ratio);
        // the 2:3 band, on a screen at most 2:3, at the box height × 2/3.
        const wide = `max(100vw, ${String(Math.ceil((100 * width) / height))}vh)`;
        return (
          <picture key={name} className={`sign-in-picture art-${name}`}>
            <source
              media="(max-aspect-ratio: 2/3)"
              type="image/avif"
              srcSet={srcSet(`${name}-portrait`, portrait.widths, "avif")}
              sizes="67vh"
            />
            <source
              media="(max-aspect-ratio: 2/3)"
              type="image/webp"
              srcSet={srcSet(`${name}-portrait`, portrait.widths, "webp")}
              sizes="67vh"
            />
            <source
              type="image/avif"
              srcSet={srcSet(name, widths, "avif")}
              sizes={wide}
            />
            <img
              alt=""
              srcSet={srcSet(name, widths, "webp")}
              sizes={wide}
              // The first is the page's largest paint; the rest wait.
              {...(index === 0
                ? { fetchPriority: "high" as const }
                : { loading: "lazy" as const })}
              decoding="async"
              className="sign-in-frame"
            />
          </picture>
        );
      })}
    </div>
  );
}
