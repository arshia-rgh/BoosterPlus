import { useI18n } from "../i18n/provider";
import { Link, useLocation, type Location } from "../portal-router";
import { Icon } from "../ui/icon";
import { z } from "../validation";

/**
 * "← Order list" above the order record's h1 (round 8, F4). It keeps the
 * list's search and filters when the record was opened from the list.
 */
export function OrderBackLink() {
  const { t } = useI18n("orders");
  const location: Location<unknown> = useLocation();
  const source = z
    .object({ orderListSearch: z.string().max(2048) })
    .safeParse(location.state);
  const to =
    "/orders" +
    (source.success
      ? "?" + new URLSearchParams(source.data.orderListSearch).toString()
      : "");
  return (
    <Link className="context-back" to={to}>
      <Icon name="arrow-left" directional />{" "}
      {t("customerWorkspace.orderList", { defaultValue: "Order list" })}
    </Link>
  );
}
