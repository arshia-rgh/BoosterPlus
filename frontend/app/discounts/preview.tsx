import { errorMessage } from "../identity/api";
import { Disclosure } from "../ui/primitives/disclosure";
import { OfferTag, offLabel } from "../ui/price";
import { Button, StatusBadge, TableRegion } from "../ui/primitives";
import {
  discountError,
  excludedLabel,
  floorLabel,
  priceText,
  type Preview,
  type PreviewItem,
} from "./admin-model";

export type PreviewState =
  | { kind: "idle" }
  | { kind: "blocked" }
  | { kind: "loading"; data?: Preview | undefined }
  | { kind: "ready"; data: Preview; more: boolean }
  | { kind: "error"; error: unknown };

function needsPriceReview(item: PreviewItem) {
  return (
    item.outcome === "limited" &&
    (item.floor_reason === "supplier_cost" ||
      item.floor_reason === "purchase_cost") &&
    !!item.amount_minor &&
    !!item.floor_minor &&
    BigInt(item.amount_minor) < BigInt(item.floor_minor)
  );
}

function Result({ item }: { item: PreviewItem }) {
  switch (item.outcome) {
    case "discounted":
      return <OfferTag>{offLabel(item.percent_off)}</OfferTag>;
    case "limited":
      if (needsPriceReview(item))
        return item.floor_reason ? (
          <small>{floorLabel(item.floor_reason)}</small>
        ) : null;
      return (
        <>
          {(
            item.amount_minor && item.with_minor
              ? BigInt(item.with_minor) < BigInt(item.amount_minor)
              : item.percent_off > 0
          ) ? (
            <OfferTag>{offLabel(item.percent_off)}</OfferTag>
          ) : (
            <StatusBadge>No reduction</StatusBadge>
          )}
          {item.floor_reason && <small>{floorLabel(item.floor_reason)}</small>}
        </>
      );
    case "better":
      return (
        <StatusBadge>
          Better offer: {item.better_name ?? "another discount"} ·{" "}
          {offLabel(item.better_percent_off ?? item.percent_off)}
        </StatusBadge>
      );
    default:
      return (
        <>
          <StatusBadge>Not included</StatusBadge>
          <small>{excludedLabel(item.reason)}</small>
        </>
      );
  }
}
function Regular({ item }: { item: PreviewItem }) {
  return item.amount_minor ? (
    <>{priceText(item.currency, item.amount_minor)}</>
  ) : (
    <span className="discount-muted">Quote required</span>
  );
}
function Pays({ item }: { item: PreviewItem }) {
  if (needsPriceReview(item))
    return <StatusBadge tone="warning">Price review required</StatusBadge>;
  if (!item.amount_minor)
    return item.outcome === "excluded" ? (
      <span className="discount-muted">Quote required</span>
    ) : (
      <strong>{offLabel(item.percent_off)} on quotes</strong>
    );
  const value =
    item.outcome === "excluded" ? item.amount_minor : item.with_minor;
  return item.outcome === "excluded" || !value ? (
    <>{priceText(item.currency, item.amount_minor)}</>
  ) : (
    <strong>{priceText(item.currency, value)}</strong>
  );
}

