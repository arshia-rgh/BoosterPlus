import { localizedText, type LocalizedText } from "../i18n/message";
import { useI18n } from "../i18n/provider";
import {
  useCallback,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { APIError, errorMessage, get, holdPeople } from "../identity/api";
import { Link } from "../portal-router";
import {
  FieldValidation,
  ValidationSummary,
  fieldError,
  useFormValidation,
  type FieldIssue,
} from "../ui/form-validation";
import { Button } from "../ui/primitives";
import { useRecordDraft } from "../ui/record-drafts";
import { percentLabel } from "../ui/price";
import {
  buildDefinition,
  categoryHint,
  categoryLabel,
  changeDiscount,
  createDiscount,
  discountError,
  formIssues,
  formKey,
  gamesSchema,
  isConflict,
  kindsFor,
  previewDiscount,
  saveDiscount,
  targetRef,
  timeZoneHint,
  type Definition,
  type Discount,
  type Form,
  type Game,
  type Picked,
  type Preview,
  type TargetView,
} from "./admin-model";
import { PreviewPanel, type PreviewState } from "./preview";
import { TargetPicker } from "./target-picker";
import "./discounts.css";
import "../admin/catalog-pages.css";
import { Pill } from "../admin/staff-page";

/** Loads every catalog game page once for the optional game restriction. */
export function useGames() {
  const [games, setGames] = useState<Game[] | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const status = { active: true };
    void (async () => {
      const all: Game[] = [];
      let after = "";
      try {
        for (let page = 0; page < 20; page++) {
          const result = await get(
            `/admin/catalog/games?after=${encodeURIComponent(after)}`,
            gamesSchema,
          );
          all.push(
            ...result.games
              .filter((game) => !game.archived)
              .map(({ id, name }) => ({ id, name })),
          );
          after = result.next;
          if (!after) break;
        }
      } catch (cause) {
        if (status.active) setError(cause);
        return;
      }
      if (status.active) {
        setGames(all);
        setError(null);
      }
    })();
    return () => {
      status.active = false;
    };
  }, [attempt]);
  return {
    games,
    error,
    reload: () => {
      setAttempt((value) => value + 1);
    },
  };
}

function useRegistered(name: string, label: string) {
  const { t, locale } = useI18n("discounts");
  const id = useId();
  const validation = useContext(FieldValidation);
  const register = validation?.register;
  const ref = useCallback(
    (node: HTMLElement | null) => {
      if (node && register) return register({ name, id, label });
    },
    [register, name, id, label],
  );
  return {
    id,
    ref,
    error: fieldError(validation, name, t, locale),
    validation,
  };
}

function PercentField({
  value,
  change,
  owner,
}: {
  value: string;
  change: (value: string) => void;
  owner: boolean;
}) {
  const { t } = useI18n("discounts");
  const { id, ref, error, validation } = useRegistered(
    "percent",
    t("editor.discount", { defaultValue: "Discount" }),
  );
  return (
    <div className="ui-field">
      <label htmlFor={id}>
        {t("editor.discount", { defaultValue: "Discount" })}
      </label>
      <div className="discount-suffix">
        <input
          ref={ref}
          id={id}
          inputMode="numeric"
          dir="ltr"
          autoComplete="off"
          maxLength={3}
          value={value}
          aria-invalid={error ? true : undefined}
          aria-describedby={`${id}-help${error ? ` ${id}-error` : ""}`}
          onChange={(event) => {
            change(event.target.value);
            validation?.correct("percent");
          }}
        />
        <span aria-hidden="true">%</span>
      </div>
      <p className="ui-field-help" id={`${id}-help`}>
        {owner
          ? t("editor.ownerRange", { defaultValue: "1–90%." })
          : t("editor.adminRangeShort", { defaultValue: "1–50%." })}
      </p>
      {error && (
        <p className="field-error" id={`${id}-error`}>
          {error}
        </p>
      )}
    </div>
  );
}

