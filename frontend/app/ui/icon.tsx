import spriteUrl from "./icons.svg?url";

// 24 px stroke icons (1.8, round caps) from one same-origin sprite, as the
// PLAYORA design system 2.1 draws them (DESIGN.md §6.10).
// Keep this union equal to icon-names.json (checked by icon.test.tsx), then
// rebuild the sprite with scripts/build-icon-sprite.mjs.
export type IconName =
  | "arrow-left"
  | "arrow-right"
  | "arrow-square-out"
  | "arrow-u-up-left"
  | "article"
  | "bank"
  | "bell"
  | "bell-ringing"
  | "books"
  | "calendar-dots"
  | "caret-down"
  | "caret-up"
  | "caret-up-down"
  | "chart-bar"
  | "chats-circle"
  | "check-circle"
  | "columns"
  | "currency-circle-dollar"
  | "dots-three"
  | "envelope-simple"
  | "game-controller"
  | "globe-simple"
  | "gauge"
  | "gear-six"
  | "hand-pointing"
  | "hourglass-medium"
  | "house"
  | "identification-badge"
  | "images"
  | "layout"
  | "lightning"
  | "list"
  | "lock-simple"
  | "magnifying-glass"
  | "minus-circle"
  | "newspaper"
  | "package"
  | "paper-plane-tilt"
  | "paperclip"
  | "percent"
  | "plugs-connected"
  | "pulse"
  | "question"
  | "receipt"
  | "refresh"
  | "shield-check"
  | "sidebar-simple"
  | "sign-in"
  | "sign-out"
  | "star"
  | "storefront"
  | "tag"
  | "ticket"
  | "tray-arrow-down"
  | "upload"
  | "user-circle"
  | "user-gear"
  | "user-square"
  | "users"
  | "wallet"
  | "warning-circle"
  | "warning-octagon"
  | "x"
  | "check"
  | "plus"
  | "minus"
  | "list-checks"
  | "coins"
  | "heart"
  | "heart-fill"
  | "star-fill"
  | "info"
  | "warning";

export function Icon({
  name,
  size = "md",
  label,
  className,
  directional = false,
}: {
  name: IconName;
  size?: "sm" | "md" | "lg";
  /** Accessible name; omit for decorative icons beside visible text. */
  label?: string;
  className?: string;
  /** Mirror in RTL only for contextual Back/Next navigation, never media or marks. */
  directional?: boolean;
}) {
  return (
    <svg
      className={className ? `icon ${className}` : "icon"}
      data-size={size}
      data-directional={directional || undefined}
      aria-hidden={label ? undefined : true}
      role={label ? "img" : undefined}
      aria-label={label}
      focusable="false"
    >
      <use href={`${spriteUrl}#${name}`} />
    </svg>
  );
}
