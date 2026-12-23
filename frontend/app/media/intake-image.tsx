import { useI18n } from "../i18n/provider";
import { Loading } from "../ui/loading";
import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "../portal-router";
import { Action, ErrorNotice } from "../catalog/controls";
import { sessionSchema } from "../identity/api";
import { useShownUser } from "../identity/shown-user";
import { useResource } from "../orders/resource";
import { DownloadImage, UploadImage } from "./attachment";

// References stay in the current form only. Refresh never restores private files.
export default function IntakeImage({
  scope,
  label,
  value,
  change,
  pending,
  onSignIn,
  required = false,
  describedBy,
  invalid,
}: {
  scope: string;
  label: string;
  required?: boolean;
  value: string | undefined;
  change: (id: string | undefined) => void;
  pending: (busy: boolean) => void;
  onSignIn?: (() => void) | undefined;
  describedBy?: string | undefined;
  invalid?: boolean | undefined;
}) {
  const { t } = useI18n("media");
  const session = useResource("/auth/session", sessionSchema);
  useShownUser("customer", session.data?.user?.id);
  const location = useLocation();
  const [existing, setExisting] = useState(value);
  const latest = useRef(pending);
  useEffect(() => {
    latest.current = pending;
  }, [pending]);
  useEffect(() => {
    latest.current(false);
    return () => {
      latest.current(false);
    };
  }, []);
  return (
    <section aria-label={label} className="intake-image">
      <h3>
        {label}{" "}
        <span className="quiet">
          {required
            ? t("intakeImage.required", { defaultValue: "(required)" })
            : t("intakeImage.optional", { defaultValue: "(optional)" })}
        </span>
      </h3>
      <p>
        {t("intakeImage.onlyPLAYORAStaffSeeThisImageHide", {
          defaultValue:
            "Only PLAYORA staff see this image. Hide personal details, passwords and recovery codes.",
        })}
      </p>
      <ErrorNotice error={session.error} />
      {session.loading ? (
        <Loading
          compact
          label={t("intakeImage.checkingPrivateUploadAccess", {
            defaultValue: "Checking private upload access…",
          })}
        />
      ) : session.error ? (
        <Action onClick={session.reload}>
          {t("intakeImage.retryUploadAccess", {
            defaultValue: "Retry upload access",
          })}
        </Action>
      ) : !session.data?.user || session.data.mfa_required ? (
        <p>
          <Link
            onClick={onSignIn}
            to={
              "/login?returnTo=" +
              encodeURIComponent(location.pathname + location.search)
            }
          >
            {t("intakeImage.signInToAttachAScreenshot", {
              defaultValue: "Sign in to attach a screenshot",
            })}
          </Link>
          .{" "}
          {required
            ? t("media:copy.thisImageIsRequiredToContinue", {
                defaultValue: "This image is required to continue.",
              })
            : t("media:copy.youCanContinueWithoutOne", {
                defaultValue: "You can continue without one.",
              })}
        </p>
      ) : existing ? (
        <>
          <p>
            {t("intakeImage.previouslyCheckedImageAttached", {
              defaultValue: "Previously checked image attached.",
            })}
          </p>
          <DownloadImage id={existing} admin={false} />
          <Action
            onClick={() => {
              setExisting(undefined);
              change(undefined);
              pending(false);
            }}
          >
            {t("intakeImage.removeImageFromThisRequest", {
              defaultValue: "Remove image from this request",
            })}
          </Action>
          <p className="quiet">
            {t("intakeImage.removingItFromTheseChoicesDoesNot", {
              defaultValue:
                "Removing it from these choices does not erase evidence already submitted with this order.",
            })}
          </p>
        </>
      ) : (
        <UploadImage
          conversation=""
          intakeKey={scope}
          admin={false}
          visibility="public"
          label={label}
          describedBy={describedBy}
          invalid={invalid}
          change={(id, busy) => {
            change(id || undefined);
            pending(busy);
          }}
        />
      )}
      <p className="quiet">
        {t("intakeImage.finishTheSafetyCheckOrRemoveThe", {
          defaultValue:
            "Finish the safety check or remove the image before submitting. Unsubmitted uploads expire after 24 hours. Reloading this form does not restore private screenshots.",
        })}
      </p>
    </section>
  );
}