function TextInput({
  name,
  label,
  value,
  change,
  help,
  type = "text",
  maxLength,
}: {
  name: string;
  label: string;
  value: string;
  change: (value: string) => void;
  help?: string;
  type?: string;
  maxLength?: number;
}) {
  const { id, ref, error, validation } = useRegistered(name, label);
  const described =
    [help ? `${id}-help` : "", error ? `${id}-error` : ""]
      .filter(Boolean)
      .join(" ") || undefined;
  return (
    <div className="ui-field">
      <label htmlFor={id}>{label}</label>
      <input
        ref={ref}
        id={id}
        name={name}
        type={type}
        value={value}
        maxLength={maxLength}
        autoComplete="off"
        aria-invalid={error ? true : undefined}
        aria-describedby={described}
        onChange={(event) => {
          change(event.target.value);
          validation?.correct(name);
        }}
      />
      {help && (
        <p className="ui-field-help" id={`${id}-help`}>
          {help}
        </p>
      )}
      {error && (
        <p className="field-error" id={`${id}-error`}>
          {error}
        </p>
      )}
    </div>
  );
}

/** A select in the field-validation registry, with an optional hint. */
function SelectField({
  name,
  label,
  value,
  change,
  options,
  hint,
}: {
  name: string;
  label: string;
  value: string;
  change: (value: string) => void;
  options: readonly (readonly [string, string])[];
  hint?: ReactNode;
}) {
  const { id, ref, error, validation } = useRegistered(name, label);
  return (
    <div className="ui-field">
      <label htmlFor={id}>{label}</label>
      <select
        ref={ref}
        id={id}
        value={value}
        aria-invalid={error ? true : undefined}
        aria-describedby={
          [hint ? `${id}-hint` : "", error ? `${id}-error` : ""]
            .filter(Boolean)
            .join(" ") || undefined
        }
        onChange={(event) => {
          change(event.target.value);
          validation?.correct(name);
        }}
      >
        {options.map(([option, text]) => (
          <option key={option} value={option} disabled={!option}>
            {text}
          </option>
        ))}
      </select>
      {hint && (
        <p className="ui-field-help" id={`${id}-hint`}>
          {hint}
        </p>
      )}
      {error && (
        <p className="field-error" id={`${id}-error`}>
          {error}
        </p>
      )}
    </div>
  );
}

/** Accessible radio choices that share the field-validation registry. */
function Choices<T extends string>({
  name,
  legend,
  value,
  change,
  options,
  cards = false,
  hint,
  hideLegend = false,
}: {
  name: string;
  legend: string;
  value: T | "";
  change: (value: T) => void;
  options: readonly (readonly [T, string, string?])[];
  cards?: boolean;
  hint?: ReactNode;
  hideLegend?: boolean;
}) {
  const { id, ref, error, validation } = useRegistered(name, legend);
  return (
    <fieldset
      className="discount-choices"
      aria-describedby={
        [hint ? `${id}-hint` : "", error ? `${id}-error` : ""]
          .filter(Boolean)
          .join(" ") || undefined
      }
    >
      <legend className={hideLegend ? "ui-visually-hidden" : undefined}>
        {legend}
      </legend>
      <div className={cards ? "discount-cards" : "discount-segmented"}>
        {options.map(([option, label, detail], index) => (
          <label key={option} data-checked={value === option || undefined}>
            <input
              ref={index === 0 ? ref : undefined}
              id={index === 0 ? id : undefined}
              type="radio"
              name={`${id}-${name}`}
              checked={value === option}
              onChange={() => {
                change(option);
                validation?.correct(name);
              }}
            />
            {cards ? (
              <span>
                <strong>{label}</strong>
                {detail && <small>{detail}</small>}
              </span>
            ) : (
              label
            )}
          </label>
        ))}
      </div>
      {hint && (
        <p className="discount-hint" id={`${id}-hint`}>
          {hint}
        </p>
      )}
      {error && (
        <p className="field-error" id={`${id}-error`}>
          {error}
        </p>
      )}
    </fieldset>
  );
}

type Settled = {
  key: string;
  version: number;
  definition: Definition;
  data: Preview;
};
export type EditorResult = { rule: Discount; message: LocalizedText };

