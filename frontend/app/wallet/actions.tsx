import { lazy, Suspense, useEffect, useRef, type MouseEvent } from "react";
import { useNavigate, useSearchParams } from "../portal-router";
import { uuid } from "./model";

const RequestDialog = lazy(() => import("./request-dialog"));
export function walletOrderContext(
  user: string,
  topup: string,
  order?: string,
) {
  const key = `playora.wallet.return.${user}.${topup}`;
  try {
    if (order && uuid.test(order)) sessionStorage.setItem(key, order);
    const value = sessionStorage.getItem(key);
    return value && uuid.test(value) ? value : "";
  } catch {
    return "";
  }
}
export default function WalletActions({
  user = "",
  frozen = false,
  booster = false,
}: {
  user?: string | undefined;
  frozen?: boolean | undefined;
  booster?: boolean;
}) {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const launcher = useRef<HTMLElement | null>(null);
  const first = useRef<HTMLButtonElement>(null);
  const action = params.get("action");
  const open = (!booster && action === "topup") || action === "withdraw";
  const previous = useRef(open);
  useEffect(() => {
    if (previous.current && !open)
      (launcher.current ?? first.current)?.focus({ preventScroll: true });
    previous.current = open;
  }, [open]);
  function select(
    kind: "topup" | "withdraw",
    event: MouseEvent<HTMLButtonElement>,
  ) {
    launcher.current = event.currentTarget;
    const next = new URLSearchParams(params);
    next.delete("topup");
    next.delete("withdrawal");
    next.delete("entry");
    next.delete("grant");
    next.set("action", kind);
    setParams(next);
  }
  function close() {
    const next = new URLSearchParams(params);
    next.delete("action");
    setParams(next, { replace: true });
  }
  function receipt(id: string, auto: boolean) {
    const next = new URLSearchParams();
    if (id) next.set(action === "withdraw" ? "withdrawal" : "topup", id);
    const order = params.get("order");
    if (order && uuid.test(order)) {
      next.set("order", order);
      if (user && id && action === "topup") walletOrderContext(user, id, order);
    }
    void navigate(
      (booster ? "/booster/wallet" : "/account/wallet") +
        (next.size ? "?" + next.toString() : ""),
      {
        replace: true,
        state:
          auto && user ? { prepareWalletTopup: id, walletUser: user } : null,
      },
    );
  }
  return (
    <>
      <div className="wallet-actions">
        {!booster && (
          <button
            type="button"
            className="button compact"
            ref={first}
            aria-haspopup="dialog"
            onClick={(event) => {
              select("topup", event);
            }}
          >
            Top up
          </button>
        )}
        <button
          type="button"
          className="button compact secondary"
          ref={booster ? first : undefined}
          disabled={frozen}
          aria-haspopup="dialog"
          onClick={(event) => {
            select("withdraw", event);
          }}
        >
          Withdraw
        </button>
      </div>
      {open && (
        <Suspense fallback={null}>
          <RequestDialog
            key={action}
            kind={action === "withdraw" ? "withdraw" : "topup"}
            user={user}
            close={close}
            receipt={receipt}
            endpoint={booster ? "/booster/wallet" : "/wallet"}
          />
        </Suspense>
      )}
    </>
  );
}
