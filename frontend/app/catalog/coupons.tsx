import { useI18n } from "../i18n/provider";
import { Trans } from "react-i18next";
import { useEditorLock } from "../ui/editor-lock";
import {
  FieldValidation,
  useFormValidation,
  type FieldIssue,
} from "../ui/form-validation";
import { couponIssues } from "./coupon-validation";
import "../ui/secondary.css";
import {
  type ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { useBlocker } from "../portal-router";
import { z } from "../validation";
import { APIError, get, post } from "../identity/api";
import { ErrorNotice, Issues, NumberInput, Select, Text } from "./controls";
import { Disclosure } from "../ui/primitives/disclosure";
import { SegmentedControl } from "../ui/primitives/segmented-control";
import { Switch } from "../ui/primitives/switch";
import { Note } from "../ui/note";
import { RegionError } from "../ui/feedback";
import { Icon } from "../ui/icon";
import { CardHead, Pill, StaffEmpty } from "../admin/staff-page";
import "../admin/catalog-pages.css";
import { LocalTime } from "../ui/local-time";
import { Button } from "../ui/primitives";

const strings = z
  .array(z.string())
  .nullable()
  .transform((v) => v ?? []);
export const couponDefinitionSchema = z.object({
  code: z.string(),
  name: z.string(),
  enabled: z.boolean(),
  kind: z.string(),
  value: z.string(),
  currency: z.string(),
  starts_at: z.string(),
  ends_at: z.string(),
  minimum_subtotal: z.string(),
  maximum_discount: z.string(),
  global_limit: z.number().int(),
  customer_limit: z.number().int(),
  games: strings,
  services: strings,
  packages: strings,
  categories: strings,
});
export const couponSchema = z.object({
  id: z.string(),
  version: z.number().int(),
  definition: couponDefinitionSchema,
});
export const couponsSchema = z.object({
  coupons: z.array(couponSchema),
  next: z.string(),
});
const historySchema = z.object({ coupons: z.array(couponSchema) });
type Definition = z.infer<typeof couponDefinitionSchema>;
type Coupon = z.infer<typeof couponSchema>;
function emptyCoupon(): Coupon {
  return {
    id: "",
    version: 0,
    definition: {
      code: "",
      name: "",
      enabled: false,
      kind: "percentage",
      value: "",
      currency: "",
      starts_at: new Date().toISOString(),
      ends_at: new Date(Date.now() + 30 * 86400000).toISOString(),
      minimum_subtotal: "0",
      maximum_discount: "",
      global_limit: 0,
      customer_limit: 1,
      games: [],
      services: [],
      packages: [],
      categories: ["boosting"],
    },
  };
}
function split(value: string): string[] {
  return value
    .split(",")
    .map((v) => v.trim())
    .filter(Boolean);
}

function CSV({
  name,
  label,
  values,
  change,
  help,
}: {
  label: string;
  name: string;
  values: string[];
  change: (values: string[]) => void;
  help: string;
}) {
  const [raw, setRaw] = useState(values.join(","));
  return (
    <Text
      name={name}
      label={label}
      value={raw}
      change={(text) => {
        setRaw(text);
        change(split(text));
      }}
      help={help}
    />
  );
}

/** A coupon's terms, read-only: the phone's "View" (R-088). */
function CouponFacts({ coupon }: { coupon: Coupon }) {
  const { t, i18n, locale, formatNumber, formatMoney } =
    useI18n("catalogAdmin");
  const d = coupon.definition;
  // Every amount is whole minor units of the coupon's own currency. Both
  // validators also accept a zero fraction ("1000.00").
  const amount = (minor: string) => {
    const [whole = "", fraction = "", ...rest] = minor.split(".");
    const exact =
      !rest.length && /^-?\d+$/.test(whole) && /^0*$/.test(fraction);
    // The two-decimal currencies the backend allows for coupons; the shared
    // formatter is exact for them. Intl would also call BTC two-decimal.
    if (exact && ["USD", "EUR", "GBP"].includes(d.currency))
      return (
        <span className="staff-money">{formatMoney(whole, d.currency)}</span>
      );
    // shortcut: any other currency shows its stored minor units, labelled so
    // they never read as an amount; format them once #706 gives the exponent.
    return t("coupons.facts.fixedAmount", {
      defaultValue: "{{value}} minor units {{currency}}",
      value: minor,
      currency: d.currency,
    }).trim();
  };
  const list = (values: readonly string[]) =>
    values.length
      ? new Intl.ListFormat(locale, { type: "unit" }).format(values)
      : t("coupons.facts.all", { defaultValue: "All" });
  const none = t("coupons.facts.none", { defaultValue: "None" });
  // 0 means no limit (the API refuses anything below it).
  const limit = (value: number) =>
    value === 0
      ? t("coupons.facts.unlimited", { defaultValue: "Unlimited" })
      : formatNumber(value);
  const facts: [string, string, ReactNode][] = [
    ["name", t("coupons.facts.name", { defaultValue: "Name" }), d.name || none],
    [
      "status",
      t("coupons.facts.status", { defaultValue: "Status" }),
      t("coupons.facts.statusValue", {
        defaultValue: "{{status}} · revision {{revision}}",
        status: d.enabled
          ? t("coupons.enabled", { defaultValue: "Enabled" })
          : t("coupons.disabled", { defaultValue: "Disabled" }),
        revision: formatNumber(coupon.version),
      }),
    ],
    [
      "discount",
      t("coupons.facts.discount", { defaultValue: "Discount" }),
      d.kind === "percentage"
        ? formatNumber(Number(d.value) / 100, {
            style: "percent",
            maximumFractionDigits: 6,
          })
        : amount(d.value),
    ],
    [
      "minimum",
      t("coupons.facts.minimumSubtotal", {
        defaultValue: "Minimum subtotal",
      }),
      amount(d.minimum_subtotal || "0"),
    ],
    [
      "maximum",
      t("coupons.facts.maximumDiscount", {
        defaultValue: "Maximum discount",
      }),
      d.maximum_discount ? amount(d.maximum_discount) : none,
    ],
    [
      "global",
      t("coupons.globalUsageLimit", { defaultValue: "Global usage limit" }),
      limit(d.global_limit),
    ],
    [
      "customer",
      t("coupons.perCustomerUsageLimit", {
        defaultValue: "Per-customer usage limit",
      }),
      limit(d.customer_limit),
    ],
    [
      "games",
      t("coupons.facts.games", { defaultValue: "Games" }),
      list(d.games),
    ],
    [
      "services",
      t("coupons.facts.services", { defaultValue: "Services" }),
      list(d.services),
    ],
    [
      "packages",
      t("coupons.facts.packages", { defaultValue: "Packages" }),
      list(d.packages),
    ],
    [
      "categories",
      t("coupons.facts.categories", { defaultValue: "Categories" }),
      list(d.categories),
    ],
  ];
  return (
    <dl className="coupon-facts">
      {facts.map(([key, label, value]) => (
        <div key={key}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
      <div>
        <dt>{t("coupons.facts.runs", { defaultValue: "Runs" })}</dt>
        <dd>
          <Trans
            i18n={i18n}
            t={t}
            i18nKey="coupons.facts.runsRange"
            defaults="<start/> to <end/>"
            components={{
              start: <LocalTime value={d.starts_at} />,
              end: <LocalTime value={d.ends_at} />,
            }}
          />
        </dd>
      </div>
    </dl>
  );
}

export default function Coupons() {
  const { t, i18n, formatNumber } = useI18n("catalogAdmin");
  // Below 768 coupons are for reading (DESIGN §7.4).
  const locked = useEditorLock();
  const [items, setItems] = useState<Coupon[]>([]),
    [loading, setLoading] = useState(true),
    [loadVersion, setLoadVersion] = useState(0),
    [newer, setNewer] = useState<Coupon | null>(null),
    [next, setNext] = useState(""),
    [selected, setSelected] = useState<Coupon | null>(null),
    [dirty, setDirty] = useState(false),
    [busy, setBusy] = useState(false),
    // Only a save says "Saving…"; other actions share `busy` to lock it.
    [saving, setSaving] = useState(false),
    [error, setError] = useState<unknown>(null),
    // The list's own load failure (DESIGN §8.5), apart from action errors.
    [loadError, setLoadError] = useState<unknown>(null),
    [notice, setNotice] = useState<
      "" | "newer" | "latest" | "saved" | "loaded"
    >(""),
    [history, setHistory] = useState<Coupon[]>([]);
  // Size of the last history page: a full page means older revisions exist.
  const [historyPage, setHistoryPage] = useState(0);
  // Closing removes the focused button with the editor: land on the coupon's
  // row, or the list card when it has none (a new coupon), never the page
  // (#656). A layout effect, so focus never rests on the body between.
  const closedID = useRef<string | null>(null);
  const listCard = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    if (selected || closedID.current === null) return;
    const index = items.findIndex((item) => item.id === closedID.current);
    closedID.current = null;
    const row =
      index < 0
        ? null
        : listCard.current
            ?.querySelectorAll<HTMLButtonElement>(".coupon-rail")
            .item(index);
    if (row && !row.matches(":disabled")) row.focus();
    else listCard.current?.focus();
  }, [selected, items]);
  // A Try again that succeeds removes itself with its notice: focus the list
  // card, unless staff moved on while it loaded (#654).
  const retried = useRef(false);
  useLayoutEffect(() => {
    if (loading || !retried.current) return;
    retried.current = false;
    const focus = document.activeElement;
    if (!loadError && (!focus || focus === document.body))
      listCard.current?.focus();
  }, [loading, loadError]);
  // The last page removes the pressed button: keep focus in the list. A layout
  // effect, so a page shown just before never clears the next press (#992).
  const historyList = useRef<HTMLUListElement>(null);
  const olderPressed = useRef(false);
  useLayoutEffect(() => {
    if (busy || !olderPressed.current) return;
    olderPressed.current = false;
    if (historyPage !== 20) historyList.current?.focus();
  }, [busy, historyPage, history.length]);
  const [issues, setIssues] = useState<FieldIssue[]>([]);
  const validation = useFormValidation(
    issues,
    (name) => {
      setIssues((old) => old.filter((issue) => issue.path !== name));
    },
    undefined,
    !busy,
  );
  const blocker = useBlocker(dirty || busy);
  const prompt = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (blocker.state === "blocked") prompt.current?.focus();
  }, [blocker.state]);
  useEffect(() => {
    let active = true;
    void get("/admin/catalog/coupons", couponsSchema)
      .then((result) => {
        if (active) {
          setItems(result.coupons);
          setNext(result.next);
          setLoadError(null);
        }
      })
      .catch((cause: unknown) => {
        if (active) setLoadError(cause);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [loadVersion]);
  useEffect(() => {
    if (!dirty && !busy) return;
    const prevent = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener("beforeunload", prevent);
    return () => {
      window.removeEventListener("beforeunload", prevent);
    };
  }, [dirty, busy]);
  const update = (patch: Partial<Definition>) => {
    if (selected) {
      setSelected({
        ...selected,
        definition: { ...selected.definition, ...patch },
      });
      setDirty(true);
      setNotice("");
    }
  };
  async function checkCurrent() {
    if (!selected?.id || busy) return;
    setBusy(true);
    setError(null);
    try {
      const result = await get(
        `/admin/catalog/coupons/${selected.id}/history`,
        historySchema,
      );
      const current = result.coupons.reduce<Coupon | null>(
        (best, item) => (!best || item.version > best.version ? item : best),
        null,
      );
      setNewer(current);
      setNotice(
        current && current.version > selected.version ? "newer" : "latest",
      );
    } catch (cause) {
      setError(cause);
    } finally {
      setBusy(false);
    }
  }
  async function save() {
    if (
      !selected ||
      busy ||
      (newer && newer.id === selected.id && newer.version > selected.version)
    )
      return;
    const invalid = couponIssues(selected.definition, t, true);
    setIssues(invalid);
    if (invalid.length) return;
    setBusy(true);
    setSaving(true);
    setError(null);
    try {
      const result = await post(
        selected.id
          ? `/admin/catalog/coupons/${selected.id}/save`
          : "/admin/catalog/coupons",
        { version: selected.version, definition: selected.definition },
        couponSchema,
      );
      setSelected(result);
      setDirty(false);
      setHistory([]);
      setItems((current) => [
        result,
        ...current.filter((c) => c.id !== result.id),
      ]);
      setNotice("saved");
    } catch (cause) {
      setError(cause);
      if (cause instanceof APIError) setIssues(cause.issues);
    } finally {
      setBusy(false);
      setSaving(false);
    }
  }
  async function loadHistory(before?: number) {
    if (!selected?.id) return;
    setBusy(true);
    setError(null);
    try {
      const result = await get(
        `/admin/catalog/coupons/${selected.id}/history${before ? `?before=${String(before)}` : ""}`,
        historySchema,
      );
      // Older pages add to the list, as the catalog's History does.
      setHistory((current) =>
        before ? [...current, ...result.coupons] : result.coupons,
      );
      setHistoryPage(result.coupons.length);
    } catch (cause) {
      // historyPage is unchanged, so the effect keeps focus on the button.
      setError(cause);
    } finally {
      setBusy(false);
    }
  }
  async function more() {
    setBusy(true);
    setError(null);
    try {
      const result = await get(
        `/admin/catalog/coupons?after=${encodeURIComponent(next)}`,
        couponsSchema,
      );
      setItems((current) => [
        ...current,
        ...result.coupons.filter(
          (c) => !current.some((existing) => existing.id === c.id),
        ),
      ]);
      setNext(result.next);
    } catch (cause) {
      setError(cause);
    } finally {
      setBusy(false);
    }
  }
  const c = selected?.definition;
  const status = (enabled: boolean) =>
    enabled
      ? t("coupons.enabled", { defaultValue: "Enabled" })
      : t("coupons.disabled", { defaultValue: "Disabled" });
  const stale = !!(
    newer &&
    selected &&
    newer.id === selected.id &&
    newer.version > selected.version
  );
  // The category toggles answer validation issues on "categories".
  const categoriesLabel = t("coupons.couponCategory", {
    defaultValue: "Coupon category",
  });
  const register = validation.register;
  const registerCategories = useCallback(
    (button: HTMLButtonElement | null) =>
      button
        ? register({
            name: "categories",
            id: "coupon-categories",
            label: categoriesLabel,
          })
        : undefined,
    [register, categoriesLabel],
  );
  // The kind and enabled controls are button groups, so their wrappers take
  // the "kind" and "enabled" issues (focus moves to the first button).
  const enabledLabel = t("coupons.enableCoupon", {
    defaultValue: "Enable coupon",
  });
  const kindLabel = t("coupons.discountKind", {
    defaultValue: "Discount kind",
  });
  const registerEnabled = useCallback(
    (wrapper: HTMLDivElement | null) =>
      wrapper
        ? register({
            name: "enabled",
            id: "coupon-enabled-field",
            label: enabledLabel,
          })
        : undefined,
    [register, enabledLabel],
  );
  const registerKind = useCallback(
    (wrapper: HTMLDivElement | null) =>
      wrapper
        ? register({ name: "kind", id: "coupon-kind-field", label: kindLabel })
        : undefined,
    [register, kindLabel],
  );
  const toggleCategory = (key: string, on: boolean) => {
    if (c)
      update({
        categories: on
          ? [...c.categories, key]
          : c.categories.filter((v) => v !== key),
      });
  };
  return (
    <FieldValidation value={validation}>
      <div className="staff-page coupon-page">
        <section className="ui-card" aria-labelledby="coupon-policies">
          <CardHead
            id="coupon-policies"
            title={t("coupons.couponPolicies", {
              defaultValue: "Coupon policies",
            })}
            note={t("coupons.oneCodePerOrderChecksAreProvisional", {
              defaultValue:
                "One code per order. Checks are provisional until a payable order reserves its use. Discounts never create a wallet balance.",
            })}
          />
        </section>
        <ErrorNotice error={error} hideIssues />
        <Issues issues={issues} />
        {blocker.state === "blocked" && (
          <div
            role="alert"
            ref={prompt}
            tabIndex={-1}
            className="ui-note coupon-leave"
            data-tone="warning"
          >
            <p>
              {t("coupons.leaveThisPageAndDiscardUnsavedCoupon", {
                defaultValue:
                  "Leave this page and discard unsaved coupon changes?",
              })}
            </p>
            <div className="staff-row-buttons">
              <button
                type="button"
                className="btn"
                data-variant="danger"
                data-size="sm"
                disabled={busy}
                onClick={() => {
                  blocker.proceed();
                }}
              >
                {t("coupons.discardAndLeave", {
                  defaultValue: "Discard and leave",
                })}
              </button>
              <button
                type="button"
                className="btn"
                data-variant="secondary"
                data-size="sm"
                onClick={() => {
                  blocker.reset();
                }}
              >
                {t("coupons.keepEditing", { defaultValue: "Keep editing" })}
              </button>
            </div>
          </div>
        )}
        <div className="coupon-layout">
          <section
            className="ui-card"
            aria-labelledby="coupon-list"
            ref={listCard}
            tabIndex={-1}
          >
            <CardHead
              id="coupon-list"
              title={t("coupons.manageCoupons", {
                defaultValue: "Manage coupons",
              })}
            >
              {/* R-088: no "New coupon" on a phone. */}
              <span data-edit-entry>
                <button
                  type="button"
                  className="btn"
                  data-variant="primary"
                  data-size="sm"
                  disabled={locked || busy || dirty}
                  onClick={() => {
                    setSelected(emptyCoupon());
                    setIssues([]);
                    setDirty(true);
                    setHistory([]);
                    setError(null);
                    setNotice("");
                  }}
                >
                  <Icon name="plus" size="sm" />
                  {t("coupons.newCoupon", { defaultValue: "New coupon" })}
                </button>
              </span>
              <button
                type="button"
                className="btn"
                data-variant="secondary"
                data-size="sm"
                disabled={loading || busy}
                onClick={() => {
                  setError(null);
                  setLoading(true);
                  setLoadVersion((v) => v + 1);
                }}
              >
                {t("coupons.refreshCouponList", {
                  defaultValue: "Refresh coupon list",
                })}
              </button>
            </CardHead>
            {/* Painted only when nothing is listed yet: a refresh is
                announced, so the list never moves (main round 12, L3). */}
            {loading && !loadError && (
              <p
                role="status"
                className={
                  items.length ? "ui-visually-hidden" : "staff-panel-line"
                }
              >
                {t("coupons.loadingCoupons", {
                  defaultValue: "Loading coupons…",
                })}
              </p>
            )}
            {!!loadError && (
              <RegionError
                error={loadError}
                message={t("coupons.couponListDidntLoad", {
                  defaultValue: "The latest coupon list didn’t load.",
                })}
                retry={() => {
                  retried.current = true;
                  setLoading(true);
                  setLoadVersion((v) => v + 1);
                }}
                // Like Refresh: a reload must not overwrite what an action
                // in flight is merging into the list.
                busy={loading || busy}
              />
            )}
            {!loading && !error && !loadError && items.length === 0 && (
              <p className="staff-panel-line">
                {t("coupons.noCouponsHaveBeenConfigured", {
                  defaultValue: "No coupons have been configured.",
                })}
              </p>
            )}
            {items.length > 0 && (
              <fieldset
                className="coupon-rails"
                disabled={busy || dirty}
                aria-labelledby="coupon-list"
              >
                <ul>
                  {items.map((item) => (
                    <li key={item.id}>
                      {/* R-088: below 768 "Edit" becomes a read-only "View". */}
                      <span data-edit-entry>
                        <button
                          type="button"
                          className="coupon-rail"
                          aria-current={
                            selected?.id === item.id ? "true" : undefined
                          }
                          aria-label={t("coupons.editCode", {
                            defaultValue: "Edit {{code}}",
                            code: item.definition.code,
                          })}
                          onClick={() => {
                            setSelected(item);
                            setIssues([]);
                            setHistory([]);
                            setError(null);
                            setNotice("");
                          }}
                        >
                          <span className="staff-cell">
                            <span className="staff-mono">
                              {item.definition.code}
                            </span>
                            <span className="staff-small staff-subtle">
                              {t("coupons.nameRevision", {
                                defaultValue:
                                  "{{name}} · revision\u00a0{{revision}}",
                                name: `\u2068${item.definition.name}\u2069`,
                                revision: formatNumber(item.version),
                              })}
                            </span>
                          </span>
                          <Pill
                            tone={item.definition.enabled ? "done" : "closed"}
                          >
                            {status(item.definition.enabled)}
                          </Pill>
                        </button>
                      </span>
                      <Disclosure
                        className="coupon-view"
                        data-phone-only
                        summary={
                          <>
                            <span className="staff-cell">
                              <span className="staff-mono">
                                {item.definition.code}
                              </span>{" "}
                              <span className="staff-small staff-subtle">
                                {t("coupons.nameRevision", {
                                  defaultValue:
                                    "{{name}} · revision\u00a0{{revision}}",
                                  name: `\u2068${item.definition.name}\u2069`,
                                  revision: formatNumber(item.version),
                                })}
                              </span>
                            </span>{" "}
                            <Pill
                              tone={item.definition.enabled ? "done" : "closed"}
                            >
                              {status(item.definition.enabled)}
                            </Pill>
                          </>
                        }
                      >
                        <CouponFacts coupon={item} />
                      </Disclosure>
                    </li>
                  ))}
                </ul>
              </fieldset>
            )}
            {next && (
              <div>
                <button
                  type="button"
                  className="btn"
                  data-variant="secondary"
                  data-size="sm"
                  disabled={busy || dirty}
                  onClick={() => void more()}
                >
                  {t("coupons.moreCoupons", { defaultValue: "More coupons" })}
                </button>
              </div>
            )}
          </section>
          {/* Always mounted, outside the keyed editor, so every check and save
              result is announced (the visible notes remount with the editor). */}
          <p role="status" className="visually-hidden">
            {notice === "latest"
              ? t("coupons.yourDraftIsBasedOnTheLatest", {
                  defaultValue:
                    "Your draft is based on the latest saved revision.",
                })
              : notice === "newer"
                ? t("coupons.newerRevisionAvailable", {
                    defaultValue:
                      "A newer coupon revision is available. Your local draft is preserved until you explicitly load it.",
                  })
                : notice === "saved"
                  ? t("coupons.couponSaved", { defaultValue: "Coupon saved." })
                  : notice === "loaded"
                    ? t("coupons.currentSavedCouponLoaded", {
                        defaultValue: "Current saved coupon loaded.",
                      })
                    : ""}
          </p>
          {/* Wide screens keep a second column: with coupons listed, say
              what goes there. */}
          {!selected && items.length > 0 && (
            <div className="coupon-pick">
              <StaffEmpty
                icon="tag"
                level={2}
                title={t("coupons.chooseACoupon", {
                  defaultValue: "Choose a coupon to view or edit it.",
                })}
              />
            </div>
          )}
          {selected && c && (
            <div
              className="staff-section"
              key={`${selected.id}:${String(selected.version)}`}
            >
              <section className="ui-card" aria-labelledby="coupon-definition">
                <CardHead
                  id="coupon-definition"
                  title={t("coupons.couponDefinition", {
                    defaultValue: "Coupon definition",
                  })}
                />
                {stale && (
                  <Note
                    tone="warning"
                    title={t("coupons.newerCouponRevision", {
                      defaultValue: "Newer coupon revision",
                    })}
                    action={
                      <button
                        type="button"
                        className="btn"
                        data-variant="secondary"
                        data-size="sm"
                        disabled={busy}
                        onClick={() => {
                          setSelected(newer);
                          setIssues([]);
                          setNewer(null);
                          setDirty(false);
                          setHistory([]);
                          setNotice("loaded");
                        }}
                      >
                        {t("coupons.discardLocalChangesAndLoadCurrentCoupon", {
                          defaultValue:
                            "Discard local changes and load current coupon",
                        })}
                      </button>
                    }
                  >
                    {t("coupons.newerRevisionAvailable", {
                      defaultValue:
                        "A newer coupon revision is available. Your local draft is preserved until you explicitly load it.",
                    })}{" "}
                    {t("coupons.newerRevisionDetails", {
                      defaultValue:
                        "Saved revision {{revision}}: {{name}} · {{status}}. Loading it discards local coupon changes.",
                      revision: formatNumber(newer.version),
                      name: `\u2068${newer.definition.name}\u2069`,
                      status: status(newer.definition.enabled),
                    })}
                  </Note>
                )}
                <div className="coupon-edit-line">
                  <p className="staff-small staff-subtle">
                    {selected.id
                      ? notice === "latest"
                        ? t("coupons.editLineLatest", {
                            defaultValue:
                              "Edit {{code}} · {{status}} · revision {{revision}} · Your draft is based on the latest saved revision.",
                            code: `\u2068${c.code}\u2069`,
                            status: status(c.enabled),
                            revision: formatNumber(selected.version),
                          })
                        : t("coupons.editLine", {
                            defaultValue:
                              "Edit {{code}} · {{status}} · revision {{revision}}",
                            code: `\u2068${c.code}\u2069`,
                            status: status(c.enabled),
                            revision: formatNumber(selected.version),
                          })
                      : t("coupons.createCoupon", {
                          defaultValue: "Create coupon",
                        })}
                  </p>
                  {selected.id && (
                    <button
                      type="button"
                      className="btn"
                      data-variant="quiet"
                      data-size="sm"
                      disabled={busy}
                      onClick={() => {
                        void checkCurrent();
                      }}
                    >
                      {t("coupons.checkCurrentCouponRevision", {
                        defaultValue: "Check current coupon revision",
                      })}
                    </button>
                  )}
                </div>
                <fieldset
                  className="coupon-form"
                  data-editor-region
                  disabled={locked}
                  aria-labelledby="coupon-definition"
                >
                  <fieldset className="busy-fields" disabled={busy}>
                    <div className="coupon-grid">
                      {selected.id ? (
                        // Codes are permanent: shown as a read-only field.
                        <div className="catalog-label">
                          <label htmlFor="coupon-code">
                            {t("coupons.couponCode", {
                              defaultValue: "Coupon code",
                            })}
                          </label>
                          <input
                            id="coupon-code"
                            type="text"
                            className="coupon-code-field"
                            readOnly
                            value={c.code}
                            aria-describedby="coupon-code-help"
                          />
                          <span id="coupon-code-help" className="quiet">
                            {t("coupons.codeCannotBeRenamed", {
                              defaultValue:
                                "Codes cannot be renamed or reused.",
                            })}
                          </span>
                        </div>
                      ) : (
                        <Text
                          label={t("coupons.couponCode", {
                            defaultValue: "Coupon code",
                          })}
                          name="code"
                          value={c.code}
                          change={(code) => {
                            update({ code: code.toUpperCase() });
                          }}
                          help={t(
                            "coupons.340UppercaseLettersDigitsUnderscoresOrHyphens",
                            {
                              defaultValue:
                                "3–40 uppercase letters, digits, underscores or hyphens. Codes cannot be renamed or reused.",
                            },
                          )}
                        />
                      )}
                      <Text
                        label={t("coupons.couponName", {
                          defaultValue: "Coupon name",
                        })}
                        name="name"
                        value={c.name}
                        change={(name) => {
                          update({ name });
                        }}
                      />
                    </div>
                    <div
                      className="coupon-switch"
                      id="coupon-enabled-field"
                      ref={registerEnabled}
                    >
                      <span id="coupon-enabled">
                        {t("coupons.enableCoupon", {
                          defaultValue: "Enable coupon",
                        })}
                      </span>
                      <Switch
                        label={t("coupons.enableCoupon", {
                          defaultValue: "Enable coupon",
                        })}
                        checked={c.enabled}
                        onChange={(enabled) => {
                          update({ enabled });
                        }}
                      />
                    </div>
                    <div
                      className="staff-field-group"
                      id="coupon-kind-field"
                      ref={registerKind}
                    >
                      <span className="coupon-label" id="coupon-kind">
                        {t("coupons.discountKind", {
                          defaultValue: "Discount kind",
                        })}
                      </span>
                      <SegmentedControl
                        label={t("coupons.discountKind", {
                          defaultValue: "Discount kind",
                        })}
                        value={c.kind === "fixed" ? "fixed" : "percentage"}
                        onChange={(kind) => {
                          update({ kind });
                        }}
                        options={[
                          {
                            value: "percentage",
                            label: t("coupons.percentage", {
                              defaultValue: "Percentage",
                            }),
                          },
                          {
                            value: "fixed",
                            label: t("coupons.fixedMinorUnitAmount", {
                              defaultValue: "Fixed minor-unit amount",
                            }),
                          },
                        ]}
                      />
                    </div>
                    <div className="coupon-grid">
                      <Text
                        label={t("coupons.discountValue", {
                          defaultValue: "Discount value",
                        })}
                        name="value"
                        value={c.value}
                        change={(value) => {
                          update({ value });
                        }}
                        help={
                          c.kind !== "fixed"
                            ? t("coupons.percentageWithinStaffLimits", {
                                admin: formatNumber(50),
                                owner: formatNumber(90),
                                defaultValue:
                                  "Above zero. Administrators can set up to {{admin}}%, the owner up to {{owner}}%.",
                              })
                            : t("coupons.fixedWithinStaffLimits", {
                                admin: formatNumber(50),
                                owner: formatNumber(90),
                                defaultValue:
                                  "Positive whole minor units, at most {{admin}}% of the minimum subtotal ({{owner}}% for the owner).",
                              })
                        }
                      />
                      <Select
                        label={t("coupons.couponCurrency", {
                          defaultValue: "Coupon currency",
                        })}
                        name="currency"
                        value={c.currency}
                        change={(currency) => {
                          update({ currency });
                        }}
                        options={[
                          [
                            "",
                            t("coupons.selectCurrency", {
                              defaultValue: "Select currency",
                            }),
                          ],
                          ["USD", "USD"],
                          ["EUR", "EUR"],
                          ["GBP", "GBP"],
                        ]}
                      />
                      <Text
                        label={t("coupons.startsAt", {
                          defaultValue: "Starts at",
                        })}
                        name="starts_at"
                        value={c.starts_at}
                        change={(starts_at) => {
                          update({ starts_at });
                        }}
                        help={
                          // The example is copied as typed: kept left to right by
                          // markup, not invisible marks that would go into the field.
                          <Trans
                            i18n={i18n}
                            t={t}
                            i18nKey="coupons.iSOTimestampWithExplicitTimezoneForExample"
                            defaults="ISO timestamp with explicit timezone, for example <example>{{example}}</example>."
                            values={{ example: "2026-09-10T00:00:00Z" }}
                            components={{
                              example: (
                                <bdi dir="ltr" className="coupon-example" />
                              ),
                            }}
                          />
                        }
                      />
                      <Text
                        label={t("coupons.endsAt", { defaultValue: "Ends at" })}
                        name="ends_at"
                        value={c.ends_at}
                        change={(ends_at) => {
                          update({ ends_at });
                        }}
                        help={t("coupons.theEndInstantIsExclusiveEnterAn", {
                          defaultValue:
                            "The end instant is exclusive. Enter an ISO timestamp with a timezone.",
                        })}
                      />
                    </div>
                    <h3 className="coupon-label coupon-group">
                      {t("coupons.limits", { defaultValue: "Limits" })}
                    </h3>
                    <div className="coupon-grid">
                      <Text
                        label={t("coupons.minimumSubtotalInMinorUnits", {
                          defaultValue: "Minimum subtotal in minor units",
                        })}
                        name="minimum_subtotal"
                        value={c.minimum_subtotal}
                        change={(minimum_subtotal) => {
                          update({ minimum_subtotal });
                        }}
                      />
                      <Text
                        label={t("coupons.maximumDiscountInMinorUnits", {
                          defaultValue: "Maximum discount in minor units",
                        })}
                        name="maximum_discount"
                        value={c.maximum_discount}
                        change={(maximum_discount) => {
                          update({ maximum_discount });
                        }}
                        help={t("coupons.leaveEmptyForNoAdditionalCapAt", {
                          defaultValue:
                            "Leave empty for no additional cap. At least one minor unit remains payable.",
                        })}
                      />
                      <NumberInput
                        label={t("coupons.globalUsageLimit", {
                          defaultValue: "Global usage limit",
                        })}
                        name="global_limit"
                        value={c.global_limit}
                        change={(global_limit) => {
                          update({ global_limit });
                        }}
                      />
                      <NumberInput
                        label={t("coupons.perCustomerUsageLimit", {
                          defaultValue: "Per-customer usage limit",
                        })}
                        name="customer_limit"
                        value={c.customer_limit}
                        change={(customer_limit) => {
                          update({ customer_limit });
                        }}
                      />
                    </div>
                    <p className="staff-small staff-subtle">
                      {t("coupons.zeroMeansUnlimitedHeldAndRedeemedUses", {
                        defaultValue:
                          "Zero means unlimited. Held and redeemed uses count across every revision; editing or refunding a coupon does not reset its usage.",
                      })}
                    </p>
                    <h3 className="coupon-label coupon-group">
                      {t("coupons.eligibility", {
                        defaultValue: "Eligibility",
                      })}
                    </h3>
                    <div className="staff-field-group">
                      <span className="coupon-label">
                        {t("coupons.facts.categories", {
                          defaultValue: "Categories",
                        })}
                      </span>
                      <div
                        className="segmented-control"
                        role="group"
                        aria-label={categoriesLabel}
                      >
                        <button
                          type="button"
                          id="coupon-categories"
                          ref={registerCategories}
                          aria-pressed={c.categories.includes("boosting")}
                          onClick={() => {
                            toggleCategory(
                              "boosting",
                              !c.categories.includes("boosting"),
                            );
                          }}
                        >
                          {t("coupons.boostingCategory", {
                            defaultValue: "Boosting category",
                          })}
                        </button>
                        <button
                          type="button"
                          aria-pressed={c.categories.includes("account_resale")}
                          onClick={() => {
                            toggleCategory(
                              "account_resale",
                              !c.categories.includes("account_resale"),
                            );
                          }}
                        >
                          {t("coupons.accountResaleCategoryPlatformFunded", {
                            defaultValue:
                              "Account resale category (platform funded)",
                          })}
                        </button>
                      </div>
                    </div>
                    <Note tone="info">
                      {t("coupons.resaleDiscountsMustNotReduceAcceptedSeller", {
                        defaultValue:
                          "Resale discounts must not reduce accepted seller proceeds. Resale checkout becomes available with account commerce.",
                      })}
                    </Note>
                    <div className="coupon-grid" data-columns="3">
                      <CSV
                        key={`${selected.id}:${String(selected.version)}:games`}
                        label={t("coupons.eligibleGameSlugs", {
                          defaultValue: "Eligible game slugs",
                        })}
                        name="games"
                        values={c.games}
                        change={(games) => {
                          update({ games });
                        }}
                        help={t(
                          "coupons.commaSeparatedPermanentGameSlugsEmptyMeansAny",
                          {
                            defaultValue:
                              "Comma-separated permanent game slugs. Empty means any game.",
                          },
                        )}
                      />
                      <CSV
                        key={`${selected.id}:${String(selected.version)}:services`}
                        label={t("coupons.eligibleServiceKeys", {
                          defaultValue: "Eligible service keys",
                        })}
                        name="services"
                        values={c.services}
                        change={(services) => {
                          update({ services });
                        }}
                        help={t(
                          "coupons.commaSeparatedKeysChooseGameSlugsWhenRestricting",
                          {
                            defaultValue:
                              "Comma-separated keys; choose game slugs when restricting services.",
                          },
                        )}
                      />
                      <CSV
                        key={`${selected.id}:${String(selected.version)}:packages`}
                        label={t("coupons.eligiblePackageKeys", {
                          defaultValue: "Eligible package keys",
                        })}
                        name="packages"
                        values={c.packages}
                        change={(packages) => {
                          update({ packages });
                        }}
                        help={t(
                          "coupons.commaSeparatedKeysChooseGameSlugsWhenRestricting2",
                          {
                            defaultValue:
                              "Comma-separated keys; choose game slugs when restricting packages. Empty includes custom services.",
                          },
                        )}
                      />
                    </div>
                  </fieldset>
                  <div className="staff-row-buttons">
                    <Button
                      className="btn"
                      disabled={!dirty || stale || (busy && !saving)}
                      onClick={() => void save()}
                      busy={saving}
                      busyLabel={t("coupons.saving", {
                        defaultValue: "Saving…",
                      })}
                    >
                      {t("coupons.saveCoupon", {
                        defaultValue: "Save coupon",
                      })}
                    </Button>
                    <button
                      type="button"
                      className="btn"
                      data-variant="quiet"
                      disabled={busy}
                      onClick={() => {
                        closedID.current = selected.id;
                        setSelected(null);
                        setIssues([]);
                        setDirty(false);
                        setHistory([]);
                        setError(null);
                        setNotice("");
                      }}
                    >
                      {t("coupons.discardChangesClose", {
                        defaultValue: "Discard changes / close",
                      })}
                    </button>
                  </div>
                </fieldset>
                {(notice === "saved" || notice === "loaded") && (
                  <Note>
                    {notice === "saved"
                      ? t("coupons.couponSaved", {
                          defaultValue: "Coupon saved.",
                        })
                      : t("coupons.currentSavedCouponLoaded", {
                          defaultValue: "Current saved coupon loaded.",
                        })}
                  </Note>
                )}
              </section>
              {selected.id && (
                <section className="ui-card" aria-labelledby="coupon-history">
                  <CardHead
                    id="coupon-history"
                    title={t("coupons.couponRevisionHistory", {
                      defaultValue: "Coupon revision history",
                    })}
                    note={t(
                      "coupons.savedPolicySnapshotsExistingAcceptedContractsRetain",
                      {
                        defaultValue:
                          "Saved policy snapshots; existing accepted contracts retain their own snapshots.",
                      },
                    )}
                  />
                  {history.length > 0 ? (
                    <ul
                      className="coupon-history-list"
                      ref={historyList}
                      tabIndex={-1}
                    >
                      {history.map((item) => (
                        <li key={item.version}>
                          <Disclosure
                            summary={
                              <span className="coupon-history-head">
                                <span>
                                  {t("coupons.revision", {
                                    defaultValue: "Revision {{revision}}",
                                    revision: formatNumber(item.version),
                                  })}
                                </span>
                                <span className="staff-small staff-subtle">
                                  {t("coupons.nameStatus", {
                                    defaultValue: "{{name}} · {{status}}",
                                    name: `\u2068${item.definition.name}\u2069`,
                                    status: status(item.definition.enabled),
                                  })}
                                </span>
                              </span>
                            }
                          >
                            <pre className="coupon-history">
                              {JSON.stringify(item.definition, null, 2)}
                            </pre>
                          </Disclosure>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                  {(history.length === 0 || historyPage === 20) && (
                    <div>
                      <button
                        type="button"
                        className="btn"
                        data-variant="secondary"
                        data-size="sm"
                        disabled={dirty}
                        // Busy stays focusable (#637); the click is ignored.
                        aria-disabled={busy || undefined}
                        aria-busy={busy || undefined}
                        onClick={() => {
                          if (busy) return;
                          olderPressed.current = true;
                          void loadHistory(history.at(-1)?.version);
                        }}
                      >
                        {history.length
                          ? t("coupons.olderCouponRevisions", {
                              defaultValue: "Older coupon revisions",
                            })
                          : t("coupons.showRevisions", {
                              defaultValue: "Show revisions",
                            })}
                      </button>
                    </div>
                  )}
                </section>
              )}
            </div>
          )}
        </div>
      </div>
    </FieldValidation>
  );
}
