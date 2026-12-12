/** Saved views of the admin Orders queue (04 §14.2) that the API filters exactly. */
import { createTranslator, type Translator } from "../i18n/runtime";
export const orderViews = [
  { label: "All orders", query: {} },
  { label: "Needs quote", query: { state: "submitted" } },
  {
    label: "Needs assignment",
    query: { state: "queued", assigned: "unassigned" },
  },
  { label: "In progress", query: { state: "in_progress" } },
] as const satisfies readonly {
  label: string;
  query: Readonly<Record<string, string>>;
}[];

export type OrderView = (typeof orderViews)[number];
export function orderViewLabel(
  view: OrderView,
  t: Translator = createTranslator(),
) {
  const keys = new Map<OrderView, string>(
    orderViews.map((item, index) => [
      item,
      ["all", "needsQuote", "needsAssignment", "inProgress"].at(index) ?? "all",
    ]),
  );
  return t(`orders:views.${keys.get(view) ?? "all"}`, {
    defaultValue: view.label,
  });
}

/** The saved view whose filters are exactly these, if any. */
export function matchOrderView(values: Record<string, string>) {
  const entries = Object.entries(values).filter(([, value]) => !!value);
  return orderViews.find(
    (view) =>
      entries.length === Object.keys(view.query).length &&
      entries.every(
        ([key, value]) =>
          new Map<string, string>(Object.entries(view.query)).get(key) ===
          value,
      ),
  );
}

/**
 * The list an order record was opened from, for its breadcrumb
 * ("Orders › Needs quote › Order 4f2a…", 04 §14.2). The page cursor is
 * not part of the view. Unfiltered lists add no crumb.
 */
export function orderListCrumb(
  search: string,
  t: Translator = createTranslator(),
): { label: string; href: string } | undefined {
  const params = new URLSearchParams(search);
  for (const key of ["after", "offset", "pages", "lang", "sort", "dir"])
    params.delete(key);
  if (params.size === 0) return undefined;
  const view = matchOrderView(Object.fromEntries(params));
  if (view && Object.keys(view.query).length === 0) return undefined;
  return {
    label: view
      ? orderViewLabel(view, t)
      : t("orders:views.filtered", { defaultValue: "Filtered orders" }),
    href: `/admin/orders?${search}`,
  };
}
