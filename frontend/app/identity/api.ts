import { normalizeLocale, pathLocale } from "../i18n/locale";
import type { FieldIssue } from "../ui/form-validation";
import {
  localizedText,
  resolveLocalizedText,
  type LocalizedMessage,
  type LocalizedText,
} from "../i18n/message";
import type { Translator } from "../i18n/runtime";
import type { Locale } from "../i18n/locale";
import { actionLabel, actionRoute, verifyAction } from "./action-verification";
import {
  activePortal,
  portalAPIPath,
  portalHeaders,
  notifyEndingLost,
  notifyPersonChanged,
  notifySession,
  notifySignedOut,
  sessionEvent,
  sessionEventMatches,
  type Portal,
  sessionAnsweredEvent,
  askSessionEvent,
} from "./portal";
import { invalidNumericFields } from "../ui/numeric-fields";
import { retryTime, retryLabel } from "../ui/retry-time";
import { z } from "../validation";
import type { components } from "../api/schema";
import { sending } from "../site/chunk-reload";

export const userSchema = z.object({
  portal: z.enum(["customer", "admin", "booster"]),
  email_verified: z.boolean().default(false),
  deleted: z.boolean().default(false),
  id: z.string(),
  email: z.string(),
  display_name: z.string(),
  role: z.enum(["customer", "booster", "administrator", "owner"]),
  staff_alias: z.string(),
  suspended: z.boolean(),
  mfa_enabled: z.boolean(),
  notify_updates: z.boolean(),
  // Card #557: always sent; optional so older fixtures stay valid.
  notify_availability: z.boolean().exactOptional(),
  time_zone: z.string().exactOptional(),
}) satisfies z.ZodType<components["schemas"]["User"]>;
export type User = z.infer<typeof userSchema>;
export const sessionSchema: z.ZodType<components["schemas"]["AuthSession"]> = z
  .object({
    portal: z.enum(["customer", "booster", "admin"]),
    user: userSchema.nullable(),
    csrf_token: z.string().min(40),
    google_enabled: z.boolean(),
    google_linked: z.boolean(),
    mfa_required: z.boolean(),
    capabilities: z.array(z.string()),
    terms_version: z.string(),
    terms_url: z.string(),
  })
  .superRefine((value, context) => {
    if (value.user && value.user.portal !== value.portal)
      context.addIssue({
        code: "custom",
        path: ["user", "portal"],
        message: "Identity belongs to a different workspace",
      });
  });
export type Session = z.infer<typeof sessionSchema>;
export const codesSchema = z.object({ recovery_codes: z.array(z.string()) });
export const sessionsSchema = z.object({
  sessions: z.array(
    z.object({
      id: z.string(),
      portal: z.enum(["customer", "booster", "admin"]),
      created_at: z.string(),
      last_seen_at: z.string(),
      expires_at: z.string(),
      current: z.boolean(),
      browser_family: z.string().optional(),
      os_family: z.string().optional(),
    }),
  ),
});
export const auditsSchema = z.object({
  next: z.string().optional(),
  audits: z.array(
    z.object({
      id: z.string(),
      actor_id: z.string().optional(),
      actor_reference: z.string().optional(),
      action: z.string(),
      target_id: z.string().optional(),
      metadata: z.record(z.string(), z.string()),
      created_at: z.string(),
    }),
  ),
});
export const recoveriesSchema = z.object({
  recoveries: z.array(
    z.object({
      id: z.string(),
      user_id: z.string(),
      new_email: z.string(),
      created_at: z.string(),
    }),
  ),
});
const orderChangedMessage =
  "This order changed while you were viewing it. We've loaded the latest. Check it and try again.";
const connectionMessage =
  "We couldn’t reach PLAYORA. Check your connection and try again.";
const validRequestID = (requestID?: string | null): requestID is string =>
  !!requestID && /^[A-Za-z0-9._:-]{6,128}$/.test(requestID);
/**
 * The generic failure (register R-017): "try again", plus a reference only
 * when the response carried a real request ID support can look up. Never
 * an internal problem code or "unavailable".
 */
function unknownErrorText(requestID?: string | null): LocalizedText {
  return validRequestID(requestID)
    ? localizedText("identity:errors.tryAgainReference", {
        defaultValue:
          "That didn't go through. Try again. If it happens again, send support this reference: {{reference}}.",
        reference: requestID,
      })
    : localizedText("identity:errors.tryAgain", {
        defaultValue: "That didn't go through. Try again.",
      });
}
export const unknownErrorMessage = (
  requestID?: string | null,
  t?: Translator,
) =>
  t
    ? resolveLocalizedText(unknownErrorText(requestID), t)
    : validRequestID(requestID)
      ? `That didn't go through. Try again. If it happens again, send support this reference: ${requestID}.`
      : "That didn't go through. Try again.";
