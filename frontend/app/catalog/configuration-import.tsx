import { useI18n } from "../i18n/provider";
import { createFormatters } from "../i18n/format";
import { useRef, useState } from "react";
import { configurationSchema, type Configuration } from "./model";
import { z } from "../validation";
import { Disclosure } from "../ui/primitives/disclosure";
import type { Translator } from "../i18n/runtime";

const maximumBytes = 256 * 1024;

function knownKeys(input: unknown, output: unknown): boolean {
  if (Array.isArray(input))
    return (
      Array.isArray(output) &&
      input.every((value, i) => knownKeys(value, output.at(i)))
    );
  if (input && typeof input === "object")
    return (
      !!output &&
      typeof output === "object" &&
      Object.entries(input).every(
        ([key, value]) =>
          Object.hasOwn(output, key) &&
          knownKeys(value, Reflect.get(output, key)),
      )
    );
  return true;
}

const importSchema = z.object({
  game_slug: z.string().min(1),
  base_revision: z.number().int().positive(),
  configuration: configurationSchema,
});
type PreparedImport = z.infer<typeof importSchema>;

export function readConfigurationImport(
  text: string,
  t?: Translator,
): PreparedImport {
  if (new TextEncoder().encode(text).length > maximumBytes)
    throw new Error(
      t
        ? t("configurationImport.tooLarge", {
            defaultValue: "Use a configuration smaller than 256 KB.",
          })
        : "Use a configuration smaller than 256 KB.",
    );
  let input: unknown;
  try {
    input = JSON.parse(text);
  } catch {
    throw new Error(
      t
        ? t("configurationImport.invalidJSON", {
            defaultValue:
              "This is not valid JSON. Paste the complete configuration and try again.",
          })
        : "This is not valid JSON. Paste the complete configuration and try again.",
    );
  }
  const result = importSchema.safeParse(input);
  if (!result.success || !knownKeys(input, result.data))
    throw new Error(
      t
        ? t("configurationImport.invalidConfiguration", {
            defaultValue:
              "Use a prepared configuration with game_slug, base_revision and configuration. Missing, unsupported or invalid fields cannot be imported.",
          })
        : "Use a prepared configuration with game_slug, base_revision and configuration. Missing, unsupported or invalid fields cannot be imported.",
    );
  return {
    ...result.data,
    configuration: { ...result.data.configuration, reviewed: false },
  };
}