/** Server preview: counts, precedence explanation, overlaps and paged items. */
export function PreviewPanel({
  state,
  more,
  retry,
}: {
  state: PreviewState;
  more: () => void;
  retry: () => void;
}) {
  const data =
    state.kind === "ready" || state.kind === "loading" ? state.data : undefined;
  const counts = new Map(Object.entries(data?.counts.by_outcome ?? {}));
  const count = (key: string) => counts.get(key) ?? 0;
  const total = [...counts.values()].reduce((sum, value) => sum + value, 0);
  const lowers =
    count("discounted") +
    (data?.items.filter(
      (item) =>
        item.outcome === "limited" &&
        item.amount_minor &&
        item.with_minor &&
        BigInt(item.with_minor) < BigInt(item.amount_minor),
    ).length ?? 0);
  const complete =
    !!data && !data.next && !data.truncated && data.items.length === total;
  return (
    <section
      className="discount-panel discount-preview"
      aria-labelledby="discount-preview-heading"
      aria-busy={state.kind === "loading"}
    >
      <h2 id="discount-preview-heading">Price preview</h2>
      <p className="discount-hint">
        The best available price applies. Discounts do not combine.
      </p>
      {state.kind === "blocked" && (
        <p className="discount-hint">
          Complete the discount details to preview prices.
        </p>
      )}
      {state.kind === "idle" && (
        <p className="discount-hint">
          Choose the discount and its items to preview prices.
        </p>
      )}
      {state.kind === "error" && (
        <div role="alert" className="discount-inline-error">
          {discountError(state.error) ?? errorMessage(state.error)}
          <Button variant="text" onClick={retry}>
            Try again
          </Button>
        </div>
      )}
      {state.kind === "loading" && !data && (
        <p role="status" className="discount-hint">
          Updating preview…
        </p>
      )}
      {data && (
        <div data-updating={state.kind === "loading" || undefined}>
          {state.kind === "loading" && (
            <p role="status" className="discount-hint">
              Updating preview…
            </p>
          )}
          <dl className="discount-tiles">
            <div>
              <dt>Lower price</dt>
              <dd>{count("discounted")}</dd>
            </div>
            <div>
              <dt>Limited reduction</dt>
              <dd>{count("limited")}</dd>
            </div>
            <div>
              <dt>Better discount</dt>
              <dd>{count("better")}</dd>
            </div>
            <div>
              <dt>Not included</dt>
              <dd>{count("excluded")}</dd>
            </div>
          </dl>
          <p className="discount-hint">
            The lowest eligible price applies, with one discount per item.
            Excluded items may still receive another discount.
          </p>
          {data.overlaps.length > 0 && (
            <Disclosure
              className="discount-disclosure"
              summary={
                <>
                  Also covered by {data.overlaps.length}{" "}
                  {data.overlaps.length === 1 ? "offer" : "offers"}
                </>
              }
            >
              <p className="discount-disclosure-body discount-hint">
                {data.overlaps
                  .map(
                    (overlap) =>
                      `${overlap.name} (${String(overlap.percent)}%${overlap.phase === "scheduled" ? ", scheduled" : ""}) covers ${String(overlap.items)} of these items`,
                  )
                  .join("; ")}
                .
              </p>
            </Disclosure>
          )}
          {total > 0 &&
            lowers === 0 &&
            (count("limited") === 0 || complete) && (
              <div className="discount-callout" data-tone="warning">
                <strong>
                  This discount does not lower any price right now.
                </strong>
              </div>
            )}
          {total === 0 ? (
            <p className="discount-hint">No items match this discount yet.</p>
          ) : (
            <TableRegion
              label="Affected items"
              className="discount-table-region"
            >
              <table className="discount-table discount-preview-table">
                <thead>
                  <tr>
                    <th scope="col">Item</th>
                    <th scope="col">Regular price</th>
                    <th scope="col">Customer price</th>
                    <th scope="col">Result</th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((item) => (
                    <tr key={`${item.target.kind}:${item.ref}`}>
                      <td data-label="Item">
                        <strong>{item.title}</strong>
                        <small>{item.game_name}</small>
                      </td>
                      <td data-label="Regular price">
                        <Regular item={item} />
                      </td>
                      <td data-label="Customer price">
                        <Pays item={item} />
                      </td>
                      <td data-label="Result" className="discount-result">
                        <Result item={item} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableRegion>
          )}
          {total > 0 && (
            <p className="discount-hint discount-showing">
              Showing {data.items.length} of {total}
              {data.truncated
                ? " (the preview covers the first items only)"
                : ""}
              {data.next && (
                <>
                  {" · "}
                  <Button
                    variant="text"
                    busy={state.kind === "ready" && state.more}
                    busyLabel="Loading…"
                    onClick={more}
                  >
                    Show more
                  </Button>
                </>
              )}
            </p>
          )}
        </div>
      )}
    </section>
  );
}