const messages = new Map([
  [
    "supplier_balance_low",
    "Nexus balance is still too low for this order. Add funds, then retry. The customer has not been charged again.",
  ],
  [
    "supplier_retry_changed",
    "Delivery changed. Refresh and review its latest status before retrying.",
  ],
  [
    "supplier_purchasing_disabled",
    "New supplier purchases are paused for this environment.",
  ],
  [
    "shop_unavailable",
    "Delivery information is temporarily unavailable. Retry in a moment or contact support. Do not place a replacement order.",
  ],
  [
    "supplier_invalid",
    "Review the highlighted supplier settings and try again.",
  ],
  [
    "supplier_conflict",
    "The catalog or saved settings changed. Your edits are still here. Discard them to reload the latest saved settings, then review before saving again.",
  ],
  [
    "supplier_unavailable",
    "The supplier connection is unavailable. Your last complete catalog and saved settings remain unchanged.",
  ],
  [
    "supplier_not_found",
    "This supplier record is no longer available. Refresh the private catalog.",
  ],
  [
    "article_invalid",
    "Review the article fields and publication requirements.",
  ],
  [
    "article_conflict",
    "This article changed. Refresh and review its saved revision before continuing.",
  ],
  [
    "shop_invalid",
    "Review the product details and field guidance before continuing.",
  ],
  [
    "shop_conflict",
    "This shop record changed or is not ready for this action. Refresh its current status; check availability, verified payment and any open case before continuing.",
  ],
  [
    "payment_invalid",
    "Review the payment policy, asset and network, and confirm your acceptance.",
  ],
  [
    "payment_conflict",
    "Payment details changed. Refresh before continuing; do not create another payment.",
  ],
  [
    "payments_unavailable",
    "Checkout is temporarily unavailable. Contact support for updates.",
  ],
  [
    "report_invalid",
    "Check the report filters, UTC date range, and export reason.",
  ],
  [
    "report_conflict",
    "The records changed after preview. Refresh the report before downloading.",
  ],
  [
    "availability_invalid",
    "Check the offering and explicitly accept availability emails.",
  ],
  [
    "availability_conflict",
    "The offering or your subscription changed. Open Package alerts, refresh, and review the current details.",
  ],
  [
    "operations_invalid",
    "Check the task filters and provide a reason for retry.",
  ],
  [
    "operations_conflict",
    "This task changed or cannot be retried. Refresh before continuing.",
  ],
  [
    "review_invalid",
    "Check your rating, feedback and publication-policy confirmation.",
  ],
  [
    "review_conflict",
    "This review, publication policy or purchase eligibility changed. Refresh before continuing.",
  ],
  [
    "submission_invalid",
    "Review the account fields and ownership information before continuing.",
  ],
  [
    "submission_conflict",
    "This submission or intake form changed or is unavailable. Refresh before retrying. If draft creation was interrupted, check your submission history first.",
  ],
  [
    "fulfillment_invalid",
    "Review the highlighted fields and limits before continuing.",
  ],
  ["fulfillment_conflict", orderChangedMessage],
  [
    "work_needs_pay_agreement",
    "Can't continue yet: the booster's pay must be accepted first.",
  ],
  ["work_service_hold", "Paused by an open service case."],
  [
    "work_needs_details",
    "Can't continue yet: the customer's required details are missing.",
  ],
  [
    "work_needs_game_access",
    "Can't continue yet: current game sign-in is missing.",
  ],
  [
    "work_needs_confirmed_session",
    "Can't continue yet: a confirmed play time is needed.",
  ],
  [
    "work_details_locked",
    "Locked now that work has started. Ask support to pause the order if you need to change them.",
  ],
  ["booking_slot_taken", "This time was just taken."],
  ["booking_availability_off", "The booster's availability is off."],
  ["booking_too_many_proposals", "Five proposals are already open."],
  [
    "booster_not_eligible",
    "That booster is no longer eligible; choose another.",
  ],
  ["pay_offer_changed", "This offer changed; review the latest terms."],
  [
    "pay_final_not_allowed",
    "Final pay can only be set after a cancellation, refund or reassignment.",
  ],
  [
    "pay_not_agreed",
    "The booster never accepted pay, so there is nothing to set.",
  ],
  ["pay_case_open", "Close the open case first."],
  [
    "protected_transfer_unavailable",
    "Private sharing is unavailable right now, so nothing was shared. Try again in a few minutes.",
  ],
  ["conversation_service_hold", "Paused by an open service case."],
  [
    "media_busy",
    "Too many uploads are running right now. Try this one again in a moment.",
  ],
  [
    "media_capacity",
    "Uploads are paused because storage is full. Try again later or tell support.",
  ],
  [
    "media_invalid",
    "Choose a valid JPEG, PNG, or WebP matching the upload requirements.",
  ],
  [
    "media_conflict",
    "This image is not ready or has changed. Refresh its status before continuing.",
  ],
  [
    "conversation_conflict",
    "This conversation changed. Refresh it before trying again.",
  ],
  ["conversation_invalid", "Review the highlighted conversation issues."],
  [
    "privacy_invalid",
    "Review the selected privacy action and required policy acceptance.",
  ],
  [
    "privacy_conflict",
    "Refresh this request and policy. Holds, retention deadlines or pending file cleanup must be resolved before erasure can finish.",
  ],
  [
    "content_invalid",
    "Review the content limits and required fields. Published versions must be unique and cannot reuse the original deployment terms label.",
  ],
  [
    "content_conflict",
    "The draft changed or this published version already exists. Reload and review before saving.",
  ],
  ["not_found", "This item is unavailable or you do not have access."],
  [
    "order_conflict",
    "This order, quote, or availability changed. Reload before continuing.",
  ],
  ["order_invalid", "Review the highlighted order issues."],
  [
    "resale_invalid",
    "Review the highlighted account details before continuing.",
  ],
  [
    "resale_conflict",
    "This account's availability or purchase terms changed. Refresh the listing and review the current terms before continuing. If your earlier reservation was not confirmed, check that same request first.",
  ],
  [
    "resale_game_unavailable",
    "Account sales are off for this game. Turn on its Accounts service in the catalog, then publish.",
  ],
  [
    "catalog_conflict",
    "This catalog changed or is unavailable. Reload it before continuing.",
  ],
  ["catalog_invalid", "Review the highlighted catalog issues."],
  ["wanted_account_invalid", "Check the highlighted fields before continuing."],
  ["wanted_account_conflict", "This list changed in another session."],
  [
    "wanted_account_not_found",
    "This wanted account no longer exists. Reload the list.",
  ],
  ["wanted_accounts_unavailable", "This game isn't available right now."],
  [
    "invalid_verification",
    "That code didn’t work. Codes expire and work only once, so use a new one.",
  ],
  ["sign_in_required", "Your session ended. Sign in again."],
  [
    "wallet_insufficient",
    "Your available balance is too low. Refresh your balance before continuing.",
  ],
  [
    "topup_payment_credited",
    "Someone else already credited this payment. Nothing was credited again.",
  ],
  [
    "topup_payment_changed",
    "This payment changed since you opened it. Nothing was credited. Close this window and check the new amount.",
  ],
  [
    "refund_taken_back",
    "Someone else already took this money back. Nothing was taken again.",
  ],
  [
    "wallet_funding_changed",
    "Your wallet funding changed. Review the current cash and spending-credit split before paying.",
  ],
  [
    "wallet_frozen",
    "Spending and withdrawals are paused while our team reviews a payment.",
  ],
  ["permission_denied", "You do not have permission for this action."],
  [
    "staff_access_required",
    "Staff access is not available for this email in this workspace. Ask the owner to add or restore your account here. No verification code was sent.",
  ],
  ["mfa_required", "Verify a fresh authenticator code before continuing."],
  [
    "recent_auth_required",
    "Confirm this action with an authenticator or email code without leaving this page.",
  ],
  ["terms_required", "Accept the current account terms to continue."],
  [
    "identity_conflict",
    "This identity cannot be linked or changed. Sign in using your existing method first.",
  ],
  [
    "rate_limited",
    "Too many attempts. Wait a few minutes before trying again.",
  ],
]);
export class APIError extends Error {
  /** Presentation metadata for locally constructed errors; never read from API JSON. */
  presentation?: LocalizedMessage;
  code = "";
  status = 0;
  /** True when the message is the generic failure, not a code's own words. */
  generic = false;
  /** The response's X-Request-ID when it is a usable support reference. */
  requestID?: string;
  retryAt?: number;
  issues: FieldIssue[] = [];
}
// A send counts until its answer is read, so a failed chunk never reloads
// the page in the middle of a payment or message (card #442).
function read(
  path: string,
  portal: Portal,
  body?: unknown,
  csrf?: string,
  signal?: AbortSignal,
): Promise<unknown> {
  const work = readOnce(path, portal, body, csrf, signal);
  return body === undefined ? work : sending(work);
}
async function readOnce(
  path: string,
  portal: Portal,
  body?: unknown,
  csrf?: string,
  signal?: AbortSignal,
): Promise<unknown> {
  let url = "/api/v1" + portalAPIPath(path, portal);
  // A localized link can override an older cookie without changing the saved
  // preference. Carry that explicit choice when an identity action sends mail.
  if (
    body !== undefined &&
    path.startsWith("/auth/") &&
    typeof window !== "undefined"
  ) {
    // The storefront names its language in the path (unprefixed is English).
    const explicit =
      portal === "customer"
        ? pathLocale(window.location.pathname)
        : new URLSearchParams(window.location.search).get("lang");
    if (explicit)
      url +=
        (url.includes("?") ? "&" : "?") +
        "lang=" +
        (normalizeLocale(explicit) ?? "en");
  }
  const response = await fetch(url, {
    credentials: "same-origin",
    cache: "no-store",
    signal: signal ?? AbortSignal.timeout(15000),
    headers: portalHeaders(path, portal),
    ...(body === undefined
      ? {}
      : {
          method: "POST",
          headers: {
            ...portalHeaders(path, portal),
            "Content-Type": "application/json",
            "X-CSRF-Token": csrf ?? "",
          },
          body: JSON.stringify(body),
        }),
  });
  if (response.status === 204) return null;
  // Preserve authority/status even when a proxy returns a non-JSON error page.
  const result: unknown = await response.json().catch((cause: unknown) => {
    // A cancellable reader distinguishes interrupted delivery from malformed JSON.
    // So does a session check: a connection lost halfway refuses nothing (#907).
    if (
      (signal || isSessionPath(path, portal)) &&
      response.ok &&
      !(cause instanceof SyntaxError)
    )
      throw cause;
    return null;
  });
  if (!response.ok) {
    const problem = z
      .object({
        code: z.string(),
        issues: z
          .array(z.object({ path: z.string(), message: z.string() }))
          .optional(),
      })
      .safeParse(result);
    const known = problem.success ? messages.get(problem.data.code) : undefined;
    const error = new APIError(
      known ?? unknownErrorMessage(response.headers.get("X-Request-ID")),
    );
    error.generic = known === undefined;
    error.status = response.status;
    const requestID = response.headers.get("X-Request-ID");
    if (requestID && /^[A-Za-z0-9._:-]{6,128}$/.test(requestID))
      error.requestID = requestID;
    if (response.status === 429) {
      const retryAt = retryTime(response.headers.get("Retry-After"));
      if (retryAt !== undefined) {
        error.retryAt = retryAt;
        error.message = `Too many attempts. Try again after ${retryLabel(retryAt)}.`;
        error.generic = false;
      }
    }
    if (problem.success) {
      error.issues = problem.data.issues ?? [];
      error.code = problem.data.code;
    }
    // A freshness challenge does not revoke the signed-in identity. Preserve
    // the form while its contextual dialog is open; actual authority loss still
    // conceals private content, including malformed proxy responses.
    // A refused session check answers its own caller. Announcing it would start
    // the same check again, without end (#907).
    if (response.status === 401 || response.status === 403) {
      if (isSessionPath(path, portal)) withdraw(portal);
      else if (error.code !== "recent_auth_required")
        notifySession(
          portal,
          error.code === "mfa_required" ? error.code : undefined,
        );
    }
    throw error;
  }
  return result;
}
// Share only simultaneous browser session reads. On first visit two independent
// bootstraps could otherwise set different anonymous cookies and invalidate CSRF.
// No resolved session is cached, and portals never share pending identity data.
const pendingSessions = new Map<Portal, Promise<unknown>>();
const isSessionPath = (path: string, portal: Portal) =>
  portalAPIPath(path, portal).endsWith("/session");
