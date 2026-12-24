import { publicAPIHeaders } from "../portal/routing.server";
import {
  contentSchema,
  defaultHome,
  homeSchema,
  legalSchema,
  type PolicySection,
} from "./model";
import { readablePolicyText } from "./policy-layout.server";
export async function loadContent(request: Request | undefined, kind: string) {
  try {
    const response = await fetch(
      new URL(
        "/api/v1/site/" + kind,
        process.env.API_ORIGIN ?? "http://127.0.0.1:8080",
      ),
      {
        cache: "no-store",
        headers: publicAPIHeaders(request),
        redirect: "error",
        signal: AbortSignal.timeout(8000),
      },
    );
    if (response.status === 404) return unavailable(404);
    if (!response.ok) return unavailable(503);
    return contentSchema.parse(await response.json());
  } catch (error) {
    if (error instanceof Response) throw error;
    return unavailable(503);
  }
}
export async function loadHome(request: Request | undefined) {
  try {
    const content = await loadContent(request, "home");
    return content.release_id ? homeSchema.parse(content.data) : defaultHome;
  } catch {
    return defaultHome;
  }
}
const previewText =
  "This environment is for testing PLAYORA accounts. Do not provide real game credentials or payment information. Public launch requires operator-approved account terms and privacy information.";
export async function loadTerms(
  request: Request | undefined,
  versionLabel = "",
) {
  if (versionLabel && !/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,63}$/.test(versionLabel))
    return unavailable(404);
  if (versionLabel && versionLabel === process.env.TERMS_VERSION)
    return bootstrapTerms();
  const content = await loadContent(
    request,
    versionLabel
      ? "legal/versions/" + encodeURIComponent(versionLabel)
      : "legal",
  );
  if (content.release_id) {
    const text = content.data.text;
    if (typeof text !== "string" || !text.trim()) return unavailable(503);
    const parsed = legalSchema.safeParse(content.data);
    if (!parsed.success) return unavailable(503);
    const sections = parsed.data.sections ?? [];
    return {
      text: readablePolicyText(text),
      sections,
      preview: false,
      version: content.label,
      // The published release's own timestamp, shown as "Updated" (04 §11).
      date: content.updated_at,
    };
  }
  return bootstrapTerms();
}
function bootstrapTerms() {
  const text = process.env.ACCOUNT_TERMS_TEXT?.trim(),
    version = process.env.TERMS_VERSION ?? "development-preview-v1";
  const local = ["development", "test"].includes(
    process.env.APP_ENV ?? "development",
  );
  if (!local && (!text || version.startsWith("development-")))
    return unavailable(503);
  return {
    text: readablePolicyText(text || previewText),
    sections: [] as PolicySection[],
    preview: !text,
    version,
    date: "",
  };
}

function unavailable(status: number): never {
  // eslint-disable-next-line @typescript-eslint/only-throw-error -- React Router consumes loader Responses as HTTP errors.
  throw new Response("Published content unavailable", {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}
