import { createTranslator, type Translator } from "../i18n/runtime";
import { useI18n } from "../i18n/provider";
import { useCallback, useContext, useEffect, useId, useState } from "react";
import { Text } from "../catalog/controls";
import { FieldValidation, fieldError } from "../ui/form-validation";
import { MediaSlot, type MediaActivity, type SlotPhase } from "../media/slot";
import { videoGrant } from "../media/download";
import { VID_MB, VID_MIN } from "../media/video-model";
import { useStaffVideo, videoWarning } from "../artwork/staff-video";
import { videoBlockID, videoPath, type Block } from "./model";
import "./news.css";

/**
 * While bytes are still being sent the draft cannot reference the video yet,
 * so a save is refused; the upload itself keeps going (MEDIA202 R1 deviation).
 */
export const WAIT_FOR_VIDEO = "Wait for the video to finish, then save.";

/** True while the block's video bytes are still being sent. */
function sendingPhase(phase: SlotPhase | ""): boolean {
  return (
    phase === "preparing" ||
    phase === "uploading" ||
    phase === "paused" ||
    phase === "waiting" ||
    phase === "stopped"
  );
}

/** Block-level publication issue for the current upload/check state (UX §6.1). */
export function videoBlockIssue(
  phase: SlotPhase | "",
  state: string | undefined,
  t: Translator = createTranslator("en"),
): string {
  switch (phase) {
    case "preparing":
    case "uploading":
    case "paused":
    case "waiting":
    case "stopped":
      return t("news:messages.waitForVideo", {
        defaultValue: "Wait for the video to finish, then save.",
      });
    case "checking":
    case "delayed":
      return t("news:copy.videoIsStillBeingChecked", {
        defaultValue: "Video is still being checked.",
      });
    case "rejected":
      return t("news:copy.videoWasnTAcceptedReplaceIt", {
        defaultValue: "Video wasn’t accepted. Replace it.",
      });
    default:
      break;
  }
  if (!state || state === "ready") return "";
  return state === "rejected" || state === "missing"
    ? t("news:copy.videoWasnTAcceptedReplaceIt", {
        defaultValue: "Video wasn’t accepted. Replace it.",
      })
    : t("news:copy.videoIsStillBeingChecked", {
        defaultValue: "Video is still being checked.",
      });
}

/** Editor fields for one article video block (MEDIA202 news). */
export function VideoBlockFields({
  block,
  index,
  scope,
  slot,
  update,
}: {
  block: Block;
  index: number;
  /** Resume scope for an interrupted upload, e.g. the article id. */
  scope?: string | undefined;
  /** Stable per-block key, so each block resumes its own upload. */
  slot: string;
  update: (patch: Partial<Block>) => void;
}) {
  const { t, locale, formatNumber } = useI18n("news");
  const path = `blocks.${String(index)}`;
  const inputId = useId();
  const validation = useContext(FieldValidation);
  const register = validation?.register;
  useEffect(() => {
    if (register)
      return register({
        name: `${path}.url`,
        id: inputId,
        label: t("news:copy.video", { defaultValue: "Video" }),
      });
  }, [register, path, inputId, t]);
  const id = videoBlockID(block.url);
  const info = useStaffVideo(id);
  const [phase, setPhase] = useState<SlotPhase | "">("");
  const onActivity = useCallback((_: MediaActivity, next: SlotPhase) => {
    setPhase(next);
  }, []);
  const resolve = useCallback(() => videoGrant(id, "preview", "admin"), [id]);
  const issue = videoBlockIssue(phase, id ? info?.state : undefined, t);
  const state = info?.state;
  // Checking is progress, not a mistake: the slot's own line says it.
  const checking =
    phase === "checking" ||
    phase === "delayed" ||
    (!sendingPhase(phase) && (state === "processing" || state === "pending"));
  // A refused save names the empty video field; while the upload is still
  // sending, the block issue above says what to do instead.
  const fieldIssue = sendingPhase(phase)
    ? undefined
    : fieldError(validation, `${path}.url`, t, locale);
  return (
    <>
      {issue && !checking && <p className="field-error">{issue}</p>}
      <div className="news-media">
        <div
          className="news-video-slot"
          data-news-field={`${path}.url`}
          tabIndex={-1}
        >
          <MediaSlot
            title={t("videoBlock.video", { defaultValue: "Video" })}
            aspect="16:9"
            help={t("news:messages.videoLimits", {
              defaultValue:
                "MP4 or MOV, up to {{size}} MB and {{minutes}} min.",
              size: formatNumber(VID_MB),
              minutes: formatNumber(VID_MIN),
            })}
            adapter={{
              kind: "video",
              purpose: "news",
              resumeScope: scope,
              slot,
            }}
            inputId={inputId}
            error={fieldIssue}
            warning={videoWarning(info, t, locale)}
            onActivity={onActivity}
            labels={{
              checking: issue,
              replace: t("videoBlock.replaceVideo", {
                defaultValue: "Replace video",
              }),
              remove: t("videoBlock.removeFile", {
                defaultValue: "Remove file",
              }),
              removeName: t("blocks.removeFile", {
                defaultValue: "Remove file from block {{number}}",
                number: formatNumber(index + 1),
              }),
            }}
            value={
              id
                ? {
                    id,
                    kind: "video",
                    state:
                      state === "processing" || state === "pending"
                        ? "checking"
                        : state === "missing"
                          ? "rejected"
                          : state,
                    durationMs: info?.durationMs || undefined,
                  }
                : null
            }
            resolvePreview={id ? resolve : undefined}
            bind={(next) => {
              update({ url: next ? videoPath(next) : "" });
              validation?.correct(`${path}.url`);
            }}
          />
        </div>
        <div className="news-media-fields">
          <Text
            dir="auto"
            name={`${path}.alt`}
            label={t("videoBlock.videoDescription", {
              defaultValue: "Video description",
            })}
            help={t("videoBlock.whatTheVideoShowsForPeopleWho", {
              defaultValue:
                "What the video shows, for people who can’t watch it.",
            })}
            value={block.alt}
            change={(alt) => {
              update({ alt });
            }}
          />
          <Text
            dir="auto"
            name={`${path}.source`}
            label={t("videoBlock.videoAttributionRights", {
              defaultValue: "Video attribution / rights",
            })}
            value={block.source}
            change={(source) => {
              update({ source });
            }}
          />
          <Text
            dir="auto"
            name={`${path}.text`}
            label={t("videoBlock.captionOptional", {
              defaultValue: "Caption (optional)",
            })}
            value={block.text}
            change={(text) => {
              update({ text });
            }}
          />
        </div>
      </div>
    </>
  );
}
