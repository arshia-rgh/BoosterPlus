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
      <title>Policy unavailable — PLAYORA</title>
      <meta name="robots" content="noindex,nofollow" />
      <p className="reading-label">Terms and policies</p>
      <h1>This policy isn’t available</h1>
      <p role="status">
        {missing
          ? "This section isn’t in the version you asked for, or the link is wrong."
          : "We couldn’t load this policy. Try again. We don’t show a different policy in its place."}
      </p>
      {version && <p>Requested version: {version.slice(0, 64)}</p>}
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
          Try again
        </button>
        <Anchor href={current}>Current policy</Anchor>
        <Anchor href="/terms">All terms & policies</Anchor>
        <Anchor href="/contact">Contact support</Anchor>
      </div>
    </main>
  );
}
