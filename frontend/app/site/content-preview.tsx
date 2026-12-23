import { useI18n } from "../i18n/provider";
import type { Content } from "./model";
import { contentLabel } from "./content-labels";
function Value({ value }: { value: unknown }) {
  const { t, formatNumber } = useI18n("site");
  if (value === null || value === undefined || value === "")
    return <p>{t("contentPreview.notSet", { defaultValue: "Not set" })}</p>;
  if (typeof value === "boolean")
    return (
      <p>
        {value
          ? t("contentPreview.enabled", { defaultValue: "Enabled" })
          : t("contentPreview.disabled", { defaultValue: "Disabled" })}
      </p>
    );
  if (typeof value === "string" || typeof value === "number")
    return (
      <p className="preserve-lines wrap-anywhere" dir="auto">
        {typeof value === "number" ? formatNumber(value) : value}
      </p>
    );
  if (Array.isArray(value))
    return value.length ? (
      <ol>
        {value.map((item: unknown, i) => (
          <li key={i}>
            <Value value={item} />
          </li>
        ))}
      </ol>
    ) : (
      <p>
        {t("contentPreview.noneConfigured", {
          defaultValue: "None configured",
        })}
      </p>
    );
  if (typeof value === "object")
    return (
      <dl>
        {Object.entries(value as Record<string, unknown>).map(([key, item]) => (
          <div key={key}>
            <dt>{contentLabel(key, t)}</dt>
            <dd>
              <Value value={item} />
            </dd>
          </div>
        ))}
      </dl>
    );
  return null;
}
export function ContentPreview({ content }: { content: Content }) {
  const { t } = useI18n("site");
  return (
    <section
      className="ui-panel content-preview"
      aria-label={t("contentPreview.readableSavedContent", {
        defaultValue: "Readable saved content",
      })}
    >
      <h3>
        {contentLabel(content.kind, t)} ·{" "}
        <bdi>
          {content.label ||
            t("contentPreview.draft", {
              defaultValue: "Draft {{version}}",
              version: content.version,
            })}
        </bdi>
      </h3>
      <p className="staff-small staff-subtle">
        {t("contentPreview.savedRevision", {
          defaultValue:
            "Saved revision {{version}}. Values below are rendered as text; publication uses this exact saved content.",
          version: content.version,
        })}
      </p>
      <Value value={content.data} />
    </section>
  );
}
