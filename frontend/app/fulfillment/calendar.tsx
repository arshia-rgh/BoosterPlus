import { type Translator } from "../i18n/runtime";
import { Trans } from "react-i18next";
import { useI18n } from "../i18n/provider";
import { separator } from "../ui/separators";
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
import { ListSkeleton } from "../ui/list-rows";
import { RemoveWindow } from "./remove-window";
import { calendarRange } from "./calendar-range";
import "./calendar-disclosures.css";
import { z } from "../validation";
import { Action, Check, ErrorNotice, Select, Text } from "../catalog/controls";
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
import { Disclosure } from "../ui/primitives/disclosure";
function ProfileEditor({
  profile,
  base,
  reload,
  saving,
  saved,
  onBusyChange,
  onAttention,
  onDirtyChange,
}: {
  profile: CalendarProfile;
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
  return (
    <FieldValidation value={validation.validation}>
      <section className="catalog-section" ref={editor}>
        <h3>
          {t("calendar.staffingProfile", { defaultValue: "Staffing profile" })}
        </h3>
        <p>
          {t("calendar.tagsHelpManualAssignmentTheyDoNot", {
            defaultValue:
              "Tags help manual assignment; they do not grant permissions. Resolve confirmed future sessions before pausing the calendar.",
          })}
        </p>
        <ErrorNotice error={error} hideIssues />
        <ValidationSummary {...validation.validation} />
        <fieldset disabled={busy}>
          <legend>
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
          <Check
            label={t("calendar.acceptNewSessionBookings", {
              defaultValue: "Accept new session bookings",
            })}
            value={value.enabled}
            change={(enabled) => {
              setValue({ ...value, enabled });
            }}
          />
          <Text
            name="game_tags"
            label={t("calendar.gameCapabilitiesCommaSeparated", {
              defaultValue: "Game capabilities (comma separated)",
            })}
            value={games}
            change={setGames}
          />
          <Text
            name="region_tags"
            label={t("calendar.regionsCommaSeparated", {
              defaultValue: "Regions (comma separated)",
            })}
            value={regions}
            change={setRegions}
          />
        </fieldset>
        <button
          type="button"
          className="button compact"
          aria-disabled={busy}
          aria-busy={busy}
          onClick={() => {
            void save();
          }}
        >
          {t("calendar.saveCalendarProfile", {
            defaultValue: "Save calendar profile",
          })}
        </button>
      </section>
    </FieldValidation>
  );
}
function CalendarSetup({
  title,
  summary,
  open,
  setOpen,
  busy,
  attention,
  children,
}: {
  title: string;
  summary: string;
  open: boolean;
  setOpen: (open: boolean) => void;
  busy: boolean;
  attention: boolean;
  children: ReactNode;
}) {
  const { t } = useI18n("fulfillment");
  return (
    <Disclosure
      className="calendar-setup"
      open={open || busy || attention}
      onToggle={(next) => {
        // A saving or flagged section stays open until it settles.
        if (!next && (busy || attention)) return;
        setOpen(next);
      }}
      summary={
        <>
          <strong>{title}</strong>
          <span>{summary}</span>
          {busy && (
            <span role="status">
              {t("calendar.saving", { defaultValue: "Saving…" })}
            </span>
          )}
          {attention && (
            <span>
              {t("calendar.reviewTheHighlightedIssueBelow", {
                defaultValue: "Review the highlighted issue below.",
              })}
            </span>
          )}
        </>
      }
    >
      {children}
    </Disclosure>
  );
}
type CalendarEditState = { dirty: boolean; busy: boolean; uncertain: boolean };
function Calendar({
  base,
  grouped = false,
  onEditState,
  onSettled,
}: {
  base: string;
  grouped?: boolean;
  onEditState?: (state: CalendarEditState) => void;
  /** Called once the calendar has answered (data or error), for R-007. */
  onSettled?: () => void;
}) {
  const { t, i18n, locale } = useI18n("fulfillment");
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
    if (answered) onSettled?.();
  }, [answered, onSettled]);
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
  const [profileOpen, setProfileOpen] = useState(false),
    [availabilityOpen, setAvailabilityOpen] = useState(false),
    [profileBusy, setProfileBusy] = useState(false),
    [availabilityBusy, setAvailabilityBusy] = useState(false),
    [profileAttention, setProfileAttention] = useState(false),
    [availabilityAttention, setAvailabilityAttention] = useState(false),
    [profileDirty, setProfileDirty] = useState(false),
    [availabilityDirty, setAvailabilityDirty] = useState(false),
    [publicationUncertain, setPublicationUncertain] = useState(false);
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
      onAttention={setProfileAttention}
      onDirtyChange={onEditState ? setProfileDirty : undefined}
      saved={(restoreFocus) => {
        focusSaved.current = restoreFocus;
        setProfileSaved(true);
      }}
    />
  );
  const retainAvailability =
    !!data && (data.profile.enabled || (!!onEditState && availabilityDirty));
  const availabilityEditor = data && retainAvailability && (
    <AvailabilityEditor
      key={`window-${String(onEditState ? editorVersions.availability : data.profile.version)}`}
      base={base}
      zone={data.profile.timezone}
      reload={resource.reload}
      onBusyChange={setAvailabilityBusy}
      onAttention={setAvailabilityAttention}
      onDirtyChange={onEditState ? setAvailabilityDirty : undefined}
      onUncertainChange={onEditState ? setPublicationUncertain : undefined}
    />
  );
  return (
    <section>
      <h2>
        {base === "/booster/calendar"
          ? t("fulfillment:copy.manageYourAvailability", {
              defaultValue: "Manage your availability",
            })
          : t("fulfillment:copy.staffCalendar", {
              defaultValue: "Staff calendar",
            })}
      </h2>
      {/* R-013: no standing Refresh. It returns only when the calendar
          failed to load or a change needs a fresh read before editing. */}
      {(!!resource.error || publicationUncertain) && (
        <Action
          variant="secondary"
          disabled={
            resource.loading ||
            (!!onEditState &&
              (editorBusy || (publicationUncertain && !resource.error)))
          }
          onClick={resource.reload}
        >
          {t("calendar.refreshCalendar", {
            defaultValue: "Refresh calendar",
          })}
        </Action>
      )}
      {resource.loading && (
        <p role="status">
          {t("calendar.checkingCalendar", {
            defaultValue: "Checking calendar…",
          })}
        </p>
      )}
      <ErrorNotice error={resource.error ?? error} />
      {!!onEditState && !!resource.error && data && (
        <p role="status">
          {t("calendar.calendarRefreshFailedThePreviouslyLoadedDetails", {
            defaultValue:
              "Calendar refresh failed. The previously loaded details and your drafts are retained. Refresh the calendar before making changes.",
          })}
        </p>
      )}
      {profileSaved && (
        <section
          ref={saveResult}
          tabIndex={-1}
          aria-label={t("calendar.calendarProfileResult", {
            defaultValue: "Calendar profile result",
          })}
        >
          <p role="status">
            {t("calendar.calendarProfileSaved", {
              defaultValue: "Calendar profile saved.",
            })}
          </p>
          {!!resource.error && (
            <p>
              {t("calendar.theSaveSucceededButTheRefreshedCalendar", {
                defaultValue:
                  "The save succeeded, but the refreshed calendar is unavailable. Refresh the calendar to check its latest details.",
              })}
            </p>
          )}
        </section>
      )}
      {data && (
        <fieldset
          className="calendar-controls"
          disabled={resource.loading || busy || !!resource.error}
          aria-label={t("calendar.calendarControls", {
            defaultValue: "Calendar controls",
          })}
        >
          {!grouped && (
            <>
              {profileEditor}
              {availabilityEditor}
            </>
          )}
          <h3>
            {t("calendar.publishedAvailability", {
              defaultValue: "Published availability",
            })}
          </h3>
          <p className="calendar-timezone">
            <Trans
              i18n={i18n}
              t={t}
              i18nKey="fulfillment:calendar.zoneRich"
              defaults="Calendar timezone: <zone>{{zone}}</zone>."
              components={{ zone: <strong /> }}
              values={{ zone: data.profile.timezone }}
            />
            {grouped && (
              <span>
                {" "}
                {data.profile.enabled
                  ? t("fulfillment:copy.acceptingNewSessionBookings", {
                      defaultValue: "Accepting new session bookings",
                    })
                  : t("fulfillment:copy.newSessionBookingsArePaused", {
                      defaultValue: "New session bookings are paused",
                    })}
                .
              </span>
            )}
          </p>
          <p>
            {t("calendar.aWindowWithAFutureConfirmedSession", {
              defaultValue:
                "A window with a future confirmed session cannot be removed until that session is explicitly cancelled.",
            })}
          </p>
          {!data.windows.length && (
            <p>
              {t("calendar.noDatedWindowsYet", {
                defaultValue: "No dated windows yet.",
              })}
            </p>
          )}
          <ul className="availability-windows">
            {data.windows.map((window) => (
              <li key={window.id} data-active={window.active}>
                <span>
                  {calendarRange(
                    window.starts_at,
                    window.ends_at,
                    window.timezone,
                    locale,
                  )}
                  {separator}
                  {window.active
                    ? t("fulfillment:copy.available", {
                        defaultValue: "Available",
                      })
                    : t("fulfillment:copy.removed", {
                        defaultValue: "Removed",
                      })}
                </span>
                {window.active && (
                  <span data-edit-entry>
                    <RemoveWindow
                      disabled={!!onEditState && publicationUncertain}
                      remove={() => {
                        void remove(window.id, window.version);
                      }}
                    />
                  </span>
                )}
              </li>
            ))}
          </ul>
          {data.next && (
            <Action
              disabled={!!onEditState && publicationUncertain}
              onClick={() => {
                setAfter(data.next);
              }}
            >
              {t("calendar.moreWindows", { defaultValue: "More windows" })}
            </Action>
          )}
          {after && (
            <Action
              disabled={!!onEditState && publicationUncertain}
              onClick={() => {
                setAfter("");
              }}
            >
              {t("calendar.earliestWindows", {
                defaultValue: "Earliest windows",
              })}
            </Action>
          )}
          {grouped && (
            // R-088 (round 10, H1): no availability editing on an admin
            // phone (the rule is the admin shell's; boosters keep theirs).
            <div className="calendar-setup-groups" data-edit-entry>
              <CalendarSetup
                title={
                  onEditState
                    ? t("fulfillment:copy.editProfile", {
                        defaultValue: "Edit profile",
                      })
                    : t("fulfillment:copy.profileSettings", {
                        defaultValue: "Profile settings",
                      })
                }
                summary={`${data.profile.timezone} · ${data.profile.enabled ? t("fulfillment:copy.acceptingBookings", { defaultValue: "Accepting bookings" }) : t("fulfillment:copy.bookingsPaused", { defaultValue: "Bookings paused" })}`}
                open={profileOpen}
                setOpen={setProfileOpen}
                busy={profileBusy}
                attention={profileAttention}
              >
                {onEditState ? (
                  <fieldset
                    className="calendar-edit-guard"
                    disabled={availabilityBusy || publicationUncertain}
                  >
                    <legend className="sr-only">
                      {t("calendar.profileSettings", {
                        defaultValue: "Profile settings",
                      })}
                    </legend>
                    {profileEditor}
                  </fieldset>
                ) : (
                  profileEditor
                )}
              </CalendarSetup>
              {retainAvailability && (
                <CalendarSetup
                  title={t("calendar.addAvailability", {
                    defaultValue: "Add availability",
                  })}
                  summary={t(
                    "fulfillment:copy.chooseDatesThenReviewTheExactWindows",
                    {
                      defaultValue:
                        "Choose dates, then review the exact windows",
                    },
                  )}
                  open={availabilityOpen}
                  setOpen={setAvailabilityOpen}
                  busy={availabilityBusy}
                  attention={availabilityAttention}
                >
                  {onEditState ? (
                    <>
                      {!data.profile.enabled && (
                        <p>
                          {t("calendar.newBookingsArePausedYourUnsentDates", {
                            defaultValue:
                              "New bookings are paused. Your unsent dates are retained; enable bookings before publishing new availability.",
                          })}
                        </p>
                      )}
                      <fieldset
                        className="calendar-edit-guard"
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
                    </>
                  ) : (
                    availabilityEditor
                  )}
                </CalendarSetup>
              )}
            </div>
          )}
        </fieldset>
      )}
    </section>
  );
}
/**
 * R-007: one placeholder until both the session list and the calendar have
 * answered. Both render (hidden) meanwhile, so their requests start at once
 * and nothing shown early is pushed down when the other arrives.
 */
