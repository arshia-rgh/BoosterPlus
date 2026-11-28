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
        <h3>Staffing profile</h3>
        <p>
          Tags help manual assignment; they do not grant permissions. Resolve
          confirmed future sessions before pausing the calendar.
        </p>
        <ErrorNotice error={error} hideIssues />
        <ValidationSummary {...validation.validation} />
        <fieldset disabled={busy}>
          <legend>Declared availability</legend>
          <Text
            name="timezone"
            label="Calendar time zone (IANA)"
            value={value.timezone}
            change={(timezone) => {
              setValue({ ...value, timezone });
            }}
            help="For example UTC, Asia/Tehran or Europe/London."
          />
          <Check
            label="Accept new session bookings"
            value={value.enabled}
            change={(enabled) => {
              setValue({ ...value, enabled });
            }}
          />
          <Text
            name="game_tags"
            label="Game capabilities (comma separated)"
            value={games}
            change={setGames}
          />
          <Text
            name="region_tags"
            label="Regions (comma separated)"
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
          Save calendar profile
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
          {busy && <span role="status">Saving…</span>}
          {attention && <span>Review the highlighted issue below.</span>}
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
          ? "Manage your availability"
          : "Staff calendar"}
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
          Refresh calendar
        </Action>
      )}
      {resource.loading && <p role="status">Checking calendar…</p>}
      <ErrorNotice error={resource.error ?? error} />
      {!!onEditState && !!resource.error && data && (
        <p role="status">
          Calendar refresh failed. The previously loaded details and your drafts
          are retained. Refresh the calendar before making changes.
        </p>
      )}
      {profileSaved && (
        <section
          ref={saveResult}
          tabIndex={-1}
          aria-label="Calendar profile result"
        >
          <p role="status">Calendar profile saved.</p>
          {!!resource.error && (
            <p>
              The save succeeded, but the refreshed calendar is unavailable.
              Refresh the calendar to check its latest details.
            </p>
          )}
        </section>
      )}
      {data && (
        <fieldset
          className="calendar-controls"
          disabled={resource.loading || busy || !!resource.error}
          aria-label="Calendar controls"
        >
          {!grouped && (
            <>
              {profileEditor}
              {availabilityEditor}
            </>
          )}
          <h3>Published availability</h3>
          <p className="calendar-timezone">
            Calendar timezone: <strong>{data.profile.timezone}</strong>.
            {grouped && (
              <span>
                {" "}
                {data.profile.enabled
                  ? "Accepting new session bookings"
                  : "New session bookings are paused"}
                .
              </span>
            )}
          </p>
          <p>
            A window with a future confirmed session cannot be removed until
            that session is explicitly cancelled.
          </p>
          {!data.windows.length && <p>No dated windows yet.</p>}
          <ul className="availability-windows">
            {data.windows.map((window) => (
              <li key={window.id} data-active={window.active}>
                <span>
                  {grouped
                    ? calendarRange(
                        window.starts_at,
                        window.ends_at,
                        window.timezone,
                      )
                    : calendarRange(
                        window.starts_at,
                        window.ends_at,
                        window.timezone,
                      )}
                  {separator}
                  {window.active ? "Available" : "Removed"}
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
              More windows
            </Action>
          )}
          {after && (
            <Action
              disabled={!!onEditState && publicationUncertain}
              onClick={() => {
                setAfter("");
              }}
            >
              Earliest windows
            </Action>
          )}
          {grouped && (
            // R-088 (round 10, H1): no availability editing on an admin
            // phone (the rule is the admin shell's; boosters keep theirs).
            <div className="calendar-setup-groups" data-edit-entry>
              <CalendarSetup
                title={onEditState ? "Edit profile" : "Profile settings"}
                summary={`${data.profile.timezone} · ${data.profile.enabled ? "Accepting bookings" : "Bookings paused"}`}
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
                    <legend className="sr-only">Profile settings</legend>
                    {profileEditor}
                  </fieldset>
                ) : (
                  profileEditor
                )}
              </CalendarSetup>
              {retainAvailability && (
                <CalendarSetup
                  title="Add availability"
                  summary="Choose dates, then review the exact windows"
                  open={availabilityOpen}
                  setOpen={setAvailabilityOpen}
                  busy={availabilityBusy}
                  attention={availabilityAttention}
                >
                  {onEditState ? (
                    <>
                      {!data.profile.enabled && (
                        <p>
                          New bookings are paused. Your unsent dates are
                          retained; enable bookings before publishing new
                          availability.
                        </p>
                      )}
                      <fieldset
                        className="calendar-edit-guard"
                        disabled={
                          profileBusy ||
                          (!data.profile.enabled && !publicationUncertain)
                        }
                      >
                        <legend className="sr-only">Availability editor</legend>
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
        <ListSkeleton label="Loading your calendar…" variant="cards" />
      )}
      <div className="booster-calendar" hidden={!settled}>
        <Agenda onSettled={agendaReady} />
        <Calendar base="/booster/calendar" grouped onSettled={calendarReady} />
      </div>
    </>
  );
}
export function AdminCalendar() {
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
      <h2>Manage staff calendars</h2>
      <ErrorNotice error={staff.error} />
      <div ref={selector} tabIndex={-1}>
        <fieldset disabled={staff.loading || switchLocked}>
          <Select
            label="Staff calendar to manage"
            value={id}
            options={[
              ["", "Choose staff"],
              ...(staff.data?.staff.map(
                (s) =>
                  [
                    s.id,
                    `${s.alias} · ${s.role} · ${s.id.slice(0, 8)}`,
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
            <strong>{selected?.alias ?? "Selected staff member"}</strong>
            {selected && <span>{selected.role}</span>}
            <span>Staff reference: {id}</span>
          </p>
          {switchLocked && (
            <p role="status">
              {editState.uncertain
                ? "Resolve this person's uncertain publication with Retry same publication before switching calendars."
                : "Wait for this person's calendar update to finish before switching calendars."}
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
        title="Switch staff calendar?"
        onClose={() => {
          setPendingID(null);
        }}
        busy={switchLocked}
        returnFocus={switchTrigger}
        fallbackFocus={selector}
      >
        <p>
          {selected?.alias ?? id} has unsaved calendar changes. Switching to{" "}
          {pending?.alias ?? (pendingID || "Choose staff")} discards those
          changes. They will not be copied to another person.
        </p>
        <div className="catalog-actions">
          <Action
            disabled={switchLocked}
            onClick={() => {
              setPendingID(null);
            }}
          >
            Stay with {selected?.alias ?? "this person"}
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
            Discard changes and switch
          </Action>
        </div>
      </WorkspaceDialog>
    </section>
  );
}
