import type { ReactNode } from "react";
import { Icon } from "./icon";
import "./tile-plate.css";

/**
 * P-2 (art director, owner-adopted): every browse tile is a 4:3 plate on
 * --surface-2, then the tile's copy under it. The plate is typographic: an
 * amount numeral, an item name, a rank pair, or a headline. It repeats what
 * the title already says, so it is decorative (aria-hidden); a region
 * marker sits top left and the kind glyph top right. No jade rim: the rim
 * is kept for real art through a portal.
 */
export function TilePlate({
  glyph,
  marker,
  label,
  align = "center",
  unavailable = false,
  children,
}: {
  glyph?:
    | "coins"
    | "ticket"
    | "identification-badge"
    | "package"
    | "newspaper"
    | "books"
    | undefined;
  /** Top left: a region flag or globe. */
  marker?: ReactNode;
  /** Top left, in place of a marker: a small category word. */
  label?: string | undefined;
  align?: "center" | "end";
  unavailable?: boolean;
  children: ReactNode;
}) {
  return (
    <div
      className="tile-plate"
      data-align={align}
      data-unavailable={unavailable || undefined}
    >
      {marker && <span className="tile-plate-marker">{marker}</span>}
      {!marker && label && (
        <span className="tile-plate-label" aria-hidden="true">
          {label}
        </span>
      )}
      {glyph && <Icon name={glyph} className="tile-plate-glyph" />}
      <div className="tile-plate-body" aria-hidden="true">
        {children}
      </div>
    </div>
  );
}

/** "1412" over "Diamonds". */
export function PlateAmount({
  amount,
  unit,
}: {
  amount: string;
  unit: string;
}) {
  return (
    <>
      <span className="tile-plate-numeral">{amount}</span>
      <span className="tile-plate-unit">{unit}</span>
    </>
  );
}

/** An item name, with an optional amount numeral above it (bundles). */
export function PlateName({
  name,
  amount,
}: {
  name: string;
  amount?: string | undefined;
}) {
  return (
    <>
      {amount && (
        <span className="tile-plate-numeral" data-size="h1">
          {amount}
        </span>
      )}
      <span className="tile-plate-name">{name}</span>
    </>
  );
}

/** The skeleton of a plate tile: the 4:3 plate and three text lines. */
export function TilePlateSkeleton() {
  return (
    <div className="plate-card plate-card-skeleton" aria-hidden="true">
      <div className="tile-plate" />
      <span />
      <span />
      <span />
    </div>
  );
}
