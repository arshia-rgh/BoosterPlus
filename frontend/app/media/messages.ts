import { APIError } from "../identity/api";
import { createTranslator, type Translator } from "../i18n/runtime";
/** Stable owned upload messages are translated when shown; jobs retain their original state. */
const keys = new Map<string, string>([
  [
    "This is a different file. Starting a new upload.",
    "media:messages.thisIsADifferentFileStartingANewUpload",
  ],
  ["Video is longer than 10 min.", "media:messages.videoIsLongerThan10Min"],
  ["Replacement cancelled", "media:messages.replacementCancelled"],
  ["Upload cancelled", "media:messages.uploadCancelled"],
  [
    "Choose a JPEG, PNG, or WebP image no larger than 4 MB (4,194,304 bytes).",
    "media:messages.chooseAJPEGPNGOrWebPImageNoLargerThan4MB4194304Bytes",
  ],
  [
    "Image upload failed. Retry the same image when your connection recovers.",
    "media:messages.imageUploadFailedRetryTheSameImageWhenYourConnectionRecovers",
  ],
  [
    "Choose a JPEG, PNG or WebP picture.",
    "media:messages.chooseAJPEGPNGOrWebPPicture",
  ],
  ["Picture is larger than 4 MB.", "media:messages.pictureIsLargerThan4MB"],
  [
    "Upload access changed. Refresh this page and try again.",
    "media:messages.uploadAccessChangedRefreshThisPageAndTryAgain",
  ],
  ["Too large.", "media:messages.tooLarge"],
  ["Unsupported or damaged file.", "media:messages.unsupportedOrDamagedFile"],
  ["Failed the safety check.", "media:messages.failedTheSafetyCheck"],
  [
    "Your admin session ended. Sign in again, then retry.",
    "media:messages.yourAdminSessionEndedSignInAgainThenRetry",
  ],
  [
    "Admin verification is required. Verify, then retry.",
    "media:messages.adminVerificationIsRequiredVerifyThenRetry",
  ],
  [
    "This upload is still processing. Retry in a moment.",
    "media:messages.thisUploadIsStillProcessingRetryInAMoment",
  ],
  [
    "Too many uploads right now. Wait, then retry.",
    "media:messages.tooManyUploadsRightNowWaitThenRetry",
  ],
  ["Video is larger than 256 MB.", "media:messages.videoIsLargerThan256MB"],
  ["Choose an MP4 or MOV video.", "media:messages.chooseAnMP4OrMOVVideo"],
  [
    "This file can't be read. Choose it again.",
    "media:messages.thisFileCanTBeReadChooseItAgain",
  ],
  [
    "This file changed or can't be read. Choose it again.",
    "media:messages.thisFileChangedOrCanTBeReadChooseItAgain",
  ],
  [
    "Too many uploads right now. Try again later.",
    "media:messages.tooManyUploadsRightNowTryAgainLater",
  ],
  [
    "Your sign-in has expired. Sign in again, then retry.",
    "media:messages.yourSignInHasExpiredSignInAgainThenRetry",
  ],
  [
    "This upload is no longer available. Choose the video again.",
    "media:messages.thisUploadIsNoLongerAvailableChooseTheVideoAgain",
  ],
  [
    "Upload limit reached. Remove an unfinished video or try later.",
    "media:messages.uploadLimitReachedRemoveAnUnfinishedVideoOrTryLater",
  ],
  [
    "Video storage is busy. Try again later.",
    "media:messages.videoStorageIsBusyTryAgainLater",
  ],
  [
    "This upload changed. Choose the video again.",
    "media:messages.thisUploadChangedChooseTheVideoAgain",
  ],
  [
    "Your sign-in has expired. Sign in again, then retry this image.",
    "media:messages.yourSignInHasExpiredSignInAgainThenRetryThisImage",
  ],
  [
    "This upload is no longer available. Remove it and choose the image again.",
    "media:messages.thisUploadIsNoLongerAvailableRemoveItAndChooseTheImageAgain",
  ],
  [
    "This upload has expired or changed. Remove it and choose the image again.",
    "media:messages.thisUploadHasExpiredOrChangedRemoveItAndChooseTheImageAgain",
  ],
  [
    "This image is too large. Choose a JPEG, PNG or WebP up to 4 MB.",
    "media:messages.thisImageIsTooLargeChooseAJPEGPNGOrWebPUpTo4MB",
  ],
  [
    "This image could not be accepted. Remove it and choose a JPEG, PNG or WebP up to 4 MB.",
    "media:messages.thisImageCouldNotBeAcceptedRemoveItAndChooseAJPEGPNGOrWebPUpTo4MB",
  ],
  [
    "Too many upload attempts. Wait a few minutes, then retry this image.",
    "media:messages.tooManyUploadAttemptsWaitAFewMinutesThenRetryThisImage",
  ],
  [
    "Image storage is temporarily unavailable. Your image is still selected; try again shortly.",
    "media:messages.imageStorageIsTemporarilyUnavailableYourImageIsStillSelectedTryAgainShortly",
  ],
  ["Too long.", "media:messages.tooLong"],
  ["Upload didn't finish in time.", "media:messages.uploadDidnTFinishInTime"],
]);
export function mediaMessage(
  message: string,
  t: Translator = createTranslator("en"),
) {
  const key = keys.get(message);
  return key ? t(key, { defaultValue: message }) : message;
}
/** Keep status/code/validation metadata and never interpret a private URL as a message key. */
export function mediaError(error: unknown, t: Translator) {
  if (!(error instanceof APIError)) return error;
  const message = mediaMessage(error.message, t);
  return message === error.message
    ? error
    : Object.assign(new APIError(message), error, { message });
}
