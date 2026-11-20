import { useI18n } from "../i18n/provider";
import { Anchor } from "../portal-router";
import {
  isRouteErrorResponse,
  useLocation,
  useParams,
  useRevalidator,
  useRouteError,
} from "../portal-router";
import { policySectionSchema } from "./model";
import "./public-info.css";
export function PolicyError() {
  const { t } = useI18n("site");
  const error = useRouteError(),
    location = useLocation(),
    params = useParams(),
    retry = useRevalidator();
  const parsed = policySectionSchema.shape.kind.safeParse(params.kind);
  const current = parsed.success ? `/policies/${parsed.data}` : "/terms";
  const version = new URLSearchParams(location.search).get("version");
  const missing = isRouteErrorResponse(error) && error.status === 404;
  return (
    <main id="main" className="page public-info" data-register="ledger">
      <title>
        {t("policyError.policyUnavailablePLAYORA", {
          defaultValue: "Policy unavailable | PLAYORA",
        })}
      </title>
      <meta name="robots" content="noindex,nofollow" />
      <p className="reading-label">
        {t("policyError.termsAndPolicies", {
          defaultValue: "Terms and policies",
        })}
      </p>
      <h1>
        {t("policyError.thisPolicyIsUnavailable", {
          defaultValue: "This policy is unavailable.",
        })}
      </h1>
      <p role="status">
        {missing
          ? t("policyError.thisSectionIsNotPublishedInTheRequested", {
              defaultValue:
                "This section is not published in the requested version, or the policy address is unknown.",
            })
          : t("policyError.weCouldNotLoadTheRequestedPolicyPlease", {
              defaultValue:
                "We could not load the requested policy. Please try again; no substitute policy is shown.",
            })}
      </p>
      {version && (
        <p>
          {t("policyError.requestedVersion", {
            defaultValue: "Requested version: {{version}}",
            version: version.slice(0, 64),
          })}
        </p>
      )}
      <div className="info-actions">
        <button
          className="btn"
          data-variant="primary"
          type="button"
          disabled={retry.state !== "idle"}
          onClick={() => {
            void retry.revalidate();
          }}
        >
          {t("policyError.retryThisPolicy", {
            defaultValue: "Retry this policy",
          })}
        </button>
        <Anchor href={current}>
          {t("policyError.currentPolicy", { defaultValue: "Current policy" })}
        </Anchor>
        <Anchor href="/terms">
          {t("policyError.allTermsPolicies", {
            defaultValue: "All terms & policies",
          })}
        </Anchor>
        <Anchor href="/contact">
          {t("policyError.contactSupport", { defaultValue: "Contact support" })}
        </Anchor>
      </div>
    </main>
  );
}