export function DiscountEditor({
  rule,
  initial,
  owner,
  onSaved,
  reloadLatest,
  onDirty,
  cancelTo,
  baseline,
  aside,
  asideSeen = false,
  onAsideShown,
}: {
  rule?: Discount | undefined;
  initial: Form;
  /** Unsaved-change comparison; a prefilled new discount compares with an empty form. */
  baseline?: Form | undefined;
  owner: boolean;
  onSaved: (result: EditorResult) => void;
  reloadLatest?: (() => void) | undefined;
  onDirty?: ((dirty: boolean) => void) | undefined;
  cancelTo: string;
  /** Shown under the price preview (the record's activity). */
  aside?: ReactNode;
  /** The aside was shown before this editor was keyed anew (save, reload). */
  asideSeen?: boolean;
  onAsideShown?: (shown: true) => void;
}) {
  const { t, locale, formatNumber } = useI18n("discounts");
  const { games, error: gamesError, reload: reloadGames } = useGames();
  const [form, setForm] = useState(initial);
  const [labels, setLabels] = useState(() => new Map<string, string>());
  const [issues, setIssues] = useState<FieldIssue[]>([]);
  const [error, setError] = useState<unknown>(null);
  const [conflict, setConflict] = useState(false);
  const [busy, setBusy] = useState<"" | "draft" | "start" | "save">("");
  const [preview, setPreview] = useState<PreviewState>({ kind: "idle" });
  const [asideShown, setAsideShown] = useState(asideSeen);
  useEffect(() => {
    if (asideShown) onAsideShown?.(true);
  }, [asideShown, onAsideShown]);
  const lock = useRef(false);
  const latest = useRef(form);
  useEffect(() => {
    latest.current = form;
  });
  const settled = useRef<Settled | null>(null);
  const previewStarted = useRef(false);
  const [settledView, setSettledView] = useState<Pick<
    Settled,
    "key" | "version"
  > | null>(null);
  const sequence = useRef(0);
  const requests = useRef(
    new Map<string, { key: string; definition: Definition }>(),
  );
  const version = rule?.version ?? 0;
  const readOnly = rule?.status === "archived";
  const key = formKey(form);
  const previewCurrent =
    settledView !== null &&
    settledView.key === key &&
    settledView.version === version;
  const dirty = key !== formKey(baseline ?? initial);
  useRecordDraft(dirty && !readOnly, !!busy);
  useEffect(() => {
    onDirty?.(dirty);
  }, [dirty, onDirty]);
  const validation = useFormValidation(issues, (name) => {
    setIssues((old) => {
      const next = old.filter(
        (issue) => issue.path !== name && !issue.path.startsWith(name + "."),
      );
      return next.length === old.length ? old : next;
    });
  });
  const learn = useCallback((views: readonly TargetView[]) => {
    setLabels((old) => {
      let changed = false;
      const next = new Map(old);
      for (const view of views) {
        const ref = targetRef(view.target);
        if (next.get(ref) !== view.title) {
          next.set(ref, view.title);
          changed = true;
        }
      }
      return changed ? next : old;
    });
  }, []);
  const update = (patch: Partial<Form>) => {
    setForm((old) => ({ ...old, ...patch }));
    setError(null);
  };
  const runPreview = useCallback(async (): Promise<Settled> => {
    const current = latest.current;
    const id = ++sequence.current;
    const definition = buildDefinition(current, Date.now());
    const previewKey = formKey(current);
    setPreview((old) => ({
      kind: "loading",
      data:
        old.kind === "ready" || old.kind === "loading" ? old.data : undefined,
    }));
    try {
      const data = await previewDiscount({
        definition,
        ...(rule ? { discount_id: rule.id, version: rule.version } : {}),
      });
      const result = { key: previewKey, version, definition, data };
      if (id === sequence.current) {
        settled.current = result;
        setSettledView({ key: result.key, version: result.version });
        learn(data.items);
        setPreview({ kind: "ready", data, more: false });
      }
      return result;
    } catch (cause) {
      if (id === sequence.current) {
        if (isConflict(cause) && rule) setConflict(true);
        setPreview({ kind: "error", error: cause });
      }
      throw cause;
    }
  }, [rule, version, learn]);
  const localCount = formIssues(form, owner, undefined, t, locale).length;
  useEffect(() => {
    if (readOnly) return;
    if (!form.scope || localCount) {
      // Invalidate any preview in flight; the panel shows the blocked state.
      sequence.current++;
      return;
    }
    const timer = window.setTimeout(
      () => {
        previewStarted.current = true;
        const current = settled.current;
        if (current?.key === key && current.version === version)
          setPreview({ kind: "ready", data: current.data, more: false });
        else runPreview().catch(() => undefined);
        // The first preview runs at once; later edits are debounced.
      },
      previewStarted.current ? 450 : 0,
    );
    return () => {
      window.clearTimeout(timer);
    };
  }, [key, localCount, version, form.scope, readOnly, runPreview]);
  // A read-only (archived) rule still shows what it covered.
  useEffect(() => {
    if (!readOnly) return;
    const timer = window.setTimeout(() => {
      runPreview().catch(() => undefined);
    }, 0);
    return () => {
      window.clearTimeout(timer);
    };
  }, [readOnly, runPreview]);
  async function ensurePreview() {
    const current = settled.current;
    if (
      current &&
      current.key === formKey(latest.current) &&
      current.version === version
    )
      return current;
    return runPreview();
  }
  async function more() {
    const current = settled.current;
    if (!current?.data.next || preview.kind !== "ready") return;
    setPreview({ ...preview, more: true });
    try {
      const page = await previewDiscount({
        definition: current.definition,
        after: current.data.next,
        ...(rule ? { discount_id: rule.id, version: rule.version } : {}),
      });
      learn(page.items);
      const data = {
        ...current.data,
        items: [...current.data.items, ...page.items],
        next: page.next,
      };
      if (settled.current === current) {
        settled.current = { ...current, data };
        setPreview({ kind: "ready", data, more: false });
      }
    } catch (cause) {
      setPreview({ kind: "error", error: cause });
    }
  }
  function requestFor(activate: boolean, definition: Definition) {
    const fingerprint = JSON.stringify([activate, formKey(latest.current)]);
    let entry = requests.current.get(fingerprint);
    if (!entry) {
      entry = { key: crypto.randomUUID(), definition };
      requests.current.set(fingerprint, entry);
    }
    return entry;
  }
  const scheduled = form.startMode === "later";
  async function act(kind: "draft" | "start" | "save") {
    if (lock.current || readOnly) return;
    const local = formIssues(latest.current, owner, undefined, t, locale, true);
    if (local.length) {
      setIssues(local);
      setError(null);
      return;
    }
    lock.current = true;
    const release = holdPeople("admin");
    setBusy(kind);
    setError(null);
    setConflict(false);
    let intermediate: Discount | null = null;
    try {
      if (!rule) {
        if (kind === "draft") {
          const request = requestFor(
            false,
            buildDefinition(latest.current, Date.now()),
          );
          const created = await createDiscount({
            request_key: request.key,
            definition: request.definition,
            activate: false,
          });
          onSaved({
            rule: created,
            message: localizedText("discounts:editor.draftSaved", {
              defaultValue: "Draft saved.",
            }),
          });
        } else {
          const settledPreview = await ensurePreview();
          const request = requestFor(true, settledPreview.definition);
          const created = await createDiscount({
            request_key: request.key,
            definition: settledPreview.definition,
            preview_hash: settledPreview.data.preview_hash,
            activate: true,
          });
          onSaved({
            rule: created,
            message:
              created.phase === "scheduled"
                ? localizedText("discounts:editor.discountScheduled", {
                    defaultValue: "Discount scheduled.",
                  })
                : localizedText("discounts:editor.discountStarted", {
                    defaultValue: "Discount started.",
                  }),
          });
        }
      } else if (kind === "start") {
        let current = rule;
        if (dirty) {
          current = await saveDiscount(rule.id, {
            version: rule.version,
            definition: buildDefinition(latest.current, Date.now()),
          });
          intermediate = current;
        }
        const checked = await previewDiscount({
          definition: current.definition,
          discount_id: current.id,
          version: current.version,
        });
        const started = await changeDiscount(current.id, "activate", {
          version: current.version,
          preview_hash: checked.preview_hash,
        });
        onSaved({
          rule: started,
          message:
            started.phase === "scheduled"
              ? localizedText("discounts:editor.discountScheduled", {
                  defaultValue: "Discount scheduled.",
                })
              : localizedText("discounts:editor.discountStarted", {
                  defaultValue: "Discount started.",
                }),
        });
      } else if (rule.status === "active") {
        const settledPreview = await ensurePreview();
        const saved = await saveDiscount(rule.id, {
          version: rule.version,
          definition: settledPreview.definition,
          preview_hash: settledPreview.data.preview_hash,
        });
        onSaved({
          rule: saved,
          message: localizedText("discounts:editor.changesSaved", {
            defaultValue: "Changes saved.",
          }),
        });
      } else {
        const saved = await saveDiscount(rule.id, {
          version: rule.version,
          definition: buildDefinition(latest.current, Date.now()),
        });
        onSaved({
          rule: saved,
          message: localizedText("discounts:editor.changesSaved", {
            defaultValue: "Changes saved.",
          }),
        });
      }
    } catch (cause) {
      if (intermediate) {
        onSaved({
          rule: intermediate,
          message: localizedText("discounts:editor.savedStartFailed", {
            defaultValue:
              "Changes saved, but the discount didn’t start. {{error}}",
            error:
              cause instanceof APIError && cause.presentation
                ? cause.presentation
                : localizedText(
                    `identity:errors.${cause instanceof APIError ? cause.code : "unknown"}`,
                    {
                      defaultValue:
                        discountError(cause, t) ??
                        errorMessage(cause, t, locale),
                    },
                  ),
          }),
        });
        return;
      }
      if (isConflict(cause)) {
        if (rule) setConflict(true);
        else {
          settled.current = null;
          setSettledView(null);
          setError(
            new APIError(
              t("editor.pricesChangedWhileYouWereEditingCheckThe", {
                defaultValue:
                  "Prices changed while you were editing. Check the preview and try again.",
              }),
            ),
          );
          runPreview().catch(() => undefined);
        }
      } else if (cause instanceof APIError && cause.issues.length) {
        setIssues(cause.issues);
        setError(cause);
      } else setError(cause);
    } finally {
      release();
      lock.current = false;
      setBusy("");
    }
  }
  const kinds = kindsFor(form.scope, form.category);
  const exclusionKind = kinds.includes(form.itemKind)
    ? form.itemKind
    : (kinds[0] ?? "package");
  const withTitles = (list: readonly Picked[]) =>
    list.map((item) => ({
      ...item,
      title: labels.get(targetRef(item.target)) ?? item.title,
      generatedTitle:
        !labels.has(targetRef(item.target)) && !!item.generatedTitle,
    }));
  const gameOptions: [string, string][] = [
    ["", t("editor.allGames", { defaultValue: "All games" })],
    ...(form.game === "keep"
      ? [
          [
            "keep",
            t("editor.keptGames", {
              count: form.keptGames.length,
              countLabel: formatNumber(form.keptGames.length),
              defaultValue_one: "{{countLabel}} game (unchanged)",
              defaultValue_other: "{{countLabel}} games (unchanged)",
            }),
          ] as [string, string],
        ]
      : []),
    ...(games ?? []).map((game) => [game.id, game.name] as [string, string]),
    ...(form.game &&
    form.game !== "keep" &&
    games &&
    !games.some((game) => game.id === form.game)
      ? [
          [
            form.game,
            t("editor.unavailableGame", { defaultValue: "Unavailable game" }),
          ] as [string, string],
        ]
      : []),
  ];
  const errorText = error
    ? (discountError(error, t) ?? errorMessage(error, t, locale))
    : "";
  const panel: PreviewState = readOnly
    ? preview
    : !form.scope
      ? { kind: "idle" }
      : localCount
        ? { kind: "blocked" }
        : preview.kind === "ready" && !previewCurrent
          ? { kind: "loading", data: preview.data }
          : preview;
  // The aside (activity) sits under the preview, so it waits for the first
  // preview: a late preview would push it down (CLS). Once shown it stays.
  const pending =
    panel.kind === "loading" ||
    (panel.kind === "idle" && (readOnly || !!form.scope));
  if (!asideShown && !pending) setAsideShown(true);
  return (
    <FieldValidation value={validation}>
      <form
        className="discount-editor"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void act(!rule || rule.status === "draft" ? "start" : "save");
        }}
      >
        <div className="discount-layout">
          <div className="staff-section discount-main">
            <fieldset
              className="ui-card discount-card"
              aria-labelledby="discount-details-title"
              disabled={readOnly || !!busy}
            >
              <h2 className="staff-h3" id="discount-details-title">
                {t("editor.discountDetails", {
                  defaultValue: "Discount details",
                })}
              </h2>
              <div className="discount-grid discount-grid-name">
                <TextInput
                  name="name"
                  label={t("editor.name", { defaultValue: "Name" })}
                  help={t("editor.staffOnly", { defaultValue: "Staff only." })}
                  maxLength={100}
                  value={form.name}
                  change={(name) => {
                    update({ name });
                  }}
                />
                <PercentField
                  owner={owner}
                  value={form.percent}
                  change={(percent) => {
                    update({ percent });
                  }}
                />
              </div>
              <p className="discount-role staff-small staff-subtle">
                <Pill tone="closed">
                  {owner
                    ? t("admin:copy.owner", { defaultValue: "Owner" })
                    : t("admin:copy.administrator", {
                        defaultValue: "Administrator",
                      })}
                </Pill>
                <span>
                  {owner
                    ? t("editor.ownerLimitNote", {
                        defaultValue:
                          "You can set up to {{ownerMax}}. Administrators: {{adminMin}}–{{adminMax}}. Above {{adminMax}} needs the owner.",
                        ownerMax: percentLabel(90, locale),
                        adminMin: percentLabel(1, locale),
                        adminMax: percentLabel(50, locale),
                      })
                    : t("editor.adminLimitNote", {
                        defaultValue:
                          "You can set up to {{adminMax}}. Above {{adminMax}} needs the owner.",
                        adminMax: percentLabel(50, locale),
                      })}
                </span>
              </p>
            </fieldset>
            <fieldset
              className="ui-card discount-card"
              aria-labelledby="discount-applies-title"
              disabled={readOnly || !!busy}
            >
              <h2 className="staff-h3" id="discount-applies-title">
                {t("editor.appliesTo", { defaultValue: "Applies to" })}
              </h2>
              <Choices
                name="scope"
                hideLegend
                legend={t("editor.discountScope", {
                  defaultValue: "Discount scope",
                })}
                value={form.scope}
                change={(scope) => {
                  update({ scope });
                }}
                options={[
                  [
                    "items",
                    t("editor.specificItems", {
                      defaultValue: "Specific items",
                    }),
                  ],
                  [
                    "category",
                    t("editor.aCategory", { defaultValue: "A category" }),
                  ],
                  [
                    "all",
                    t("editor.everything", { defaultValue: "Everything" }),
                  ],
                ]}
              />
              {form.scope === "items" && (
                <TargetPicker
                  name="items"
                  legend={t("editor.items", { defaultValue: "Items" })}
                  kinds={kindsFor("items", "")}
                  kind={form.itemKind}
                  lockKind
                  changeKind={(itemKind) => {
                    update({ itemKind });
                  }}
                  picked={withTitles(form.items)}
                  change={(items) => {
                    update({ items });
                  }}
                  max={50}
                  learn={learn}
                />
              )}
              {(form.scope === "category" || form.scope === "all") && (
                <>
                  <div className="discount-grid">
                    {form.scope === "category" && (
                      <SelectField
                        name="category"
                        label={t("editor.category", {
                          defaultValue: "Category",
                        })}
                        value={form.category}
                        change={(category) => {
                          update({
                            category: category as Form["category"],
                            exclusions: [],
                          });
                        }}
                        options={[
                          [
                            "",
                            t("editor.chooseCategory", {
                              defaultValue: "Choose a category",
                            }),
                          ],
                          ["boost", categoryLabel("boost", t)],
                          ["shop", categoryLabel("shop", t)],
                          ["accounts", categoryLabel("accounts", t)],
                        ]}
                        hint={categoryHint(form.category, t)}
                      />
                    )}
                    <div className="ui-field">
                      <label htmlFor="discount-game">
                        {t("editor.game", { defaultValue: "Game" })}
                      </label>
                      <select
                        id="discount-game"
                        value={form.game}
                        onChange={(event) => {
                          update({ game: event.target.value });
                        }}
                      >
                        {gameOptions.map(([value, label]) => (
                          <option key={value} value={value}>
                            {label}
                          </option>
                        ))}
                      </select>
                      {games === null && !gamesError && (
                        <p className="ui-field-help" role="status">
                          {t("editor.loadingGames", {
                            defaultValue: "Loading games…",
                          })}
                        </p>
                      )}
                      {!!gamesError && (
                        <p role="alert" className="discount-hint">
                          {t("editor.gamesDidntLoad", {
                            defaultValue: "Games didn’t load.",
                          })}{" "}
                          <Button variant="text" onClick={reloadGames}>
                            {t("editor.tryAgain", {
                              defaultValue: "Try again",
                            })}
                          </Button>
                        </p>
                      )}
                    </div>
                  </div>
                  {(form.scope === "all" || form.category) && (
                    <div className="discount-exclusions">
                      <TargetPicker
                        name="exclusions"
                        legend={t("editor.excludeOptional", {
                          defaultValue: "Exclude items (optional)",
                        })}
                        kinds={kinds}
                        kind={exclusionKind}
                        changeKind={(itemKind) => {
                          update({ itemKind });
                        }}
                        picked={withTitles(form.exclusions)}
                        change={(exclusions) => {
                          update({ exclusions });
                        }}
                        max={100}
                        browse={false}
                        game={form.game === "keep" ? "" : form.game}
                        learn={learn}
                      />
                      <p className="discount-hint">
                        {t(
                          "editor.excludedItemsMayStillReceiveAnotherDiscount",
                          {
                            defaultValue:
                              "Excluded items may still receive another discount.",
                          },
                        )}
                      </p>
                    </div>
                  )}
                </>
              )}
            </fieldset>
            <fieldset
              className="ui-card discount-card discount-schedule"
              aria-labelledby="discount-schedule-title"
              disabled={readOnly || !!busy}
            >
              <h2 className="staff-h3" id="discount-schedule-title">
                {t("editor.schedule", { defaultValue: "Schedule" })}
              </h2>
              <div className="discount-grid">
                <div className="discount-stack">
                  <Choices
                    name="start_mode"
                    legend={t("editor.starts", { defaultValue: "Starts" })}
                    value={form.startMode}
                    change={(startMode) => {
                      update({ startMode });
                    }}
                    options={[
                      [
                        "now",
                        form.startedAt
                          ? t("editor.alreadyStarted", {
                              defaultValue: "Already started",
                            })
                          : t("editor.now", { defaultValue: "Now" }),
                      ],
                      ["later", t("editor.later", { defaultValue: "Later" })],
                    ]}
                  />
                  {form.startMode === "later" && (
                    <TextInput
                      name="starts_at"
                      label={t("editor.startDateAndTime", {
                        defaultValue: "Start date and time",
                      })}
                      type="datetime-local"
                      help={timeZoneHint(undefined, t)}
                      value={form.startsAt}
                      change={(startsAt) => {
                        update({ startsAt });
                      }}
                    />
                  )}
                </div>
                <div className="discount-stack">
                  <Choices
                    name="end_mode"
                    legend={t("editor.ends", { defaultValue: "Ends" })}
                    value={form.endMode}
                    change={(endMode) => {
                      update({
                        endMode,
                        ...(endMode === "none" ? { showEndDate: false } : {}),
                      });
                    }}
                    options={[
                      [
                        "date",
                        t("editor.onADate", { defaultValue: "On a date" }),
                      ],
                      [
                        "none",
                        t("editor.noEndDate", { defaultValue: "No end date" }),
                      ],
                    ]}
                  />
                  {form.endMode === "date" && (
                    <TextInput
                      name="ends_at"
                      label={t("editor.endDateAndTime", {
                        defaultValue: "End date and time",
                      })}
                      type="datetime-local"
                      help={timeZoneHint(undefined, t)}
                      value={form.endsAt}
                      change={(endsAt) => {
                        update({ endsAt });
                      }}
                    />
                  )}
                </div>
              </div>
              <p className="discount-hint">
                {t("editor.anEndDateWithin30DaysIs", {
                  defaultValue: "An end date within 30 days is recommended.",
                })}
              </p>
              {form.endMode === "date" && (
                <label className="discount-check">
                  <input
                    type="checkbox"
                    checked={form.showEndDate}
                    aria-describedby="discount-show-end-hint"
                    onChange={(event) => {
                      update({ showEndDate: event.target.checked });
                    }}
                  />
                  {t("editor.showEndDate", {
                    defaultValue: "Show the end date to customers",
                  })}
                </label>
              )}
              {form.endMode === "date" && (
                <p className="discount-hint" id="discount-show-end-hint">
                  {t("editor.shownOnProductDetails", {
                    defaultValue: "Shown on product details.",
                  })}
                </p>
              )}
            </fieldset>
            {!readOnly && (
              <div
                className="discount-actions"
                aria-label={t("editor.discountActions", {
                  defaultValue: "Discount actions",
                })}
                role="group"
              >
                {conflict && (
                  <div
                    className="discount-callout"
                    data-tone="warning"
                    role="alert"
                  >
                    <strong>
                      {t("editor.thisDiscountChangedSinceYouOpenedIt", {
                        defaultValue:
                          "This discount changed since you opened it. Review the latest version.",
                      })}
                    </strong>
                    {t("editor.changesKept", {
                      defaultValue: "Your changes stay here until you load it.",
                    })}
                    {reloadLatest && (
                      <Button variant="secondary" onClick={reloadLatest}>
                        {t("editor.loadLatest", {
                          defaultValue: "Load latest",
                        })}
                      </Button>
                    )}
                  </div>
                )}
                {!!errorText && (
                  <div role="alert" className="discount-inline-error">
                    <p>{errorText}</p>
                    {issues.length > 0 && (
                      <ValidationSummary
                        issues={issues}
                        fields={validation.fields}
                        focus={validation.focus}
                      />
                    )}
                  </div>
                )}
                <div className="discount-action-row">
                  <Button
                    type="submit"
                    busy={busy === "start" || busy === "save"}
                    // Start keeps its own word beside the ring; Save changes
                    // always reserves "Saving…", so its width holds (#637).
                    {...(rule && rule.status !== "draft"
                      ? {
                          busyLabel: t("editor.saving", {
                            defaultValue: "Saving…",
                          }),
                        }
                      : {})}
                    disabled={
                      (!!busy && busy !== "start" && busy !== "save") ||
                      (!!rule && rule.status !== "draft" && !dirty) ||
                      (localCount === 0 &&
                        (!rule ||
                          rule.status === "draft" ||
                          rule.status === "active") &&
                        (preview.kind !== "ready" || !previewCurrent))
                    }
                  >
                    {!rule || rule.status === "draft"
                      ? scheduled
                        ? t("editor.scheduleDiscount", {
                            defaultValue: "Schedule discount",
                          })
                        : t("editor.startDiscount", {
                            defaultValue: "Start discount",
                          })
                      : t("editor.saveChanges", {
                          defaultValue: "Save changes",
                        })}
                  </Button>
                  {(!rule || rule.status === "draft") && (
                    <Button
                      variant="secondary"
                      busy={busy === "draft"}
                      busyLabel={t("editor.saving", {
                        defaultValue: "Saving…",
                      })}
                      disabled={!!busy && busy !== "draft"}
                      onClick={() => {
                        void act("draft");
                      }}
                    >
                      {t("editor.saveDraft", { defaultValue: "Save draft" })}
                    </Button>
                  )}
                  <Link className="ui-button" data-variant="text" to={cancelTo}>
                    {t("editor.cancel", { defaultValue: "Cancel" })}
                  </Link>
                </div>
              </div>
            )}
          </div>
          <div className="staff-section">
            <PreviewPanel
              state={panel}
              live={rule?.status === "active" && rule.phase === "live"}
              more={() => {
                void more();
              }}
              retry={() => {
                runPreview().catch(() => undefined);
              }}
            />
            {asideShown && aside}
          </div>
        </div>
      </form>
    </FieldValidation>
  );
}