/** When the newest session check began, and the last one that found someone. */
const askedAt = new Map<Portal, number>();
const confirmedAt = new Map<Portal, number>();
/**
 * When the server last confirmed who is signed in; 0 when it said otherwise
 * since, or when signing out was tried and its answer may be lost (#907).
 */
export const sessionConfirmedAt = (portal: Portal) =>
  confirmedAt.get(portal) ?? 0;
/** Actions after which the server has ended this session (#907). */
const sessionEnding = new Set([
  "/auth/logout",
  "/auth/sessions/revoke",
  "/auth/mfa/disable",
  // These replace this browser's session: the new cookie goes with the answer.
  "/auth/mfa/verify",
  "/auth/mfa/recovery-codes",
  "/me/google/unlink",
  // Also changes the email, which signs out everywhere.
  "/auth/email/verify",
]);
let endings = 0;
/** Nobody is confirmed now, whatever began earlier. */
function withdraw(portal: Portal) {
  endings++;
  confirmedAt.set(portal, 0);
}
const tabsChannel = "playora:session-ended";
/** Open while a private page listens: it doesn't hear its own messages. */
let otherTabs: BroadcastChannel | undefined;
function tellOtherTabs(portal: Portal) {
  if (typeof BroadcastChannel === "undefined") return;
  // A public page has a sign-out too, and nothing that listens.
  const channel = otherTabs ?? new BroadcastChannel(tabsChannel);
  channel.postMessage(portal);
  if (channel !== otherTabs) channel.close();
}
/** Another tab signed out, or changed who is signed in: ask again now. */
export function onEndedInOtherTab(portal: Portal, ask: () => void) {
  if (typeof BroadcastChannel === "undefined") return () => undefined;
  const channel = new BroadcastChannel(tabsChannel);
  otherTabs = channel;
  channel.onmessage = (event: MessageEvent<unknown>) => {
    if (event.data !== portal) return;
    // A check that began before says nothing about now.
    pendingSessions.delete(portal);
    ask();
  };
  return () => {
    channel.close();
    if (otherTabs === channel) otherTabs = undefined;
  };
}
/** The page asks once more; the button stays busy until that has ended (#920). */
async function endingLost(portal: Portal, path: string) {
  notifyEndingLost(portal, path);
  await pendingSessions.get(portal)?.catch(() => undefined);
}
/** Sends an action. If its answer is lost, the session may be over. */
async function send(path: string, portal: Portal, body: unknown, csrf: string) {
  if (!sessionEnding.has(path)) return read(path, portal, body, csrf);
  const before = sessionConfirmedAt(portal),
    ended = endings;
  confirmedAt.set(portal, 0);
  let refused = false,
    done = false,
    lost = false;
  try {
    const result = await read(path, portal, body, csrf);
    done = true;
    return result;
  } catch (error) {
    // A wrong code, for example: the server answered and ended nothing.
    refused =
      error instanceof APIError &&
      error.status >= 400 &&
      error.status < 500 &&
      error.status !== 401;
    lost = unreachable(error);
    throw error;
  } finally {
    if (!refused) {
      // A check that began before this ended says nothing about now.
      withdraw(portal);
      pendingSessions.delete(portal);
      tellOtherTabs(portal);
    } else if (ended === endings)
      confirmedAt.set(portal, Math.max(before, sessionConfirmedAt(portal)));
    // Confirmed anew, or the next lost connection would close a valid page.
    if (done) window.dispatchEvent(new Event(askSessionEvent));
    if (lost) await endingLost(portal, path);
  }
}
if (typeof window !== "undefined")
  window.addEventListener(sessionEvent, (event) => {
    for (const portal of pendingSessions.keys()) {
      if (sessionEventMatches(event, portal)) pendingSessions.delete(portal);
    }
  });
