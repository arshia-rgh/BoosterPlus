import { useI18n } from "../i18n/provider";
import { rendition } from "../artwork/model";
import { useId, useState } from "react";
import { Check, Select } from "./controls";
import { defaultHeroLayout, type Configuration } from "./model";
import "./hero-layout-editor.css";
import "./artwork-framing.css";
export type HeroLayout = NonNullable<Configuration["hero_layout"]>;
export default function HeroLayoutEditor({
  config,
  change,
}: {
  config: Configuration;
  change: (layout: HeroLayout | undefined) => void;
}) {
  const { t } = useI18n("catalogAdmin");
  const id = useId();
  const [failedSource, setFailedSource] = useState("");
  const [previewAttempt, setPreviewAttempt] = useState(0);
  const layout = config.hero_layout;
  const fields = [
    [
      "desktop_x",
      t("heroLayoutEditor.desktopHorizontalFocus", {
        defaultValue: "Desktop horizontal focus",
      }),
      layout?.desktop_x,
    ],
    [
      "desktop_y",
      t("heroLayoutEditor.desktopVerticalFocus", {
        defaultValue: "Desktop vertical focus",
      }),
      layout?.desktop_y,
    ],
    [
      "mobile_x",
      t("heroLayoutEditor.mobileHorizontalFocus", {
        defaultValue: "Mobile horizontal focus",
      }),
      layout?.mobile_x,
    ],
    [
      "mobile_y",
      t("heroLayoutEditor.mobileVerticalFocus", {
        defaultValue: "Mobile vertical focus",
      }),
      layout?.mobile_y,
    ],
  ] as const;
  return (
    <fieldset className="catalog-section">
      <legend>
        {t("heroLayoutEditor.gameArtworkFraming", {
          defaultValue: "Game artwork framing",
        })}
      </legend>
      <p>
        {t("heroLayoutEditor.keepTheCharacterVisibleAndTheText", {
          defaultValue:
            "Keep the character visible and the text away from its face. These settings are saved with this catalog version and take effect only when you publish it.",
        })}
      </p>
      <Check
        label={t("heroLayoutEditor.customizeGameArtworkFraming", {
          defaultValue: "Customize game artwork framing",
        })}
        name="hero_layout"
        value={!!layout}
        change={(enabled) => {
          change(enabled ? { ...defaultHeroLayout } : undefined);
        }}
      />
      {layout && (
        <>
          <Select
            label={t("heroLayoutEditor.desktopTextPlacement", {
              defaultValue: "Desktop text placement",
            })}
            name="hero_layout.copy_side"
            value={layout.copy_side}
            options={[
              [
                "left",
                t("heroLayoutEditor.leftSide", { defaultValue: "Left side" }),
              ],
              [
                "right",
                t("heroLayoutEditor.rightSide", { defaultValue: "Right side" }),
              ],
            ]}
            change={(side) => {
              if (side === "left" || side === "right")
                change({ ...layout, copy_side: side });
            }}
          />
          <p id={id + "-help"}>
            {t("heroLayoutEditor.horizontal0IsLeft100IsRight", {
              defaultValue:
                "Horizontal: 0 is left, 100 is right. Vertical: 0 is top, 100 is bottom. On phones, text sits over the lower shaded area.",
            })}
          </p>
          <div className="catalog-grid">
            {fields.map(([key, label, value]) => (
              <label className="catalog-label" key={key} htmlFor={id + key}>
                {label}
                <input
                  id={id + key}
                  type="range"
                  min="0"
                  max="100"
                  step="1"
                  value={value}
                  aria-describedby={id + "-help"}
                  onChange={(event) => {
                    change({ ...layout, [key]: Number(event.target.value) });
                  }}
                />
                <output aria-hidden="true" htmlFor={id + key}>
                  {value}%
                </output>
              </label>
            ))}
          </div>
          {config.asset && (
            <div className="artwork-preview-status">
              <p role="status">
                {failedSource === config.asset
                  ? t("heroLayoutEditor.artworkCouldNotLoadCheckTheApproved", {
                      defaultValue:
                        "Artwork could not load. Check the approved asset path before publishing.",
                    })
                  : t(
                      "heroLayoutEditor.framingPreviewUsesTheCurrentDraftArtwork",
                      {
                        defaultValue:
                          "Framing preview uses the current draft artwork.",
                      },
                    )}
              </p>
              <button
                className="button compact"
                type="button"
                onClick={() => {
                  setFailedSource("");
                  setPreviewAttempt((attempt) => attempt + 1);
                }}
              >
                {failedSource === config.asset
                  ? t("heroLayoutEditor.retryArtwork", {
                      defaultValue: "Retry artwork",
                    })
                  : t("heroLayoutEditor.reloadArtworkPreview", {
                      defaultValue: "Reload artwork preview",
                    })}
              </button>
            </div>
          )}
          {config.asset && failedSource !== config.asset && (
            <div className="artwork-framing-previews">
              {["desktop", "mobile"].map((size) => (
                <figure key={size}>
                  <figcaption>
                    {size === "desktop"
                      ? t("heroLayoutEditor.desktopDraftPreview", {
                          defaultValue: "Desktop framing · draft preview",
                        })
                      : t("heroLayoutEditor.phoneDraftPreview", {
                          defaultValue: "Phone framing · draft preview",
                        })}
                  </figcaption>
                  <div
                    className={`artwork-framing-image ${size}`}
                    data-copy-side={layout.copy_side}
                  >
                    <img
                      key={previewAttempt}
                      src={rendition(
                        config.asset,
                        size === "mobile" ? "mobile" : "wide",
                        true,
                      )}
                      alt={config.asset_alt}
                      onError={() => {
                        setFailedSource(config.asset);
                      }}
                      data-art-desktop-x={
                        size === "desktop" ? layout.desktop_x : layout.mobile_x
                      }
                      data-art-desktop-y={
                        size === "desktop" ? layout.desktop_y : layout.mobile_y
                      }
                    />
                    <span>
                      {t("heroLayoutEditor.textArea", {
                        defaultValue: "Text area",
                      })}
                    </span>
                  </div>
                </figure>
              ))}
            </div>
          )}
        </>
      )}
    </fieldset>
  );
}
