import { useEffect, useRef, useState, type ReactNode } from "react";
import { ButtonLabels, ignoreHeldEnter } from "./primitives";
import { nearestAlert, useRecoverFocus } from "./recover-focus";

export function useRetryPending(deadline: number | undefined) {
  // A deterministic first render avoids server/browser clock hydration differences.
  const [now, setNow] = useState(0);
  useEffect(() => {
    if (deadline === undefined || deadline <= now) return;
    const timer = window.setTimeout(
      () => {
        setNow(Date.now());
      },
      Math.max(0, Math.min(2147483647, deadline - Date.now())),
    );
    return () => {
      clearTimeout(timer);
    };
  }, [deadline, now]);
  return deadline !== undefined && now < deadline;
}
export function RetryButton({
  deadline,
  onRetry,
  children,
  busy,
  busyLabel,
  secondary = false,
}: {
  deadline: number | undefined;
  onRetry: () => void;
  children: ReactNode;
  busy?: boolean;
  busyLabel?: string;
  secondary?: boolean;
}) {
  const pending = useRetryPending(deadline);
  const button = useRef<HTMLButtonElement>(null);
  // The wait disables the pressed button: focus goes to its error (#753).
  useRecoverFocus(pending, () =>
    pending ? nearestAlert(button.current) : null,
  );
  return (
    <button
      ref={button}
      className={`ui-button ${secondary ? "button compact secondary" : "button"}`}
      type="button"
      // Busy stays focusable and ignores presses (#681).
      disabled={pending}
      aria-disabled={busy || undefined}
      aria-busy={busy || undefined}
      onKeyDown={ignoreHeldEnter}
      onClick={busy ? undefined : onRetry}
    >
      <ButtonLabels busy={busy} busyLabel={busyLabel}>
        {children}
      </ButtonLabels>
    </button>
  );
}