function sessionRead(path: string, portal: Portal): Promise<unknown> {
  if (typeof window === "undefined") return read(path, portal);
  const current = pendingSessions.get(portal);
  if (current) return current;
  askedAt.set(portal, Date.now());
  const pending = read(path, portal).finally(() => {
    if (pendingSessions.get(portal) === pending) pendingSessions.delete(portal);
  });
  pendingSessions.set(portal, pending);
  return pending;
}
export async function get<T>(
  path: string,
  schema: z.ZodType<T>,
  portal: Portal = activePortal(),
  signal?: AbortSignal,
): Promise<T> {
  const sessionPath = isSessionPath(path, portal);
  const reading = sessionPath
    ? sessionRead(path, portal)
    : read(path, portal, undefined, undefined, signal);
  const asked = askedAt.get(portal) ?? 0;
  const ended = endings;
  const result = await reading.catch((error: unknown) => {
    // The page asks for itself, so its notice shows and its time runs.
    if (
      !sessionPath &&
      unreachable(error) &&
      !signal?.aborted &&
      typeof window !== "undefined"
    )
      window.dispatchEvent(new Event(askSessionEvent));
    throw error;
  });
  if (sessionPath) {
    const session = sessionSchema.parse(result);
    if (session.portal !== portal)
      throw new APIError(
        "Sign-in context changed. Refresh this portal before continuing.",
      );
    if (typeof window !== "undefined") {
      if (!session.user || session.mfa_required) withdraw(portal);
      else confirmedAt.set(portal, ended === endings ? asked : 0);
    }
    noticePerson(portal, session.user?.id);
    if (typeof window !== "undefined")
      window.dispatchEvent(new Event(sessionAnsweredEvent));
  }
  return schema.parse(result);
}
const lastPeople = new Map<Portal, string>();
/**
 * Whichever part of a page finds a different person signed in tells the rest,
 * so none keeps or sends the private details of the one before (#862). The first
 * person this page sees is no such change.
 */
