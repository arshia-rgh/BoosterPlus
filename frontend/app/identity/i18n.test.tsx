import { expect, it } from "vitest";
import {
  APIError,
  errorMessage,
  problemMessage,
  unknownErrorMessage,
} from "./api";
import { createTranslator } from "../i18n/runtime";

const french = createTranslator(
  "fr",
  {
    fr: {
      identity: {
        errors: {
          sign_in_required: "Connectez-vous pour continuer.",
          tryAgain: "Réessayez.",
          tryAgainReference:
            "Réessayez. Référence pour le support : {{reference}}.",
          unavailable: "Service indisponible.",
        },
      },
    },
  },
  "common",
);

it("localizes stable API codes in the presentation namespace without changing their metadata", () => {
  const error = new APIError("Sign in to continue.");
  error.code = "sign_in_required";
  error.status = 401;
  expect(errorMessage(error, french)).toBe("Connectez-vous pour continuer.");
  expect(problemMessage("sign_in_required", french)).toBe(
    "Connectez-vous pour continuer.",
  );
  expect(error.code).toBe("sign_in_required");
  expect(error.status).toBe(401);
});

it("gives unknown codes translated support guidance without exposing translation keys", () => {
  expect(unknownErrorMessage(undefined, french)).toBe("Réessayez.");
  expect(unknownErrorMessage("req-123456", french)).toBe(
    "Réessayez. Référence pour le support : req-123456.",
  );
  const error = new APIError("Untrusted provider detail");
  error.code = "future_code";
  error.requestID = "req-123456";
  expect(errorMessage(error, french)).toBe(
    "Réessayez. Référence pour le support : req-123456.",
  );
  expect(errorMessage(new Error("Private reason"), french)).toBe(
    "Service indisponible.",
  );
});

it("formats retry deadlines in the caller locale while retaining UTC", () => {
  const error = new APIError("Too many attempts.");
  error.retryAt = Date.parse("2026-11-13T10:00:00Z");
  const t = createTranslator("fr", {
    fr: { identity: { errors: { retryAfter: "Réessayez après {{time}}." } } },
  });
  expect(errorMessage(error, t, "fr")).toMatch(/13 nov\. 2026.*10:00:00 UTC/);
  expect(error.retryAt).toBe(Date.parse("2026-11-13T10:00:00Z"));
});

it("localizes malformed HTTP failure guidance without changing the empty API code", () => {
  const error = new APIError(unknownErrorMessage(null));
  error.status = 502;
  expect(errorMessage(error, french)).toBe("Réessayez.");
  expect(error.code).toBe("");
  expect(error.status).toBe(502);
});

it("preserves explicitly authored public API errors even with an HTTP status", () => {
  const error = new APIError("Save is unavailable. Please retry.");
  error.status = 503;
  expect(errorMessage(error, french)).toBe(
    "Save is unavailable. Please retry.",
  );
});
