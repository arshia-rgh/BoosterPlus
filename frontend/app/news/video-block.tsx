import { useCallback, useContext, useEffect, useId, useState } from "react";
import { Text } from "../catalog/controls";
import { FieldValidation, fieldError } from "../ui/form-validation";
import { MediaSlot, type MediaActivity, type SlotPhase } from "../media/slot";
import { videoGrant } from "../media/download";
import { VID_MB, VID_MIN } from "../media/video-model";
import { codecWarning, useStaffVideo } from "../artwork/staff-video";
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
): string {
  switch (phase) {
    case "preparing":
    case "uploading":
    case "paused":
    case "waiting":
    case "stopped":
      return WAIT_FOR_VIDEO;
    case "checking":
    case "delayed":
      return "Video is still being checked.";
    case "rejected":
      return "Video wasn’t accepted. Replace it.";
    default:
      break;
  }
  if (!state || state === "ready") return "";
  return state === "rejected" || state === "missing"
    ? "Video wasn’t accepted. Replace it."
    : "Video is still being checked.";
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
  const path = `blocks.${String(index)}`;
  const inputId = useId();
  const validation = useContext(FieldValidation);
  const register = validation?.register;
  useEffect(() => {
    if (register)
      return register({ name: `${path}.url`, id: inputId, label: "Video" });
  }, [register, path, inputId]);
  const id = videoBlockID(block.url);
  const info = useStaffVideo(id);
  const [phase, setPhase] = useState<SlotPhase | "">("");
  const onActivity = useCallback((_: MediaActivity, next: SlotPhase) => {
    setPhase(next);
  }, []);
  const resolve = useCallback(() => videoGrant(id, "preview", "admin"), [id]);
  const issue = videoBlockIssue(phase, id ? info?.state : undefined);
  const state = info?.state;
  // A refused save names the empty video field; while the upload is still
  // sending, the block issue above says what to do instead.
  const fieldIssue = sendingPhase(phase)
    ? undefined
    : fieldError(validation, `${path}.url`);
  return (
    <>
      {issue && <p className="field-error">{issue}</p>}
      <div
        className="news-video-slot"
        data-news-field={`${path}.url`}
        tabIndex={-1}
      >
        <MediaSlot
          title="Video"
          aspect="16:9"
          help={`MP4 or MOV, up to ${String(VID_MB)} MB and ${String(VID_MIN)} min.`}
          adapter={{
            kind: "video",
            purpose: "news",
            resumeScope: scope,
            slot,
          }}
          inputId={inputId}
          error={fieldIssue}
          warning={codecWarning(info?.codec)}
          onActivity={onActivity}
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
      <Text
        name={`${path}.alt`}
        label="Video description"
        help="What the video shows, for people who can’t watch it."
        value={block.alt}
        change={(alt) => {
          update({ alt });
        }}
      />
      <Text
        name={`${path}.source`}
        label="Video attribution / rights"
        value={block.source}
        change={(source) => {
          update({ source });
        }}
      />
      <Text
        name={`${path}.text`}
        label="Caption (optional)"
        value={block.text}
        change={(text) => {
          update({ text });
        }}
      />
    </>
  );
}