function noticePerson(portal: Portal, id: string | undefined) {
  if (typeof window === "undefined" || !id) return;
  const last = lastPeople.get(portal);
  // Stored first: the listeners read the session again.
  lastPeople.set(portal, id);
  if (last && last !== id) notifyPersonChanged(portal);
}
// The session cookie is shared by tabs, so another tab can change who is signed
// in before this page notices. An action belongs to the person it was shown to.
interface ShownUser {
  portal: Portal;
  /** Null when the part only wants to know that an action was stopped. */
  id: string | null;
  /** An action was not sent because someone else is signed in. */
  refused: (money: boolean) => void;
  /** An action begins, so what an earlier refusal said is past. */
  started: () => void;
}
const shownUsers = new Set<ShownUser>();
/** Records who a page is showing; returns the cleanup. See useShownUser. */
export function showUser(user: ShownUser) {
  shownUsers.add(user);
  return () => {
    shownUsers.delete(user);
  };
}
const moneyPages = new Set<symbol>();
/** Marks a staff page that moves money and has a history to check (#862). */
export function showMoney() {
  const page = Symbol();
  moneyPages.add(page);
  return () => {
    moneyPages.delete(page);
  };
}
/**
 * Who the pages show, and whether they move money. Take it as the person acts,
 * before anything is awaited: the page may be another person's by the time.
 */
