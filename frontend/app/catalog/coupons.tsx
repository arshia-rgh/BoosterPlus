import { useI18n } from "../i18n/provider";
import { Trans } from "react-i18next";
import { useEditorLock } from "../admin/editor-lock";
import {
  FieldValidation,
  useFormValidation,
  type FieldIssue,
} from "../ui/form-validation";
import { couponIssues } from "./coupon-validation";
import "../ui/secondary.css";
import { useEffect, useRef, useState } from "react";
import { useBlocker } from "../portal-router";
import { z } from "../validation";
import { APIError, get, post } from "../identity/api";
import {
  Action,
  Check,
  ErrorNotice,
  Issues,
  NumberInput,
  Select,
  Text,
} from "./controls";
import { Disclosure } from "../ui/primitives/disclosure";
import { LocalTime } from "../ui/local-time";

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
  const { t, i18n, formatNumber } = useI18n("catalogAdmin");
  const d = coupon.definition;
  const list = (values: readonly string[]) =>
    values.length
      ? values.join(", ")
      : t("coupons.facts.all", { defaultValue: "All" });
  const none = t("coupons.facts.none", { defaultValue: "None" });
  const facts: [string, string, string][] = [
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
        : t("coupons.facts.fixedAmount", {
            defaultValue: "{{value}} minor units {{currency}}",
            value: d.value,
            currency: d.currency,
          }).trim(),
    ],
    [
      "minimum",
      t("coupons.facts.minimumSubtotal", {
        defaultValue: "Minimum subtotal (minor units)",
      }),
      d.minimum_subtotal || "0",
    ],
    [
      "maximum",
      t("coupons.facts.maximumDiscount", {
        defaultValue: "Maximum discount (minor units)",
      }),
      d.maximum_discount || none,
    ],
    [
      "global",
      t("coupons.globalUsageLimit", { defaultValue: "Global usage limit" }),
      formatNumber(d.global_limit),
    ],
    [
      "customer",
      t("coupons.perCustomerUsageLimit", {
        defaultValue: "Per-customer usage limit",
      }),
      formatNumber(d.customer_limit),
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
  const { t, formatNumber } = useI18n("catalogAdmin");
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
    [error, setError] = useState<unknown>(null),
    [notice, setNotice] = useState<
      "" | "newer" | "latest" | "saved" | "loaded"
    >(""),
    [history, setHistory] = useState<Coupon[]>([]);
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
        }
      })
      .catch((cause: unknown) => {
        if (active) setError(cause);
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
      setHistory(result.coupons);
    } catch (cause) {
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
  return (
    <FieldValidation value={validation}>
      <section className="secondary-workspace coupon-workspace">
        <h2>
          {t("coupons.couponPolicies", { defaultValue: "Coupon policies" })}
        </h2>
        <p>
          {t("coupons.oneCodePerOrderChecksAreProvisional", {
            defaultValue:
              "One code per order. Checks are provisional until a payable order reserves its use. Discounts never create a wallet balance.",
          })}
        </p>
        <ErrorNotice error={error} hideIssues />
        <Issues issues={issues} />
        {notice && (
          <p role="status">
            {notice === "newer"
              ? t("coupons.newerRevisionAvailable", {
                  defaultValue:
                    "A newer coupon revision is available. Your local draft is preserved until you explicitly load it.",
                })
              : notice === "latest"
                ? t("coupons.yourDraftIsBasedOnTheLatest", {
                    defaultValue:
                      "Your draft is based on the latest saved revision.",
                  })
                : notice === "saved"
                  ? t("coupons.couponSaved", { defaultValue: "Coupon saved." })
                  : t("coupons.currentSavedCouponLoaded", {
                      defaultValue: "Current saved coupon loaded.",
                    })}
          </p>
        )}
        <Action
          variant="secondary"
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
        </Action>
        {/* Round 12 (L3): announced, not painted, so the editor below never
            moves up when the list answers (CLS 0.01–0.02). */}
        {loading && (
          <p role="status" className="ui-visually-hidden">
            {t("coupons.loadingCoupons", { defaultValue: "Loading coupons…" })}
          </p>
        )}
        {selected?.id && (
          <Action
            disabled={busy}
            onClick={() => {
              void checkCurrent();
            }}
          >
            {t("coupons.checkCurrentCouponRevision", {
              defaultValue: "Check current coupon revision",
            })}
          </Action>
        )}
        {newer &&
          selected &&
          newer.id === selected.id &&
          newer.version > selected.version && (
            <section
              className="catalog-section"
              aria-label={t("coupons.newerCouponRevision", {
                defaultValue: "Newer coupon revision",
              })}
            >
              <p>
                {t("coupons.newerRevisionDetails", {
                  defaultValue:
                    "Saved revision {{revision}}: {{name}} · {{status}}. Loading it discards local coupon changes.",
                  revision: newer.version,
                  name: newer.definition.name,
                  status: newer.definition.enabled
                    ? t("coupons.enabled", { defaultValue: "Enabled" })
                    : t("coupons.disabled", { defaultValue: "Disabled" }),
                })}
              </p>
              <Action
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
                  defaultValue: "Discard local changes and load current coupon",
                })}
              </Action>
            </section>
          )}
        {blocker.state === "blocked" && (
          <div
            role="alert"
            ref={prompt}
            tabIndex={-1}
            className="catalog-section"
          >
            <p>
              {t("coupons.leaveThisPageAndDiscardUnsavedCoupon", {
                defaultValue:
                  "Leave this page and discard unsaved coupon changes?",
              })}
            </p>
            <Action
              disabled={busy}
              onClick={() => {
                blocker.proceed();
              }}
            >
              {t("coupons.discardAndLeave", {
                defaultValue: "Discard and leave",
              })}
            </Action>
            <Action
              onClick={() => {
                blocker.reset();
              }}
            >
              {t("coupons.keepEditing", { defaultValue: "Keep editing" })}
            </Action>
          </div>
        )}
        <fieldset disabled={busy || dirty}>
          <legend>
            {t("coupons.manageCoupons", { defaultValue: "Manage coupons" })}
          </legend>
          {/* The page has no header action: "New coupon" is its primary. */}
          {/* R-088: no "New coupon" on a phone. */}
          <span data-edit-entry>
            <Action
              disabled={locked}
              onClick={() => {
                setSelected(emptyCoupon());
                setIssues([]);
                setDirty(true);
                setHistory([]);
                setError(null);
                setNotice("");
              }}
            >
              {t("coupons.newCoupon", { defaultValue: "New coupon" })}
            </Action>
          </span>
          {!loading && !error && items.length === 0 && (
            <p>
              {t("coupons.noCouponsHaveBeenConfigured", {
                defaultValue: "No coupons have been configured.",
              })}
            </p>
          )}
          <ul>
            {items.map((item) => (
              <li key={item.id}>
                {/* R-088: below 768 "Edit" becomes a read-only "View". */}
                <span data-edit-entry>
                  <Action
                    variant="secondary"
                    onClick={() => {
                      setSelected(item);
                      setIssues([]);
                      setHistory([]);
                      setError(null);
                      setNotice("");
                    }}
                  >
                    {t("coupons.editCode", {
                      defaultValue: "Edit {{code}}",
                      code: item.definition.code,
                    })}
                  </Action>{" "}
                  {t("coupons.statusRevision", {
                    defaultValue: "· {{status}} · revision {{revision}}",
                    status: item.definition.enabled
                      ? t("coupons.enabled", { defaultValue: "Enabled" })
                      : t("coupons.disabled", { defaultValue: "Disabled" }),
                    revision: item.version,
                  })}
                </span>
                <Disclosure
                  className="coupon-view"
                  data-phone-only
                  summary={t("coupons.viewCode", {
                    defaultValue: "View {{code}}",
                    code: item.definition.code,
                  })}
                >
                  <CouponFacts coupon={item} />
                </Disclosure>
              </li>
            ))}
          </ul>
          {next && (
            <Action variant="secondary" onClick={() => void more()}>
              {t("coupons.moreCoupons", { defaultValue: "More coupons" })}
            </Action>
          )}
        </fieldset>
        {selected && c && (
          <section key={`${selected.id}:${String(selected.version)}`}>
            <h3>
              {selected.id
                ? t("coupons.editCode", {
                    defaultValue: "Edit {{code}}",
                    code: c.code,
                  })
                : t("coupons.createCoupon", { defaultValue: "Create coupon" })}
            </h3>
            <fieldset data-editor-region disabled={busy || locked}>
              <legend>
                {t("coupons.couponDefinition", {
                  defaultValue: "Coupon definition",
                })}
              </legend>
              {selected.id ? (
                <p>
                  {t("coupons.permanentCode", {
                    defaultValue: "Permanent code: {{code}}",
                    code: c.code,
                  })}
                </p>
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
                label={t("coupons.couponName", { defaultValue: "Coupon name" })}
                name="name"
                value={c.name}
                change={(name) => {
                  update({ name });
                }}
              />
              <Check
                label={t("coupons.enableCoupon", {
                  defaultValue: "Enable coupon",
                })}
                name="enabled"
                value={c.enabled}
                change={(enabled) => {
                  update({ enabled });
                }}
              />
              <Select
                label={t("coupons.discountKind", {
                  defaultValue: "Discount kind",
                })}
                name="kind"
                value={c.kind}
                change={(kind) => {
                  update({ kind });
                }}
                options={[
                  [
                    "percentage",
                    t("coupons.percentage", { defaultValue: "Percentage" }),
                  ],
                  [
                    "fixed",
                    t("coupons.fixedMinorUnitAmount", {
                      defaultValue: "Fixed minor-unit amount",
                    }),
                  ],
                ]}
              />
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
                  c.kind === "percentage"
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
                label={t("coupons.startsAt", { defaultValue: "Starts at" })}
                name="starts_at"
                value={c.starts_at}
                change={(starts_at) => {
                  update({ starts_at });
                }}
                help={t("coupons.iSOTimestampWithExplicitTimezoneForExample", {
                  defaultValue:
                    "ISO timestamp with explicit timezone, for example 2026-09-10T00:00:00Z.",
                })}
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
              <p>
                {t("coupons.zeroMeansUnlimitedHeldAndRedeemedUses", {
                  defaultValue:
                    "Zero means unlimited. Held and redeemed uses count across every revision; editing or refunding a coupon does not reset its usage.",
                })}
              </p>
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
              <Check
                name="categories"
                label={t("coupons.boostingCategory", {
                  defaultValue: "Boosting category",
                })}
                value={c.categories.includes("boosting")}
                change={(enabled) => {
                  update({
                    categories: enabled
                      ? [...c.categories, "boosting"]
                      : c.categories.filter((v) => v !== "boosting"),
                  });
                }}
              />
              <Check
                label={t("coupons.accountResaleCategoryPlatformFunded", {
                  defaultValue: "Account resale category (platform funded)",
                })}
                value={c.categories.includes("account_resale")}
                change={(enabled) => {
                  update({
                    categories: enabled
                      ? [...c.categories, "account_resale"]
                      : c.categories.filter((v) => v !== "account_resale"),
                  });
                }}
              />
              <p>
                {t("coupons.resaleDiscountsMustNotReduceAcceptedSeller", {
                  defaultValue:
                    "Resale discounts must not reduce accepted seller proceeds. Resale checkout becomes available with account commerce.",
                })}
              </p>
              <Action
                disabled={
                  !dirty ||
                  !!(
                    newer &&
                    newer.id === selected.id &&
                    newer.version > selected.version
                  )
                }
                onClick={() => void save()}
              >
                {t("coupons.saveCoupon", { defaultValue: "Save coupon" })}
              </Action>
              <Action
                onClick={() => {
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
              </Action>
              {selected.id && (
                <Action disabled={dirty} onClick={() => void loadHistory()}>
                  {t("coupons.couponRevisionHistory", {
                    defaultValue: "Coupon revision history",
                  })}
                </Action>
              )}
            </fieldset>
            {history.length > 0 && (
              <section>
                <h3>
                  {t("coupons.couponRevisionHistory", {
                    defaultValue: "Coupon revision history",
                  })}
                </h3>
                <p>
                  {t(
                    "coupons.savedPolicySnapshotsExistingAcceptedContractsRetain",
                    {
                      defaultValue:
                        "Saved policy snapshots; existing accepted contracts retain their own snapshots.",
                    },
                  )}
                </p>
                {history.map((item) => (
                  <Disclosure
                    key={item.version}
                    summary={t("coupons.revision", {
                      defaultValue: "Revision {{revision}}",
                      revision: item.version,
                    })}
                  >
                    <pre className="coupon-history">
                      {JSON.stringify(item.definition, null, 2)}
                    </pre>
                  </Disclosure>
                ))}
                {history.length === 20 && (
                  <Action
                    onClick={() => void loadHistory(history.at(-1)?.version)}
                  >
                    {t("coupons.olderCouponRevisions", {
                      defaultValue: "Older coupon revisions",
                    })}
                  </Action>
                )}
              </section>
            )}
          </section>
        )}
      </section>
    </FieldValidation>
  );
}
