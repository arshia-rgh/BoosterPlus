import { separator } from "../ui/separators";
import { pillText } from "../ui/list-rows";
import { orderSectionPath } from "../orders/presentation";
import { PhoneEditNote } from "../admin/editor-lock";
import { FieldValidation, ValidationSummary } from "../ui/form-validation";
import { LocalTime as LocalTimeText } from "../ui/local-time";
import { useActionValidation } from "../ui/action-validation";
import { windowIssues, noteIssues, validZone } from "./validation";
import { Link, useLocation, type Location } from "../portal-router";
import { useEffect, useRef, useState } from "react";
import { WorkspaceDialog } from "../ui/detail-dialog";
import { useRecordDraft } from "../ui/record-drafts";
import { calendarRange } from "./calendar-range";
import "./progress-sessions.css";
import { Action, ErrorNotice, Select, Text } from "../catalog/controls";
import { APIError, get, post } from "../identity/api";
import { useResource } from "../orders/resource";
import { active, type Work } from "./model";
import {
  bookingSchema,
  bookingsSchema,
  slotsSchema,
  localInput,
  type Booking,
  type LocalTime,
} from "./calendar-model";
import TimeInput from "./time-input";
import { Disclosure } from "../ui/primitives/disclosure";
function Proposal({
  work,
  previous,
  reload,
  saved,
  conflict,
}: {
  work: Work;
  previous: Booking | null;
  reload: () => void;
  saved: () => void;
  conflict: () => void;
}) {
  const location: Location<unknown> = useLocation();
  const [week, setWeek] = useState("0"),
    [after, setAfter] = useState(""),
    [selected, setSelected] = useState(""),
    [zone, setZone] = useState("UTC"),
    [start, setStart] = useState<LocalTime>({
      local: "",
      zone: "UTC",
      occurrence: "",
    }),
    [end, setEnd] = useState<LocalTime>({
      local: "",
      zone: "UTC",
      occurrence: "",
    }),
    [note, setNote] = useState(""),
    [key, setKey] = useState(() => crypto.randomUUID()),
    [error, setError] = useState<unknown>(null),
    [busy, setBusy] = useState(false),
    slots = useResource(
      `/fulfillment/${work.order_id}/slots?week=${week}&after=${encodeURIComponent(after)}`,
      slotsSchema,
    );
  const validation = useActionValidation();
  // Other people's changes refresh the free times. They never clear this draft.
  const reloadSlots = slots.reload;
  useEffect(() => {
    reloadSlots();
  }, [work.version, reloadSlots]);
  const selectedSlot = slots.data?.items.find(
    (s) => `${s.availability_id}:${s.starts_at}` === selected,
  );
  function edit() {
    setKey(crypto.randomUUID());
  }
  async function save() {
    if (!selectedSlot || slots.loading || slots.error || busy) return;
    const issues = [
      ...windowIssues({ ...start, zone }, { ...end, zone }),
      ...noteIssues(note),
    ];
    if (!validZone(zone))
      issues.unshift({
        path: "zone",
        message: "Enter a valid IANA time zone, such as Europe/Berlin.",
      });
    if (!validation.check(issues)) return;
    setBusy(true);
    setError(null);
    try {
      await post(
        `/fulfillment/${work.order_id}/bookings`,
        {
          work_version: work.version,
          request_key: key,
          availability_id: selectedSlot.availability_id,
          start: { ...start, zone },
          end: { ...end, zone },
          previous_id: previous?.id ?? "",
          previous_version: previous?.version ?? 0,
          note,
        },
        bookingSchema,
      );
      reload();
      saved();
    } catch (cause) {
      validation.server(cause);
      setError(cause);
      // Load what changed. Everything typed stays, ready for another try.
      if (cause instanceof APIError && cause.status === 409) {
        slots.reload();
        conflict();
      }
    } finally {
      setBusy(false);
    }
  }
  return (
    <FieldValidation value={validation.validation}>
      <section className="catalog-section">
        <h3>
          {previous ? "Propose a replacement session" : "Propose a session"}
        </h3>
        <p>
          A proposal reserves nothing until staff confirms it. Rescheduling
          cancels the old session and keeps its history. No fee or price change
          is applied here.
        </p>
        <ErrorNotice error={error ?? slots.error} />
        <ValidationSummary
          issues={validation.validation.issues}
          fields={validation.validation.fields}
        />
        <fieldset disabled={busy}>
          <legend>Session proposal</legend>
          <Select
            label="Availability period"
            value={week}
            options={Array.from(
              { length: 13 },
              (_, i) =>
                [
                  String(i),
                  i === 0
                    ? "Next 7 days"
                    : `${String(i * 7 + 1)}–${String(Math.min(90, (i + 1) * 7))} days ahead`,
                ] as const,
            )}
            change={(value) => {
              setWeek(value);
              setAfter("");
              setSelected("");
              edit();
            }}
          />
          <Select
            label="Available window"
            value={selected}
            options={[
              ["", "Choose available times"],
              ...(slots.data?.items.map(
                (slot) =>
                  [
                    `${slot.availability_id}:${slot.starts_at}`,
                    calendarRange(slot.starts_at, slot.ends_at, slot.timezone),
                  ] as const,
              ) ?? []),
            ]}
            change={(value) => {
              setSelected(value);
              edit();
              const slot = slots.data?.items.find(
                (s) => `${s.availability_id}:${s.starts_at}` === value,
              );
              if (slot) {
                try {
                  setStart({
                    local: localInput(slot.starts_at, zone),
                    zone,
                    occurrence: "",
                  });
                  setEnd({
                    local: localInput(slot.ends_at, zone),
                    zone,
                    occurrence: "",
                  });
                } catch (cause) {
                  setError(cause);
                }
              }
            }}
          />
          {slots.data?.next && (
            <Action
              onClick={() => {
                setAfter(slots.data?.next ?? "");
                setSelected("");
              }}
            >
              More available windows
            </Action>
          )}
          {after && (
            <Action
              onClick={() => {
                setAfter("");
                setSelected("");
              }}
            >
              First available windows
            </Action>
          )}
          {slots.data?.items.length === 0 && (
            <p>
              No free windows in this period. Ask support or select another
              period.
            </p>
          )}
          <Action disabled={slots.loading} onClick={slots.reload}>
            {slots.loading ? "Checking availability…" : "Refresh availability"}
          </Action>
          {!selectedSlot && (
            <p>
              Select an available window before entering session details.{" "}
              <Link
                state={location.state}
                to={orderSectionPath(work.order_id, "messages")}
              >
                Ask about a session
              </Link>
            </p>
          )}
          {selectedSlot && (
            <>
              <Text
                name="zone"
                label="Session time zone (IANA)"
                value={zone}
                change={(value) => {
                  setZone(value);
                  edit();
                }}
                help="Enter local start/end times for this zone. Repeated clock hours require an explicit occurrence."
              />
              <TimeInput
                name="start"
                label="Session start"
                value={{ ...start, zone }}
                change={(value) => {
                  setStart(value);
                  edit();
                }}
              />
              <TimeInput
                name="end"
                label="Session end"
                value={{ ...end, zone }}
                change={(value) => {
                  setEnd(value);
                  edit();
                }}
              />
              <Text
                name="note"
                label="Session note"
                value={note}
                change={(value) => {
                  setNote(value);
                  edit();
                }}
                help="Scheduling only; do not enter credentials."
              />
            </>
          )}
        </fieldset>
        <Action
          disabled={busy || !selectedSlot || slots.loading || !!slots.error}
          onClick={() => {
            void save();
          }}
        >
          Submit session proposal
        </Action>
      </section>
    </FieldValidation>
  );
}
export default function Bookings({
  work,
  audience,
  reload,
  visible = true,
  disabled = false,
}: {
  work: Work;
  audience: "account" | "admin" | "booster";
  reload: () => void;
  visible?: boolean;
  disabled?: boolean;
}) {
  const base = `${audience === "account" ? "" : "/" + audience}/fulfillment/${work.order_id}`;
  const [after, setAfter] = useState("");
  const [notes, setNotes] = useState(() => new Map<string, string>());
  const [previous, setPrevious] = useState<Booking | null>(null);
  const [proposed, setProposed] = useState(0);
  const [replacementEnded, setReplacementEnded] = useState(false);
  const [reviewID, setReviewID] = useState("");
  const [reviewOpen, setReviewOpen] = useState(false);
  type SessionAction =
    "confirm" | "cancel" | "attended" | "no_show" | "reschedule";
  const [actionReview, setActionReview] = useState<{
    id: string;
    version: number;
    action: SessionAction;
  } | null>(null);
  const actionHeading = useRef<HTMLHeadingElement>(null);
  const actionTrigger = useRef<HTMLButtonElement | null>(null);
  useEffect(() => {
    if (actionReview) actionHeading.current?.focus();
  }, [actionReview]);
  const [error, setError] = useState<unknown>(null);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const bookingsPath = `${base}/bookings?after=${encodeURIComponent(after)}&revision=${String(work.version)}`;
  const resource = useResource(bookingsPath, bookingsSchema);
  const selected = resource.error
    ? undefined
    : resource.data?.items.find((value) => value.id === reviewID);
  const dialogOpen = reviewOpen && visible && !!selected;
  const validation = useActionValidation(undefined, dialogOpen);
  const trigger = useRef<HTMLButtonElement | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const proposalRoot = useRef<HTMLDivElement>(null);
  const lock = useRef(false);
  const controlsDisabled = busy || disabled || resource.loading || !visible;
  useRecordDraft(
    [...notes.values()].some((value) => value !== ""),
    busy,
  );
  useEffect(() => {
    if (previous && visible) proposalRoot.current?.focus();
  }, [previous, visible]);
  const availableActions = (value: Booking) =>
    new Map<SessionAction, boolean>([
      [
        "confirm",
        active(work) && audience !== "account" && value.state === "proposed",
      ],
      [
        "cancel",
        active(work) && ["proposed", "confirmed"].includes(value.state),
      ],
      [
        "reschedule",
        active(work) &&
          audience === "account" &&
          ["proposed", "confirmed"].includes(value.state),
      ],
      [
        "attended",
        audience !== "account" &&
          value.state === "confirmed" &&
          new Date(value.starts_at) <= new Date(),
      ],
      [
        "no_show",
        audience !== "account" &&
          value.state === "confirmed" &&
          new Date(value.starts_at) <= new Date() &&
          new Date(value.ends_at) <= new Date(),
      ],
    ]);
  async function change(
    value: Booking,
    action: "confirm" | "cancel" | "attended" | "no_show",
  ) {
    const note = notes.get(value.id) ?? "";
    if (
      lock.current ||
      controlsDisabled ||
      !availableActions(value).get(action) ||
      !validation.check(noteIssues(note))
    )
      return;
    lock.current = true;
    setBusy(true);
    setError(null);
    setNotice("");
    try {
      const saved = await post(
        `${base}/bookings/${value.id}/${action}`,
        { version: value.version, note },
        bookingSchema,
      );
      setNotes((current) => {
        const next = new Map(current);
        next.delete(value.id);
        return next;
      });
      setNotice(
        `Session ${saved.state.replaceAll("_", " ")}: ${calendarRange(saved.starts_at, saved.ends_at, saved.timezone)}.`,
      );
      setReviewOpen(false);
      setActionReview(null);
      validation.clear();
      resource.reload();
      reload();
    } catch (cause) {
      validation.server(cause);
      setError(cause);
      if (cause instanceof APIError && cause.status === 409) {
        resource.reload();
        reload();
      }
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  const refresh = () => {
    setPrevious(null);
    setReplacementEnded(false);
    resource.reload();
    reload();
  };
  // Only after a refused save, once the customer has been told it changed. A
  // background change must not quietly move the version they are replacing.
  async function recheckReplacement() {
    if (!previous) return;
    const fresh = await get(bookingsPath, bookingsSchema).catch(() => null);
    const latest = fresh?.items.find((value) => value.id === previous.id);
    if (!latest) return;
    if (
      ["proposed", "confirmed"].includes(latest.state) &&
      Date.parse(latest.starts_at) > Date.now()
    ) {
      setPrevious(latest);
    } else {
      setPrevious(null);
      setReplacementEnded(true);
    }
  }
  const localZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const times = (value: Booking) => (
    <>
      <p className="session-time-range">
        {calendarRange(value.starts_at, value.ends_at, value.timezone)}
      </p>
      {value.timezone === localZone ? (
        <p className="session-time-context">Your local time is the same.</p>
      ) : (
        <p className="session-time-context">
          Your local time:{" "}
          {calendarRange(value.starts_at, value.ends_at, localZone)}
        </p>
      )}
    </>
  );
  const selectedActions = selected ? availableActions(selected) : null;
  const currentAction =
    selected &&
    actionReview?.id === selected.id &&
    actionReview.version === selected.version &&
    selectedActions?.get(actionReview.action)
      ? actionReview.action
      : null;
  const actionLabels = new Map<SessionAction, string>([
    ["confirm", "Confirm session"],
    ["cancel", "Cancel session"],
    ["attended", "Mark attended"],
    ["no_show", "Record no-show"],
    ["reschedule", "Continue to replacement proposal"],
  ]);
  const actionDescriptions = new Map<SessionAction, string>([
    [
      "confirm",
      "Confirm only this proposed time. Current availability and work checks still apply.",
    ],
    [
      "cancel",
      "Cancel only this session with the recorded reason. This does not create a replacement booking.",
    ],
    [
      "attended",
      "Record attendance for this exact session with the reason above.",
    ],
    [
      "no_show",
      "Record a no-show for this exact ended session with the reason above.",
    ],
    [
      "reschedule",
      "A proposal reserves nothing until staff confirms it. Rescheduling cancels the old session and keeps its history. No fee or price change is applied here. Continue through the existing availability and replacement-proposal form.",
    ],
  ]);
  return (
    <section className="catalog-section session-records">
      <h3 ref={heading} tabIndex={-1}>
        Play-together sessions
      </h3>
      <p>
        {audience === "account"
          ? "Propose a time, then wait for staff confirmation."
          : "Review proposed times and confirm or cancel a session."}{" "}
        Work can begin after the required player information is saved and a
        current session is confirmed.
      </p>
      <ErrorNotice error={resource.error} />
      {notice && <p role="status">{notice}</p>}
      <fieldset disabled={controlsDisabled}>
        <legend>Session records</legend>
        {!resource.error &&
          resource.data?.items.map((value) => {
            const actions = availableActions(value);
            return (
              <article
                className="catalog-section session-record"
                key={value.id}
              >
                <h4>{pillText(value.state)}</h4>
                {times(value)}
                {value.previous_id && (
                  <p>Replacement for an earlier session.</p>
                )}
                <Disclosure summary="Session history">
                  <ol>
                    {value.history.map((event) => (
                      <li key={event.version}>
                        {pillText(event.state)}
                        {separator}
                        {event.note}
                        {separator}
                        <LocalTimeText value={event.created_at} />
                      </li>
                    ))}
                  </ol>
                </Disclosure>
                {[...actions.values()].some(Boolean) && (
                  <button
                    type="button"
                    className="button secondary"
                    disabled={controlsDisabled}
                    aria-label={`Review ${value.state.replaceAll("_", " ")} session: ${calendarRange(value.starts_at, value.ends_at, value.timezone)}`}
                    onClick={(event) => {
                      trigger.current = event.currentTarget;
                      setReviewID(value.id);
                      setReviewOpen(true);
                      setActionReview(null);
                      setError(null);
                      validation.clear();
                    }}
                  >
                    Review session
                  </button>
                )}
                {!!notes.get(value.id) && (
                  <p className="session-draft-note">
                    Unsent action reason retained for this session.
                  </p>
                )}
              </article>
            );
          })}
        {resource.data?.items.length === 0 && <p>No sessions proposed.</p>}
        {resource.data?.next && (
          <Action
            onClick={() => {
              setAfter(resource.data?.next ?? "");
            }}
          >
            Older sessions
          </Action>
        )}
        {after && (
          <Action
            onClick={() => {
              setAfter("");
            }}
          >
            Newest sessions
          </Action>
        )}
      </fieldset>
      <WorkspaceDialog
        open={dialogOpen}
        title="Review session"
        busy={busy}
        returnFocus={trigger}
        fallbackFocus={heading}
        onClose={() => {
          setReviewOpen(false);
        }}
      >
        {selected && selectedActions && (
          <FieldValidation value={validation.validation}>
            <p className="session-order-context">
              {audience === "booster" ? "Assignment order" : "Order"}{" "}
              <span className="record-id">{work.order_id}</span> · {work.game} ·{" "}
              {work.service}
            </p>
            <h3>{pillText(selected.state)}</h3>
            {times(selected)}
            <p>
              Session reference:{" "}
              <span className="record-id">{selected.id}</span>
            </p>
            {selected.previous_id && (
              <p>
                Replacement for session{" "}
                <span className="record-id">{selected.previous_id}</span>.
              </p>
            )}
            <ErrorNotice error={error} />
            {busy && (
              <p role="status">
                Saving this session update. Please wait for its result.
              </p>
            )}
            <ValidationSummary
              issues={validation.validation.issues}
              fields={validation.validation.fields}
            />
            {/* Round 14 (S2): staff session decisions are not offered on a
                phone (R-088); the session above stays readable. */}
            {audience === "admin" && (
              <div data-phone-only>
                <PhoneEditNote />
              </div>
            )}
            <fieldset
              disabled={controlsDisabled}
              data-edit-entry={audience === "admin" ? "" : undefined}
            >
              <legend>Actions for this session</legend>
              <Text
                name="note"
                label="Session action reason"
                value={notes.get(selected.id) ?? ""}
                change={(note) => {
                  setNotes((current) =>
                    new Map(current).set(selected.id, note),
                  );
                }}
                help="This reason applies only to the session shown above. Closing keeps your unsent note."
              />
              <div className="catalog-actions session-review-actions">
                {(
                  [
                    ["confirm", "Review confirmation"],
                    ["cancel", "Review cancellation"],
                    ["reschedule", "Reschedule this session"],
                    ["attended", "Review attendance"],
                    ["no_show", "Review no-show"],
                  ] as const
                ).map(
                  ([action, label]) =>
                    selectedActions.get(
                      action === "no_show" ? "attended" : action,
                    ) && (
                      <button
                        key={action}
                        type="button"
                        className={`button${action === "confirm" || action === "attended" ? "" : " secondary"}`}
                        disabled={
                          controlsDisabled || !selectedActions.get(action)
                        }
                        aria-expanded={currentAction === action}
                        onClick={(event) => {
                          if (!selectedActions.get(action)) return;
                          actionTrigger.current = event.currentTarget;
                          setActionReview({
                            id: selected.id,
                            version: selected.version,
                            action,
                          });
                        }}
                      >
                        {label}
                      </button>
                    ),
                )}
              </div>
              {selectedActions.get("attended") &&
                !selectedActions.get("no_show") && (
                  <p>No-show can be recorded only after the session ends.</p>
                )}
              {![...selectedActions.values()].some(Boolean) && (
                <p>No action is available for the current session state.</p>
              )}
              {currentAction && (
                <section
                  className="fulfillment-action-review"
                  aria-label="Review session action"
                >
                  <h4 ref={actionHeading} tabIndex={-1}>
                    {actionLabels.get(currentAction)}
                  </h4>
                  <p>{actionDescriptions.get(currentAction)}</p>
                  <p>
                    <strong>Exact target:</strong>{" "}
                    {calendarRange(
                      selected.starts_at,
                      selected.ends_at,
                      selected.timezone,
                    )}
                    {separator}
                    {pillText(selected.state)}
                  </p>
                  <div className="catalog-actions">
                    <Action
                      disabled={controlsDisabled}
                      onClick={() => {
                        if (controlsDisabled) return;
                        if (currentAction === "reschedule") {
                          setReviewOpen(false);
                          setPrevious(selected);
                          setReplacementEnded(false);
                          setProposed((count) => count + 1);
                          setActionReview(null);
                        } else {
                          void change(selected, currentAction);
                        }
                      }}
                    >
                      {actionLabels.get(currentAction)}
                    </Action>
                    <Action
                      variant="secondary"
                      disabled={controlsDisabled}
                      onClick={() => {
                        setActionReview(null);
                        actionTrigger.current?.focus();
                      }}
                    >
                      Back to session
                    </Action>
                  </div>
                </section>
              )}
            </fieldset>
          </FieldValidation>
        )}
      </WorkspaceDialog>
      {audience === "account" && active(work) && (
        <div
          ref={proposalRoot}
          tabIndex={-1}
          role="group"
          aria-label="Session proposal form"
        >
          <fieldset disabled={disabled || !visible}>
            <legend className="sr-only">Propose a session</legend>
            {replacementEnded && (
              <p role="status">
                The session you were replacing can no longer be changed. Your
                times and note are still here, and this now sends as a new
                proposal.
              </p>
            )}
            <Proposal
              key={proposed}
              work={work}
              previous={previous}
              reload={refresh}
              saved={() => {
                setProposed((count) => count + 1);
              }}
              conflict={() => {
                void recheckReplacement();
                resource.reload();
                reload();
              }}
            />
          </fieldset>
        </div>
      )}
    </section>
  );
}