export function peopleShown(portal: Portal): ShownUser[] {
  const money = moneyPages.size > 0;
  return [...shownUsers]
    .filter((user) => user.portal === portal)
    .map((user) => ({
      ...user,
      refused: () => {
        user.refused(money);
      },
    }));
}
const switchedPerson =
  "You’re now signed in as someone else, so this was not sent. Check who is signed in before you continue.";
/** Refused before anything was sent, because someone else is signed in. */
export function notSentAsAnother(error: unknown) {
  return error instanceof APIError && error.message === switchedPerson;
}
const unsent = new WeakSet<object>();
/** The action failed before the browser sent it (#916). */
export const notSent = (error: unknown) =>
  error instanceof Object && unsent.has(error);
/** Tells the page why nothing was sent, and that someone else is signed in. */
function refuse(portal: Portal, shown: ShownUser[]): never {
  for (const user of shown) user.refused(false);
  notifyPersonChanged(portal);
  throw new APIError(switchedPerson);
}
/**
 * Keeps an action that waits or sends more than once bound to the people shown
 * when it began. Call it before anything is awaited; call the result when done.
 */
export function holdPeople(portal: Portal = activePortal()) {
  const releases = peopleShown(portal).map(showUser);
  return () => {
    for (const release of releases) release();
  };
}
/** The session to send with; refuses when it is not the person who acted. */
export async function senderSession(
  portal: Portal,
  shown = peopleShown(portal),
): Promise<Session> {
  const session = await get("/auth/session", sessionSchema, portal);
  const now = session.user?.id;
  if (shown.some((user) => now && user.id && user.id !== now))
    refuse(portal, shown);
  return session;
}
/** A read whose JSON filters go in the body, so no address or log keeps them. */
export async function query<T>(
  path: string,
  body: string,
  schema: z.ZodType<T>,
  portal: Portal = activePortal(),
): Promise<T> {
  const session = await get("/auth/session", sessionSchema, portal);
  return schema.parse(
    await read(path, portal, JSON.parse(body), session.csrf_token),
  );
}
export async function post<T>(
  path: string,
  body: unknown,
  schema: z.ZodType<T>,
  portal: Portal = activePortal(),
  canResume?: () => boolean,
): Promise<T> {
  const returnFocus =
    typeof document !== "undefined" &&
    document.activeElement instanceof HTMLElement
      ? document.activeElement
      : undefined;
  const invalid = invalidNumericFields(body);
  if (invalid.length) {
    const error = new APIError(
      "Correct the highlighted number fields before continuing.",
    );
    error.code = "invalid_request";
    error.status = 400;
    error.issues = invalid;
    throw error;
  }
  // Capture one portal for the whole operation, including its CSRF bootstrap.
  // Navigation during the read cancels the action; it never borrows a new portal.
  const route = actionRoute();
  const snapshot: unknown = JSON.parse(JSON.stringify(body));
  const shown = peopleShown(portal);
  for (const user of shown) user.started();
  const session = await senderSession(
    portal,
    // Signing out is always honoured, whoever is signed in by now.
    path === "/auth/logout" ? [] : shown,
  ).catch(async (error: unknown) => {
    if (error instanceof Object) unsent.add(error);
    // Not even sent, but the person wants this page gone (#920).
    if (path === "/auth/logout" && unreachable(error)) {
      withdraw(portal);
      pendingSessions.delete(portal);
      await endingLost(portal, path);
    }
    throw error;
  });
  if (activePortal() !== portal || actionRoute() !== route) {
    const moved = new APIError(
      "Your portal changed. Return to the action and review it again.",
    );
    unsent.add(moved);
    throw moved;
  }
  let result: T;
  try {
    result = schema.parse(
      await send(path, portal, snapshot, session.csrf_token),
    );
  } catch (error) {
    const enrollment = path === "/auth/mfa/enroll";
    const verificationEndpoint =
      path === "/auth/mfa/verify" ||
      path === "/auth/email/verify" ||
      (path === "/auth/email/request" &&
        typeof snapshot === "object" &&
        snapshot !== null &&
        "purpose" in snapshot &&
        snapshot.purpose === "reauth");
    if (
      !(error instanceof APIError) ||
      error.status !== 403 ||
      error.code !== "recent_auth_required" ||
      !session.user ||
      (session.mfa_required && !enrollment) ||
      verificationEndpoint
    )
      throw error;
    try {
      await verifyAction({
        portal,
        userId: session.user.id,
        email: session.user.email,
        authenticator: session.user.mfa_enabled && !enrollment,
        action: actionLabel(path, snapshot),
        returnFocus,
        route,
      });
    } catch {
      // The dialog also closes when someone else is found signed in.
      if (shown.length && lastPeople.get(portal) !== session.user.id)
        refuse(portal, shown);
      const cancelled = new APIError(
        "Verification was cancelled. Your action was not submitted; your changes are still here.",
      );
      cancelled.code = "verification_cancelled";
      throw cancelled;
    }
    const verified = await senderSession(portal, shown);
    if (
      activePortal() !== portal ||
      actionRoute() !== route ||
      verified.user?.id !== session.user.id ||
      (verified.mfa_required && !enrollment)
    )
      throw new APIError(
        "Your sign-in or page changed. Review the action again.",
      );
    if (canResume && !canResume())
      throw new APIError(
        "You’re verified. Select Reveal again to see this information.",
      );
    // Only an explicit pre-mutation freshness rejection permits one retry.
    // Network failures, uncertain responses and a second rejection never replay.
    result = schema.parse(
      await send(path, portal, snapshot, verified.csrf_token),
    );
  }

  // The Sessions tab says itself when a revoke ended this session (card #818).
  if (path === "/auth/logout") notifySignedOut(portal);
  return result;
}
export async function command(
  path: string,
  body: unknown = {},
  portal: Portal = activePortal(),
): Promise<void> {
  await post(path, body, z.null(), portal);
}
/** The fixed message for a problem code, when this client has one. */
export const problemMessage = (code: string, t?: Translator) => {
  const text = messages.get(code);
  return text === undefined
    ? undefined
    : t
      ? t(`identity:errors.${code}`, { defaultValue: text })
      : text;
};
/** Failed fetches throw TypeError; the request timeout throws TimeoutError. */
const connectionFailure = (error: unknown) =>
  error instanceof TypeError ||
  (error instanceof DOMException &&
    (error.name === "TimeoutError" || error.name === "AbortError"));
