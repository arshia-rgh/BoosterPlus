import { useI18n } from "../i18n/provider";
import type { ReactNode } from "react";
import { Link } from "../portal-router";
import "./detail-breadcrumb.css";

/**
 * Breadcrumbs on a game's detail pages (DESIGN §6.5): game / parent from
 * 768; phones show only "← Parent", the parent link being the children.
 */
export function DetailBreadcrumb({
  game,
  slug,
  children,
}: {
  game: string;
  slug: string;
  children: ReactNode;
}) {
  const { t } = useI18n("catalog");
  return (
    <nav
      className="detail-breadcrumb"
      aria-label={t("detailBreadcrumb.breadcrumb", {
        defaultValue: "Breadcrumb",
      })}
    >
      <ol>
        <li className="detail-breadcrumb-game">
          <Link to={`/games/${encodeURIComponent(slug)}`}>{game}</Link>
        </li>
        <li className="detail-breadcrumb-parent">{children}</li>
      </ol>
    </nav>
  );
}
