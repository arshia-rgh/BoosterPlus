import { DiscountedPrice, type PriceView } from "../ui/price";
import { Loading } from "../ui/loading";
import { useContext, useEffect, useRef, useState } from "react";
import { clearConfigurationDraft } from "../catalog/configuration-draft";
import { sessionEventMatches } from "../identity/portal";
import {
  Link,
  useLocation,
  useNavigate,
  useSearchParams,
} from "../portal-router";
import {
  APIError,
  get,
  post,
  sessionSchema,
  type Session,
} from "../identity/api";
import { Check, ErrorNotice, Action } from "../catalog/controls";
import type { Answers, Estimate, Variant, Issue } from "../catalog/model";
import { detailSchema } from "./model";
import {
  recoverySchema,
  requestReference,
  RequestSubmission,
} from "./request-recovery";

export default function SubmitOrder({
  slug,
  service,
  releaseID,
  pack,
  variant,
  answers,
  coupon,
  estimate,
  setBusy,
  onSignIn,
  intakeKey,
  onIssues,
  variantPrice,
  onRefreshPackage,
}: {
  slug: string;
  service: string;
  releaseID: string;
  pack: string;
  variant?: Variant | undefined;
  answers: Answers;
  coupon: string;
  estimate: Estimate | null;
  setBusy: (busy: boolean) => void;
  onSignIn?: () => void;
  intakeKey?: string;
  onIssues?: (issues: Issue[]) => void;
  variantPrice?: PriceView | undefined;
  onRefreshPackage?: (() => Promise<void>) | undefined;
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const lock = useRef(false);
  const reviewHeading = useRef<HTMLHeadingElement>(null);
  const focusedReview = useRef(false);
  useEffect(() => {
    if (!variant || focusedReview.current) return;
    focusedReview.current = true;
    reviewHeading.current?.focus({ preventScroll: true });
    if (typeof reviewHeading.current?.scrollIntoView === "function")
      reviewHeading.current.scrollIntoView({
        block: "center",
        behavior: "instant",
      });
  }, [variant]);
  const submitting = useContext(RequestSubmission);
  const [session, setSession] = useState<Session | null>(null),
    [error, setError] = useState<unknown>(null),
    [acceptedReview, setAcceptedReview] = useState(""),
    [conflict, setConflict] = useState(false),
    [pending, setPending] = useState(false),
    [requestKey] = useState(
      () => requestReference(params) || crypto.randomUUID(),
    );
  useEffect(() => {
    let active = true,
      sequence = 0;
    const refresh = () => {
      const request = ++sequence;
      void get("/auth/session", sessionSchema, "customer")
        .then((value) => {
          if (active && request === sequence) {
            setSession(value);
            setAcceptedReview("");
            setError(null);
          }
        })
        .catch((cause: unknown) => {
          if (active && request === sequence) {
            setSession(null);
            setAcceptedReview("");
            setError(cause);
          }
        });
    };
    refresh();
    const changed = (event: Event) => {
      if (sessionEventMatches(event, "customer")) refresh();
    };
    window.addEventListener("focus", refresh);
    window.addEventListener("boosterplus:session-changed", changed);
    return () => {
      active = false;
      window.removeEventListener("focus", refresh);
      window.removeEventListener("boosterplus:session-changed", changed);
    };
  }, []);
  // The server prices packages and their discount; a coupon check returns the
  // better of the code and the discount. The browser never computes either.
  const amount = variant
    ? (estimate?.amount_minor ??
      variantPrice?.amount_minor ??
      variant.amount_minor)
    : "";
  const discountToken = variant
    ? estimate
      ? (estimate.sale?.token ?? "")
      : (variantPrice?.discount?.token ?? "")
    : "";
  const shownPrice: PriceView | undefined = variant
    ? estimate
      ? {
          currency: estimate.currency,
          amount_minor: amount,
          original_minor: estimate.sale ? estimate.original_minor : undefined,
          discount: estimate.sale,
        }
      : (variantPrice ?? {
          currency: variant.currency,
          amount_minor: variant.amount_minor,
        })
    : undefined;
  const reviewKey = JSON.stringify([
    session?.user?.id,
    session?.terms_version,
    releaseID,
    pack,
    variant?.key,
    shownPrice?.currency,
    amount,
    discountToken,
    coupon,
    estimate?.discount?.version,
  ]);
  if (acceptedReview && acceptedReview !== reviewKey) setAcceptedReview("");
  const accepted = !conflict && acceptedReview === reviewKey;
  async function refreshPackage() {
    if (lock.current || !onRefreshPackage) return;
    lock.current = true;
    setBusy(true);
    setPending(true);
    try {
      await onRefreshPackage();
    } catch (cause) {
      setError(cause);
    } finally {
      lock.current = false;
      setBusy(false);
      setPending(false);
    }
  }
  async function create() {
    if (lock.current || !accepted || !session?.user || session.mfa_required)
      return;
    lock.current = true;
    submitting(true);
    const reference = requestReference(params) || intakeKey || requestKey;
    const next = new URLSearchParams(params);
    next.set("request", reference);
    setPending(true);
    setBusy(true);
    setError(null);
    try {
      // Commit the recovery reference first. post() cancels if the route changes
      // while it reads the session, so this navigation must not overlap it.
      await navigate("?" + next.toString(), {
        replace: true,
        preventScrollReset: true,
      });
      const recovered = await get(
        `/me/order-requests/${reference}`,
        recoverySchema,
        "customer",
      );
      if (recovered.order_id) {
        clearConfigurationDraft();
        await navigate(`/orders/${recovered.order_id}`);
        return;
      }
      const result = await post(
        "/orders",
        {
          request_key: reference,
          release_id: releaseID,
          slug,
          service,
          package: pack,
          variant: variant?.key ?? "",
          kind: variant ? "package" : "custom",
          answers,
          coupon_code: coupon,
          accept_terms: accepted,
          terms_version: session.terms_version,
          expected_amount: amount,
          expected_coupon_version: variant
            ? (estimate?.discount?.version ?? 0)
            : 0,
          expected_discount: discountToken,
        },
        detailSchema,
      );
      clearConfigurationDraft();
      await navigate(`/orders/${result.order.id}`);
    } catch (cause) {
      setError(cause);
      if (
        variant &&
        onRefreshPackage &&
        cause instanceof APIError &&
        cause.status === 409
      ) {
        setConflict(true);
        setAcceptedReview("");
      }
      if (
        cause instanceof APIError &&
        cause.status === 422 &&
        cause.issues.length
      )
        onIssues?.(cause.issues);
    } finally {
      lock.current = false;
      submitting(false);
      setPending(false);
      setBusy(false);
    }
  }
  return (
    <section aria-label="Submit order" className="catalog-section">
      <h2 ref={reviewHeading} tabIndex={-1}>
        {variant ? "Review fixed package" : "Request an administrator’s quote"}
      </h2>
      {variant && shownPrice && (
        <>
          <DiscountedPrice
            price={shownPrice}
            size="summary"
            prefix={<span className="quiet">Package price </span>}
          />
          <p>
            Availability and coupon eligibility are checked when you submit.
          </p>
        </>
      )}
      {!variant && (
        <p>
          Your request is unpaid. Review and accept the administrator’s final
          quote before payment.
        </p>
      )}
      <p>
        Payment follows a saved agreement. Submitting an order does not transfer
        funds.
      </p>
      <ErrorNotice error={error} />
      {!session ? (
        error ? (
          <p role="status">
            Sign-in could not be checked. Return to this tab to retry.
          </p>
        ) : (
          <Loading compact label="Checking sign-in…" />
        )
      ) : !session.user || session.mfa_required ? (
        <p>
          <Link
            to={
              "/login?returnTo=" +
              encodeURIComponent(
                location.pathname +
                  "?" +
                  new URLSearchParams({
                    ...(variant
                      ? { variant: variant.key }
                      : { step: "review" }),
                    ...(coupon ? { coupon } : {}),
                    ...(requestReference(params)
                      ? { request: requestReference(params) }
                      : {}),
                  }).toString(),
              )
            }
            onClick={onSignIn}
          >
            Sign in and complete verification
          </Link>{" "}
          to continue. Your non-sensitive choices can be restored in this tab
          for 15 minutes. Private details and acceptance are never saved.
        </p>
      ) : (
        <>
          <p>
            <Link
              to={session.terms_url}
              target="_blank"
              rel="noopener noreferrer"
            >
              Read order terms
            </Link>{" "}
            · version {session.terms_version}
          </p>
          {conflict && (
            <Action disabled={pending} onClick={() => void refreshPackage()}>
              {pending
                ? "Refreshing package…"
                : "Refresh package price and availability"}
            </Action>
          )}
          <Check
            disabled={conflict || pending}
            name="accept_terms"
            label={
              variant
                ? "I accept the terms and fixed package price"
                : "I accept the terms and request a final quote"
            }
            value={accepted}
            change={(checked) => {
              setAcceptedReview(checked ? reviewKey : "");
            }}
          />
          <Action disabled={!accepted || pending} onClick={() => void create()}>
            {pending && !conflict
              ? "Submitting…"
              : variant
                ? "Create package order"
                : "Submit quote request"}
          </Action>
        </>
      )}
    </section>
  );
}