/** The server gave no answer, or only that it is failing: nothing is refused. */
export const unreachable = (error: unknown) =>
  connectionFailure(error) ||
  (error instanceof APIError && error.status >= 500);
/**
 * False only when the server can't be reached, and then the page hears it too;
 * shares a check under way.
 */
export const reachable = (portal: Portal = activePortal()) =>
  get("/auth/session", sessionSchema, portal).then(
    () => true,
    (error: unknown) => {
      if (!unreachable(error)) return true;
      window.dispatchEvent(new Event(askSessionEvent));
      return false;
    },
  );
const localErrorKeys = new Map([
  [
    "Sign-in context changed. Refresh this portal before continuing.",
    "local_sign_in_context_changed_refresh_this",
  ],
  [
    "Correct the highlighted number fields before continuing.",
    "local_correct_the_highlighted_number_fields_before",
  ],
  [
    "Your portal changed. Return to the action and review it again.",
    "local_your_portal_changed_return_to_the",
  ],
  [
    "Verification was cancelled. Your action was not submitted; your changes are still here.",
    "local_verification_was_cancelled_your_action_was",
  ],
  [switchedPerson, "local_signed_in_as_someone_else"],
  [
    "Your sign-in or page changed. Review the action again.",
    "local_your_sign_in_or_page_changed",
  ],
  [
    "You’re verified. Select Reveal again to see this information.",
    "local_identity_confirmed_select_reveal_again_to",
  ],
  [
    "Finish signing in to this workspace first.",
    "local_finish_signing_in_to_this_workspace",
  ],
  [
    "Verification cancelled. You can continue when you’re ready.",
    "local_verification_cancelled_you_can_continue_when",
  ],
  [
    "Your sign-in changed. Review this page again.",
    "local_your_sign_in_changed_review_this",
  ],
]);
/** A field can keep the same error while the user switches languages. */
export function apiProblemText(error: APIError): LocalizedText {
  if (error.presentation) return error.presentation;
  if (error.code) {
    const fallback = problemMessage(error.code);
    return fallback ||
      error.code === "verification_cancelled" ||
      error.code === "invalid_request"
      ? localizedText(`identity:errors.${error.code}`, {
          defaultValue: fallback ?? error.message,
        })
      : unknownErrorText(error.requestID);
  }
  const localKey = localErrorKeys.get(error.message);
  if (localKey)
    return localizedText(`identity:errors.${localKey}`, {
      defaultValue: error.message,
    });
  return error.message === unknownErrorMessage(error.requestID)
    ? unknownErrorText(error.requestID)
    : error.message;
}

