import { useEffect, useRef, useState, type ReactNode } from "react";
import { Dialog } from "../ui/primitives/dialog";

export default function MarketFilterPanel({
  children,
}: {
  children: ReactNode;
}) {
  const [compact, setCompact] = useState(false);
  const [open, setOpen] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const query = matchMedia("(max-width: 600px)");
    const update = () => {
      dialog.current?.close();
      setOpen(false);
      setCompact(query.matches);
    };
    update();
    query.addEventListener("change", update);
    return () => {
      query.removeEventListener("change", update);
    };
  }, []);
  if (!compact) return children;
  return (
    <>
      <button
        className="button compact market-filter-trigger"
        type="button"
        aria-haspopup="dialog"
        onClick={(event) => {
          event.currentTarget.focus();
          setOpen(true);
        }}
      >
        Filter accounts
      </button>
      <Dialog
        ref={dialog}
        open={open}
        returnFocus
        onClose={() => {
          setOpen(false);
        }}
        className="market-filter-drawer"
        aria-label="Account filters"
      >
        <div className="market-filter-heading">
          <h2>Account filters</h2>
          <button
            className="button compact"
            type="button"
            onClick={() => dialog.current?.close()}
          >
            Close filters
          </button>
        </div>
        {children}
      </Dialog>
    </>
  );
}
