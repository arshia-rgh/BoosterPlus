import { artworkMessage, artworkMessages } from "./messages";
import { useI18n } from "../i18n/provider";
import { useContext, useEffect, useId, useRef, useState } from "react";
import { FieldValidation, fieldError } from "../ui/form-validation";
import { Action, Select, Text } from "../catalog/controls";
import { senderSession } from "../identity/api";
import { activePortal, portalHeaders } from "../identity/portal";
import {
  artworkGuidance,
  rendition,
  uploadSchema,
  validArtwork,
  type Purpose,
  type Uploaded,
} from "./model";
import "./artwork.css";
import { Icon } from "../ui/icon";
import { Disclosure } from "../ui/primitives/disclosure";
import { sending } from "../site/chunk-reload";

type Choice = {
  file: File;
  url: string;
  id: string;
  width: number;
  height: number;
};
export default function ArtworkUpload({
  value,
  change,
  purpose,
  pathLabel,
  defaultAsset,
  name,
  label,
  pathEntry = true,
  disabled = false,
  disabledHint,
  slot,
}: {
  value: string;
  change: (asset: string) => void;
  purpose: Purpose;
  pathLabel: string;
  defaultAsset?: string | undefined;
  name?: string;
  label?: string;
  /** Account listing images accept only checked uploads, never typed paths. */
  pathEntry?: boolean;
  disabled?: boolean;
  /** Shown under the file label while `disabled` explains why. */
  disabledHint?: string | undefined;
  /** Compact picture panel for the news editor: guidance and the steps appear
   * once a file is chosen. */
  slot?: { empty: string; removeName: string; remove: () => void };
}) {
  const { t, locale, formatNumber } = useI18n("artwork");
  const id = useId();
  const validation = useContext(FieldValidation);
  const fieldName = name ?? (purpose === "inline" ? undefined : "asset");
  const fieldMessage = fieldError(validation, fieldName, t, locale);
  const invalid = !!fieldMessage;
  const [pathOpen, setPathOpen] = useState(false);
  const container = useRef<HTMLFieldSetElement>(null);
  const [loaded, setLoaded] = useState<string[]>([]);
  const [previewFailed, setPreviewFailed] = useState(false);
  const [previewAttempt, setPreviewAttempt] = useState(0);
  const [currentFailed, setCurrentFailed] = useState("");
  const guidanceID = id + "-guidance";
  const input = useRef<HTMLInputElement>(null);
  const [choice, setChoice] = useState<Choice>();
  const [focusX, setFocusX] = useState("50");
  const [focusY, setFocusY] = useState("50");
  const [checked, setChecked] = useState<Uploaded>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const generation = useRef(0);
  const request = useRef<AbortController | null>(null);
  const apply = useRef<HTMLButtonElement>(null);
  const info = artworkGuidance(purpose, t);
  const crops = purpose === "game" || purpose === "cover";
  useEffect(
    () => () => {
      generation.current++;
      request.current?.abort();
    },
    [],
  );
  const previewNames =
    purpose === "game"
      ? ["wide", "mobile", "card"]
      : crops
        ? ["wide", "card"]
        : ["wide"];
  const previewsReady =
    !!checked &&
    !previewFailed &&
    previewNames.every((name) => loaded.includes(name));
  useEffect(() => {
    if (previewsReady) {
      apply.current?.focus();
    }
  }, [previewsReady]);
  const choosing = !!slot && !!choice;
  useEffect(() => {
    // The slot's button is gone: go on at the first control of the next step.
    if (choosing)
      container.current
        ?.querySelector<HTMLElement>("select, button:not(:disabled)")
        ?.focus();
  }, [choosing]);
  function reset() {
    generation.current++;
    request.current?.abort();
    setChoice(undefined);
    setChecked(undefined);
    setLoaded([]);
    setPreviewFailed(false);
    setBusy(false);
    setError("");
    if (input.current) input.current.value = "";
  }
  async function select(file: File | undefined) {
    reset();
    setStatus("");
    if (!file) return;
    if (
      !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
      file.size === 0 ||
      file.size > 4194304
    ) {
      setError(artworkMessages.chooseAJPEGPNGOrWebPImage);
      return;
    }
    const version = generation.current;
    try {
      const url = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          if (typeof reader.result === "string") resolve(reader.result);
          else reject(new Error("read"));
        };
        reader.onerror = () => {
          reject(new Error("read"));
        };
        reader.onabort = () => {
          reject(new Error("read"));
        };
        reader.readAsDataURL(file);
      });
      const image = new Image();
      image.src = url;
      await image.decode();
      if (version !== generation.current) {
        return;
      }
      if (
        image.naturalWidth > 4096 ||
        image.naturalHeight > 4096 ||
        image.naturalWidth * image.naturalHeight > 4000000
      )
        throw new Error("size");
      setChoice({
        file,
        url,
        id: crypto.randomUUID(),
        width: image.naturalWidth,
        height: image.naturalHeight,
      });
      setFocusX("50");
      setFocusY("50");
    } catch {
      if (version === generation.current)
        setError(artworkMessages.thisImageCouldNotBeOpenedOr);
    }
  }
  function focal(axis: "x" | "y", value: string) {
    if (axis === "x") setFocusX(value);
    else setFocusY(value);
    setChecked(undefined);
    setError("");
    setStatus("");
    setChoice((c) => (c ? { ...c, id: crypto.randomUUID() } : c));
  }
  async function upload() {
    if (!choice || busy) return;
    const version = generation.current;
    setBusy(true);
    setError("");
    setStatus(artworkMessages.checkingImageAndPreparingVersions);
    request.current = new AbortController();
    const timer = setTimeout(() => request.current?.abort(), 65000);
    try {
      const session = await senderSession("admin");
      if (version !== generation.current || activePortal() !== "admin") return;
      const query = new URLSearchParams({
        purpose,
        focus_x: focusX,
        focus_y: focusY,
      });
      const response = await sending(
        fetch(`/api/v1/admin/artwork/${choice.id}/bytes?${query.toString()}`, {
          method: "PUT",
          credentials: "same-origin",
          cache: "no-store",
          signal: request.current.signal,
          headers: {
            ...portalHeaders("/admin/artwork", "admin"),
            "Content-Type": choice.file.type,
            "X-CSRF-Token": session.csrf_token,
          },
          body: choice.file,
        }),
      );
      if (!response.ok) {
        const messages: Record<number, string> = {
          401: artworkMessages.yourAdminSessionEndedSignInAgain,
          403: artworkMessages.adminVerificationIsRequiredVerifyYourSession,
          409: artworkMessages.thisUploadIsStillProcessingOrIts,
          422: artworkMessages.theSafetyCheckRejectedThisImageChoose,
          429: artworkMessages.theImageServiceIsBusyOrThe,
        };
        throw new Error(
          messages[response.status] ??
            artworkMessages.imageProcessingIsUnavailableYourCurrentImage,
        );
      }
      const result = uploadSchema.parse(await response.json());
      if (version !== generation.current) return;
      setLoaded([]);
      setPreviewFailed(false);
      setChecked(result);
      setStatus(artworkMessages.safetyChecksPassedLoadingImagePreviews);
    } catch (e) {
      if (version === generation.current) {
        setStatus("");
        setError(
          e instanceof Error && e.name !== "AbortError"
            ? e.message
            : artworkMessages.theConnectionTimedOutYourCurrentImage,
        );
      }
    } finally {
      clearTimeout(timer);
      if (version === generation.current) setBusy(false);
    }
  }
  const slotAction = value
    ? t("upload.replaceImage", { defaultValue: "Replace image" })
    : t("upload.uploadImage", { defaultValue: "Upload image" });
  return (
    <fieldset
      ref={container}
      className="artwork-upload"
      data-purpose={purpose}
      data-slot={slot ? (choice ? "choosing" : "idle") : undefined}
      aria-describedby={guidanceID}
    >
      <legend className={slot && "ui-visually-hidden"}>
        {label ?? info.label}
      </legend>
      {slot && (
        <>
          <input
            ref={input}
            id={id}
            className="ui-visually-hidden"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            tabIndex={choice && -1}
            aria-label={slotAction}
            aria-describedby={guidanceID}
            onChange={(e) => void select(e.target.files?.[0])}
          />
          {!choice && (
            <>
              <div className="artwork-slot-panel">
                {value && validArtwork(value) && currentFailed !== value ? (
                  <img
                    src={rendition(value, crops ? "wide-small" : "card", true)}
                    onError={() => {
                      setCurrentFailed(value);
                    }}
                    alt={t("upload.currentDraftArtwork", {
                      defaultValue: "Current draft artwork",
                    })}
                    loading="lazy"
                  />
                ) : (
                  <>
                    <Icon name="images" />
                    <span>{slot.empty}</span>
                  </>
                )}
              </div>
              <span id={guidanceID} className="artwork-slot-hint">
                {t("upload.slotLimits", {
                  defaultValue: "PNG, JPG or WebP, up to 4 MB.",
                })}
              </span>
              <div className="artwork-slot-actions">
                <label
                  className="btn"
                  data-variant="secondary"
                  data-size="sm"
                  htmlFor={id}
                >
                  {slotAction}
                </label>
                {value && (
                  <button
                    type="button"
                    className="btn"
                    data-variant="quiet"
                    data-size="sm"
                    aria-label={slot.removeName}
                    onClick={() => {
                      reset();
                      setStatus("");
                      slot.remove();
                      input.current?.focus();
                    }}
                  >
                    {t("catalog:controls.remove", { defaultValue: "Remove" })}
                  </button>
                )}
              </div>
            </>
          )}
        </>
      )}
      {(!slot || choice) && (
        <div id={guidanceID}>
          <p>{info.recommendation}</p>
          {!slot && (
            <p className="quiet">
              {t("upload.guidanceAndLimits", {
                defaultValue:
                  "{{details}} JPEG, PNG or WebP · up to 4 MB (4,194,304 bytes) and 4 megapixels.",
                details: info.details,
              })}
            </p>
          )}
        </div>
      )}
      {!slot && value && validArtwork(value) && currentFailed !== value && (
        <figure className="artwork-current">
          <img
            src={rendition(value, "card", true)}
            onError={() => {
              setCurrentFailed(value);
            }}
            alt={t("upload.currentDraftArtwork", {
              defaultValue: "Current draft artwork",
            })}
            loading="lazy"
          />
          <figcaption>
            {value === defaultAsset
              ? t("upload.currentDefault", {
                  defaultValue: "Current draft image · default artwork",
                })
              : t("upload.currentImage", {
                  defaultValue: "Current draft image",
                })}
          </figcaption>
        </figure>
      )}
      {currentFailed === value && value && (
        <p role="status">
          {t("upload.currentArtworkCouldNotLoadYourSaved", {
            defaultValue:
              "Current artwork could not load. Your saved choice is unchanged. Choose a replacement or check the existing path.",
          })}
        </p>
      )}
      {!slot && (
        <label className="catalog-label" htmlFor={id}>
          {purpose === "account"
            ? t("upload.chooseAnImage", { defaultValue: "Choose an image" })
            : t("upload.chooseAReplacementImage", {
                defaultValue: "Choose a replacement image",
              })}
          {disabled && disabledHint && (
            <span id={id + "-limit"} className="artwork-limit">
              {disabledHint}
            </span>
          )}
          <input
            ref={input}
            id={id}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            disabled={busy || disabled}
            aria-invalid={invalid ? true : undefined}
            aria-describedby={[
              disabled && disabledHint ? id + "-limit" : "",
              guidanceID,
              invalid ? id + "-validation" : "",
            ]
              .filter(Boolean)
              .join(" ")}
            onChange={(e) => void select(e.target.files?.[0])}
          />
        </label>
      )}
      {fieldMessage && (
        <p id={id + "-validation"} className="field-error">
          {fieldMessage}
        </p>
      )}
      {choice && (
        <>
          <p>
            {t("upload.imageSize", {
              defaultValue: "{{width}} × {{height}} px · {{size}} MiB",
              width: formatNumber(choice.width, { useGrouping: false }),
              height: formatNumber(choice.height, { useGrouping: false }),
              size: formatNumber(choice.file.size / 1048576, {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              }),
            })}
          </p>
          {Math.max(choice.width, choice.height) < 1600 && (
            <p className="artwork-warning">
              {t("upload.thisImageIsSmallerThanRecommendedWe", {
                defaultValue:
                  "This image is smaller than recommended. We will not enlarge it; it may look soft in large placements.",
              })}
            </p>
          )}
          {crops && (
            <fieldset disabled={busy || !!checked}>
              <legend>
                {t("upload.keepTheSubjectInView", {
                  defaultValue: "Keep the subject in view",
                })}
              </legend>
              <div className="artwork-focal">
                <Select
                  label={t("upload.horizontalFocalPoint", {
                    defaultValue: "Horizontal focal point",
                  })}
                  value={focusX}
                  options={[
                    ["0", t("upload.left", { defaultValue: "Left" })],
                    [
                      "25",
                      t("upload.leftOfCentre", {
                        defaultValue: "Left of centre",
                      }),
                    ],
                    ["50", t("upload.centre", { defaultValue: "Centre" })],
                    [
                      "75",
                      t("upload.rightOfCentre", {
                        defaultValue: "Right of centre",
                      }),
                    ],
                    ["100", t("upload.right", { defaultValue: "Right" })],
                  ]}
                  change={(v) => {
                    focal("x", v);
                  }}
                />
                <Select
                  label={t("upload.verticalFocalPoint", {
                    defaultValue: "Vertical focal point",
                  })}
                  value={focusY}
                  options={[
                    ["0", t("upload.top", { defaultValue: "Top" })],
                    [
                      "25",
                      t("upload.aboveCentre", { defaultValue: "Above centre" }),
                    ],
                    ["50", t("upload.centre", { defaultValue: "Centre" })],
                    [
                      "75",
                      t("upload.belowCentre", { defaultValue: "Below centre" }),
                    ],
                    ["100", t("upload.bottom", { defaultValue: "Bottom" })],
                  ]}
                  change={(v) => {
                    focal("y", v);
                  }}
                />
              </div>
              <p className="quiet">
                {t("upload.checkTheCropPreviewsLeaveBreathingRoom", {
                  defaultValue:
                    "Check the crop previews. Leave breathing room around faces and important details.",
                })}
              </p>
            </fieldset>
          )}
          <div
            className="artwork-previews"
            data-focus-x={focusX}
            data-focus-y={focusY}
          >
            {previewNames.map((variant) => (
              <figure key={variant}>
                <div className={`artwork-crop ${crops ? variant : "contain"}`}>
                  <img
                    key={`${checked?.id ?? choice.id}:${String(previewAttempt)}:${variant}`}
                    onLoad={() => {
                      if (checked)
                        setLoaded((previous) =>
                          previous.includes(variant)
                            ? previous
                            : [...previous, variant],
                        );
                    }}
                    onError={() => {
                      if (checked) setPreviewFailed(true);
                    }}
                    src={
                      checked
                        ? rendition(
                            checked.asset,
                            variant as "wide" | "mobile" | "card",
                            true,
                          ) +
                          "?preview=" +
                          String(previewAttempt)
                        : choice.url
                    }
                    alt={
                      variant === "mobile"
                        ? t("upload.phonePreview", {
                            defaultValue: "Phone preview",
                          })
                        : variant === "card"
                          ? t("upload.cardPreview", {
                              defaultValue: "Card preview",
                            })
                          : t("upload.largePreview", {
                              defaultValue: "Large image preview",
                            })
                    }
                    data-prepared={!!checked}
                  />
                </div>
                <figcaption>
                  {variant === "mobile"
                    ? t("upload.phoneCrop", { defaultValue: "Phone crop" })
                    : variant === "card"
                      ? t("upload.cardCrop", { defaultValue: "Card crop" })
                      : purpose === "cover"
                        ? t("upload.linkPreviewCrop", {
                            defaultValue: "Link preview crop",
                          })
                        : crops
                          ? t("upload.wideHero", { defaultValue: "Wide hero" })
                          : t("upload.fullImage", {
                              defaultValue: "Full image",
                            })}
                  {checked
                    ? t("upload.dimensions", {
                        defaultValue: " · {{width}} × {{height}} px",
                        width: formatNumber(
                          Object.entries(checked.variants).find(
                            ([key]) => key === variant,
                          )?.[1].width ?? 0,
                        ),
                        height: formatNumber(
                          Object.entries(checked.variants).find(
                            ([key]) => key === variant,
                          )?.[1].height ?? 0,
                        ),
                      })
                    : t("upload.previewSuffix", { defaultValue: " · preview" })}
                </figcaption>
              </figure>
            ))}
          </div>
          {checked && previewFailed && (
            <div role="alert">
              <p>
                {t("upload.oneOrMorePreviewsCouldNotLoad", {
                  defaultValue:
                    "One or more previews could not load. Your current image is unchanged.",
                })}
              </p>
              <Action
                onClick={() => {
                  setLoaded([]);
                  setPreviewFailed(false);
                  setPreviewAttempt((n) => n + 1);
                  setStatus(artworkMessages.reloadingCheckedImagePreviews);
                }}
              >
                {t("upload.retryImagePreviews", {
                  defaultValue: "Retry image previews",
                })}
              </Action>
            </div>
          )}
          {busy && (
            <progress
              aria-label={t("upload.preparingImageVersions", {
                defaultValue: "Preparing image versions",
              })}
            />
          )}
          <div className="actions">
            {!checked && (
              <Action
                variant="primary"
                onClick={() => void upload()}
                busy={busy}
                busyLabel={t("upload.preparing", {
                  defaultValue: "Preparing…",
                })}
              >
                {error
                  ? t("upload.retryImageUpload", {
                      defaultValue: "Retry image upload",
                    })
                  : t("upload.prepareImageVersions", {
                      defaultValue: "Prepare image versions",
                    })}
              </Action>
            )}
            {checked && (
              <button
                ref={apply}
                disabled={!previewsReady}
                type="button"
                className="button"
                onClick={() => {
                  change(checked.asset);
                  reset();
                  setStatus(
                    purpose === "account"
                      ? artworkMessages.imageAddedSaveTheListingToKeep
                      : artworkMessages.imageAddedToThisDraftCheckAlternative,
                  );
                  input.current?.focus();
                }}
              >
                {t("upload.useThisImage", { defaultValue: "Use this image" })}
              </button>
            )}
            <Action
              disabled={busy}
              onClick={() => {
                reset();
                setStatus(
                  artworkMessages.replacementCancelledYourCurrentDraftImageIs,
                );
                input.current?.focus();
              }}
            >
              {t("upload.cancelReplacement", {
                defaultValue: "Cancel replacement",
              })}
            </Action>
            {checked && crops && (
              <Action
                onClick={() => {
                  setChecked(undefined);
                  setLoaded([]);
                  setPreviewFailed(false);
                  requestAnimationFrame(() =>
                    container.current
                      ?.querySelector<HTMLSelectElement>("select")
                      ?.focus(),
                  );
                  setChoice((c) => (c ? { ...c, id: crypto.randomUUID() } : c));
                  setStatus(artworkMessages.adjustTheFocalPointThenPrepareNew);
                }}
              >
                {t("upload.adjustCrop", { defaultValue: "Adjust crop" })}
              </Action>
            )}
          </div>
        </>
      )}
      {error && (
        <p role="alert" className="field-error">
          <Icon name="warning-circle" size="sm" />
          <span>{artworkMessage(error, t)}</span>
        </p>
      )}
      {(previewsReady || status) && (
        <p role="status">
          {previewsReady
            ? t("upload.versionsReadyReviewThemThenUseThisImage", {
                defaultValue:
                  "Versions ready. Review them, then use this image in your draft.",
              })
            : artworkMessage(status, t)}
        </p>
      )}
      {(!slot || choice) && (
        <p className="quiet">
          {purpose === "account"
            ? t("upload.imagesStayPrivateUntilTheListingIsPublished", {
                defaultValue:
                  "Images stay private until the listing is published.",
              })
            : t("upload.uploadsStayPrivateUntilThePageIsPublished", {
                defaultValue:
                  "Uploads stay private until the page is published. Only upload artwork you may use publicly; never include account credentials or personal details.",
              })}
        </p>
      )}
      {defaultAsset && value !== defaultAsset && (
        <Action
          disabled={busy}
          onClick={() => {
            reset();
            change(defaultAsset);
            input.current?.focus();
            setStatus(artworkMessages.defaultArtworkRestoredInThisDraftSave);
          }}
        >
          {t("upload.restoreDefaultGameArtwork", {
            defaultValue: "Restore default game artwork",
          })}
        </Action>
      )}
      {pathEntry && (
        <Disclosure
          open={pathOpen}
          locked={invalid}
          lockedReason={t("upload.keptOpenWhileItShowsAnError", {
            defaultValue: "Kept open while it shows an error.",
          })}
          onToggle={setPathOpen}
          summary={t("upload.existingArtworkPath", {
            defaultValue: "Existing artwork path",
          })}
        >
          <Text
            name={fieldName}
            dir="ltr"
            label={pathLabel}
            value={value}
            change={change}
            help={t("upload.keepTheBundledPathOrUseA", {
              defaultValue:
                "Keep the bundled path or use a checked upload. External URLs and private order images are not supported.",
            })}
          />
        </Disclosure>
      )}
    </fieldset>
  );
}
