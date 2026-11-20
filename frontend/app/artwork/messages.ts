import type { Translator } from "../i18n/runtime";

// Async work stores stable source messages; resolve owned copy at render time so
// a language switch never restarts a request or leaves its status in the old language.
export const artworkMessages = {
  chooseAJPEGPNGOrWebPImage:
    "Choose a JPEG, PNG or WebP image up to 4 MB (4,194,304 bytes). SVG and animated formats are not supported.",
  thisImageCouldNotBeOpenedOr:
    "This image could not be opened or exceeds 4 megapixels / 4096 px per edge. Export a smaller still image and try again.",
  checkingImageAndPreparingVersions: "Checking image and preparing versions…",
  yourAdminSessionEndedSignInAgain:
    "Your admin session ended. Sign in again, then retry this image.",
  adminVerificationIsRequiredVerifyYourSession:
    "Admin verification is required. Verify your session, then retry.",
  thisUploadIsStillProcessingOrIts:
    "This upload is still processing or its state changed. Wait a moment, then retry the same image.",
  theSafetyCheckRejectedThisImageChoose:
    "The safety check rejected this image. Choose a different JPEG, PNG or WebP file.",
  theImageServiceIsBusyOrThe:
    "The image service is busy or the upload limit was reached. Wait before retrying.",
  imageProcessingIsUnavailableYourCurrentImage:
    "Image processing is unavailable. Your current image is unchanged. Retry this upload when the service recovers.",
  safetyChecksPassedLoadingImagePreviews:
    "Safety checks passed. Loading image previews…",
  theConnectionTimedOutYourCurrentImage:
    "The connection timed out. Your current image is unchanged. Retry the same upload to recover its result.",
  reloadingCheckedImagePreviews: "Reloading checked image previews…",
  imageAddedSaveTheListingToKeep: "Image added. Save the listing to keep it.",
  imageAddedToThisDraftCheckAlternative:
    "Image added to this draft. Check alternative text and attribution, then save and publish when ready.",
  replacementCancelledYourCurrentDraftImageIs:
    "Replacement cancelled. Your current draft image is unchanged.",
  adjustTheFocalPointThenPrepareNew:
    "Adjust the focal point, then prepare new versions.",
  defaultArtworkRestoredInThisDraftSave:
    "Default artwork restored in this draft. Save and publish to update the live game.",
};
const keys = new Map(
  Object.entries(artworkMessages).map(([key, value]) => [value, key]),
);
export function artworkMessage(value: string, t: Translator) {
  const key = keys.get(value);
  return key ? t(`artwork:messages.${key}`, { defaultValue: value }) : value;
}
