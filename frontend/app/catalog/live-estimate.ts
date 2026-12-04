import { resolveLocalizedText, type LocalizedText } from "../i18n/message";
import { useEffect, useState } from "react";
import { APIError, errorMessage, post } from "../identity/api";
import { useI18n } from "../i18n/provider";
import { estimateSchema, type Answers, type Estimate } from "./model";

type Result = {
  key: string;
  state: "checking" | "ready" | "invalid" | "error" | "expired";
  estimate?: Estimate;
  error?: unknown;
  couponError?: LocalizedText;
};

/** Rest after the last change before one estimate request (R-045). */
export const estimateDebounceMs = 400;

/**
 * Read-only, debounced price feedback. Submission still validates afresh.
 * While the debounce runs, the last API figure stays (`previous`); once the
 * request starts the state is "checking" ("Updating…"), then the new figure
 * (H-BT03-2: old value, "Updating…", new value; money never animates).
 */
export function useLiveEstimate({
  enabled,
  complete,
  slug,
  releaseID,
  service,
  answers,
  coupon,
}: {
  enabled: boolean;
  complete: boolean;
  slug: string;
  releaseID: string;
  service: string;
  answers: Answers;
  coupon: string;
}) {
  const { t, locale } = useI18n("catalog");
  const key = JSON.stringify({
    slug,
    releaseID,
    service,
    answers,
    coupon: coupon.trim(),
  });
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<Result | null>(null);
  const [last, setLast] = useState<Estimate>();
  const identity = JSON.stringify([key, enabled, complete, attempt]);
  const [previousIdentity, setPreviousIdentity] = useState(identity);
  // A -> B -> A must not revive a result whose expiry timer was cancelled.
  if (previousIdentity !== identity) {
    setPreviousIdentity(identity);
    setResult(null);
  }
  useEffect(() => {
    if (!enabled || !complete) return;
    let current = true;
    let expiry: ReturnType<typeof setTimeout> | undefined;
    const timer = setTimeout(() => {
      setResult({ key, state: "checking" });
      const request = JSON.parse(key) as {
        slug: string;
        releaseID: string;
        service: string;
        answers: Answers;
        coupon: string;
      };
      const endpoint = request.coupon ? "discount" : "estimate";
      void post(
        `/catalog/games/${encodeURIComponent(request.slug)}/${endpoint}`,
        {
          release_id: request.releaseID,
          service: request.service,
          answers: request.answers,
          ...(request.coupon
            ? {
                code: request.coupon,
                stage: "estimate",
                package: "",
                variant: "",
              }
            : {}),
        },
        estimateSchema,
      )
        .then((estimate) => {
          if (!current) return;
          if (estimate.outcome === "invalid" || estimate.issues.length) {
            setResult({ key, state: "invalid" });
            return;
          }
          const remaining =
            new Date(estimate.expires_at).getTime() - Date.now();
          if (!Number.isFinite(remaining) || remaining <= 0) {
            setResult({ key, state: "expired" });
            return;
          }
          setResult({ key, state: "ready", estimate });
          setLast(estimate);
          expiry = setTimeout(
            () => {
              if (current) setResult({ key, state: "expired" });
            },
            Math.min(remaining, 2_147_483_647),
          );
        })
        .catch((error: unknown) => {
          if (!current) return;
          const couponIssue =
            error instanceof APIError &&
            error.issues.find((issue) => issue.path === "coupon");
          if (couponIssue) {
            setResult({
              key,
              state: "invalid",
              couponError: couponIssue.message,
            });
            return;
          }
          setResult({
            key,
            state: "error",
            error,
          });
        });
    }, estimateDebounceMs);
    return () => {
      current = false;
      clearTimeout(timer);
      clearTimeout(expiry);
    };
  }, [key, enabled, complete, attempt]);
  const current = enabled && complete && result?.key === key ? result : null;
  return {
    state: !complete ? "incomplete" : (current?.state ?? "checking"),
    estimate: current?.state === "ready" ? current.estimate : undefined,
    /** The last figure, only while the debounce runs (no request yet). */
    previous: enabled && complete && !current ? last : undefined,
    message:
      current?.state === "error"
        ? current.error instanceof APIError
          ? errorMessage(current.error, t, locale)
          : t("liveEstimate.updateFailed", {
              defaultValue:
                "We couldn’t update the estimate. Your selections are still here.",
            })
        : undefined,
    couponIdentity: current?.couponError,
    couponError: current?.couponError
      ? resolveLocalizedText(current.couponError, t, locale)
      : undefined,
    retry: () => {
      setAttempt((value) => value + 1);
    },
  };
}
