import { useI18n } from "../i18n/provider";
import { useContext, useRef, useState } from "react";
import ArtworkUpload from "../artwork/upload";
import { Text, move } from "../catalog/controls";
import { SmallButton } from "./small-button";
import { FieldValidation, fieldError } from "../ui/form-validation";
import { blockTitle } from "./labels";
import type { Block } from "./model";

export default function ImageRowEditor({
  images,
  path,
  change,
}: {
  images: NonNullable<Block["images"]>;
  path: string;
  change: (images: NonNullable<Block["images"]>) => void;
}) {
  const { t, locale, formatNumber } = useI18n("news");
  const [keys, setKeys] = useState(() => images.map((_, i) => String(i)));
  const next = useRef(images.length);
  const container = useRef<HTMLFieldSetElement>(null);
  const validation = useContext(FieldValidation);
  const message = fieldError(validation, path, t, locale);
  function focus(index: number) {
    requestAnimationFrame(() => {
      (
        container.current?.querySelector<HTMLElement>(
          `[data-image-index="${String(index)}"] input, [data-image-index="${String(index)}"] button`,
        ) ?? container.current?.querySelector<HTMLElement>("[data-add-image]")
      )?.focus();
    });
  }
  const update = (
    index: number,
    patch: Partial<NonNullable<Block["images"]>[number]>,
  ) => {
    change(
      images.map((image, i) => (i === index ? { ...image, ...patch } : image)),
    );
  };
  return (
    <fieldset
      ref={container}
      className="news-image-row-editor"
      name={path}
      tabIndex={-1}
    >
      <legend>
        {t("imageRowEditor.imagesInThisRow", {
          defaultValue: "Images in this row",
        })}
      </legend>
      <p>
        {t("imageRowEditor.uploadUpToFourImagesEachNo", {
          defaultValue:
            "Upload up to four images, each no larger than 4 MB (4,194,304 bytes). They stay side by side when space allows and stack on phones. Each image keeps its full proportions.",
        })}
      </p>
      {message && <p className="field-error">{message}</p>}
      {images.map((image, i) => (
        <fieldset
          className="news-row-image"
          key={keys.at(i) ?? `external-${String(i)}`}
          data-image-index={i}
        >
          <legend>
            {t("news:messages.imageNumber", {
              defaultValue: "Image {{number}}",
              number: formatNumber(i + 1),
            })}
          </legend>
          <div className="news-media">
            <ArtworkUpload
              purpose="inline"
              name={`${path}.${String(i)}.upload`}
              label={t("news:messages.uploadImageNumber", {
                defaultValue: "Upload image {{number}}",
                number: formatNumber(i + 1),
              })}
              pathLabel=""
              pathEntry={false}
              value={image.url}
              change={(url) => {
                update(i, { url });
              }}
              slot={{
                empty: blockTitle("image", t),
                removeName: t("imageRowEditor.removeFile", {
                  defaultValue: "Remove file from image {{number}}",
                  number: formatNumber(i + 1),
                }),
                remove: () => {
                  update(i, { url: "" });
                },
              }}
            />
            <div className="news-media-fields">
              <Text
                name={`${path}.${String(i)}.url`}
                dir="ltr"
                label={t("news:messages.imagePath", {
                  defaultValue: "Image {{number}} path",
                  number: formatNumber(i + 1),
                })}
                value={image.url}
                change={(url) => {
                  update(i, { url });
                }}
              />
              <Text
                dir="auto"
                name={`${path}.${String(i)}.alt`}
                label={t("news:messages.imageDescription", {
                  defaultValue: "Image {{number}} description",
                  number: formatNumber(i + 1),
                })}
                value={image.alt}
                change={(alt) => {
                  update(i, { alt });
                }}
              />
              <Text
                dir="auto"
                name={`${path}.${String(i)}.source`}
                label={t("news:messages.imageRights", {
                  defaultValue: "Image {{number}} attribution / rights",
                  number: formatNumber(i + 1),
                })}
                value={image.source}
                change={(source) => {
                  update(i, { source });
                }}
              />
              <Text
                dir="auto"
                name={`${path}.${String(i)}.caption`}
                label={t("news:messages.imageCaption", {
                  defaultValue: "Image {{number}} caption (optional)",
                  number: formatNumber(i + 1),
                })}
                value={image.caption}
                change={(caption) => {
                  update(i, { caption });
                }}
              />
            </div>
          </div>
          <div className="submit-row">
            {([-1, 1] as const).map((direction) => (
              <SmallButton
                key={direction}
                variant="quiet"
                disabled={direction === -1 ? i === 0 : i === images.length - 1}
                onClick={() => {
                  setKeys((old) => move(old, i, direction));
                  change(move(images, i, direction));
                  focus(i + direction);
                }}
              >
                {direction === -1
                  ? t("news:messages.imageEarlier", {
                      defaultValue: "Move image {{number}} earlier",
                      number: formatNumber(i + 1),
                    })
                  : t("news:messages.imageLater", {
                      defaultValue: "Move image {{number}} later",
                      number: formatNumber(i + 1),
                    })}
              </SmallButton>
            ))}
            <SmallButton
              onClick={() => {
                setKeys((old) => old.filter((_, index) => index !== i));
                change(images.filter((_, index) => index !== i));
                focus(Math.min(i, images.length - 2));
              }}
            >
              {t("news:messages.removeImage", {
                defaultValue: "Remove image {{number}}",
                number: formatNumber(i + 1),
              })}
            </SmallButton>
          </div>
        </fieldset>
      ))}
      <button
        type="button"
        className="btn"
        data-variant="secondary"
        data-size="sm"
        data-add-image
        disabled={images.length >= 4}
        onClick={() => {
          const key = String(next.current++);
          setKeys((old) => [...old, key]);
          change([...images, { url: "", alt: "", source: "", caption: "" }]);
          focus(images.length);
        }}
      >
        {t("imageRowEditor.addImageToRow", {
          defaultValue: "Add image to row",
        })}
      </button>
    </fieldset>
  );
}
