import { fieldIssueMessage } from "../ui/form-validation";
import { blockLabel, blockTitle } from "./labels";
import { useI18n } from "../i18n/provider";
import ArtworkUpload from "../artwork/upload";
import ImageRowEditor from "./image-row-editor";
import { VideoBlockFields } from "./video-block";
import { useState, useRef, useContext, useId } from "react";
import { Icon } from "../ui/icon";
import { FieldValidation } from "../ui/form-validation";
import { Select, Text } from "../catalog/controls";
import { blockKinds, emptyBlock, type Block } from "./model";
export function BlocksEditor({
  value,
  change,
  scope,
}: {
  value: Block[];
  change: (blocks: Block[]) => void;
  /** Article id: video uploads resume per article and block. */
  scope?: string | undefined;
}) {
  const { t, locale, formatNumber } = useI18n("news");
  const [keys, setKeys] = useState(() => value.map((_, i) => String(i)));
  const nextKey = useRef(value.length);
  const ids = useId();
  const validation = useContext(FieldValidation);
  const container = useRef<HTMLElement>(null);
  const focus = (i: number) => {
    requestAnimationFrame(() => {
      const block = container.current?.querySelector<HTMLElement>(
        `[data-block-index="${String(i)}"]`,
      );
      (
        block?.querySelector<HTMLElement>("input, textarea") ??
        block?.querySelector<HTMLElement>("button:not(:disabled)") ??
        container.current?.querySelector<HTMLElement>('[name="new_block_kind"]')
      )?.focus();
    });
  };
  const [kind, setKind] = useState<Block["kind"]>("paragraph");
  const update = (index: number, patch: Partial<Block>) => {
    change(value.map((b, i) => (i === index ? { ...b, ...patch } : b)));
  };
  function insert(index: number) {
    if (value.length >= 100) return;
    const key = String(nextKey.current++);
    setKeys((old) => [...old.slice(0, index), key, ...old.slice(index)]);
    change([...value.slice(0, index), emptyBlock(kind), ...value.slice(index)]);
    focus(index);
  }
  const label =
    kind === "gallery"
      ? t("news:messages.imageRow", { defaultValue: "image row" })
      : blockLabel(kind, t);
  return (
    <section
      ref={container}
      className="news-blocks"
      data-news-field="blocks"
      tabIndex={-1}
    >
      <h3 className="staff-label">
        {t("blocks.articleBody", { defaultValue: "Article body" })}
      </h3>
      <p className="staff-small staff-muted">
        {t("blocks.addTextImagesVideosOrOtherContent", {
          defaultValue: "Add text, images, videos or other content blocks.",
        })}
      </p>
      {value.map((b, i) => (
        <div
          role="group"
          className="ui-panel news-block"
          key={keys.at(i) ?? `external-${String(i)}`}
          aria-labelledby={`${ids}-${String(i)}`}
          data-news-field={`blocks.${String(i)}`}
          data-block-index={i}
          tabIndex={-1}
        >
          <div className="content-editor-head">
            <span className="staff-label" id={`${ids}-${String(i)}`}>
              {t("news:messages.blockHeading", {
                defaultValue: "Block {{number}} · {{kind}}",
                number: formatNumber(i + 1),
                kind: blockTitle(b.kind, t),
              })}
            </span>
            <span className="news-block-actions">
              <button
                type="button"
                className="btn"
                data-size="sm"
                data-variant="quiet"
                disabled={i === 0}
                onClick={() => {
                  const previous = value.at(i - 1);
                  if (previous) {
                    setKeys((old) =>
                      old.map((key, index) =>
                        index === i - 1
                          ? (old.at(i) ?? key)
                          : index === i
                            ? (old.at(i - 1) ?? key)
                            : key,
                      ),
                    );
                    change(
                      value.map((item, index) =>
                        index === i - 1 ? b : index === i ? previous : item,
                      ),
                    );
                    focus(i - 1);
                  }
                }}
                aria-label={t("news:messages.moveUp", {
                  defaultValue: "Move block {{number}} up",
                  number: formatNumber(i + 1),
                })}
              >
                {t("catalog:controls.moveUp", { defaultValue: "Move up" })}
              </button>
              <button
                type="button"
                className="btn"
                data-size="sm"
                data-variant="quiet"
                disabled={i === value.length - 1}
                onClick={() => {
                  const following = value.at(i + 1);
                  if (following) {
                    setKeys((old) =>
                      old.map((key, index) =>
                        index === i + 1
                          ? (old.at(i) ?? key)
                          : index === i
                            ? (old.at(i + 1) ?? key)
                            : key,
                      ),
                    );
                    change(
                      value.map((item, index) =>
                        index === i + 1 ? b : index === i ? following : item,
                      ),
                    );
                    focus(i + 1);
                  }
                }}
                aria-label={t("news:messages.moveDown", {
                  defaultValue: "Move block {{number}} down",
                  number: formatNumber(i + 1),
                })}
              >
                {t("catalog:controls.moveDown", { defaultValue: "Move down" })}
              </button>
              <button
                type="button"
                className="btn"
                data-size="sm"
                // A row removal is a quiet secondary; red is for record-level
                // actions (#695).
                data-variant="secondary"
                onClick={() => {
                  setKeys((old) => old.filter((_, index) => index !== i));
                  change(value.filter((_, index) => index !== i));
                  focus(Math.min(i, value.length - 2));
                }}
                aria-label={t("news:messages.removeBlock", {
                  defaultValue: "Remove block {{number}}",
                  number: formatNumber(i + 1),
                })}
              >
                {t("catalog:controls.remove", { defaultValue: "Remove" })}
              </button>
            </span>
          </div>
          {validation?.issues
            .filter((v) => v.path === `blocks.${String(i)}`)
            .map((v) => (
              <p className="field-error" key={v.path}>
                {fieldIssueMessage(v.message, t, locale)}
              </p>
            ))}
          {!["list", "image", "video"].includes(b.kind) && (
            <Text
              dir="auto"
              name={`blocks.${String(i)}.text`}
              label={
                b.kind === "gallery"
                  ? t("news:copy.imageRowDescriptionOptional", {
                      defaultValue: "Image row description (optional)",
                    })
                  : b.kind === "table"
                    ? t("news:copy.tableCaption", {
                        defaultValue: "Table caption",
                      })
                    : b.kind === "heading"
                      ? t("news:copy.heading", { defaultValue: "Heading" })
                      : b.kind === "link"
                        ? t("news:copy.linkText", { defaultValue: "Link text" })
                        : t("news:copy.text", { defaultValue: "Text" })
              }
              value={b.text}
              multiline={["paragraph", "quote", "code"].includes(b.kind)}
              change={(text) => {
                update(i, { text });
              }}
            />
          )}
          {b.kind === "heading" && (
            <Select
              label={t("blocks.headingLevel", {
                defaultValue: "Heading level",
              })}
              value={String(b.level)}
              options={[
                ["2", t("news:copy.section", { defaultValue: "Section" })],
                [
                  "3",
                  t("news:copy.subsection", { defaultValue: "Subsection" }),
                ],
              ]}
              change={(v) => {
                update(i, { level: Number(v) });
              }}
            />
          )}
          {b.kind === "link" && (
            <Text
              label={t("blocks.hTTPSURL", { defaultValue: "HTTPS URL" })}
              value={b.url}
              change={(url) => {
                update(i, { url });
              }}
            />
          )}
          {b.kind === "image" && (
            <div className="news-media">
              <ArtworkUpload
                purpose="inline"
                name={`blocks.${String(i)}.upload`}
                pathLabel=""
                pathEntry={false}
                value={b.url}
                change={(url) => {
                  update(i, { url });
                }}
                slot={{
                  empty: blockTitle("image", t),
                  removeName: t("blocks.removeFile", {
                    defaultValue: "Remove file from block {{number}}",
                    number: formatNumber(i + 1),
                  }),
                  remove: () => {
                    update(i, { url: "" });
                  },
                }}
              />
              <div className="news-media-fields">
                <Text
                  name={`blocks.${String(i)}.url`}
                  label={t("news:messages.localImagePath", {
                    defaultValue: "Local image path",
                  })}
                  dir="ltr"
                  value={b.url}
                  change={(url) => {
                    update(i, { url });
                  }}
                />
                <Text
                  dir="auto"
                  name={`blocks.${String(i)}.alt`}
                  label={t("blocks.imageDescription", {
                    defaultValue: "Image description",
                  })}
                  value={b.alt}
                  change={(alt) => {
                    update(i, { alt });
                  }}
                />
                <Text
                  dir="auto"
                  name={`blocks.${String(i)}.source`}
                  label={t("blocks.imageAttributionRights", {
                    defaultValue: "Image attribution / rights",
                  })}
                  value={b.source}
                  change={(source) => {
                    update(i, { source });
                  }}
                />
                <Text
                  dir="auto"
                  name={`blocks.${String(i)}.text`}
                  label={t("blocks.caption", { defaultValue: "Caption" })}
                  value={b.text}
                  change={(text) => {
                    update(i, { text });
                  }}
                />
              </div>
            </div>
          )}
          {b.kind === "video" && (
            <VideoBlockFields
              block={b}
              index={i}
              scope={scope}
              slot={`video-${keys.at(i) ?? String(i)}`}
              update={(patch) => {
                update(i, patch);
              }}
            />
          )}
          {b.kind === "gallery" && (
            <ImageRowEditor
              images={b.images ?? []}
              path={`blocks.${String(i)}.images`}
              change={(images) => {
                update(i, { images });
              }}
            />
          )}
          {b.kind === "list" && (
            <Text
              dir="auto"
              label={t("blocks.listItemsOnePerLine", {
                defaultValue: "List items · one per line",
              })}
              value={b.items?.join("\n") ?? ""}
              multiline
              change={(v) => {
                update(i, { items: v.split("\n") });
              }}
            />
          )}
          {b.kind === "table" && (
            <>
              <Text
                dir="auto"
                label={t("blocks.columnHeadingsOnePerLine", {
                  defaultValue: "Column headings · one per line",
                })}
                value={b.headers?.join("\n") ?? ""}
                multiline
                change={(v) => {
                  update(i, { headers: v.split("\n") });
                }}
              />
              <Text
                dir="auto"
                label={t("blocks.tableRowsOneRowPerLine", {
                  defaultValue:
                    "Table rows · one row per line, cells separated by |",
                })}
                help={t("blocks.eachRowMustHaveTheSameNumber", {
                  defaultValue:
                    "Each row must have the same number of cells as the headings. A literal | inside a cell is not supported by this editor.",
                })}
                value={b.rows?.map((row) => row.join("|")).join("\n") ?? ""}
                multiline
                change={(v) => {
                  update(i, {
                    rows: v.split("\n").map((row) => row.split("|")),
                  });
                }}
              />
            </>
          )}
          <div className="news-block-insert">
            <button
              type="button"
              className="btn"
              data-size="sm"
              data-variant="quiet"
              id={`${ids}-before-${String(i)}`}
              aria-labelledby={`${ids}-before-${String(i)} ${ids}-${String(i)}`}
              disabled={value.length >= 100}
              onClick={() => {
                insert(i);
              }}
            >
              {t("blocks.insertBefore", {
                defaultValue: "Insert {{label}} before",
                label,
              })}
            </button>
            <button
              type="button"
              className="btn"
              data-size="sm"
              data-variant="quiet"
              id={`${ids}-after-${String(i)}`}
              aria-labelledby={`${ids}-after-${String(i)} ${ids}-${String(i)}`}
              disabled={value.length >= 100}
              onClick={() => {
                insert(i + 1);
              }}
            >
              {t("blocks.insertAfter", {
                defaultValue: "Insert {{label}} after",
                label,
              })}
            </button>
          </div>
        </div>
      ))}
      <div className="submit-row news-block-add">
        <Select
          name="new_block_kind"
          label={t("blocks.newBlockType", { defaultValue: "New block type" })}
          value={kind}
          options={blockKinds.map((v) => [
            v,
            v === "gallery"
              ? t("news:copy.imageRowUpTo4Images", {
                  defaultValue: "Image row · up to 4 images",
                })
              : blockTitle(v, t),
          ])}
          change={(v) => {
            const selected = blockKinds.find((b) => b === v);
            if (selected) setKind(selected);
          }}
        />
        <button
          type="button"
          className="btn"
          data-variant="secondary"
          disabled={value.length >= 100}
          onClick={() => {
            insert(value.length);
          }}
        >
          <Icon name="plus" size="sm" />
          {t("news:messages.addBlock", { defaultValue: "Add block" })}
        </button>
      </div>
      <p className="staff-small staff-subtle news-block-note">
        {t("blocks.insertUsesThisType", {
          defaultValue: "Insert uses this type too.",
        })}
      </p>
    </section>
  );
}
