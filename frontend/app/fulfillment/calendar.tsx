import { type Translator } from "../i18n/runtime";
import { useI18n } from "../i18n/provider";
import { createPortal } from "react-dom";
import { useRefreshOnReturn } from "../ui/refresh-on-return";
import "../ui/secondary.css";
import Agenda from "./agenda";
import { WorkspaceDialog } from "../ui/detail-dialog";
import { useRecordDraft } from "../ui/record-drafts";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { RemoveWindow } from "./remove-window";
import { calendarRange } from "./calendar-range";
import "./calendar-disclosures.css";
import { z } from "../validation";
import { Action, ErrorNotice, Select, Text } from "../catalog/controls";
import { post } from "../identity/api";
import { useResource } from "../orders/resource";
import { denied } from "../support/chat-state";
import { staffSchema } from "./model";
import {
  calendarSchema,
  profileSchema,
  type CalendarProfile,
} from "./calendar-model";
import AvailabilityEditor from "./availability-editor";
import { FieldValidation, ValidationSummary } from "../ui/form-validation";
import { useActionValidation } from "../ui/action-validation";
import { profileIssues } from "./validation";
import { Switch } from "../ui/primitives/switch";
import { SegmentedControl } from "../ui/primitives/segmented-control";
import { Card } from "../ui/primitives/surfaces";
import { ListPill, ListSkeleton } from "../ui/list-rows";
import { RegionError } from "../ui/feedback";
import { Note } from "../ui/note";
import { WorkHead } from "./work-head";
import { PhoneEditNote } from "../ui/editor-lock";
import { Button } from "../ui/primitives";
function ProfileEditor({
  profile,
  base,
  reload,
  saving,
  saved,
  onBusyChange,
  onAttention,
  onDirtyChange,
  savedNote,
}: {
  profile: CalendarProfile;
  /** "Calendar profile saved.", beside the save button. */
  savedNote?: ReactNode;
  base: string;
  reload: () => void;
  saving: () => void;
  saved: (restoreFocus: boolean) => void;
  onBusyChange?: (busy: boolean) => void;
  onAttention?: (attention: boolean) => void;
  onDirtyChange?: ((dirty: boolean) => void) | undefined;
}) {
  const { t } = useI18n("fulfillment");
  const [value, setValue] = useState(profile),
    [games, setGames] = useState(profile.game_tags.join(", ")),
    [regions, setRegions] = useState(profile.region_tags.join(", ")),
    [busy, setBusy] = useState(false),
    [error, setError] = useState<unknown>(null);
  const draft = JSON.stringify({
    timezone: value.timezone,
    enabled: value.enabled,
    games,
    regions,
  });
  const [savedDraft, setSavedDraft] = useState(draft);
  const dirty = draft !== savedDraft;
  const validation = useActionValidation();
  useEffect(() => {
    onDirtyChange?.(dirty);
  }, [dirty, onDirtyChange]);
  const lock = useRef(false),
    editor = useRef<HTMLElement>(null);
  useEffect(() => {
    onBusyChange?.(busy);
  }, [busy, onBusyChange]);
  useEffect(() => {
    onAttention?.(!!error || validation.validation.issues.length > 0);
  }, [error, validation.validation.issues, onAttention]);
  async function save() {
    if (lock.current) return;
    saving();
    const input = {
      ...value,
      game_tags: games
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      region_tags: regions
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
    };
    setError(null);
    if (!validation.check(profileIssues(input))) return;
    const restoreFocus =
      editor.current?.contains(document.activeElement) ?? false;
    lock.current = true;
    setBusy(true);
    setError(null);
    try {
      await post(base, input, profileSchema);
      setSavedDraft(draft);
      saved(
        restoreFocus &&
          (document.activeElement === document.body ||
            !!editor.current?.contains(document.activeElement)),
      );
      reload();
    } catch (cause) {
      setError(cause);
      validation.server(cause);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  const switchLabel = t("calendar.acceptNewSessionBookings", {
    defaultValue: "Accept new session bookings",
  });
  return (
    <FieldValidation value={validation.validation}>
      <section className="ui-card" ref={editor}>
        <div className="work-card-head">
          <h2>
            {t("calendar.staffingProfile", {
              defaultValue: "Staffing profile",
            })}
          </h2>
        </div>
        <ErrorNotice error={error} hideIssues />
        <ValidationSummary {...validation.validation} />
        <fieldset disabled={busy} className="work-plain">
          <legend className="sr-only">
            {t("calendar.declaredAvailability", {
              defaultValue: "Declared availability",
            })}
          </legend>
          <Text
            name="timezone"
            label={t("calendar.calendarTimeZoneIANA", {
              defaultValue: "Calendar time zone (IANA)",
            })}
            value={value.timezone}
            change={(timezone) => {
              setValue({ ...value, timezone });
            }}
            help={t("calendar.forExampleUTCAsiaTehranOrEuropeLondon", {
              defaultValue: "For example UTC, Asia/Tehran or Europe/London.",
            })}
          />
          <div className="work-switch-row">
            <span aria-hidden="true">{switchLabel}</span>
            <Switch
              label={switchLabel}
              checked={value.enabled}
              disabled={busy}
              onChange={(enabled) => {
                setValue({ ...value, enabled });
              }}
            />
          </div>
          <Text
            name="game_tags"
            label={t("calendar.gameCapabilitiesCommaSeparated", {
              defaultValue: "Game capabilities (comma separated)",
            })}
            value={games}
            change={setGames}
            dir="auto"
          />
          <Text
            name="region_tags"
            label={t("calendar.regionsCommaSeparated", {
              defaultValue: "Regions (comma separated)",
            })}
            value={regions}
            change={setRegions}
            dir="auto"
          />
          <p className="work-subtle work-small">
            {t("calendar.tagsHelpManualAssignmentTheyDoNot", {
              defaultValue:
                "Tags help manual assignment; they do not grant permissions. Resolve confirmed future sessions before pausing the calendar.",
            })}
          </p>
        </fieldset>
        <div className="work-actions-row">
          <Button
            className="btn"
            // "Review dates" leads a clean calendar; an edited profile's save takes the lead (#636).
            variant={dirty ? "primary" : "secondary"}
            onClick={() => {
              void save();
            }}
            busy={busy}
            busyLabel={t("calendar.saving", { defaultValue: "Saving…" })}
          >
            {t("calendar.saveCalendarProfile", {
              defaultValue: "Save calendar profile",
            })}
          </Button>
          {savedNote}
        </div>
      </section>
    </FieldValidation>
  );
}
/** The staffing profile to read on a phone, where it cannot be edited. */
function ProfileFacts({ profile }: { profile: CalendarProfile }) {
  const { t, locale } = useI18n("fulfillment");
  const list = (tags: string[]) =>
    tags.length
      ? new Intl.ListFormat(locale, { type: "unit" }).format(tags)
      : t("calendar.noneDeclared", { defaultValue: "None" });
  const facts: [string, string][] = [
    [
      t("calendar.calendarTimeZoneIANA", {
        defaultValue: "Calendar time zone (IANA)",
      }),
      profile.timezone,
    ],
    [
      t("calendar.acceptNewSessionBookings", {
        defaultValue: "Accept new session bookings",
      }),
      profile.enabled
        ? t("calendar.bookingsOn", { defaultValue: "On" })
        : t("calendar.bookingsOff", { defaultValue: "Off" }),
    ],
    [
      t("calendar.gameCapabilities", { defaultValue: "Game capabilities" }),
      list(profile.game_tags),
    ],
    [
      t("calendar.regions", { defaultValue: "Regions" }),
      list(profile.region_tags),
    ],
  ];
  return (
    <Card>
      <div className="work-card-head">
        <h2>
          {t("calendar.staffingProfile", { defaultValue: "Staffing profile" })}
        </h2>
      </div>
      <dl className="work-facts">
        {facts.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>
              <bdi>{value}</bdi>
            </dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}
type CalendarEditState = { dirty: boolean; busy: boolean; uncertain: boolean };
function Calendar({
  base,
  heading,
  aside,
  phoneFacts = false,
  onEditState,
  onSettled,
}: {
  base: string;
  /** The page's header row, given the bookings pill and Refresh. */
  heading: (pill: ReactNode, refresh: ReactNode) => ReactNode;
  /** More cards under the staffing profile (the Pro agenda). */
  aside?: ReactNode;
  /** Staff calendar: below 768 the profile editor is hidden (R-088), so a
   * phone shows the profile to read (board PhoneAdmCalendar). */
  phoneFacts?: boolean;
  onEditState?: (state: CalendarEditState) => void;
  /** Called once the calendar has answered, for R-007; `failed` when it has no data. */
  onSettled?: (failed: boolean) => void;
}) {
  const { t, locale } = useI18n("fulfillment");
  const [after, setAfter] = useState(""),
    [profileSaved, setProfileSaved] = useState(false),
    [error, setError] = useState<unknown>(null),
    [busy, setBusy] = useState(false),
    resource = useResource(
      `${base}?after=${encodeURIComponent(after)}`,
      calendarSchema,
    );
  useRefreshOnReturn(resource.reload);
  const answered = !!resource.data || !!resource.error;
  useEffect(() => {
    if (answered) onSettled?.(!resource.data);
  }, [answered, onSettled, resource.data]);
  const [snapshot, setSnapshot] = useState<typeof resource.data>(null);
  const accessDenied = denied(resource.error);
  if (resource.data && resource.data !== snapshot) setSnapshot(resource.data);
  if (accessDenied && snapshot) setSnapshot(null);
  // Only the selected-person editor opts into retaining a disabled draft
  // after a recoverable read failure. Access failures always clear it.
  const data = resource.error
    ? onEditState && !accessDenied
      ? snapshot
      : null
    : (resource.data ?? (onEditState ? snapshot : null));
  const [profileBusy, setProfileBusy] = useState(false),
    [availabilityBusy, setAvailabilityBusy] = useState(false),
    [profileDirty, setProfileDirty] = useState(false),
    // Unsaved profile edits take the one primary from "Review dates" (#636).
    [profileEdited, setProfileEdited] = useState(false),
    [availabilityDirty, setAvailabilityDirty] = useState(false),
    [publicationUncertain, setPublicationUncertain] = useState(false);
  const profileDirtyChange = useCallback(
    (dirty: boolean) => {
      setProfileEdited(dirty);
      if (onEditState) setProfileDirty(dirty);
    },
    [onEditState],
  );
  if (
    accessDenied &&
    (profileDirty ||
      availabilityDirty ||
      publicationUncertain ||
      profileBusy ||
      availabilityBusy)
  ) {
    setProfileDirty(false);
    setAvailabilityDirty(false);
    setPublicationUncertain(false);
    setProfileBusy(false);
    setAvailabilityBusy(false);
  }
  // Keep an unsent editor tied to its original revision. A refresh must not
  // remount a draft; the existing server version check resolves stale saves.
  const [editorVersions, setEditorVersions] = useState({
    profile: 0,
    availability: 0,
  });
  const profileVersion =
    data && !profileDirty ? data.profile.version : editorVersions.profile;
  const availabilityVersion =
    data && !availabilityDirty && !publicationUncertain
      ? data.profile.version
      : editorVersions.availability;
  if (
    profileVersion !== editorVersions.profile ||
    availabilityVersion !== editorVersions.availability
  ) {
    setEditorVersions({
      profile: profileVersion,
      availability: availabilityVersion,
    });
  }
  const editorDirty = profileDirty || availabilityDirty;
  const editorBusy = busy || profileBusy || availabilityBusy;
  useRecordDraft(
    !!onEditState && editorDirty,
    !!onEditState && (editorBusy || publicationUncertain),
  );
  useEffect(() => {
    onEditState?.({
      dirty: editorDirty,
      busy: editorBusy,
      uncertain: publicationUncertain,
    });
  }, [onEditState, editorDirty, editorBusy, publicationUncertain]);
  const saveResult = useRef<HTMLElement>(null),
    focusSaved = useRef(false);
  useEffect(() => {
    if (profileSaved && !resource.loading && focusSaved.current) {
      focusSaved.current = false;
      // A refresh remounts the saved editor. Restore lost focus only; a person
      // who moved to another control while waiting keeps that position.
      if (document.activeElement === document.body) saveResult.current?.focus();
    }
  }, [profileSaved, resource.loading]);
  async function remove(id: string, version: number) {
    setBusy(true);
    setError(null);
    try {
      await post(`${base}/windows/${id}/remove`, { version }, z.unknown());
      resource.reload();
    } catch (cause) {
      setError(cause);
    } finally {
      setBusy(false);
    }
  }
  const profileEditor = data && (
    <ProfileEditor
      key={onEditState ? editorVersions.profile : data.profile.version}
      base={base}
      profile={data.profile}
      reload={resource.reload}
      saving={() => {
        focusSaved.current = false;
        setProfileSaved(false);
      }}
      onBusyChange={setProfileBusy}
      onDirtyChange={profileDirtyChange}
      saved={(restoreFocus) => {
        focusSaved.current = restoreFocus;
        setProfileSaved(true);
      }}
      savedNote={
        profileSaved && (
          <span
            ref={saveResult}
            tabIndex={-1}
            className="work-saved"
            role="group"
            aria-label={t("calendar.calendarProfileResult", {
              defaultValue: "Calendar profile result",
            })}
          >
            <span role="status">
              {t("calendar.calendarProfileSaved", {
                defaultValue: "Calendar profile saved.",
              })}
            </span>
            {!!resource.error && (
              <span className="work-muted">
                {" "}
                {t("calendar.theSaveSucceededButTheRefreshedCalendar", {
                  defaultValue:
                    "The save succeeded, but the refreshed calendar is unavailable. Refresh the calendar to check its latest details.",
                })}
              </span>
            )}
          </span>
        )
      }
    />
  );
  const availabilityEditor = data && (
    <AvailabilityEditor
      key={`window-${String(onEditState ? editorVersions.availability : data.profile.version)}`}
      base={base}
      zone={data.profile.timezone}
      reload={resource.reload}
      primary={!profileEdited}
      onBusyChange={setAvailabilityBusy}
      onDirtyChange={onEditState ? setAvailabilityDirty : undefined}
      onUncertainChange={onEditState ? setPublicationUncertain : undefined}
    />
  );
  const editLocked = !!onEditState && publicationUncertain;
  const pill = data && (
    <ListPill tone={data.profile.enabled ? "done" : "action"}>
      {data.profile.enabled
        ? t("fulfillment:copy.acceptingBookings", {
            defaultValue: "Accepting bookings",
          })
        : t("fulfillment:copy.bookingsPaused", {
            defaultValue: "Bookings paused",
          })}
    </ListPill>
  );
  const refreshButton = (
    <button
      type="button"
      className="btn"
      data-variant="secondary"
      disabled={
        resource.loading ||
        (!!onEditState &&
          (editorBusy || (publicationUncertain && !resource.error)))
      }
      onClick={resource.reload}
    >
      {t("calendar.refreshCalendar", { defaultValue: "Refresh calendar" })}
    </button>
  );
  return (
    <>
      {heading(pill, refreshButton)}
      {resource.loading && data && (
        <p role="status" className="work-muted work-small">
          {t("calendar.checkingCalendar", {
            defaultValue: "Checking calendar…",
          })}
        </p>
      )}
      {resource.loading && !data && (
        <ListSkeleton
          label={t("calendar.loadingStaffCalendar", {
            defaultValue: "Loading the calendar…",
          })}
          variant="cards"
        />
      )}
      {resource.error && !data ? (
        // Board state "error": one region error with Try again (§8.5).
        <RegionError
          error={resource.error}
          message={t("calendar.loadError", {
            defaultValue: "We couldn’t load the calendar.",
          })}
          retry={resource.reload}
          busy={resource.loading}
        />
      ) : (
        <ErrorNotice error={resource.error ?? error} />
      )}
      {/* A failed calendar still shows the sessions that need an answer. */}
      {resource.error && !data && aside}
      {!!onEditState && !!resource.error && data && (
        <Note tone="warning">
          {t("calendar.calendarRefreshFailedThePreviouslyLoadedDetails", {
            defaultValue:
              "Calendar refresh failed. The previously loaded details and your drafts are retained. Refresh the calendar before making changes.",
          })}
        </Note>
      )}
      {data && (
        <fieldset
          className="calendar-controls work-plain"
          disabled={resource.loading || busy || !!resource.error}
          aria-label={t("calendar.calendarControls", {
            defaultValue: "Calendar controls",
          })}
        >
          <div className="work-grid" data-layout="calendar">
            <div className="work-col">
              <Card>
                <div className="work-card-head">
                  <h2>
                    {t("calendar.publishedAvailability", {
                      defaultValue: "Published availability",
                    })}
                  </h2>
                </div>
                {data.windows.length ? (
                  <ul className="work-rows">
                    {data.windows.map((window) => {
                      const range = calendarRange(
                        window.starts_at,
                        window.ends_at,
                        window.timezone,
                        locale,
                        window.timezone,
                      );
                      return (
                        <li
                          key={window.id}
                          className="work-row"
                          data-active={window.active}
                        >
                          <span className="work-row-text">
                            <span className="work-row-title tabular">
                              {range}
                            </span>
                            <span className="work-subtle work-small">
                              {window.timezone}
                            </span>
                          </span>
                          <span className="work-row-end">
                            <ListPill tone={window.active ? "done" : "closed"}>
                              {window.active
                                ? t("fulfillment:copy.available", {
                                    defaultValue: "Available",
                                  })
                                : t("fulfillment:copy.removed", {
                                    defaultValue: "Removed",
                                  })}
                            </ListPill>
                            {window.active && (
                              <span data-edit-entry>
                                <RemoveWindow
                                  label={range}
                                  disabled={editLocked}
                                  remove={() => {
                                    void remove(window.id, window.version);
                                  }}
                                />
                              </span>
                            )}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <p className="work-muted">
                    {t("calendar.noDatedWindowsYet", {
                      defaultValue: "No dated windows yet.",
                    })}
                  </p>
                )}
                {(after || data.next) && (
                  <div className="work-pager">
                    <button
                      type="button"
                      className="btn"
                      data-variant="secondary"
                      data-size="sm"
                      disabled={editLocked || !after}
                      onClick={() => {
                        setAfter("");
                      }}
                    >
                      {t("calendar.earliestWindows", {
                        defaultValue: "Earliest windows",
                      })}
                    </button>
                    <button
                      type="button"
                      className="btn"
                      data-variant="secondary"
                      data-size="sm"
                      disabled={editLocked || !data.next}
                      onClick={() => {
                        setAfter(data.next);
                      }}
                    >
                      {t("calendar.moreWindows", {
                        defaultValue: "More windows",
                      })}
                    </button>
                  </div>
                )}
              </Card>
              {/* R-088 (round 10, H1): no availability editing on an admin
                  phone (the rule is the admin shell's; boosters keep theirs). */}
              <div data-edit-entry>
                <Card>
                  <div className="work-card-head">
                    <div>
                      <h2>
                        {t("calendar.addAvailability", {
                          defaultValue: "Add availability",
                        })}
                      </h2>
                      <p>
                        {t(
                          "fulfillment:copy.chooseDatesThenReviewTheExactWindows",
                          {
                            defaultValue:
                              "Choose dates, then review the exact windows",
                          },
                        )}
                      </p>
                    </div>
                  </div>
                  {!data.profile.enabled && (
                    <Note tone="warning">
                      {t("calendar.newBookingsArePausedYourUnsentDates", {
                        defaultValue:
                          "New bookings are paused. Your unsent dates are retained; enable bookings before publishing new availability.",
                      })}
                    </Note>
                  )}
                  <fieldset
                    className="calendar-edit-guard work-plain"
                    disabled={
                      profileBusy ||
                      (!data.profile.enabled && !publicationUncertain)
                    }
                  >
                    <legend className="sr-only">
                      {t("calendar.availabilityEditor", {
                        defaultValue: "Availability editor",
                      })}
                    </legend>
                    {availabilityEditor}
                  </fieldset>
                </Card>
              </div>
              {phoneFacts && (
                <div data-phone-only>
                  <ProfileFacts profile={data.profile} />
                </div>
              )}
            </div>
            <div className="work-col" data-edit-entry>
              <fieldset
                className="calendar-edit-guard work-plain"
                disabled={availabilityBusy || publicationUncertain}
              >
                <legend className="sr-only">
                  {t("calendar.profileSettings", {
                    defaultValue: "Profile settings",
                  })}
                </legend>
                {profileEditor}
              </fieldset>
              {aside}
            </div>
          </div>
        </fieldset>
      )}
    </>
  );
}
/**
 * R-007: one placeholder until both the session list and the calendar have
 * answered, so nothing shown early is pushed down when the other arrives.
 * The session list sits in the calendar's layout, so it mounts (hidden) once
 * the calendar has answered; when the calendar fails it shows beside the
 * error.
 */
export function BoosterCalendar() {
  const { t } = useI18n("fulfillment");
  const [agenda, setAgenda] = useState(false),
    [calendar, setCalendar] = useState(false),
    [actions, setActions] = useState<HTMLElement | null>(null);
  const agendaReady = useCallback(() => {
    setAgenda(true);
  }, []);
  // A failed read settles the page at once; the agenda shows its own loading.
  const calendarReady = useCallback((failed: boolean) => {
    setCalendar(true);
    if (failed) setAgenda(true);
  }, []);
  const settled = agenda && calendar;
  return (
    <div className="work-page">
      {/* One header for the page's whole life: its h1 never moves and never
          unmounts, so route focus stays on it (#567: CLS 0.05, focus). The
          calendar's pill and Refresh replace the placeholder once settled. */}
      <WorkHead
        title={t("calendar.yourStaffCalendar", {
          defaultValue: "Your staff calendar",
        })}
        lead={t("fulfillment:copy.manageYourAvailability", {
          defaultValue: "Manage your availability",
        })}
        actions={
          <span className="work-head-slot" ref={setActions}>
            {/* Holds the actions row while loading, so a wrapped row does
                not appear on settle (#567: 54 px at 390). */}
            {!settled && (
              <>
                {/* A pill-sized skeleton chip keeps the row's width, so the
                    real pill moves nothing when it arrives (#567: CLS
                    0.0011). */}
                <span className="work-slot-hold" aria-hidden="true">
                  <ListPill tone="done">
                    {t("fulfillment:copy.acceptingBookings", {
                      defaultValue: "Accepting bookings",
                    })}
                  </ListPill>
                </span>
                <button
                  type="button"
                  className="btn"
                  data-variant="secondary"
                  disabled
                >
                  {t("calendar.refreshCalendar", {
                    defaultValue: "Refresh calendar",
                  })}
                </button>
              </>
            )}
          </span>
        }
      />
      {!settled && (
        <ListSkeleton
          label={t("calendar.loadingCalendar", {
            defaultValue: "Loading your calendar…",
          })}
          variant="cards"
        />
      )}
      {/* A plain wrapper: .work-page's display would override [hidden]. */}
      <div hidden={!settled}>
        <div className="work-page">
          <Calendar
            base="/booster/calendar"
            onSettled={calendarReady}
            heading={(pill, refresh) =>
              settled &&
              actions &&
              createPortal(
                <>
                  {pill}
                  {refresh}
                </>,
                actions,
              )
            }
            aside={<Agenda onSettled={agendaReady} />}
          />
        </div>
      </div>
    </div>
  );
}
const staffRoles = ["booster", "admin", "support", "media"] as const;
export function AdminCalendar() {
  const { t } = useI18n("fulfillment");
  const staff = useResource("/admin/fulfillment/staff", staffSchema),
    [chosenID, setID] = useState(""),
    [role, setRole] = useState<(typeof staffRoles)[number]>("booster"),
    [choice, setChoice] = useState(""),
    [pendingID, setPendingID] = useState<string | null>(null),
    [editState, setEditState] = useState<CalendarEditState>({
      dirty: false,
      busy: false,
      uncertain: false,
    });
  const selector = useRef<HTMLDivElement>(null),
    switchTrigger = useRef<HTMLElement | null>(null);
  // Only roles that have calendars (today the API lists boosters only).
  const roles = staffRoles.filter((value) =>
    staff.data?.staff.some((person) => person.role === value),
  );
  const shownRole = roles.includes(role) ? role : (roles[0] ?? role);
  const people = staff.data?.staff.filter(
    (person) => person.role === shownRole,
  );
  // The first visit opens the person the picker shows, so the page is never
  // a loaded-looking picker over nothing (#567 review).
  // It follows the first role, never the role control, so changing the role
  // never swaps an open calendar past the unsaved-edits guard.
  // Stored on first sight: a later staff reload (a step-up check refetches
  // it) or a failed one must never swap or close an open calendar.
  const fallback =
    staff.data?.staff.find((person) => person.role === roles[0])?.id ?? "";
  if (!chosenID && fallback) setID(fallback);
  const id = chosenID || fallback;
  const selected = staff.data?.staff.find((person) => person.id === id),
    pending = staff.data?.staff.find((person) => person.id === pendingID);
  const picked = people?.some((person) => person.id === choice)
    ? choice
    : (people?.[0]?.id ?? "");
  const switchLocked = editState.busy || editState.uncertain;
  function select(next: string) {
    if (!next || next === id || switchLocked) return;
    if (editState.dirty) {
      switchTrigger.current =
        selector.current?.querySelector("button[data-switch]") ?? null;
      setPendingID(next);
      return;
    }
    setEditState({ dirty: false, busy: false, uncertain: false });
    setID(next);
  }
  const [pillSlot, setPillSlot] = useState<HTMLElement | null>(null),
    [refreshSlot, setRefreshSlot] = useState<HTMLElement | null>(null),
    [opened, setOpened] = useState(false);
  const calendarReady = useCallback(() => {
    setOpened(true);
  }, []);
  // R-007: one placeholder until the staff list and the first calendar have
  // answered; the picker's rows and the calendar never arrive one by one
  // (#567: CLS 0.02).
  const settled = (!!staff.data || !!staff.error) && (!id || opened);
  // Settled once, settled for good: a person who appears later (a reload
  // after step-up) opens with the calendar's own loading, not the page's.
  if (settled && !opened) setOpened(true);
  const staffCard = (
    <Card>
      <div className="work-card-head">
        <h2>
          {t("calendar.staffCalendarToManage", {
            defaultValue: "Staff calendar to manage",
          })}
        </h2>
      </div>
      <ErrorNotice error={staff.error} />
      <div ref={selector} tabIndex={-1}>
        {staff.data ? (
          <fieldset
            className="work-staff-picker"
            disabled={staff.loading || switchLocked}
          >
            <legend className="sr-only">
              {t("calendar.staffCalendarToManage", {
                defaultValue: "Staff calendar to manage",
              })}
            </legend>
            {roles.length > 1 && (
              <div className="work-field">
                <span className="work-label" aria-hidden="true">
                  {t("calendar.role", { defaultValue: "Role" })}
                </span>
                <SegmentedControl
                  label={t("calendar.staffRole", {
                    defaultValue: "Staff role",
                  })}
                  options={roles.map((value) => ({
                    value,
                    label: staffRole(value, t),
                  }))}
                  value={shownRole}
                  onChange={setRole}
                />
              </div>
            )}
            <div className="work-filter-state">
              <Select
                label={t("fulfillment:copy.chooseStaff", {
                  defaultValue: "Choose staff",
                })}
                value={picked}
                change={setChoice}
                options={
                  people?.length
                    ? people.map(
                        (person) =>
                          // Aliases repeat ("Boosting team"); the short id tells them apart.
                          [
                            person.id,
                            `${person.alias} · ${person.id.slice(0, 8)}`,
                          ] as const,
                      )
                    : [
                        [
                          "",
                          t("calendar.noStaffInRole", {
                            defaultValue: "No staff with this role",
                          }),
                        ] as const,
                      ]
                }
              />
            </div>
            <button
              type="button"
              className="btn"
              data-variant="secondary"
              data-switch
              disabled={!picked}
              onClick={() => {
                select(picked);
              }}
            >
              {t("calendar.switchCalendar", {
                defaultValue: "Switch calendar",
              })}
            </button>
          </fieldset>
        ) : null}
      </div>
      {id && (
        <p className="work-selected">
          <span className="work-subtle work-small">
            {t("fulfillment:copy.selectedStaffMember", {
              defaultValue: "Selected staff member",
            })}
          </span>
          <span className="work-row-title">{selected?.alias ?? id}</span>
          <span className="work-subtle work-small">
            {t("fulfillment:calendar.staffReferenceLabel", {
              defaultValue: "Staff reference:",
            })}{" "}
            <span className="mono">{id.slice(0, 8)}</span>
          </span>
          <span ref={setPillSlot} />
        </p>
      )}
      {switchLocked && (
        <p role="status" className="work-muted work-small">
          {editState.uncertain
            ? t(
                "fulfillment:copy.resolveThisPersonSUncertainPublicationWithRetrySamePublicationBeforeSwitchingCalendars",
                {
                  defaultValue:
                    "Resolve this person's uncertain publication with Retry same publication before switching calendars.",
                },
              )
            : t(
                "fulfillment:copy.waitForThisPersonSCalendarUpdateToFinishBeforeSwitchingCalendars",
                {
                  defaultValue:
                    "Wait for this person's calendar update to finish before switching calendars.",
                },
              )}
        </p>
      )}
    </Card>
  );
  // With a calendar open, its own Refresh (and its edit guards) is used.
  return (
    <div className="work-page">
      <WorkHead
        title={t("calendar.calendar", { defaultValue: "Calendar" })}
        lead={t("calendar.manageStaffCalendars", {
          defaultValue: "Manage staff calendars",
        })}
        actions={
          id ? (
            <span ref={setRefreshSlot} />
          ) : (
            <button
              type="button"
              className="btn"
              data-variant="secondary"
              disabled={staff.loading}
              onClick={staff.reload}
            >
              {t("calendar.refreshCalendar", {
                defaultValue: "Refresh calendar",
              })}
            </button>
          )
        }
      />
      {!settled && (
        <ListSkeleton
          label={t("calendar.loadingStaff", {
            defaultValue: "Loading staff…",
          })}
          variant="cards"
        />
      )}
      {/* A plain wrapper: .work-page's display would override [hidden]. */}
      <div hidden={!settled}>
        <div className="work-page">
          {/* Board PhoneAdmCalendar: under the page header, above the picker. */}
          {id && <PhoneEditNote />}
          {staffCard}
          {id && (
            <Calendar
              key={id}
              base={`/admin/staff/${id}/calendar`}
              phoneFacts
              onSettled={calendarReady}
              onEditState={setEditState}
              // The header and picker stay mounted across switches (focus stays
              // put); the open calendar's pill and Refresh render into them.
              heading={(pill, refresh) => (
                <>
                  {pillSlot && createPortal(pill, pillSlot)}
                  {refreshSlot && createPortal(refresh, refreshSlot)}
                </>
              )}
            />
          )}
        </div>
      </div>
      <WorkspaceDialog
        open={pendingID !== null}
        title={t("calendar.switchStaffCalendar", {
          defaultValue: "Switch staff calendar?",
        })}
        onClose={() => {
          setPendingID(null);
        }}
        busy={switchLocked}
        returnFocus={switchTrigger}
        fallbackFocus={selector}
      >
        <p>
          {t("fulfillment:calendar.unsavedSwitch", {
            defaultValue:
              "{{current}} has unsaved calendar changes. Switching to {{next}} discards those changes. They will not be copied to another person.",
            current: selected?.alias ?? id,
            next:
              pending?.alias ??
              (pendingID ||
                t("fulfillment:copy.chooseStaff", {
                  defaultValue: "Choose staff",
                })),
          })}
        </p>
        <div className="catalog-actions">
          <Action
            disabled={switchLocked}
            variant="secondary"
            onClick={() => {
              setPendingID(null);
            }}
          >
            {t("fulfillment:calendar.stayWith", {
              defaultValue: "Stay with {{name}}",
              name:
                selected?.alias ??
                t("fulfillment:calendar.thisPerson", {
                  defaultValue: "this person",
                }),
            })}
          </Action>
          <Action
            disabled={switchLocked}
            variant="destructive"
            onClick={() => {
              if (pendingID === null || switchLocked) return;
              setID(pendingID);
              setPendingID(null);
              setEditState({ dirty: false, busy: false, uncertain: false });
            }}
          >
            {t("calendar.discardChangesAndSwitch", {
              defaultValue: "Discard changes and switch",
            })}
          </Action>
        </div>
      </WorkspaceDialog>
    </div>
  );
}

function staffRole(role: string, t: Translator) {
  return (
    new Map([
      [
        "booster",
        t("fulfillment:staffRole.booster", { defaultValue: "booster" }),
      ],
      ["admin", t("fulfillment:staffRole.admin", { defaultValue: "admin" })],
      [
        "support",
        t("fulfillment:staffRole.support", { defaultValue: "support" }),
      ],
      ["media", t("fulfillment:staffRole.media", { defaultValue: "media" })],
    ]).get(role) ?? role
  );
}
