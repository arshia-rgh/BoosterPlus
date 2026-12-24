import {
  useCallback,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useI18n } from "../i18n/provider";
import { APIError, get, sessionSchema } from "../identity/api";
import { sessionEventMatches } from "../identity/portal";
import { recoverySchema, requestReference } from "../orders/request-recovery";
import {
  Link,
  useLocation,
  useNavigate,
  useSearchParams,
  type Location,
} from "../portal-router";
import { Icon } from "../ui/icon";
import { Button } from "../ui/primitives";
import { z } from "../validation";

const noteKey = "playora.shop-request";
const noteSchema = z.object({ reference: z.string(), user: z.string() });
/** Who sent this request from this tab; empty when the tab cannot tell. */
function startedBy(reference: string) {
  try {
    const note = noteSchema.parse(
      JSON.parse(sessionStorage.getItem(noteKey) ?? "null"),
    );
    return note.reference === reference ? note.user : "";
  } catch {
    return "";
  }
}
function remember(reference: string, user: string) {
  try {
    sessionStorage.setItem(noteKey, JSON.stringify({ reference, user }));
  } catch {
    /* Without storage the address alone still finds the order. */
  }
}

type Answer = {
  reference: string;
  /**
   * The plain form shows for "other", someone else's request, and for
   * "refused": no order exists and the form says why.
   */
  state: "saved" | "missing" | "refused" | "signedOut" | "failed" | "other";
  order: string;
};

/**
 * A shop order whose confirmation was interrupted (#858). The address keeps
 * the request's opaque reference, so the order is found after a refusal, a
 * sign-in or a reload, and a second confirmation cannot make a second order.
 * Delivery details and consent are never kept.
 */
