import {
  localizedText,
  resolveLocalizedText,
  type LocalizedText,
} from "../i18n/message";
import { Trans } from "react-i18next";
import { useI18n } from "../i18n/provider";
import { SignInLayout } from "./sign-in-layout";
import { Loading } from "../ui/loading";
import { ListSkeleton } from "../ui/list-rows";
import { RecoveryResult } from "./recovery-result";
import { countdownLabel, useCountdown } from "./countdown";
import {
  portalFromPath,
  portalLogin,
  portalHome,
  pageClearedEvent,
  reconnectedEvent,
  sessionAnsweredEvent,
  askSessionEvent,
  endingLostEvent,
  sessionEventMatches,
  signedOutEvent,
  type Portal,
} from "./portal";
import { Button, ButtonLabels } from "../ui/primitives";
import { Icon } from "../ui/icon";
import { Note } from "../ui/note";
import {
  FieldValidation,
  nativeFieldIssues,
  issueField,
  ValidationSummary,
  useFormValidation,
  type FieldIssue,
} from "../ui/form-validation";
export { TextField as Text } from "../ui/form-validation";
import { clearConfigurationDraft } from "../catalog/configuration-draft";
import {
  SignInReturn,
  VerificationLink,
  clearGoogleReturn,
  safeReturnPath,
} from "../account/return-path";
import AccountNavigation from "../account/navigation";
import { RetryButton, useRetryPending } from "../ui/retry-button";
import { Feedback, PanelState } from "../ui/feedback";
import "../ui/feedback.css";
import {
  PageDocumentTitle,
  PageHeader,
  PageTitleProvider,
} from "../ui/page-header";
import {
  createContext,
  createElement,
  lazy,
  Suspense,
  useContext,
} from "react";
import { AuthorizedIdentity, IdentityFrame } from "./frame";
import { ConnectionNotice } from "../ui/connection-notice";
import { useRecoverFocus } from "../ui/recover-focus";
import { setConnection, whenReleased } from "../ui/connection-notice-store";
import { SwitchedNotice, useShownUser } from "./shown-user";
// #344: only /account shows the overview, and only account settings and a
// staff authenticator step show these forms; other workspace pages, such as
// an order, leave them unloaded.
const AccountOverview = lazy(() => import("../account/overview"));
const Security = lazy(() =>
  import("./account-settings").then((module) => ({
    default: module.Security,
  })),
);
const Account = lazy(() =>
  import("./account-settings").then((module) => ({
    default: module.Account,
  })),
);
import {
  useEffect,
  useState,
  useCallback,
  useRef,
  type ReactNode,
  type RefObject,
  type SubmitEvent,
} from "react";
import { Link, Navigate, useLocation, useSearchParams } from "../portal-router";
import {
  get,
  command,
  apiProblemText,
  errorMessage,
  APIError,
  onEndedInOtherTab,
  sessionConfirmedAt,
  sessionSchema,
  unreachable,
  type Session,
} from "./api";

export type Refresh = () => Promise<void>;
/**
 * How long a page may stay without the server confirming who is signed in: its
 * own idle limit (sessionIdleTTL), less the minute its record may lag (#907).
 */
const unconfirmedLimit: Record<Portal, number> = {
  customer: 30 * 24 * 60 * 60_000,
  booster: 29 * 60_000,
  admin: 29 * 60_000,
};
const staysUntil = (portal: Portal) =>
  // eslint-disable-next-line security/detect-object-injection -- portal is the closed Portal union.
  sessionConfirmedAt(portal) + unconfirmedLimit[portal];
