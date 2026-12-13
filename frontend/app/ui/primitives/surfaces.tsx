import type { ButtonHTMLAttributes, ReactNode } from "react";
import "../world-tokens.css";
import "./surfaces.css";

/** Card (DESIGN §6.7): surface-1, 24 px (16 tight); raised on surface-2. */
export function Card({
  tight = false,
  raised = false,
  className,
  children,
}: {
  tight?: boolean;
  raised?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section
      className={className ? `ui-card ${className}` : "ui-card"}
      data-tight={tight || undefined}
      data-raised={raised || undefined}
    >
      {children}
    </section>
  );
}

/** A word beside an 8 px status dot (DESIGN §6.6); never the dot alone. */
export function DotStatus({
  tone,
  children,
}: {
  tone?: "ok" | "warn" | "bad" | "info";
  children: ReactNode;
}) {
  return (
    <span className="ui-dot-status">
      <i className="ui-dot" data-tone={tone} aria-hidden="true" />
      {children}
    </span>
  );
}

/** Unread count in navigation (DESIGN §6.6); `label` is what it counts. */
export function CountBadge({ count, label }: { count: string; label: string }) {
  return (
    <>
      <span className="ui-count-badge" aria-hidden="true">
        {count}
      </span>
      <span className="visually-hidden">{label}</span>
    </>
  );
}

/** A filter chip (DESIGN §6.3), pressed when selected. */
export function Chip({
  pressed,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { pressed: boolean }) {
  return (
    <button
      {...props}
      type="button"
      className="ui-chip"
      aria-pressed={pressed}
    />
  );
}

/** The game's colour square, then its name (DESIGN §6.6). */
export function GameTag({
  game,
  children,
}: {
  game: string;
  children: ReactNode;
}) {
  return (
    <span className="ui-game-tag" data-game={game}>
      {children}
    </span>
  );
}
