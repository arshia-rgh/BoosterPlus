import { localizedText } from "../i18n/message";
import { eventNote } from "../i18n/event-note";
import { Trans } from "react-i18next";
import { createTranslator, type Translator } from "../i18n/runtime";
import { useI18n } from "../i18n/provider";
import { separator } from "../ui/separators";
import { ListPill, pillText } from "../ui/list-rows";
import { TableRegion } from "../ui/primitives";
import "../ui/data-table.css";
import "./pro-work.css";
import { orderSectionPath } from "../orders/presentation";
import { PhoneEditNote } from "../ui/editor-lock";
import { FieldValidation, ValidationSummary } from "../ui/form-validation";
import { LocalTime as LocalTimeText } from "../ui/local-time";
import { useActionValidation } from "../ui/action-validation";
import { windowIssues, noteIssues, validZone } from "./validation";
import { Link, useLocation, type Location } from "../portal-router";
import { useEffect, useRef, useState, type ReactNode } from "react";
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
  const { t, formatNumber, locale } = useI18n("fulfillment");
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
      ...windowIssues({ ...start, zone }, { ...end, zone }, "", false),
      ...noteIssues(note, "note"),
    ];
    if (!validZone(zone))
      issues.unshift({
        path: "zone",
        message: localizedText(
          "fulfillment:copy.enterAValidIANATimeZoneSuchAsEuropeBerlin",
          {
            defaultValue:
              "Enter a valid IANA time zone, such as Europe/Berlin.",
          },
        ),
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
          {previous
            ? t("fulfillment:copy.proposeAReplacementSession", {
                defaultValue: "Propose a replacement session",
              })
            : t("fulfillment:copy.proposeASession", {
                defaultValue: "Propose a session",
              })}
        </h3>
        <p>
          {t("bookings.aProposalReservesNothingUntilStaffConfirms", {
            defaultValue:
              "A proposal reserves nothing until staff confirms it. Rescheduling cancels the old session and keeps its history. No fee or price change is applied here.",
          })}
        </p>
        <ErrorNotice error={error ?? slots.error} />
        <ValidationSummary
          issues={validation.validation.issues}
          fields={validation.validation.fields}
        />
        <fieldset disabled={busy}>
          <legend>
            {t("bookings.sessionProposal", {
              defaultValue: "Session proposal",
            })}
          </legend>
          <Select
            label={t("bookings.availabilityPeriod", {
              defaultValue: "Availability period",
            })}
            value={week}
            options={Array.from(
              { length: 13 },
              (_, i) =>
                [
                  String(i),
                  i === 0
                    ? t("fulfillment:copy.next7Days", {
                        defaultValue: "Next 7 days",
                      })
                    : t("fulfillment:sentences.daysAhead", {
                        defaultValue: "{{number}}–{{number2}} days ahead",
                        number: formatNumber(i * 7 + 1),
                        number2: formatNumber(Math.min(90, (i + 1) * 7)),
                      }),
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
            label={t("bookings.availableWindow", {
              defaultValue: "Available window",
            })}
            value={selected}
            options={[
              [
                "",
                t("fulfillment:copy.chooseAvailableTimes", {
                  defaultValue: "Choose available times",
                }),
              ],
              ...(slots.data?.items.map(
                (slot) =>
                  [
                    `${slot.availability_id}:${slot.starts_at}`,
                    calendarRange(
                      slot.starts_at,
                      slot.ends_at,
                      slot.timezone,
                      locale,
                    ),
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
              {t("bookings.moreAvailableWindows", {
                defaultValue: "More available windows",
              })}
            </Action>
          )}
          {after && (
            <Action
              onClick={() => {
                setAfter("");
                setSelected("");
              }}
            >
              {t("bookings.firstAvailableWindows", {
                defaultValue: "First available windows",
              })}
            </Action>
          )}
          {slots.data?.items.length === 0 && (
            <p>
              {t("bookings.noFreeWindowsInThisPeriodAsk", {
                defaultValue:
                  "No free windows in this period. Ask support or select another period.",
              })}
            </p>
          )}
          <Action disabled={slots.loading} onClick={slots.reload}>
            {slots.loading
              ? t("fulfillment:copy.checkingAvailability", {
                  defaultValue: "Checking availability…",
                })
              : t("fulfillment:copy.refreshAvailability", {
                  defaultValue: "Refresh availability",
                })}
          </Action>
          {!selectedSlot && (
            <p>
              {t("fulfillment:bookings.selectWindow", {
                defaultValue:
                  "Select an available window before entering session details.",
              })}{" "}
              <Link
                state={location.state}
                to={orderSectionPath(work.order_id, "messages")}
              >
                {t("bookings.askAboutASession", {
                  defaultValue: "Ask about a session",
                })}
              </Link>
            </p>
          )}
          {selectedSlot && (
            <>
              <Text
                name="zone"
                label={t("bookings.sessionTimeZoneIANA", {
                  defaultValue: "Session time zone (IANA)",
                })}
                value={zone}
                change={(value) => {
                  setZone(value);
                  edit();
                }}
                help={t("bookings.enterLocalStartEndTimesForThisZone", {
                  defaultValue:
                    "Enter start and end times in this time zone. If the clock shows the same hour twice, choose the first or second occurrence.",
                })}
              />
              <TimeInput
                name="start"
                label={t("bookings.sessionStart", {
                  defaultValue: "Session start",
                })}
                value={{ ...start, zone }}
                change={(value) => {
                  setStart(value);
                  edit();
                }}
              />
              <TimeInput
                name="end"
                label={t("bookings.sessionEnd", {
                  defaultValue: "Session end",
                })}
                value={{ ...end, zone }}
                change={(value) => {
                  setEnd(value);
                  edit();
                }}
              />
              <Text
                name="note"
                label={t("bookings.sessionNote", {
                  defaultValue: "Session note",
                })}
                value={note}
                change={(value) => {
                  setNote(value);
                  edit();
                }}
                help={t("bookings.schedulingOnlyDoNotEnterCredentials", {
                  defaultValue: "Scheduling only; do not enter credentials.",
                })}
              />
            </>
          )}
        </fieldset>
        <Action
          variant="primary"
          disabled={busy || !selectedSlot || slots.loading || !!slots.error}
          onClick={() => {
            void save();
          }}
        >
          {t("bookings.submitSessionProposal", {
            defaultValue: "Submit session proposal",
          })}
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
  const { t, i18n, locale } = useI18n("fulfillment");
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
  const [savedSession, setSavedSession] = useState<Pick<
    Booking,
    "state" | "starts_at" | "ends_at" | "timezone"
  > | null>(null);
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
      !validation.check(noteIssues(note, "note"))
    )
      return;
    lock.current = true;
    setBusy(true);
    setError(null);
    setSavedSession(null);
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
      const { state, starts_at, ends_at, timezone } = saved;
      setSavedSession({ state, starts_at, ends_at, timezone });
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
        {calendarRange(value.starts_at, value.ends_at, value.timezone, locale)}
      </p>
      {value.timezone === localZone ? (
        <p className="session-time-context">
          {t("bookings.yourLocalTimeIsTheSame", {
            defaultValue: "Your local time is the same.",
          })}
        </p>
      ) : (
        <p className="session-time-context">
          {t("fulfillment:bookings.localTime", {
            defaultValue: "Your local time: {{time}}",
            time: calendarRange(
              value.starts_at,
              value.ends_at,
              localZone,
              locale,
            ),
          })}
        </p>
      )}
    </>
  );
  const sessionHistory = (
    value: Booking,
    summary: ReactNode = t("fulfillment:copy.sessionHistory", {
      defaultValue: "Session history",
    }),
  ) => (
    <Disclosure summary={summary}>
      <ol>
        {value.history.map((event) => (
          <li key={event.version}>
            {pillText(bookingStateLabel(event.state, t))}
            {separator}
            <bdi dir="auto">
              {eventNote("booking", event.state, event.note, t, locale)}
            </bdi>
            {separator}
            <LocalTimeText value={event.created_at} />
          </li>
        ))}
      </ol>
    </Disclosure>
  );
  const sessionReview = (value: Booking, compact = false) => {
    const actions = availableActions(value);
    return (
      <>
        {[...actions.values()].some(Boolean) && (
          <button
            type="button"
            className={compact ? "btn" : "button secondary"}
            data-variant={compact ? "secondary" : undefined}
            data-size={compact ? "sm" : undefined}
            disabled={controlsDisabled}
            aria-label={t("fulfillment:sentences.reviewSession", {
              defaultValue: "Review {{value}} session: {{time}}",
              value: bookingStateLabel(value.state, t),
              time: calendarRange(
                value.starts_at,
                value.ends_at,
                value.timezone,
                locale,
              ),
            })}
            onClick={(event) => {
              trigger.current = event.currentTarget;
              setReviewID(value.id);
              setReviewOpen(true);
              setActionReview(null);
              setError(null);
              validation.clear();
            }}
          >
            {t("bookings.reviewSession", {
              defaultValue: "Review session",
            })}
          </button>
        )}
        {!!notes.get(value.id) && (
          <p className="session-draft-note">
            {t("bookings.unsentActionReasonRetainedForThisSession", {
              defaultValue: "Unsent action reason retained for this session.",
            })}
          </p>
        )}
      </>
    );
  };
  const selectedActions = selected ? availableActions(selected) : null;
  const currentAction =
    selected &&
    actionReview?.id === selected.id &&
    actionReview.version === selected.version &&
    selectedActions?.get(actionReview.action)
      ? actionReview.action
      : null;
  const actionLabels = new Map<SessionAction, string>([
    [
      "confirm",
      t("fulfillment:copy.confirmSession", { defaultValue: "Confirm session" }),
    ],
    [
      "cancel",
      t("fulfillment:copy.cancelSession", { defaultValue: "Cancel session" }),
    ],
    [
      "attended",
      t("fulfillment:copy.markAttended", { defaultValue: "Mark attended" }),
    ],
    [
      "no_show",
      t("fulfillment:copy.recordNoShow", { defaultValue: "Record no-show" }),
    ],
    [
      "reschedule",
      t("fulfillment:copy.continueToReplacementProposal", {
        defaultValue: "Continue to replacement proposal",
      }),
    ],
  ]);
  const actionDescriptions = new Map<SessionAction, string>([
    [
      "confirm",
      t(
        "fulfillment:copy.confirmOnlyThisProposedTimeCurrentAvailabilityAndWorkChecksStillApply",
        {
          defaultValue:
            "Confirm only this proposed time. Current availability and work checks still apply.",
        },
      ),
    ],
    [
      "cancel",
      t(
        "fulfillment:copy.cancelOnlyThisSessionWithTheRecordedReasonThisDoesNotCreateAReplacementBooking",
        {
          defaultValue:
            "Cancel only this session with the recorded reason. This does not create a replacement booking.",
        },
      ),
    ],
    [
      "attended",
      t(
        "fulfillment:copy.recordAttendanceForThisExactSessionWithTheReasonAbove",
        {
          defaultValue:
            "Record attendance for this exact session with the reason above.",
        },
      ),
    ],
    [
      "no_show",
      t(
        "fulfillment:copy.recordANoShowForThisExactEndedSessionWithTheReasonAbove",
        {
          defaultValue:
            "Record a no-show for this exact ended session with the reason above.",
        },
      ),
    ],
    [
      "reschedule",
      t("fulfillment:bookings.proposalAuthority", {
        defaultValue:
          "A proposal reserves nothing until staff confirms it. Rescheduling cancels the old session and keeps its history. No fee or price change is applied here. Continue through the existing availability and replacement-proposal form.",
      }),
    ],
  ]);
  const SessionsHeading = audience === "booster" ? "h2" : "h3";
  return (
    <section
      className={
        audience === "booster"
          ? "ui-card session-records"
          : "catalog-section session-records"
      }
    >
      {/* The Pro Sessions tab has no other h2 (card #567). */}
      <SessionsHeading ref={heading} tabIndex={-1}>
        {audience === "booster"
          ? t("fulfillment:copy.sessionHistory", {
              defaultValue: "Session history",
            })
          : t("bookings.playTogetherSessions", {
              defaultValue: "Play-together sessions",
            })}
      </SessionsHeading>
      <p
        className={audience === "booster" ? "work-muted work-small" : undefined}
      >
        {audience === "account"
          ? t("fulfillment:copy.proposeATimeThenWaitForStaffConfirmation", {
              defaultValue: "Propose a time, then wait for staff confirmation.",
            })
          : t(
              "fulfillment:copy.reviewProposedTimesAndConfirmOrCancelASession",
              {
                defaultValue:
                  "Review proposed times and confirm or cancel a session.",
              },
            )}{" "}
        {t("fulfillment:bookings.workRequirements", {
          defaultValue:
            "Work can begin after the required player information is saved and a current session is confirmed.",
        })}
      </p>
      <ErrorNotice error={resource.error} />
      {savedSession && (
        <p role="status">
          {t("fulfillment:sentences.session", {
            defaultValue: "Session {{value}}: {{time}}.",
            value: bookingStateLabel(savedSession.state, t),
            time: calendarRange(
              savedSession.starts_at,
              savedSession.ends_at,
              savedSession.timezone,
              locale,
            ),
          })}
        </p>
      )}
      <fieldset
        disabled={controlsDisabled}
        className={audience === "booster" ? "work-plain" : undefined}
      >
        <legend className={audience === "booster" ? "sr-only" : undefined}>
          {t("bookings.sessionRecords", { defaultValue: "Session records" })}
        </legend>
        {!resource.error &&
          (audience === "booster"
            ? // Card #567 (board ProOrder): the booster's session history table.
              !!resource.data?.items.length && (
                <div
                  className="data-table work-table"
                  data-density="comfortable"
                >
                  <TableRegion
                    label={t("fulfillment:copy.sessionHistory", {
                      defaultValue: "Session history",
                    })}
                    className="data-table-region"
                  >
                    <table>
                      <thead>
                        <tr>
                          <th scope="col" data-primary>
                            {t("bookings.columnSession", {
                              defaultValue: "Session",
                            })}
                          </th>
                          <th scope="col">
                            {t("bookings.columnTime", { defaultValue: "Time" })}
                          </th>
                          <th scope="col">
                            {t("bookings.columnState", {
                              defaultValue: "State",
                            })}
                          </th>
                          <th scope="col">
                            <span className="sr-only">
                              {t("bookings.columnActions", {
                                defaultValue: "Actions",
                              })}
                            </span>
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {resource.data.items.map((value) => (
                          <tr key={value.id}>
                            <td data-primary>
                              <span className="mono">
                                {value.id.slice(0, 8)}
                              </span>
                            </td>
                            <td
                              data-label={t("bookings.columnTime", {
                                defaultValue: "Time",
                              })}
                            >
                              <span className="work-cell">
                                {times(value)}
                                {value.previous_id && (
                                  <span className="work-muted work-small">
                                    {t(
                                      "bookings.replacementForAnEarlierSession",
                                      {
                                        defaultValue:
                                          "Replacement for an earlier session.",
                                      },
                                    )}
                                  </span>
                                )}
                              </span>
                            </td>
                            <td
                              data-label={t("bookings.columnState", {
                                defaultValue: "State",
                              })}
                            >
                              <ListPill
                                tone={
                                  value.state === "confirmed"
                                    ? "done"
                                    : "closed"
                                }
                              >
                                {pillText(bookingStateLabel(value.state, t))}
                              </ListPill>
                            </td>
                            {/* Board ProOrder: no label over the row's actions. */}
                            <td data-label="">
                              <span className="work-row-actions">
                                {sessionReview(value, true)}
                                {sessionHistory(
                                  value,
                                  // Each row's name carries its session ref.
                                  <>
                                    {t("bookings.rowHistory", {
                                      defaultValue: "History",
                                    })}
                                    <span className="sr-only">
                                      {" "}
                                      {value.id.slice(0, 8)}
                                    </span>
                                  </>,
                                )}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </TableRegion>
                </div>
              )
            : resource.data?.items.map((value) => (
                <article
                  className="catalog-section session-record"
                  key={value.id}
                >
                  <h4>{pillText(bookingStateLabel(value.state, t))}</h4>
                  {times(value)}
                  {value.previous_id && (
                    <p>
                      {t("bookings.replacementForAnEarlierSession", {
                        defaultValue: "Replacement for an earlier session.",
                      })}
                    </p>
                  )}
                  {sessionHistory(value)}
                  {sessionReview(value)}
                </article>
              )))}
        {resource.data?.items.length === 0 && (
          <p>
            {t("bookings.noSessionsProposed", {
              defaultValue: "No sessions proposed.",
            })}
          </p>
        )}
        {resource.data?.next && (
          <Action
            onClick={() => {
              setAfter(resource.data?.next ?? "");
            }}
          >
            {t("bookings.olderSessions", { defaultValue: "Older sessions" })}
          </Action>
        )}
        {after && (
          <Action
            onClick={() => {
              setAfter("");
            }}
          >
            {t("bookings.newestSessions", { defaultValue: "Newest sessions" })}
          </Action>
        )}
      </fieldset>
      <WorkspaceDialog
        open={dialogOpen}
        title={t("bookings.reviewSession", { defaultValue: "Review session" })}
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
              {audience === "booster"
                ? t("fulfillment:copy.assignmentOrder", {
                    defaultValue: "Assignment order",
                  })
                : t("fulfillment:copy.order", { defaultValue: "Order" })}{" "}
              <span className="record-id">{work.order_id}</span> · {work.game} ·{" "}
              {work.service}
            </p>
            <h3>{pillText(bookingStateLabel(selected.state, t))}</h3>
            {times(selected)}
            <p>
              <Trans
                i18n={i18n}
                t={t}
                i18nKey="fulfillment:bookings.referenceRich"
                defaults="Session reference: <reference>{{id}}</reference>"
                components={{ reference: <span className="record-id" /> }}
                values={{ id: selected.id }}
              />
            </p>
            {selected.previous_id && (
              <p>
                <Trans
                  i18n={i18n}
                  t={t}
                  i18nKey="fulfillment:bookings.replacementRich"
                  defaults="Replacement for session <reference>{{id}}</reference>."
                  components={{ reference: <span className="record-id" /> }}
                  values={{ id: selected.previous_id }}
                />
              </p>
            )}
            <ErrorNotice error={error} />
            {busy && (
              <p role="status">
                {t("bookings.savingThisSessionUpdatePleaseWaitFor", {
                  defaultValue:
                    "Saving this session update. Please wait for its result.",
                })}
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
              <legend>
                {t("bookings.actionsForThisSession", {
                  defaultValue: "Actions for this session",
                })}
              </legend>
              <Text
                name="note"
                label={t("bookings.sessionActionReason", {
                  defaultValue: "Session action reason",
                })}
                value={notes.get(selected.id) ?? ""}
                change={(note) => {
                  setNotes((current) =>
                    new Map(current).set(selected.id, note),
                  );
                }}
                help={t("bookings.thisReasonAppliesOnlyToTheSession", {
                  defaultValue:
                    "This reason applies only to the session shown above. Closing keeps your unsent note.",
                })}
              />
              <div className="catalog-actions session-review-actions">
                {(
                  [
                    [
                      "confirm",
                      t("fulfillment:copy.reviewConfirmation", {
                        defaultValue: "Review confirmation",
                      }),
                    ],
                    [
                      "cancel",
                      t("fulfillment:copy.reviewCancellation", {
                        defaultValue: "Review cancellation",
                      }),
                    ],
                    [
                      "reschedule",
                      t("fulfillment:copy.rescheduleThisSession", {
                        defaultValue: "Reschedule this session",
                      }),
                    ],
                    [
                      "attended",
                      t("fulfillment:copy.reviewAttendance", {
                        defaultValue: "Review attendance",
                      }),
                    ],
                    [
                      "no_show",
                      t("fulfillment:copy.reviewNoShow", {
                        defaultValue: "Review no-show",
                      }),
                    ],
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
                  <p>
                    {t("bookings.noShowCanBeRecordedOnlyAfterThe", {
                      defaultValue:
                        "No-show can be recorded only after the session ends.",
                    })}
                  </p>
                )}
              {![...selectedActions.values()].some(Boolean) && (
                <p>
                  {t("bookings.noActionIsAvailableForTheCurrent", {
                    defaultValue:
                      "No action is available for the current session state.",
                  })}
                </p>
              )}
              {currentAction && (
                <section
                  className="fulfillment-action-review"
                  aria-label={t("bookings.reviewSessionAction", {
                    defaultValue: "Review session action",
                  })}
                >
                  <h4 ref={actionHeading} tabIndex={-1}>
                    {actionLabels.get(currentAction)}
                  </h4>
                  <p>{actionDescriptions.get(currentAction)}</p>
                  <p>
                    <strong>
                      {t("bookings.exactTarget", {
                        defaultValue: "Exact target:",
                      })}
                    </strong>{" "}
                    {calendarRange(
                      selected.starts_at,
                      selected.ends_at,
                      selected.timezone,
                      locale,
                    )}
                    {separator}
                    {pillText(bookingStateLabel(selected.state, t))}
                  </p>
                  <div className="catalog-actions">
                    <Action
                      variant={
                        currentAction === "cancel" ? "destructive" : "primary"
                      }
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
                      {t("bookings.backToSession", {
                        defaultValue: "Back to session",
                      })}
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
          aria-label={t("bookings.sessionProposalForm", {
            defaultValue: "Session proposal form",
          })}
        >
          <fieldset disabled={disabled || !visible}>
            <legend className="sr-only">
              {t("bookings.proposeASession", {
                defaultValue: "Propose a session",
              })}
            </legend>
            {replacementEnded && (
              <p role="status">
                {t("bookings.theSessionYouWereReplacingCanNo", {
                  defaultValue:
                    "The session you were replacing can no longer be changed. Your times and note are still here, and this now sends as a new proposal.",
                })}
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

export function bookingStateLabel(
  state: string,
  t: Translator = createTranslator("en"),
) {
  return (
    new Map([
      [
        "proposed",
        t("fulfillment:bookingState.proposed", { defaultValue: "proposed" }),
      ],
      [
        "confirmed",
        t("fulfillment:bookingState.confirmed", { defaultValue: "confirmed" }),
      ],
      [
        "cancelled",
        t("fulfillment:bookingState.cancelled", { defaultValue: "cancelled" }),
      ],
      [
        "attended",
        t("fulfillment:bookingState.attended", { defaultValue: "attended" }),
      ],
      [
        "no_show",
        t("fulfillment:bookingState.no_show", { defaultValue: "no show" }),
      ],
      [
        "rescheduled",
        t("fulfillment:bookingState.rescheduled", {
          defaultValue: "rescheduled",
        }),
      ],
      [
        "expired",
        t("fulfillment:bookingState.expired", { defaultValue: "expired" }),
      ],
    ]).get(state) ??
    t("fulfillment:bookingState.updated", { defaultValue: "updated" })
  );
}
