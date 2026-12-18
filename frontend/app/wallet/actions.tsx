import { useI18n } from "../i18n/provider";
import {
  lazy,
  Suspense,
  useEffect,
  useId,
  useRef,
  type MouseEvent,
} from "react";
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
  withdraw = true,
  unknown = false,
  topupVariant = "primary",
}: {
  user?: string | undefined;
  frozen?: boolean | undefined;
  booster?: boolean;
  /** Offer Withdraw (the overview shows it only above the minimum). */
  withdraw?: boolean;
  /** The balance has not loaded: Withdraw waits, with the reason shown. */
  unknown?: boolean;
  /** Secondary where another region holds the view's one primary (§6.1). */
  topupVariant?: "primary" | "secondary";
}) {
  const { t } = useI18n("wallet");
  const reason = useId();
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
    setParams((next) => {
      next.delete("topup");
      next.delete("withdrawal");
      next.delete("entry");
      next.delete("grant");
      next.set("action", kind);
      return next;
    });
  }
  function close() {
    setParams(
      (next) => {
        next.delete("action");
        return next;
      },
      { replace: true },
    );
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
            className={`button compact${topupVariant === "secondary" ? " secondary" : ""}`}
            ref={first}
            aria-haspopup="dialog"
            onClick={(event) => {
              select("topup", event);
            }}
          >
            {t("actions.topUp", { defaultValue: "Top up" })}
          </button>
        )}
        {withdraw && (
          <button
            type="button"
            // A booster's wallet has no Top up, so Withdraw is its main action.
            className={`button compact${booster ? "" : " secondary"}`}
            ref={booster ? first : undefined}
            disabled={frozen || unknown}
            aria-haspopup="dialog"
            aria-describedby={unknown && !frozen ? reason : undefined}
            onClick={(event) => {
              select("withdraw", event);
            }}
          >
            {t("actions.withdraw", { defaultValue: "Withdraw" })}
          </button>
        )}
      </div>
      {withdraw && unknown && !frozen && (
        <p className="wallet-actions-reason" id={reason}>
          {t("actions.youCanWithdrawOnceYourBalanceHas", {
            defaultValue: "You can withdraw once your balance has loaded.",
          })}
        </p>
      )}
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