export function errorMessage(
  error: unknown,
  t?: Translator,
  locale: Locale = "en",
): string {
  if (error instanceof APIError) {
    if (!t) return error.message;
    if (error.presentation)
      return resolveLocalizedText(error.presentation, t, locale);
    if (error.retryAt !== undefined)
      return t("identity:errors.retryAfter", {
        defaultValue: "Too many attempts. Try again after {{time}}.",
        time: retryLabel(error.retryAt, locale),
      });
    return resolveLocalizedText(apiProblemText(error), t, locale);
  }
  const disconnected = connectionFailure(error);
  const fallback = disconnected
    ? connectionMessage
    : "The service is unavailable. Please try again.";
  return t
    ? t(
        disconnected
          ? "identity:errors.connection"
          : "identity:errors.unavailable",
        { defaultValue: fallback },
      )
    : fallback;
}

// Protected reads ask only when the user chooses to continue; background polling
// must never summon a verification dialog or replay a mutation.
export const actionVerifiedEvent = "playora:action-verified";
export async function verifyCurrentAction(portal: Portal = activePortal()) {
  const returnFocus =
    document.activeElement instanceof HTMLElement
      ? document.activeElement
      : undefined;
  const route = actionRoute();
  const session = await get("/auth/session", sessionSchema, portal);
  if (
    !session.user ||
    session.mfa_required ||
    activePortal() !== portal ||
    actionRoute() !== route
  )
    throw new APIError("Finish signing in to this workspace first.");
  try {
    await verifyAction({
      portal,
      route,
      userId: session.user.id,
      email: session.user.email,
      authenticator: session.user.mfa_enabled,
      action: "Continue viewing protected information",
      returnFocus,
    });
  } catch {
    throw new APIError(
      "Verification cancelled. You can continue when you’re ready.",
    );
  }
  const verified = await get("/auth/session", sessionSchema, portal);
  if (
    verified.user?.id !== session.user.id ||
    verified.mfa_required ||
    activePortal() !== portal ||
    actionRoute() !== route
  )
    throw new APIError("Your sign-in changed. Review this page again.");
  window.dispatchEvent(
    new CustomEvent(actionVerifiedEvent, { detail: { portal } }),
  );
}