/** Local authoring only: saving, revision checks, review and publication remain unchanged. */
export default function ConfigurationImport({
  current,
  dirty,
  slug,
  revision,
  change,
}: {
  current: Configuration;
  dirty: boolean;
  slug: string;
  revision: number;
  change: (configuration: Configuration) => void;
}) {
  const { t, locale } = useI18n("catalogAdmin");
  const { formatNumber } = createFormatters(locale);
  const list = new Intl.ListFormat(locale, { type: "unit" });
  const [text, setText] = useState("");
  const [candidate, setCandidate] = useState<PreparedImport | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const source = useRef<HTMLTextAreaElement>(null);
  const result = useRef<HTMLDivElement>(null);
  return (
    <Disclosure
      className="catalog-disclosure"
      summary={t("configurationImport.importOrExportAPreparedConfiguration", {
        defaultValue: "Import or export a prepared configuration",
      })}
    >
      <div className="catalog-disclosure-body">
        <p>
          {t(
            "configurationImport.importReplacesThisDraftSConfigurationItDoes",
            {
              defaultValue:
                "Import replaces this draft's configuration. It does not publish changes or modify existing orders. Save any current edits first.",
            },
          )}
        </p>
        <p>
          {t("configurationImport.prepareRevision", {
            defaultValue:
              "Prepare the import from /{{slug}}, draft revision {{revision}}. Its game_slug and base_revision must match; review and merge newer edits before importing an older configuration.",
            slug,
            revision: formatNumber(revision),
          })}
        </p>
        <div className="catalog-import-controls">
          <button
            type="button"
            className="button secondary"
            disabled={dirty}
            onClick={() => {
              const url = URL.createObjectURL(
                new Blob(
                  [
                    JSON.stringify(
                      {
                        game_slug: slug,
                        base_revision: revision,
                        configuration: current,
                      },
                      null,
                      2,
                    ) + "\n",
                  ],
                  { type: "application/json" },
                ),
              );
              const link = document.createElement("a");
              link.href = url;
              link.download = `playora-${slug}-revision-${String(revision)}.json`;
              document.body.append(link);
              link.click();
              link.remove();
              window.setTimeout(() => {
                URL.revokeObjectURL(url);
              }, 1000);
            }}
          >
            {t("configurationImport.exportSavedConfiguration", {
              defaultValue: "Export saved configuration",
            })}
          </button>
          <label htmlFor="catalog-import">
            {t("configurationImport.catalogConfigurationJSONUpTo256KB", {
              defaultValue: "Catalog configuration (JSON, up to 256 KB)",
            })}
          </label>
          <textarea
            id="catalog-import"
            ref={source}
            value={text}
            rows={6}
            maxLength={maximumBytes}
            aria-invalid={!!error || undefined}
            aria-describedby="catalog-import-result"
            onChange={(event) => {
              setText(event.target.value);
              setCandidate(null);
              setError("");
              setMessage("");
            }}
          />
          <button
            type="button"
            className="button secondary"
            disabled={dirty || !text.trim()}
            onClick={() => {
              setCandidate(null);
              setMessage("");
              try {
                const next = readConfigurationImport(text, t);
                if (
                  next.game_slug !== slug ||
                  next.configuration.name !== current.name
                )
                  throw new Error(
                    t("configurationImport.gameMismatch", {
                      defaultValue:
                        "The game name does not match this draft. Import into the matching game.",
                    }),
                  );
                if (next.base_revision !== revision)
                  throw new Error(
                    t("configurationImport.outdatedRevision", {
                      defaultValue:
                        "The source draft revision is outdated. Compare with the latest saved draft and merge newer edits before preparing this import again.",
                    }),
                  );
                setCandidate(next);
                setError("");
                requestAnimationFrame(() => result.current?.focus());
              } catch (cause) {
                setError(
                  cause instanceof Error && cause.name !== "RangeError"
                    ? cause.message
                    : t(
                        "configurationImport.thisConfigurationIsTooComplexUseA",
                        {
                          defaultValue:
                            "This configuration is too complex. Use a compatible catalog export.",
                        },
                      ),
                );
                source.current?.focus();
              }
            }}
          >
            {t("configurationImport.reviewImport", {
              defaultValue: "Review import",
            })}
          </button>
          <div id="catalog-import-result" ref={result} tabIndex={-1}>
            {dirty && !message && (
              <p>
                {t(
                  "configurationImport.saveYourCurrentEditsBeforePreparingAnother",
                  {
                    defaultValue:
                      "Save your current edits before preparing another import.",
                  },
                )}
              </p>
            )}
            {error && <p role="alert">{error}</p>}
            {candidate && (
              <>
                <h4>
                  {t("configurationImport.replaceNamedDraft", {
                    defaultValue:
                      "Replace the draft configuration for {{name}}",
                    name: `\u2068${candidate.configuration.name}\u2069`,
                  })}
                </h4>
                <p>
                  {t("configurationImport.preparedSummary", {
                    defaultValue:
                      "Prepared from draft revision {{revision}}. Reference catalogs: {{references}}; services: {{services}}; packages: {{packages}}; FAQs: {{faqs}}.",
                    revision: formatNumber(candidate.base_revision),
                    references: formatNumber(
                      candidate.configuration.references.length,
                    ),
                    services: formatNumber(
                      candidate.configuration.services.length,
                    ),
                    packages: formatNumber(
                      candidate.configuration.packages.length,
                    ),
                    faqs: formatNumber(candidate.configuration.faqs.length),
                  })}
                </p>
                <p>
                  {t("configurationImport.namedServices", {
                    defaultValue: "Services: {{names}}.",
                    names:
                      list.format(
                        candidate.configuration.services.map(
                          (service) => `\u2068${service.name}\u2069`,
                        ),
                      ) ||
                      t("configurationImport.none", { defaultValue: "None" }),
                  })}
                </p>
                <p>
                  {t("configurationImport.namedPackages", {
                    defaultValue: "Packages: {{names}}.",
                    names:
                      list.format(
                        candidate.configuration.packages.map(
                          (pack) => `\u2068${pack.name}\u2069`,
                        ),
                      ) ||
                      t("configurationImport.none", { defaultValue: "None" }),
                  })}
                </p>
                <p>
                  {t("configurationImport.allGameTextArtworkFormsPriceRules", {
                    defaultValue:
                      "All game text, artwork, forms, price rules, seller intake and featured offers will use the imported values. Review each section before saving and publishing.",
                  })}
                </p>
                <p>
                  {t(
                    "configurationImport.beforeSavingUseDiscardUnsavedEditsIn",
                    {
                      defaultValue:
                        "Before saving, use Discard unsaved edits in Review & publish to restore the saved draft.",
                    },
                  )}
                </p>
                <div className="catalog-import-actions">
                  <button
                    type="button"
                    className="button"
                    disabled={
                      dirty ||
                      candidate.base_revision !== revision ||
                      candidate.game_slug !== slug
                    }
                    onClick={() => {
                      change(candidate.configuration);
                      setCandidate(null);
                      setText("");
                      setMessage(
                        t(
                          "configurationImport.configurationLoadedIntoTheUnsavedDraftReview",
                          {
                            defaultValue:
                              "Configuration loaded into the unsaved draft. Review its sections, save, then preview before publishing.",
                          },
                        ),
                      );
                      requestAnimationFrame(() => result.current?.focus());
                    }}
                  >
                    {t("configurationImport.useInUnsavedDraft", {
                      defaultValue: "Use in unsaved draft",
                    })}
                  </button>
                  <button
                    type="button"
                    className="button secondary"
                    onClick={() => {
                      setCandidate(null);
                      source.current?.focus();
                    }}
                  >
                    {t("configurationImport.cancelImport", {
                      defaultValue: "Cancel import",
                    })}
                  </button>
                </div>
              </>
            )}
            {message && <p role="status">{message}</p>}
          </div>
        </div>
      </div>
    </Disclosure>
  );
}