export function BoosterCalendar() {
  const { t } = useI18n("fulfillment");
  const [agenda, setAgenda] = useState(false),
    [calendar, setCalendar] = useState(false);
  const agendaReady = useCallback(() => {
    setAgenda(true);
  }, []);
  const calendarReady = useCallback(() => {
    setCalendar(true);
  }, []);
  const settled = agenda && calendar;
  return (
    <>
      {!settled && (
        <ListSkeleton
          label={t("calendar.loadingCalendar", {
            defaultValue: "Loading your calendar…",
          })}
          variant="cards"
        />
      )}
      <div className="booster-calendar" hidden={!settled}>
        <Agenda onSettled={agendaReady} />
        <Calendar base="/booster/calendar" grouped onSettled={calendarReady} />
      </div>
    </>
  );
}
export function AdminCalendar() {
  const { t } = useI18n("fulfillment");
  const staff = useResource("/admin/fulfillment/staff", staffSchema),
    [id, setID] = useState(""),
    [pendingID, setPendingID] = useState<string | null>(null),
    [editState, setEditState] = useState<CalendarEditState>({
      dirty: false,
      busy: false,
      uncertain: false,
    });
  const selector = useRef<HTMLDivElement>(null),
    switchTrigger = useRef<HTMLElement | null>(null);
  const selected = staff.data?.staff.find((person) => person.id === id),
    pending = staff.data?.staff.find((person) => person.id === pendingID);
  const switchLocked = editState.busy || editState.uncertain;
  function select(next: string) {
    if (next === id || switchLocked) return;
    if (editState.dirty) {
      switchTrigger.current = selector.current?.querySelector("select") ?? null;
      setPendingID(next);
      return;
    }
    setEditState({ dirty: false, busy: false, uncertain: false });
    setID(next);
  }
  return (
    <section>
      <h2>
        {t("calendar.manageStaffCalendars", {
          defaultValue: "Manage staff calendars",
        })}
      </h2>
      <ErrorNotice error={staff.error} />
      <div ref={selector} tabIndex={-1}>
        <fieldset disabled={staff.loading || switchLocked}>
          <Select
            label={t("calendar.staffCalendarToManage", {
              defaultValue: "Staff calendar to manage",
            })}
            value={id}
            options={[
              [
                "",
                t("fulfillment:copy.chooseStaff", {
                  defaultValue: "Choose staff",
                }),
              ],
              ...(staff.data?.staff.map(
                (s) =>
                  [
                    s.id,
                    `${s.alias} · ${staffRole(s.role, t)} · ${s.id.slice(0, 8)}`,
                  ] as const,
              ) ?? []),
            ]}
            change={select}
          />
        </fieldset>
      </div>
      {id && (
        <>
          <p className="calendar-selected-person">
            <strong>
              {selected?.alias ??
                t("fulfillment:copy.selectedStaffMember", {
                  defaultValue: "Selected staff member",
                })}
            </strong>
            {selected && <span>{staffRole(selected.role, t)}</span>}
            <span>
              {t("fulfillment:calendar.staffReference", {
                defaultValue: "Staff reference: {{id}}",
                id: id,
              })}
            </span>
          </p>
          {switchLocked && (
            <p role="status">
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
          <Calendar
            key={id}
            base={`/admin/staff/${id}/calendar`}
            grouped
            onEditState={setEditState}
          />
        </>
      )}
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
    </section>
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
