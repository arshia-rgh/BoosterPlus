import { useState, type ComponentProps } from "react";
import { Disclosure } from "../ui/primitives/disclosure";

/**
 * A Disclosure that opens or closes whenever `open` changes, as a React-driven
 * native `open` attribute did; the reader may still toggle it in between.
 */
export function FollowingDisclosure({
  open,
  onToggle,
  ...props
}: Omit<ComponentProps<typeof Disclosure>, "open" | "defaultOpen"> & {
  open: boolean;
}) {
  const [shown, setShown] = useState(open);
  const [last, setLast] = useState(open);
  if (last !== open) {
    setLast(open);
    setShown(open);
  }
  return (
    <Disclosure
      {...props}
      open={shown}
      onToggle={(next) => {
        setShown(next);
        onToggle?.(next);
      }}
    />
  );
}
