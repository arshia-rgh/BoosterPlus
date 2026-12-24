import { GameThumbnail } from "../catalog/game-thumbnail";
import { listingSchema } from "../catalog/model";
import { useResource } from "../orders/resource";
import { Link } from "../portal-router";
import { Icon } from "../ui/icon";
import "../admin/staff-page.css";
import "./admin-rows.css";

/** The games whose art staff approved; without the answer the frames stay empty. */
export function useApprovedGames() {
  // shortcut: the first page of games only, read on when there are more.
  const { data } = useResource("/admin/catalog/games?after=", listingSchema);
  return new Set(
    data?.games.filter((game) => game.art_approved).map((game) => game.slug),
  );
}

/** An account in a staff table: the game's picture, the title link, the reference. */
export function AccountCell({
  slug,
  approved,
  title,
  reference,
  to,
  state,
}: {
  slug: string;
  approved: boolean;
  title: string;
  reference: string;
  to: string;
  state: object;
}) {
  return (
    <span className="sales-account">
      <span className="sales-thumb" aria-hidden="true">
        <GameThumbnail
          slug={slug}
          approved={approved}
          className="sales-thumb-art"
        />
      </span>
      <span className="staff-cell">
        <Link to={to} state={state}>
          <bdi>{title}</bdi>
        </Link>
        <span className="staff-small staff-subtle staff-mono">
          {reference.slice(0, 8)}
        </span>
      </span>
    </span>
  );
}

export function RefreshButton({
  loading,
  onClick,
  children,
}: {
  loading: boolean;
  onClick: () => void;
  children: string;
}) {
  return (
    <button
      type="button"
      className="btn"
      data-variant="secondary"
      // Not disabled: the pressed button keeps the focus.
      aria-disabled={loading || undefined}
      onClick={() => {
        if (!loading) onClick();
      }}
    >
      <Icon name="refresh" size="sm" />
      {children}
    </button>
  );
}
