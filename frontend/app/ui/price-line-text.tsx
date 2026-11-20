import type { PriceLineDisplay } from "./price-line-label";
import { Disclosure } from "./primitives/disclosure";

export function PriceLineText({
  value,
  children,
}: {
  value: PriceLineDisplay;
  children?: import("react").ReactNode;
}) {
  return (
    <>
      <bdi>{typeof value === "string" ? value : value.text}</bdi>
      {children}
      {typeof value !== "string" && (
        <Disclosure summary={value.originalLabel}>
          <bdi lang="en" dir="ltr">
            {value.original}
          </bdi>
        </Disclosure>
      )}
    </>
  );
}
