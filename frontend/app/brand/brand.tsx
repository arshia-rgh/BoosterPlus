// Build copy of public/brand/playora-dark.svg (kept for existing links); the
// bundler inlines it, so reloads need no logo request. Other tones are unused
// and keep their public files.
import dark from "./logo/playora-dark.svg";

export const brand = {
  name: "PLAYORA",
  description: "Game boosting. Account trading.",
} as const;

export function BrandLogo({
  tone = "dark",
}: {
  tone?: "dark" | "light" | "mono";
}) {
  return (
    <img
      className="brand-logo"
      src={tone === "dark" ? dark : `/brand/playora-${tone}.svg`}
      alt={brand.name}
      width={551}
      height={104}
    />
  );
}
