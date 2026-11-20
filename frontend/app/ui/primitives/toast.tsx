import { useI18n } from "../../i18n/provider";
import { useEffect, useRef, useState } from "react";
import { Icon } from "../icon";

type Toast = { id: number; message: string; assertive: boolean };
const event = "playora:toast";
let counter = 0;

/**
 * Announces a background result (DESIGN §6.6, §9 4.1.3). Field errors and
 * payment outcomes never use toasts; they stay in place on the page.
 */
export function toast(message: string, { assertive = false } = {}) {
  if (typeof window === "undefined") return;
  counter += 1;
  window.dispatchEvent(
    new CustomEvent<Toast>(event, {
      detail: { id: counter, message, assertive },
    }),
  );
}

/**
 * Says a short sentence in the polite live region without a visible toast,
 * e.g. "Price changed. Please review and accept again." (DESIGN §6.9, 04
 * §9.1). Inside an open modal dialog the page behind it is inert, so the
 * dialog's own announcer is used; otherwise the root region's. Both exist
 * before the message arrives, so screen readers hear it.
 */
export function announce(message: string) {
  if (typeof document === "undefined") return;
  const inDialog = document.querySelectorAll<HTMLElement>(
    "dialog[open] [data-announcer]",
  );
  const target =
    inDialog[inDialog.length - 1] ??
    document.querySelector<HTMLElement>(".toast-region [data-announcer]");
  if (!target) return;
  target.textContent = "";
  window.requestAnimationFrame(() => {
    target.textContent = message;
  });
}

/** One polite and one assertive region, mounted once in each root layout. */
export function ToastRegion() {
  const { t } = useI18n("ui");
  const [items, setItems] = useState<Toast[]>([]);
  const timers = useRef(new Map<number, number>());
  const dismiss = (id: number) => {
    window.clearTimeout(timers.current.get(id));
    timers.current.delete(id);
    setItems((list) => list.filter((item) => item.id !== id));
  };
  const schedule = (id: number) => {
    window.clearTimeout(timers.current.get(id));
    timers.current.set(
      id,
      window.setTimeout(() => {
        dismiss(id);
      }, 5000),
    );
  };
  useEffect(() => {
    const add = (incoming: Event) => {
      const detail = (incoming as CustomEvent<Toast>).detail;
      setItems((list) => [...list.slice(-2), detail]);
      schedule(detail.id);
    };
    window.addEventListener(event, add);
    const pending = timers.current;
    return () => {
      window.removeEventListener(event, add);
      for (const timer of pending.values()) window.clearTimeout(timer);
    };
    // schedule only touches refs and state setters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const render = (assertive: boolean) =>
    items
      .filter((item) => item.assertive === assertive)
      .map((item) => (
        // Hover and focus pause the timer (§6.6).
        <div
          key={item.id}
          className="toast"
          onMouseEnter={() => {
            window.clearTimeout(timers.current.get(item.id));
          }}
          onMouseLeave={() => {
            schedule(item.id);
          }}
          onFocus={() => {
            window.clearTimeout(timers.current.get(item.id));
          }}
          onBlur={() => {
            schedule(item.id);
          }}
        >
          <p>{item.message}</p>
          <button
            type="button"
            className="icon-button"
            aria-label={t("toast.dismiss", { defaultValue: "Dismiss" })}
            onClick={() => {
              dismiss(item.id);
            }}
          >
            <Icon name="x" />
          </button>
        </div>
      ));
  return (
    <div className="toast-region">
      <div role="status" aria-live="polite">
        {render(false)}
        <p className="ui-visually-hidden" data-announcer="" />
      </div>
      <div role="alert" aria-live="assertive">
        {render(true)}
      </div>
    </div>
  );
}
