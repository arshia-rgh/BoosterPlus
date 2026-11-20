import { expect, it } from "vitest";
import { createTranslator, loadResources } from "../i18n/runtime";
import type { Locale } from "../i18n/locale";
import { mediaError, mediaMessage } from "./messages";
import { uploadError } from "./upload-error";
import { formatProgressMB, rejectMessage } from "./video-model";

it.each<Locale>(["en", "ar", "fr", "id", "ja", "zh-Hans", "ru"])(
  "localizes owned media messages while preserving error status and authored data in %s",
  async (locale) => {
    const t = createTranslator(
      locale,
      await loadResources(locale, ["media"]),
      "media",
    );
    const original = uploadError(413),
      translated = mediaError(original, t);
    expect(translated).toHaveProperty("status", 413);
    expect(original.message).toBe(
      "This image is too large. Choose a JPEG, PNG or WebP up to 4 MB.",
    );
    const reason = rejectMessage("duration", t),
      progress = formatProgressMB(5 * 1024 * 1024, 12 * 1024 * 1024, t, locale);
    expect([reason, progress].join(" ")).not.toMatch(/media:|\{\{/);
    if (locale !== "en") {
      expect(translated).not.toHaveProperty("message", original.message);
      expect(reason).not.toBe("Too long.");
      expect(progress).not.toBe("5 of 12 MB");
    }
    expect(mediaMessage("Authored caption שלום", t)).toBe(
      "Authored caption שלום",
    );
  },
);
