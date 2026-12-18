import { localizedText } from "../i18n/message";
import { createTranslator, type Translator } from "../i18n/runtime";
import { useI18n } from "../i18n/provider";
import { ActionFields, rejectInvalidFields } from "../ui/action-fields";
import { useState } from "react";
import { Action, ErrorNotice } from "../catalog/controls";
import { Input } from "../catalog/dynamic-form";
import { matches, type Answers } from "../catalog/model";
import { APIError, post } from "../identity/api";
import type { Detail } from "../orders/model";
import { workSchema, type Work } from "./model";

const lockedLine = (t: Translator) =>
  t(
    "fulfillment:copy.lockedNowThatWorkHasStartedAskSupportToPauseTheOrderIfYouNeedToChangeThem",
    {
      defaultValue:
        "Locked now that work has started. Ask support to pause the order if you need to change them.",
    },
  );

/** What comes after saving, in the same words as the order banner. */
export function nextAfterSaving(
  work: Work,
  t: Translator = createTranslator("en"),
) {
  switch (work.next?.code) {
    case "add_details":
      return t("fulfillment:copy.stillNeededTheHighlightedDetails", {
        defaultValue: "Still needed: the highlighted details.",
      });
    case "complete_access_form":
      return t(
        "fulfillment:copy.nextShareYourGameSignInUsingThePrivateFormInMessages",
        {
          defaultValue:
            "Next, share your game sign-in using the private form in Messages.",
        },
      );
    case "await_access_form":
      return t("fulfillment:copy.nextWeLlAskForYourGameSignIn", {
        defaultValue: "Next, we'll ask for your game sign-in.",
      });
    case "propose_session":
      return t("fulfillment:copy.nextSuggestATimeToPlay", {
        defaultValue: "Next, suggest a time to play.",
      });
    case "session_proposed":
      return t("fulfillment:copy.nextWeLlConfirmYourSuggestedTime", {
        defaultValue: "Next, we'll confirm your suggested time.",
      });
    default:
      return t("fulfillment:copy.nothingElseIsNeededFromYouForNow", {
        defaultValue: "Nothing else is needed from you for now.",
      });
  }
}

/** Game IDs are plain text; anything else on this form still reads safely. */
const plainValue = (value: Answers[string] | undefined) =>
  typeof value === "string"
    ? value
    : Array.isArray(value)
      ? value.join(", ")
      : "";

const unanswered = (value: Answers[string] | undefined) =>
  value === undefined ||
  value === "" ||
  (Array.isArray(value) && value.length === 0);

/** The customer's game ID. Sign-in details never go here; see the chat form. */
export default function Handoff({
  detail,
  work,
  reload,
}: {
  detail: Detail;
  work: Work;
  reload: () => void;
}) {
  const { t } = useI18n("fulfillment");
  const [answers, setAnswers] = useState<Answers>(work.handoff ?? {}),
    [saved, setSaved] = useState(JSON.stringify(work.handoff ?? {})),
    [busy, setBusy] = useState(false),
    [done, setDone] = useState(false),
    [error, setError] = useState<unknown>(null),
    service = detail.offer.configuration.services.find(
      (s) => s.key === detail.order.service,
    );
  // A newer saved copy replaces the form only when nothing here is unsaved.
  const incoming = JSON.stringify(work.handoff ?? {});
  if (incoming !== saved) {
    setSaved(incoming);
    if (JSON.stringify(answers) === saved) setAnswers(work.handoff ?? {});
  }
  if (!service) return null;
  // The server's list wins, so a field it requires can always be supplied.
  const asked = work.next?.fields ?? [];
  const values = { ...detail.answers, ...answers },
    fields = service.fields.filter(
      (f) =>
        f.stage === "fulfillment" &&
        (matches(f.visible_when, values, service.fields) ||
          asked.includes(f.label)),
    ),
    locked = work.state === "in_progress";
  const required = (field: (typeof fields)[number]) =>
    field.required ||
    asked.includes(field.label) ||
    (!!field.required_when &&
      matches(field.required_when, values, service.fields));
  async function save() {
    setBusy(true);
    setError(null);
    setDone(false);
    try {
      rejectInvalidFields(
        fields
          .filter((field) => required(field) && unanswered(values[field.key]))
          .map((field) => ({
            path: field.key,
            message: localizedText("fulfillment:sentences.enterYour", {
              defaultValue: "Enter your {{label}}.",
              label: field.label,
            }),
          })),
        t,
      );
      await post(
        `/fulfillment/${work.order_id}/handoff`,
        { version: work.version, order_version: work.order_version, answers },
        workSchema,
      );
      setDone(true);
      reload();
    } catch (cause) {
      setError(cause);
      // The form stays filled in while the newer copy loads.
      if (cause instanceof APIError && cause.status === 409) reload();
    } finally {
      setBusy(false);
    }
  }
  if (!fields.length) return null;
  if (locked)
    return (
      <section
        className="order-game-id-saved"
        id="order-game-id"
        aria-label={t("handoff.yourGameID", { defaultValue: "Your game ID" })}
      >
        <h3>{t("handoff.yourGameID", { defaultValue: "Your game ID" })}</h3>
        <dl className="order-fact-grid">
          {fields
            .filter((field) => !unanswered(values[field.key]))
            .map((field) => (
              <div key={field.key}>
                <dt>{field.label}</dt>
                <dd>{plainValue(values[field.key])}</dd>
              </div>
            ))}
        </dl>
        <p className="order-game-id-locked">{lockedLine(t)}</p>
      </section>
    );
  return (
    <ActionFields error={error} busy={busy}>
      <section
        className="catalog-section order-game-id"
        id="order-game-id"
        tabIndex={-1}
      >
        <h3>{t("handoff.yourGameID", { defaultValue: "Your game ID" })}</h3>
        <p>
          {t("handoff.staffUseTheseToConfirmTheExact", {
            defaultValue:
              "Staff use these to confirm the exact account. Never enter a password here; if login access is needed, we'll ask through a protected form in chat.",
          })}
        </p>
        <fieldset disabled={busy}>
          <legend className="sr-only">
            {t("handoff.yourGameID", { defaultValue: "Your game ID" })}
          </legend>
          {fields.map((field) => (
            <Input
              key={field.key}
              field={field}
              config={detail.offer.configuration}
              value={values[field.key]}
              required={required(field)}
              error={undefined}
              change={(value) => {
                setDone(false);
                setAnswers((current) => {
                  const next = Object.fromEntries(
                    Object.entries(current).filter(
                      ([key]) => key !== field.key,
                    ),
                  );
                  if (value !== undefined) next[field.key] = value;
                  return next;
                });
              }}
            />
          ))}
        </fieldset>
        <div className="order-game-id-save">
          <ErrorNotice error={error} />
          {done && (
            <p role="status">
              <strong>{t("handoff.saved", { defaultValue: "Saved." })}</strong>{" "}
              {nextAfterSaving(work, t)}
            </p>
          )}
          <Action
            variant="primary"
            disabled={busy}
            onClick={() => {
              void save();
            }}
          >
            {t("handoff.saveYourGameID", { defaultValue: "Save your game ID" })}
          </Action>
        </div>
      </section>
    </ActionFields>
  );
}
