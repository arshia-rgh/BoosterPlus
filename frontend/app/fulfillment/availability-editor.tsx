import { FieldValidation, ValidationSummary } from "../ui/form-validation";
import { useActionValidation } from "../ui/action-validation";
import { windowIssues } from "./validation";
import { useEffect, useRef, useState } from "react";
import { z } from "../validation";
import { Action, Check, ErrorNotice, Text } from "../catalog/controls";
import { post } from "../identity/api";
import { uncertain } from "../support/chat-state";
import { windowSchema, type LocalTime } from "./calendar-model";
import TimeInput from "./time-input";
type Entry = { start: LocalTime; end: LocalTime };
const resultSchema = z.object({ windows: z.array(windowSchema) });
// Work in calendar dates, not the browser's timezone. The server resolves each
// reviewed local instant and rejects nonexistent or ambiguous DST hours.
export function weeklyDates(first: Entry, count: number): Entry[] {
  const shift = (value: LocalTime, days: number): LocalTime => {
    const date = new Date(value.local + ":00Z");
    if (!Number.isFinite(date.getTime()))
      throw new Error("Choose valid start and end dates.");
    date.setUTCDate(date.getUTCDate() + days);
    return {
      ...value,
      local: date.toISOString().slice(0, 16),
      occurrence: days ? "" : value.occurrence,
    };
  };
  if (!Number.isInteger(count) || count < 1 || count > 12)
    throw new Error("Choose between 1 and 12 weekly dates.");
  return Array.from({ length: count }, (_, i) => ({
    start: shift(first.start, i * 7),
    end: shift(first.end, i * 7),
  }));
}
export default function AvailabilityEditor({
  base,
  zone,
  reload,
  onBusyChange,
  onAttention,
  onDirtyChange,
  onUncertainChange,
}: {
  base: string;
  zone: string;
  reload: () => void;
  onBusyChange?: (busy: boolean) => void;
  onAttention?: (attention: boolean) => void;
  onDirtyChange?: ((dirty: boolean) => void) | undefined;
  onUncertainChange?: ((unknown: boolean) => void) | undefined;
}) {
  const [start, setStart] = useState<LocalTime>({
      local: "",
      zone,
      occurrence: "",
    }),
    [end, setEnd] = useState<LocalTime>({ local: "", zone, occurrence: "" }),
    [weekly, setWeekly] = useState(false),
    [count, setCount] = useState("4"),
    [entries, setEntries] = useState<Entry[] | null>(null),
    [key, setKey] = useState(() => crypto.randomUUID()),
    [busy, setBusy] = useState(false),
    [unknown, setUnknown] = useState(false),
    [error, setError] = useState<unknown>(null),
    [success, setSuccess] = useState(""),
    lock = useRef(false);
  const draft = JSON.stringify({ start, end, weekly, count });
  const [savedDraft, setSavedDraft] = useState(draft);
  const dirty = entries !== null || draft !== savedDraft;
  const validation = useActionValidation();
  useEffect(() => {
    onDirtyChange?.(dirty);
  }, [dirty, onDirtyChange]);
  useEffect(() => {
    onUncertainChange?.(unknown);
  }, [unknown, onUncertainChange]);
  useEffect(() => {
    onBusyChange?.(busy);
  }, [busy, onBusyChange]);
  useEffect(() => {
    onAttention?.(
      unknown || !!error || validation.validation.issues.length > 0,
    );
  }, [unknown, error, validation.validation.issues, onAttention]);
  function review() {
    setError(null);
    setSuccess("");
    const issues = windowIssues(start, end, "", true);
    if (
      weekly &&
      (!/^\d+$/.test(count) || Number(count) < 1 || Number(count) > 12)
    )
      issues.push({
        path: "count",
        message: "Choose between 1 and 12 weekly dates.",
      });
    if (!validation.check(issues)) return;
    try {
      setEntries(weeklyDates({ start, end }, weekly ? Number(count) : 1));
      setKey(crypto.randomUUID());
    } catch (cause) {
      setError(cause);
    }
  }
  function change(index: number, entry: Entry) {
    setEntries(
      (current) =>
        current?.map((value, i) => (i === index ? entry : value)) ?? null,
    );
    setKey(crypto.randomUUID());
  }
  async function publish() {
    if (lock.current || !entries?.length) return;
    if (
      !validation.check(
        entries.flatMap((entry, index) =>
          windowIssues(
            entry.start,
            entry.end,
            `windows.${String(index)}.`,
            true,
          ),
        ),
      )
    )
      return;
    lock.current = true;
    setBusy(true);
    setError(null);
    setSuccess("");
    try {
      const result = await post(
        base + "/window-series",
        {
          request_key: key,
          windows: entries.map((entry) => ({ ...entry, request_key: "" })),
        },
        resultSchema,
      );
      setSuccess(
        `${String(result.windows.length)} availability ${result.windows.length === 1 ? "window" : "windows"} published. This does not confirm any customer session.`,
      );
      setSavedDraft(draft);
      setEntries(null);
      setKey(crypto.randomUUID());
      setUnknown(false);
      reload();
    } catch (cause) {
      validation.server(cause);
      setError(cause);
      setUnknown(uncertain(cause));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <FieldValidation value={validation.validation}>
      <section className="catalog-section" aria-label="Publish availability">
        <h3>Publish availability</h3>
        <p>
          Choose dates in {start.zone}: 15 minutes to 12 hours per window,
          within the next 90 days. Availability does not confirm a customer
          booking.
        </p>
        <ErrorNotice error={error} />
        <ValidationSummary
          issues={validation.validation.issues}
          fields={validation.validation.fields}
        />
        {success && <p role="status">{success}</p>}
        {!entries ? (
          <fieldset disabled={busy}>
            <legend>First availability window</legend>
            <TimeInput
              split
              name="start"
              label="Window start"
              value={start}
              change={setStart}
            />
            <TimeInput
              name="end"
              split
              label="Window end"
              value={end}
              change={setEnd}
            />
            <Check label="Repeat weekly" value={weekly} change={setWeekly} />
            {weekly && (
              <Text
                name="count"
                label="Number of weekly dates (1–12)"
                type="number"
                value={count}
                change={setCount}
              />
            )}
            <Action onClick={review}>Review dates</Action>
          </fieldset>
        ) : (
          <>
            <fieldset disabled={busy || unknown}>
              <legend>Review dates and exceptions</legend>
              <p>
                Remove any dates you cannot work. All dates must be valid and
                free of overlaps before the series can be published.
                {start.zone !== "UTC" &&
                  " If a clock hour repeats, choose its first or second occurrence."}
              </p>
              {entries.map((entry, index) => (
                <section
                  key={index}
                  aria-label={`Availability date ${String(index + 1)}`}
                >
                  <h4>Date {String(index + 1)}</h4>
                  <TimeInput
                    split
                    name={`windows.${String(index)}.start`}
                    label={`Date ${String(index + 1)} start`}
                    value={entry.start}
                    change={(value) => {
                      change(index, { ...entry, start: value });
                    }}
                  />
                  <TimeInput
                    split
                    name={`windows.${String(index)}.end`}
                    label={`Date ${String(index + 1)} end`}
                    value={entry.end}
                    change={(value) => {
                      change(index, { ...entry, end: value });
                    }}
                  />
                  <Action
                    onClick={() => {
                      setEntries(entries.filter((_, i) => i !== index));
                      validation.clear();
                      setKey(crypto.randomUUID());
                    }}
                  >
                    Remove date {String(index + 1)}
                  </Action>
                </section>
              ))}
              <Action
                onClick={() => {
                  setEntries(null);
                  validation.clear();
                  setError(null);
                }}
              >
                Back to dates
              </Action>
            </fieldset>
            {unknown && (
              <p role="alert">
                Publication could not be confirmed. Your reviewed dates are
                locked. Retry this same publication safely before making
                changes.
              </p>
            )}
            <Action
              disabled={busy || !entries.length}
              onClick={() => void publish()}
            >
              {busy
                ? "Publishing…"
                : unknown
                  ? "Retry same publication"
                  : "Publish reviewed availability"}
            </Action>
          </>
        )}
      </section>
    </FieldValidation>
  );
}