export function useSavedRequest({
  held,
  refused,
  user,
  forget,
  startNew,
  words: own,
}: {
  /** The form still holds the request and can send exactly it again. */
  held: boolean;
  /** The form shows why its last confirmation was refused. */
  refused: boolean;
  /** Who the form was filled in by; undefined until its session is read. */
  user: string | undefined;
  /** Empties the form and rereads its session: someone else is signed in. */
  forget: () => void;
  /** Clears the address and mounts an empty form. */
  startNew: () => void;
  /** Said in place of the shop's words, for a form without its choices. */
  words?: { missing: string; signedOut: string };
}): {
  /** The reference every confirmation from this page reuses, or "". */
  reference: string;
  /** Puts the reference in the address before anything is sent. */
  keep: (reference: string, user: string) => Promise<void>;
  /** Shown above the steps, or in place of them. */
  card: ReactNode;
  /** The form waits: an order may exist, or does. */
  waiting: boolean;
  /** An order exists, so the form's private details can go. */
  saved: boolean;
} {
  const { t } = useI18n("shop");
  const [params] = useSearchParams();
  const location: Location<unknown> = useLocation();
  const navigate = useNavigate();
  const address = requestReference(params);
  const [found, setFound] = useState<Answer | null>(null);
  // The check the person asked for, by number; 0 on load and after a refusal.
  const [pressed, setPressed] = useState(false);
  const [check, setCheck] = useState(0);
  // Only a confirmation can be refused; a missing field is not that.
  const [tried, setTried] = useState(false);
  if (held && !tried) setTried(true);
  // A new confirmation makes the last answer old.
  if (held && found) setFound(null);
  if (held && pressed) setPressed(false);
  const answer = found?.reference === address ? found : null;
  // Kept, so an edit that clears the refusal does not bring the card back.
  if (refused && tried && answer?.state === "missing")
    setFound({ ...answer, state: "refused" });
  const meet = useEffectEvent((person: string) => {
    if (user === undefined || user === person) return;
    forget();
    setTried(false);
  });
  const again = useCallback(() => {
    setFound(null);
    setPressed(false);
    setTried(false);
    setCheck((value) => value + 1);
  }, []);
  // Session changes heard while a check runs; null when none does.
  const heard = useRef<number | null>(null);
  useEffect(() => {
    if (!address || held) return;
    const lifecycle = new AbortController();
    heard.current = 0;
    const settle = (state: Answer["state"], order = "", own = 0) => {
      if (lifecycle.signal.aborted) return;
      const changes = (heard.current ?? 0) - own;
      heard.current = null;
      if (changes > 0) {
        again();
        return;
      }
      setFound({ reference: address, state, order });
      setPressed(false);
    };
    void (async () => {
      try {
        const session = await get("/auth/session", sessionSchema, "customer");
        if (lifecycle.signal.aborted) return;
        if (!session.user || session.mfa_required) {
          meet("");
          settle("signedOut");
          return;
        }
        meet(session.user.id);
        const { order_id: order } = await get(
          `/me/order-requests/${address}`,
          recoverySchema,
          "customer",
        );
        // The server finds only this person's own orders, so it decides first:
        // the note can name someone else for an order that is theirs.
        const starter = startedBy(address);
        settle(
          order
            ? "saved"
            : starter && starter !== session.user.id
              ? "other"
              : "missing",
          order,
        );
      } catch (cause) {
        // Such an answer announces a session change itself; checking again for
        // it would never end.
        const own =
          cause instanceof APIError &&
          (cause.status === 401 || cause.status === 403);
        settle("failed", "", own ? 1 : 0);
      }
    })();
    return () => {
      heard.current = null;
      lifecycle.abort();
    };
  }, [address, held, check, again]);
  useEffect(() => {
    const changed = (event: Event) => {
      if (!sessionEventMatches(event, "customer")) return;
      if (heard.current === null) again();
      else heard.current++;
    };
    window.addEventListener("boosterplus:session-changed", changed);
    return () => {
      window.removeEventListener("boosterplus:session-changed", changed);
    };
  }, [again]);
  const keep = useCallback(
    async (reference: string, user: string) => {
      remember(reference, user);
      if (reference === address) return;
      const next = new URLSearchParams(params);
      next.set("request", reference);
      await navigate("?" + next.toString(), {
        state: location.state,
        replace: true,
        preventScrollReset: true,
        // Nothing on the page depends on it, and a failed reload here would
        // replace the form with an error while the order is being sent.
        defaultShouldRevalidate: false,
      });
    },
    [address, params, navigate, location.state],
  );
  const state = pressed ? "pressed" : (answer?.state ?? "checking");
  const open = !!address && !held && state !== "other" && state !== "refused";
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    // The pressed button keeps the focus until the answer comes.
    if (open && state !== "pressed") heading.current?.focus();
    // The card went with the focus in it: the form in its place takes it.
    if (state === "other" && document.activeElement === document.body)
      document
        .querySelector<HTMLElement>(".shop-order-form h2, #account-purchase h2")
        ?.focus();
  }, [open, state]);
  const words =
    state === "saved"
      ? t("savedRequest.saved", {
          defaultValue:
            "Your order keeps its original choices. Open it to see its status.",
        })
      : state === "missing"
        ? (own?.missing ??
          t("savedRequest.notFound", {
            defaultValue:
              "We haven’t found a saved order yet. If another tab is still sending it, check again first. Otherwise, choose your options again below.",
          }))
        : state === "signedOut"
          ? (own?.signedOut ??
            t("savedRequest.signedOut", {
              defaultValue:
                "Sign in to recover a saved order. Delivery details and your acceptance were not saved.",
            }))
          : t("orders:requestRecovery.checkingWhetherYourRequestWasSaved", {
              defaultValue: "Checking whether your request was saved…",
            });
  const card = open && (
    <section
      className="shop-step-card shop-saved-request"
      aria-label={t("orders:requestRecovery.interruptedRequest", {
        defaultValue: "Interrupted request",
      })}
    >
      <h2 className="game-h3" ref={heading} tabIndex={-1}>
        {state === "saved"
          ? t("orders:requestRecovery.yourRequestWasSaved", {
              defaultValue: "Your request was saved",
            })
          : t("orders:requestRecovery.resumeYourRequest", {
              defaultValue: "Resume your request",
            })}
      </h2>
      {/* One region throughout, so each answer is announced. */}
      <p className="game-muted" role="status" hidden={state === "failed"}>
        {state !== "failed" && words}
      </p>
      {state === "failed" && (
        <p role="alert" className="error-notice">
          <Icon name="warning-circle" />
          {t("orders:requestRecovery.checkFailed", {
            defaultValue:
              "We couldn’t check whether your request was saved. Check again before you order.",
          })}
        </p>
      )}
      {state !== "checking" && (
        <div className="shop-actions">
          {state === "saved" ? (
            <>
              <Link
                className="button compact"
                data-variant="primary"
                to={`/orders/${answer?.order ?? ""}`}
              >
                {t("orders:requestRecovery.viewYourSavedOrder", {
                  defaultValue: "View your saved order",
                })}
              </Link>
              <Button variant="secondary" onClick={startNew}>
                {t("orders:requestRecovery.startASeparateNewRequest", {
                  defaultValue: "Start a separate new request",
                })}
              </Button>
            </>
          ) : (
            <>
              {state === "signedOut" && (
                <Link
                  className="button compact"
                  data-variant="primary"
                  to={
                    "/login?returnTo=" +
                    encodeURIComponent(location.pathname + location.search)
                  }
                >
                  {t("orders:requestRecovery.signInToRecoverYourRequest", {
                    defaultValue: "Sign in to recover your request",
                  })}
                </Link>
              )}
              <Button
                variant="secondary"
                busy={state === "pressed"}
                onClick={() => {
                  setPressed(true);
                  setCheck((value) => value + 1);
                }}
              >
                {t("orders:requestRecovery.checkSavedRequest", {
                  defaultValue: "Check saved request",
                })}
              </Button>
            </>
          )}
        </div>
      )}
    </section>
  );
  return {
    reference: answer?.state === "other" ? "" : address,
    keep,
    card,
    waiting: open && state !== "missing",
    saved: open && state === "saved",
  };
}
