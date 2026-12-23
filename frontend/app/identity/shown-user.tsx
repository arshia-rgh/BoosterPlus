import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useI18n } from "../i18n/provider";
import { Note } from "../ui/note";
import { showMoney, showUser } from "./api";
import type { Portal } from "./portal";
import { followNotice } from "./switched-focus";

export type Refusal = { path: string; money: boolean } | null;

/**
 * Binds actions on this page to the person it shows (#862): post() refuses to
 * send as anyone else. Returns that refusal, for SwitchedNotice, until the
 * person's next action begins or another path opens.
 *
 * Without an id it only listens, for a form whose parts are replaced when the
 * session changes.
 */
export function useShownUser(
  portal: Portal,
  id: string | null | undefined,
  path = "",
): Refusal {
  const [refusal, setRefusal] = useState<Refusal>(null);
  if (refusal && refusal.path !== path) setRefusal(null);
  // Pages also send by themselves as they load (receipts, previews); only what
  // follows a click is the person's own next action.
  const clicked = useRef(false);
  const pressed = useRef<Element | null>(null);
  useEffect(() => {
    const click = (event: MouseEvent) => {
      clicked.current = true;
      // Not the focused element: Safari leaves a clicked button unfocused.
      const target = event.target instanceof Element ? event.target : null;
      pressed.current = target?.closest("button, a, label") ?? target;
    };
    // Typing since then: what the page sends by itself is not that click's.
    const type = () => {
      pressed.current = null;
    };
    document.addEventListener("click", click, true);
    document.addEventListener("keydown", type, true);
    document.addEventListener("beforeinput", type, true);
    return () => {
      document.removeEventListener("click", click, true);
      document.removeEventListener("keydown", type, true);
      document.removeEventListener("beforeinput", type, true);
    };
  }, []);
  useLayoutEffect(
    () =>
      showUser({
        portal,
        id: id || null,
        refused: (money) => {
          clicked.current = false;
          setRefusal({ path, money });
          if (pressed.current) followNotice(pressed.current);
        },
        started: () => {
          if (clicked.current) setRefusal(null);
        },
      }),
    [portal, id, path],
  );
  return refusal?.path === path ? refusal : null;
}
/** On a staff page where a click moves money and a history shows what did. */
export function MoneyPage() {
  useLayoutEffect(showMoney, []);
  return null;
}
/** The form that sent the action is replaced with the new person's; this stays. */
export function SwitchedNotice({ refusal }: { refusal: Refusal }) {
  const { t } = useI18n("identity");
  return refusal ? (
    <div tabIndex={-1} data-switched-notice>
      <Note tone="warning" urgent>
        {t("errors.local_signed_in_as_someone_else", {
          defaultValue:
            "You’re now signed in as someone else, so this was not sent. Check who is signed in before you continue.",
        })}
        {refusal.money && (
          <>
            {" "}
            {t("switched.earlierAttempt", {
              defaultValue:
                "An earlier attempt may have gone through. Check the history first.",
            })}
          </>
        )}
      </Note>
    </div>
  ) : null;
}
