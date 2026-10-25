import type { Product } from "./model";
import { shortTime } from "../shop/price-format";

export function releaseLabel(value: string) {
  if (value === "released") return "Released";
  if (value === "unreleased") return "Unreleased";
  return "Release status not provided";
}
export function availabilityLabel(value: string, checked: boolean) {
  if (value === "available") return "Available";
  if (value === "unavailable") return "Unavailable";
  return checked ? "Couldn’t check availability" : "Availability not checked";
}
export function SupplierStatus({ product }: { product: Product }) {
  return (
    <p className="quiet supplier-status">
      <strong>{releaseLabel(product.release_status)}</strong>
      {" · "}
      {availabilityLabel(product.availability, !!product.checked_at)}
      {product.checked_at ? (
        <>
          {" "}
          · Checked{" "}
          <time dateTime={product.checked_at}>
            {shortTime(product.checked_at)}
          </time>
        </>
      ) : (
        " · From saved catalog"
      )}
    </p>
  );
}