// Email and Google share entry progression, including a server-supplied cooldown.
let signInForms: typeof import("./sign-in-forms") | undefined;
export const EntryProgress = createContext<{
  busy: boolean;
  acquire: () => boolean;
  release: () => void;
  retryAt: number | undefined;
  setRetryAt: (time: number | undefined) => void;
  consent?: boolean;
  checkConsent?: () => boolean;
  /** The shared terms checkbox, drawn by the email form above its primary (R-010). */
  consentField?: ReactNode;
} | null>(null);
export function Form({
  title,
  children,
  submit,
  label = title,
  compact = false,
  success,
  disabled = false,
  google = false,
  entryMethod = false,
  titleRef,
  variant = "primary",
  footer,
  busyLabel,
  failureField,
  check,
  cancel,
  revealField,
  actions,
  icon,
  size,
}: {
  title: string;
  children?: ReactNode;
  submit: (data: FormData) => Promise<void>;
  label?: string;
  compact?: boolean;
  success?: string;
  disabled?: boolean;
  google?: boolean;
  entryMethod?: boolean;
  titleRef?: RefObject<HTMLHeadingElement | null>;
  variant?: "primary" | "secondary" | "destructive";
  footer?: ReactNode;
  busyLabel?: string;
  failureField?: string;
  /** Problems the browser's own field checks can't see, shown with them. */
  check?: (data: FormData) => FieldIssue[];
  /** A window's Cancel, beside the submit. Its fields say their own problems,
      and any other failure is a note above the buttons. */
  cancel?: ReactNode;
  revealField?: (target: HTMLElement) => void;
  /** Beside the submit, in one row under the fields and the result (staff editors). */
  actions?: ReactNode;
  /** Shown before the submit label (the admin avatar menu's Sign out). */
  icon?: ReactNode;
  /** A small submit for actions inside a row (account settings), or the
      large sign-in primary on a step after the first (SignIn boards). */
  size?: "sm" | "lg" | undefined;
}) {
  const { t, locale } = useI18n("identity");
  const entry = useContext(EntryProgress);
  const [busy, setBusy] = useState(false),
    [message, setMessage] = useState<LocalizedText>(""),
    [failed, setFailed] = useState(false),
    [problem, setProblem] = useState<unknown>(null);
  const cooling = useRetryPending(
    Math.max(
      problem instanceof APIError ? (problem.retryAt ?? 0) : 0,
      entry?.retryAt ?? 0,
    ) || undefined,
  );
  const retrySeconds = useCountdown(
    Math.max(
      problem instanceof APIError ? (problem.retryAt ?? 0) : 0,
      entry?.retryAt ?? 0,
    ) || undefined,
  );
  const [issues, setIssues] = useState<FieldIssue[]>([]);
  const correct = useCallback(
    (name: string) => {
      if (!issues.some((issue) => issue.path === name)) return;
      const remaining = issues.filter((issue) => issue.path !== name);
      setIssues(remaining);
      if (remaining.length === 0) {
        setFailed(false);
        setMessage("");
        setProblem(null);
      }
    },
    [issues],
  );
  const validation = useFormValidation(
    issues,
    correct,
    revealField,
    !busy && !entry?.busy,
  );
  const fields = validation.fields;
  // A form with one field shows its error inline only, once (R-011).
  const singleField = fields.length <= 1;
  const inlineFailure =
    (singleField && issues.length > 0) ||
    (!!cancel &&
      issues.length > 0 &&
      issues.every((issue) => issueField(issue.path, fields))) ||
    Boolean(
      failureField &&
      issues.length > 0 &&
      issues.every((issue) => issue.path === failureField),
    );
  const lock = useRef(false);
  const feedback = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (failed && issues.length === 0) {
      const field = failureField
        ? feedback.current?.closest("form")?.elements.namedItem(failureField)
        : null;
      if (field instanceof HTMLElement) field.focus();
      else feedback.current?.focus();
    }
  }, [failed, issues.length, failureField]);
  async function send(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (lock.current || cooling || disabled) return;
    const invalid = [
      ...nativeFieldIssues(event.currentTarget, t, true),
      ...(check?.(new FormData(event.currentTarget)) ?? []),
    ];
    if (invalid.length) {
      setIssues(invalid);
      setMessage(
        singleField
          ? ""
          : localizedText("identity:identity.checkTheHighlightedFields", {
              defaultValue: "Check the highlighted fields.",
            }),
      );
      setFailed(true);
      return;
    }
    if (entryMethod && entry?.checkConsent && !entry.checkConsent()) return;
    if (entry && !entry.acquire()) return;
    lock.current = true;
    const form = event.currentTarget;
    const data = new FormData(form);
    // The fields lock while sending: Enter in one moves focus to the busy
    // submit, which stays focusable (#637).
    if (
      form.querySelector(".identity-fields")?.contains(document.activeElement)
    )
      form.querySelector<HTMLElement>('button[type="submit"]')?.focus();
    setBusy(true);
    setMessage("");
    setFailed(false);
    setProblem(null);
    setIssues([]);
    try {
      await submit(data);
      setMessage(
        success ??
          localizedText("identity:identity.requestCompleted", {
            defaultValue: "Request completed.",
          }),
      );
    } catch (error) {
      setMessage("");
      setFailed(true);
      setProblem(error);
      if (error instanceof APIError && error.retryAt !== undefined)
        entry?.setRetryAt(error.retryAt);
      const returnedIssues = error instanceof APIError ? error.issues : [];
      setIssues(
        failureField &&
          returnedIssues.length === 0 &&
          error instanceof APIError &&
          error.status === 400
          ? [{ path: failureField, message: apiProblemText(error) }]
          : returnedIssues,
      );
    } finally {
      lock.current = false;
      entry?.release();
      setBusy(false);
    }
  }
  const submitButton = (
    <Button
      // A new button per variant: fading from one to the other would pass
      // through text the same tone as its ground.
      key={variant}
      variant={variant}
      className={`button${google ? " google-sign-in" : ""}`}
      // The sign-in primary is large (SignIn boards); Google keeps its 48 px.
      data-size={entryMethod && !google ? "lg" : size}
      type="submit"
      disabled={cooling}
      busy={busy}
      {...(busyLabel ? { busyLabel } : {})}
    >
      {google && !cooling && (
        <img src="/brand/google-signin.png" alt="" width="20" height="20" />
      )}
      {icon}
      {cooling
        ? t("identity.waitBeforeTryingAgain", {
            defaultValue: "Wait before trying again",
          })
        : label}
    </Button>
  );
  const words = inlineFailure
    ? ""
    : problem
      ? errorMessage(problem, t, locale)
      : resolveLocalizedText(message, t, locale);
  const messages = (
    <>
      {cooling && (
        <p role="timer" aria-live="off">
          {t("identity.tryAgainIn", {
            defaultValue: "Try again in {{time}}.",
            time: countdownLabel(retrySeconds, locale),
          })}
        </p>
      )}
      {!cancel ? (
        <Feedback feedbackRef={feedback} kind={failed ? "error" : "status"}>
          {/* A form with its own row of actions is a staff notice (§6.6). */}
          {actions && failed && !inlineFailure && (
            <Icon name="warning-circle" size="sm" />
          )}
          {words}
        </Feedback>
      ) : (
        failed &&
        words && (
          <div ref={feedback} tabIndex={-1}>
            <Note tone="danger">{words}</Note>
          </div>
        )
      )}
      {!inlineFailure && (
        <ValidationSummary
          issues={issues}
          fields={fields}
          focus={revealField ? validation.focus : undefined}
          autoFocusUnknown
        />
      )}
      <VerificationLink error={problem} />
    </>
  );
  return (
    <FieldValidation value={validation}>
      <form
        method="post"
        noValidate
        className={
          compact
            ? "identity-session-action"
            : `identity-card${entryMethod ? " sign-in-method" : ""}`
        }
        data-method-divider={
          google && entryMethod
            ? t("identity.methodDivider", { defaultValue: "or" })
            : undefined
        }
        onSubmit={(event) => void send(event)}
      >
        {!compact && (
          <h2 ref={titleRef} tabIndex={titleRef ? -1 : undefined}>
            {title}
          </h2>
        )}
        {/* While this form sends, only its fields lock: its busy submit keeps
            focus (#637). Another sign-in method sending locks it whole. */}
        <fieldset disabled={(entry?.busy && !busy) || disabled}>
          <fieldset
            className="identity-fields"
            role="presentation"
            disabled={busy || entry?.busy}
          >
            {children}
          </fieldset>
          {cancel && <div className="form-messages">{messages}</div>}
          {cancel}
          {!actions && submitButton}
        </fieldset>
        {footer}
        {!cancel && messages}
        {actions && (
          <div className="submit-row">
            <fieldset disabled={disabled}>{submitButton}</fieldset>
            {actions}
          </div>
        )}
      </form>
    </FieldValidation>
  );
}
export const value = (data: FormData, name: string) => {
  const field = data.get(name);
  return typeof field === "string" ? field : "";
};
type IdentityProps = {
  title: string;
  /** Above the h1, in the page header: a back link (round 8, F4). */
  before?: ReactNode;
  /** A reserved line under the h1 that the page fills (usePageHeaderAfter). */
  afterSlot?: boolean;
  /**
   * With `afterSlot`: a fixed line there from the first paint, on the server
   * too. It is sent to signed-out visitors as well, so it never holds data or
   * anything about the person or their role (#939).
   */
  lead?: ReactNode;
  /**
   * Round 12 (L3): a record page whose record names itself (RecordShell's
   * h1). Its route heading stays in the accessibility tree but out of the
   * layout from the first paint, so the record arriving never pulls the
   * page up by the heading's height.
   */
  record?: boolean;
  view?:
    | "overview"
    | "profile"
    | "security"
    | "preferences"
    | "sessions"
    | "recovery";
  capability?: "self" | "account" | "admin" | "booster" | "owner";
  children?: ReactNode;
  /**
   * The page's primary action, beside the h1 (DESIGN §7.1 admin page
   * header, 04 §14.1). Shown only once the page itself is shown.
   */
  action?: ReactNode;
  /**
   * The document title when it needs more context than the h1, e.g.
   * "Withdrawals · Finance" for the h1 "Withdrawals". Defaults to the title.
   */
  documentTitle?: string;
};
export default function Identity(props: IdentityProps) {
  const portal = portalFromPath(useLocation().pathname);
  return <PortalIdentity key={portal} {...props} portal={portal} />;
}
/** "Not you? Sign out" under the sign-in primary (R-009): the existing sign-out, as a text link. */
function NotYou({ signOut }: { signOut: () => Promise<void> }) {
  const { t, locale } = useI18n("identity");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<unknown>(null);
  return (
    <div className="sign-in-switch">
      <p>
        {t("identity.notYou", { defaultValue: "Not you?" })}{" "}
        <button
          type="button"
          className="account-text-action"
          aria-disabled={busy || undefined}
          aria-busy={busy || undefined}
          onClick={() => {
            if (busy) return;
            setBusy(true);
            setProblem(null);
            signOut()
              .catch((error: unknown) => {
                setProblem(error);
              })
              .finally(() => {
                setBusy(false);
              });
          }}
        >
          <span className="busy-text">
            <ButtonLabels
              busy={busy}
              busyLabel={t("identity.signingOut", {
                defaultValue: "Signing out…",
              })}
            >
              {t("identity.signOut", { defaultValue: "Sign out" })}
            </ButtonLabels>
          </span>
        </button>
      </p>
      {problem != null && (
        <p role="alert">{errorMessage(problem, t, locale)}</p>
      )}
    </div>
  );
}
function PortalIdentity({
  title,
  before,
  afterSlot,
  lead,
  record = false,
  capability = "account",
  children,
  action,
  documentTitle,
  view = "profile",
  portal,
}: IdentityProps & { portal: Portal }) {
  const { t, locale, i18n } = useI18n("identity");
  const location = useLocation();
  // "/login/" too: the root hides the site header on every sign-in route.
  const entry =
    location.pathname.replace(/(.)\/$/, "$1") === portalLogin(portal);
  if (entry) {
    if (portal === "admin") {
      title = t("identity.signInToPLAYORAAdmin", {
        defaultValue: "Sign in to PLAYORA Admin",
      });
    } else if (portal === "booster") {
      title = t("identity.signInToPLAYORAPro", {
        defaultValue: "Sign in to PLAYORA Pro",
      });
    } else {
      title = t("identity.signInToPLAYORA", {
        defaultValue: "Sign in to PLAYORA",
      });
    }
  }
  const Frame = useContext(IdentityFrame);
  const [search] = useSearchParams();
  const googleError = new Map([
    [
      "verification",
      t("identity.googleVerificationFailedStartAgainOrUse", {
        defaultValue: "Google sign-in didn’t finish. Try again or use email.",
      }),
    ],
    [
      "staff_access",
      t("identity.googleWorkspaceUnavailable", {
        defaultValue:
          "{{portal}} access is not available for this Google account. Ask the owner to add or restore your account in this workspace.",
        portal: t(`portal.${portal}`, { defaultValue: portal }),
      }),
    ],
    [
      "link_conflict",
      t("identity.signInToYourExistingAccountWith", {
        defaultValue:
          "Sign in to your existing account with email, then link Google from account security.",
      }),
    ],
    [
      "terms",
      t("identity.acceptTheCurrentAccountTermsBeforeContinuing", {
        defaultValue:
          "Accept the current account terms before continuing with Google.",
      }),
    ],
  ]).get(search.get("error") ?? "");
  const [session, setSession] = useState<Session | null>(null),
    [failure, setFailure] = useState<unknown>(null),
    [failureStatus, setFailureStatus] = useState<number | undefined>(undefined),
    [retryAt, setRetryAt] = useState<number | undefined>(undefined),
    [refreshing, setRefreshing] = useState(false),
    // The failed check that this page stayed through (#907).
    [lost, setLost] = useState<{ cause: unknown; tries: number } | null>(null),
    [trying, setTrying] = useState(false),
    // The page that is connected again; leaving it ends that.
    [connectedAt, setConnectedAt] = useState<string | null>(null),
    // Why the page went: it stayed as long as it may, or a sign-out was lost.
    [closed, setClosed] = useState<"overdue" | "signOut" | null>(null),
    [codes, setCodes] = useState<string[]>([]),
    // Ending a session got no answer: a closed page shows no codes (#920).
    [codesHidden, setCodesHidden] = useState(false);
  const revision = useRef(0);
  const currentUser = useRef<string | null>(null);
  useEffect(() => {
    const leave = () => {
      setCodes([]);
    };
    const signedOut = () => {
      currentUser.current = null;
      setCodes([]);
    };
    window.addEventListener("pagehide", leave);
    window.addEventListener(signedOutEvent, signedOut);
    return () => {
      window.removeEventListener("pagehide", leave);
      window.removeEventListener(signedOutEvent, signedOut);
    };
  }, []);
  // Codes can arrive after the account has left (a late reply, or the
  // Recovery tab closing on sign-out): keep them only for who is signed in.
  const keepCodes = useCallback((next: string[], owner: string | undefined) => {
    if (owner && owner === currentUser.current) setCodes(next);
  }, []);
  const pending = useRef(false);
  const cooldown = useRef<number | undefined>(undefined);
  /** The session on screen. */
  const held = useRef<Session | null>(null);
  const waiting = useRef(false);
  /** The person pressed "Reconnect", and that try has no answer yet. */
  const pressed = useRef(false);
  /** "Sign out" was pressed, and nobody knows yet whether it worked (#920). */
  const signingOut = useRef(false);
  /** The answer to something pressed here was lost: the page may close. */
  const acted = useRef(false);
  const hadFocus = useRef(false);
  const shownPath = useRef(location.pathname);
  useEffect(() => {
    shownPath.current = location.pathname;
    setConnectedAt(null);
  }, [location.pathname]);
  const mayStay = useCallback(
    () =>
      !!held.current &&
      // Nobody's page has nothing private: a typed email stays on sign-in.
      (!held.current.user ||
        (Date.now() < staysUntil(portal) &&
          // A clock set back gives no extra time.
          Date.now() >= sessionConfirmedAt(portal))),
    [portal],
  );
  /** What a confirmed sign-out drops goes too: codes, searches, drafts. */
  const dropPrivate = useCallback(() => {
    window.dispatchEvent(
      new CustomEvent(signedOutEvent, { detail: { portal } }),
    );
    clearGoogleReturn(portal);
    if (portal === "customer") clearConfigurationDraft();
  }, [portal]);
  const clear = useCallback(
    (error: unknown, overdue = false) => {
      const leaving = signingOut.current,
        signOut = leaving && unreachable(error);
      signingOut.current = false;
      const pressedHere = acted.current;
      acted.current = false;
      // Whatever the answer was, the person wanted out.
      if (leaving) dropPrivate();
      if (held.current) {
        // WebKit gives a pressed button no focus.
        hadFocus.current =
          pressedHere || document.activeElement !== document.body;
        window.dispatchEvent(new Event(pageClearedEvent));
      }
      held.current = null;
      waiting.current = false;
      pressed.current = false;
      setSession(null);
      setLost(null);
      setTrying(false);
      setConnectedAt(null);
      // A retry that fails too doesn't change why the page went.
      setClosed((was) =>
        signOut
          ? "signOut"
          : overdue
            ? "overdue"
            : unreachable(error)
              ? was
              : null,
      );
      setFailure(error);
      setFailureStatus(error instanceof APIError ? error.status : undefined);
      cooldown.current = error instanceof APIError ? error.retryAt : undefined;
      setRetryAt(cooldown.current);
    },
    [dropPrivate],
  );
  const refresh = useCallback(
    async (sessionChanged = true) => {
      // Focus and manual retry share the same lock. A completed auth mutation can
      // supersede an older read, but even that must respect the server cooldown.
      if (cooldown.current !== undefined && cooldown.current > Date.now())
        return;
      if (pending.current && !sessionChanged) return;
      const requestRevision = ++revision.current;
      pending.current = true;
      setRefreshing(true);
      try {
        const result = await get("/auth/session", sessionSchema, portal);
        if (requestRevision !== revision.current) return;
        // The lost sign-out worked after all.
        if (
          signingOut.current &&
          (result.user?.id ?? null) !== currentUser.current
        )
          dropPrivate();
        held.current = result;
        setSession(result);
        setLost(null);
        setTrying(false);
        pressed.current = false;
        if (waiting.current) {
          waiting.current = false;
          setConnectedAt(shownPath.current);
          window.dispatchEvent(new Event(reconnectedEvent));
        }
        if ((result.user?.id ?? null) !== currentUser.current) setCodes([]);
        currentUser.current = result.user?.id ?? null;
        signingOut.current = false;
        acted.current = false;
        setCodesHidden((hidden) => hidden && result.mfa_required);
        setClosed(null);
        setFailure(null);
        setFailureStatus(undefined);
        cooldown.current = undefined;
        setRetryAt(undefined);
      } catch (error) {
        if (requestRevision !== revision.current) return;
        // After a session event the page may no longer be this person's.
        if (!sessionChanged && unreachable(error) && mayStay()) {
          waiting.current = true;
          const tried = pressed.current;
          pressed.current = false;
          setTrying(false);
          setConnectedAt(null);
          setLost((last) => ({
            cause: error,
            tries: (last?.tries ?? 0) + (tried ? 1 : 0),
          }));
        } else
          clear(
            error,
            // Not after a sign-out, whose confirmation is gone.
            !sessionChanged &&
              unreachable(error) &&
              !!held.current?.user &&
              sessionConfirmedAt(portal) > 0,
          );
      } finally {
        if (requestRevision === revision.current) {
          pending.current = false;
          setRefreshing(false);
        }
      }
    },
    [portal, mayStay, clear, dropPrivate],
  );
  const cancelRefresh = useCallback(() => {
    revision.current++;
    pending.current = false;
  }, []);
  useEffect(() => {
    const changed = (event: Event) => {
      if (sessionEventMatches(event, portal)) void refresh();
    };
    const focused = () => {
      void refresh(false);
    };
    // A part that reads on a timer noticed first: the page says so, and its
    // time runs, without waiting for the person to come back.
    const ask = () => {
      if (!waiting.current) void refresh(false);
    };
    window.addEventListener("boosterplus:session-changed", changed);
    window.addEventListener("focus", focused);
    window.addEventListener(askSessionEvent, ask);
    // Once more, whatever is under way: without an answer the page goes.
    const endingLost = (event: Event) => {
      if (!sessionEventMatches(event, portal)) return;
      acted.current = true;
      const { path } = (event as CustomEvent<{ path: string }>).detail;
      if (path === "/auth/logout") signingOut.current = true;
      if (path === "/auth/sessions/revoke") setCodesHidden(true);
      // Nobody's page has nothing private: a typed email stays on sign-in.
      void refresh(signingOut.current || !!held.current?.user);
    };
    window.addEventListener(endingLostEvent, endingLost);
    const stopHearing = onEndedInOtherTab(portal, () => void refresh());
    let active = true;
    // Start the bootstrap read asynchronously; unmount cancels queued work and
    // invalidates any read already in flight without changing another session.
    void Promise.resolve().then(async () => {
      if (active) await refresh();
    });
    return () => {
      active = false;
      window.removeEventListener("boosterplus:session-changed", changed);
      window.removeEventListener("focus", focused);
      window.removeEventListener(askSessionEvent, ask);
      window.removeEventListener(endingLostEvent, endingLost);
      stopHearing();
      cancelRefresh();
    };
  }, [refresh, cancelRefresh, portal]);
  useEffect(() => {
    if (!lost) return;
    const { cause } = lost;
    const expire = () => {
      // After "Sign out" the check under way decides.
      if (!signingOut.current && !mayStay()) clear(cause, true);
    };
    const changed = (event: Event) => {
      if (sessionEventMatches(event, portal)) clear(cause);
    };
    const online = () => {
      void refresh(false);
    };
    // Compared often, because one long timer stops while the computer sleeps.
    const timer = window.setInterval(expire, 15_000);
    window.addEventListener("focus", expire);
    document.addEventListener("visibilitychange", expire);
    window.addEventListener("online", online);
    // Another part of the page got an answer: this one asks again at once.
    window.addEventListener(sessionAnsweredEvent, online);
    window.addEventListener("boosterplus:session-changed", changed);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", expire);
      document.removeEventListener("visibilitychange", expire);
      window.removeEventListener("online", online);
      window.removeEventListener(sessionAnsweredEvent, online);
      window.removeEventListener("boosterplus:session-changed", changed);
    };
  }, [lost, mayStay, clear, refresh, portal]);
  const retry = useCallback(() => {
    pressed.current = true;
    setTrying(true);
    void refresh(false);
  }, [refresh]);
  const tries = lost?.tries ?? 0;
  const phase = lost
    ? tries
      ? "failed"
      : "lost"
    : connectedAt === location.pathname
      ? "back"
      : null;
  const staff = !entry && portal !== "customer" && !!session?.user;
  useEffect(() => {
    if (!phase) {
      setConnection(null);
      return;
    }
    return whenReleased(() => {
      setConnection({
        phase,
        trying,
        tries,
        closesAt: staff ? staysUntil(portal) : null,
        entry,
        retry,
        dismiss: () => {
          setConnectedAt(null);
        },
      });
    });
  }, [phase, trying, tries, staff, portal, entry, retry]);
  useEffect(
    () => () => {
      setConnection(null);
    },
    [],
  );
  // What had the focus may be gone with the page: the panel takes it, not its
  // button, so a key press under way can't start anything.
  const panel = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (!failure || !hadFocus.current) return;
    hadFocus.current = false;
    if (document.activeElement === document.body)
      panel.current?.focus({ preventScroll: true });
  }, [failure]);
  // And the other way: the panel's button goes when the page is back.
  useRecoverFocus(!!failure, () =>
    failure ? null : document.querySelector<HTMLElement>("#main h1"),
  );
  /** No answer at all, rather than one without a session. */
  const unanswered = unreachable(failure) && !(failure instanceof APIError);
  // Round 12 (L3): a signed-out visit to a private page is sent to sign-in,
  // and until that navigation lands the page keeps its pending frame (the
  // workspace skeleton) instead of rendering nothing. The empty frame let
  // the footer jump up into view for a frame (CLS 0.08–0.14).
  const redirect =
    !entry && session && (!session.user || session.mfa_required)
      ? `${portalLogin(portal)}?returnTo=${encodeURIComponent(
          safeReturnPath(location.pathname + location.search, portal) ??
            portalHome(portal),
        )}`
      : null;
  const shown = redirect ? null : session;
  const permitted =
    !!shown?.user &&
    !shown.mfa_required &&
    shown.capabilities.includes(capability);
  const switched = useShownUser(
    portal,
    entry ? null : shown?.user?.id,
    location.pathname,
  );
  // The sign-in forms load only on the sign-in page, beside the session read:
  // the order page's first-load budget (#344) has no room for them. The login
  // route imports the module too, so it is already preloaded there.
  const [forms, setForms] = useState(signInForms);
  useEffect(() => {
    if (!entry || forms) return;
    void import("./sign-in-forms").then(
      (module) => {
        signInForms = module;
        setForms(module);
      },
      (error: unknown) => {
        setFailure(error);
      },
    );
    // A retried session read (session changes) retries a failed load too.
  }, [entry, forms, session]);
  const frame = createElement(Frame, {
    session: entry ? null : shown,
    pending: !entry && !session && !failure,
    failed: !!failure,
    title,
    navigation:
      shown?.user && !entry && portal !== "admin" ? (
        <AccountNavigation
          key={`${portal}:${shown.user.id}`}
          session={shown}
          action={
            <Form
              compact
              title={t("identity.signOut", { defaultValue: "Sign out" })}
              submit={async () => {
                await command("/auth/logout");
                clearGoogleReturn(portal);
                if (portal === "customer") clearConfigurationDraft();
                await refresh();
              }}
            />
          }
        />
      ) : !shown && !failure && !entry && portal !== "admin" ? (
        // R-007: the workspace frame renders from first paint, before the
        // shown answers; its links are the same static destinations.
        <AccountNavigation
          key={`${portal}:pending`}
          session={null}
          action={null}
        />
      ) : shown?.user && !entry && portal === "admin" ? (
        // In the avatar menu: a plain row like Pro's (§3.5 keeps the jade
        // primary for a page's main action).
        <Form
          compact
          variant="secondary"
          icon={<Icon name="sign-out" size="sm" />}
          title={t("identity.signOut", { defaultValue: "Sign out" })}
          submit={async () => {
            await command("/auth/logout");
            clearGoogleReturn(portal);
            await refresh();
          }}
        />
      ) : null,
    children: (
      <main
        id="main"
        className={`page identity-page${entry ? " portal-sign-in" : ""}`}
        data-portal={portal}
        data-register={entry ? "world" : "ledger"}
      >
        <SignInReturn ready={permitted && codes.length === 0} />
        {/* Kept through a failed session read (sign-out has already dropped
            them), but never shown before the authenticator step. */}
        {codes.length > 0 &&
          !session?.mfa_required &&
          (session || !codesHidden) && (
            <RecoveryResult
              key={codes.join(":")}
              codes={codes}
              acknowledge={() => {
                setCodes([]);
              }}
            />
          )}
        <PageTitleProvider
          note={
            <>
              <ConnectionNotice />
              <SwitchedNotice refusal={switched} />
            </>
          }
        >
          {/* Round 12 (L4): inside the provider, so a record can name the
              document once its data has loaded. */}
          <PageDocumentTitle
            fallback={entry ? title : (documentTitle ?? title)}
          />
          <SignInLayout
            enabled={entry}
            ready={Boolean(shown) || Boolean(failure)}
            portal={portal}
          >
            <PageHeader
              title={title}
              before={entry ? undefined : before}
              afterSlot={!entry && !!afterSlot}
              // Until the session answers, then only with the page itself.
              lead={!failure && (!shown || permitted) && lead}
              concealed={!entry && record}
              // 04 §1.2–1.3: the page header is the h1 (and a primary action);
              // the shell header already names the workspace.
              eyebrow=""
            >
              {!entry && !failure && !!children && permitted && action}
            </PageHeader>
            {entry && portal !== "customer" && (
              // The staff portal label (R-010): which workspace, and that the
              // authenticator follows email or Google.
              <p className="sign-in-portal">
                {t("identity.staffSignInInstructions", {
                  defaultValue:
                    "Use your invited {{portal}} account. Email or Google verification is followed by your authenticator.",
                  portal:
                    portal === "admin"
                      ? t("identity.admin", { defaultValue: "Admin" })
                      : t("identity.booster", { defaultValue: "Booster" }),
                })}
              </p>
            )}
            {googleError && <p role="alert">{googleError}</p>}
            {failure ? (
              <PanelState
                kind="error"
                headingRef={panel}
                title={
                  failureStatus === 429
                    ? t("identity.pleaseWaitBeforeTryingAgain", {
                        defaultValue: "Please wait before trying again",
                      })
                    : closed === "signOut"
                      ? t("identity.signOutUnconfirmed", {
                          defaultValue:
                            "We couldn’t confirm that you’re signed out",
                        })
                      : closed
                        ? t("identity.pageClosed", {
                            defaultValue: "This page was closed",
                          })
                        : unanswered
                          ? t("identity.connectionUnavailable", {
                              defaultValue: "Connection unavailable",
                            })
                          : t("identity.signInUnchecked", {
                              defaultValue: "We couldn’t check your sign-in",
                            })
                }
                description={
                  closed === "signOut"
                    ? t("identity.signOutUnconfirmedDetail", {
                        defaultValue:
                          "We couldn’t reach PLAYORA, so we closed this page. You may still be signed in. Check your connection and try again. If this page opens again, sign out again.",
                      })
                    : closed
                      ? t("identity.pageClosedDetail", {
                          defaultValue:
                            "We couldn’t reach PLAYORA, so we closed this page to protect your account. If you were sending something, check whether it went through before you send it again.",
                        })
                      : failureStatus === 429 || unanswered
                        ? errorMessage(failure, t, locale)
                        : t("identity.signInUncheckedDetail", {
                            defaultValue:
                              "Something went wrong at PLAYORA. Try again.",
                          })
                }
              >
                <RetryButton
                  deadline={retryAt}
                  busy={refreshing}
                  busyLabel={t("ui:connection.trying", {
                    defaultValue: "Trying…",
                  })}
                  onRetry={() => {
                    void refresh(false);
                  }}
                >
                  {closed || unanswered || failureStatus === 429
                    ? t("identity.retryConnection", {
                        defaultValue: "Retry connection",
                      })
                    : t("identity.checkSignInAgain", {
                        defaultValue: "Check sign-in again",
                      })}
                </RetryButton>
              </PanelState>
            ) : !shown || (entry && !forms) ? (
              entry ? (
                <Loading
                  label={t("identity.loadingYourWorkspace", {
                    defaultValue: "Loading your workspace…",
                  })}
                />
              ) : (
                // Content placeholders only; the frame and the h1 are real.
                <ListSkeleton
                  label={t("identity.loadingYourWorkspace", {
                    defaultValue: "Loading your workspace…",
                  })}
                  variant="cards"
                />
              )
            ) : (
              <>
                {!shown.user ? (
                  forms && (
                    <forms.SignInEntry
                      shown={shown}
                      refresh={refresh}
                      portal={portal}
                    />
                  )
                ) : (
                  <>
                    {shown.mfa_required ? (
                      <>
                        {entry && portal !== "customer" && forms && (
                          <forms.StaffSignInSteps current={2} />
                        )}
                        <p role="status">
                          {t(
                            "identity.enterYourAuthenticatorCodeToFinishSigning",
                            {
                              defaultValue:
                                "Enter your authenticator code to finish signing in.",
                            },
                          )}
                        </p>
                        <div className={entry ? "sign-in-auth" : undefined}>
                          <Suspense fallback={null}>
                            <Security
                              key={`${shown.portal}:${shown.user.id}:${shown.user.email}:${String(shown.user.mfa_enabled)}`}
                              session={shown}
                              refresh={refresh}
                              onCodes={keepCodes}
                            />
                          </Suspense>
                        </div>
                      </>
                    ) : !shown.capabilities.includes(capability) ? (
                      <p role="alert">
                        {t("identity.youDoNotHaveAccessToThis", {
                          defaultValue:
                            "You do not have access to this portal.",
                        })}
                      </p>
                    ) : entry ? (
                      forms && (
                        <forms.SignInDone
                          portal={portal}
                          saving={codes.length > 0}
                        />
                      )
                    ) : children ? (
                      <AuthorizedIdentity
                        key={`${portal}:${shown.user.id}`}
                        value={{ session: shown, refresh }}
                      >
                        {children}
                      </AuthorizedIdentity>
                    ) : capability === "booster" && view === "overview" ? (
                      <section
                        className="booster-start"
                        aria-label={t("identity.boosterWorkspaceShortcuts", {
                          defaultValue: "Booster workspace shortcuts",
                        })}
                      >
                        <h2>
                          {t("identity.yourWorkInFocus", {
                            defaultValue: "Your work, in focus.",
                          })}
                        </h2>
                        <p>
                          <Trans
                            i18n={i18n}
                            t={t}
                            i18nKey="identity.boosterDestinations"
                            defaults="Open your <orders>assigned-order workspace</orders> or your <calendar>availability calendar</calendar>."
                            components={{
                              orders: <Link to="/booster/orders" />,
                              calendar: <Link to="/booster/calendar" />,
                            }}
                          />
                        </p>
                        <div className="catalog-cards">
                          <Link
                            className="workspace-shortcut"
                            to="/booster/orders"
                          >
                            <span className="eyebrow">
                              {t("identity.01AssignedWork", {
                                defaultValue: "01 · Assigned work",
                              })}
                            </span>
                            <h3>
                              {t("identity.pickUpWhereYouLeftOff", {
                                defaultValue: "Pick up where you left off ↗",
                              })}
                            </h3>
                            <p>
                              {t(
                                "identity.reviewTheAgreedScopeUpdateProgressAnd",
                                {
                                  defaultValue:
                                    "Review the agreed scope, update progress and coordinate in the fulfillment conversation.",
                                },
                              )}
                            </p>
                          </Link>
                          <Link
                            className="workspace-shortcut"
                            to="/booster/calendar"
                          >
                            <span className="eyebrow">
                              {t("identity.02YourSchedule", {
                                defaultValue: "02 · Your schedule",
                              })}
                            </span>
                            <h3>
                              {t("identity.makeRoomForGoodWork", {
                                defaultValue: "Make room for good work ↗",
                              })}
                            </h3>
                            <p>
                              {t(
                                "identity.manageAvailabilityAndProposedSessionsWithAn",
                                {
                                  defaultValue:
                                    "Manage availability and proposed sessions with an explicit time zone.",
                                },
                              )}
                            </p>
                          </Link>
                        </div>
                      </section>
                    ) : view === "overview" ? (
                      <Suspense fallback={null}>
                        <AccountOverview key={`${portal}:${shown.user.id}`} />
                      </Suspense>
                    ) : (
                      <>
                        <Suspense fallback={null}>
                          <Account
                            key={`${portal}:${shown.user.id}`}
                            section={view}
                            session={shown}
                            refresh={refresh}
                            onCodes={keepCodes}
                          />
                        </Suspense>
                      </>
                    )}
                    {entry && (
                      <NotYou
                        signOut={async () => {
                          await command("/auth/logout");
                          clearGoogleReturn(portal);
                          if (portal === "customer") clearConfigurationDraft();
                          await refresh();
                        }}
                      />
                    )}
                  </>
                )}
              </>
            )}
            {/* With the form or the error, never under the loader: the form's
                height would move it. */}
            {entry && forms && (shown || failure != null) && (
              <forms.SignInFooter portal={portal} refresh={refresh} />
            )}
          </SignInLayout>
        </PageTitleProvider>
      </main>
    ),
  });
  return redirect ? (
    <>
      <Navigate replace to={redirect} />
      {frame}
    </>
  ) : (
    frame
  );
}
