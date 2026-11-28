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
  const d = coupon.definition;
  const list = (values: readonly string[]) =>
    values.length ? values.join(", ") : "All";
  const facts: [string, string][] = [
    ["Name", d.name || "None"],
    [
      "Status",
      `${d.enabled ? "Enabled" : "Disabled"} · revision ${String(coupon.version)}`,
    ],
    [
      "Discount",
      d.kind === "percentage"
        ? `${d.value}%`
        : `${d.value} minor units ${d.currency}`.trim(),
    ],
    ["Minimum subtotal (minor units)", d.minimum_subtotal || "0"],
    ["Maximum discount (minor units)", d.maximum_discount || "None"],
    ["Global usage limit", String(d.global_limit)],
    ["Per-customer usage limit", String(d.customer_limit)],
    ["Games", list(d.games)],
    ["Services", list(d.services)],
    ["Packages", list(d.packages)],
    ["Categories", list(d.categories)],
  ];
  return (
    <dl className="coupon-facts">
      {facts.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
      <div>
        <dt>Runs</dt>
        <dd>
          <LocalTime value={d.starts_at} /> to <LocalTime value={d.ends_at} />
        </dd>
      </div>
    </dl>
  );
}

export default function Coupons() {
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
    [notice, setNotice] = useState(""),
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
        current && current.version > selected.version
          ? "A newer coupon revision is available. Your local draft is preserved until you explicitly load it."
          : "Your draft is based on the latest saved revision.",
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
    const invalid = couponIssues(selected.definition);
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
      setNotice("Coupon saved.");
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
        <h2>Coupon policies</h2>
        <p>
          One code per order. Checks are provisional until a payable order
          reserves its use. Discounts never create a wallet balance.
        </p>
        <ErrorNotice error={error} hideIssues />
        <Issues issues={issues} />
        {notice && <p role="status">{notice}</p>}
        <Action
          variant="secondary"
          disabled={loading || busy}
          onClick={() => {
            setError(null);
            setLoading(true);
            setLoadVersion((v) => v + 1);
          }}
        >
          Refresh coupon list
        </Action>
        {/* Round 12 (L3): announced, not painted, so the editor below never
            moves up when the list answers (CLS 0.01–0.02). */}
        {loading && (
          <p role="status" className="ui-visually-hidden">
            Loading coupons…
          </p>
        )}
        {selected?.id && (
          <Action
            disabled={busy}
            onClick={() => {
              void checkCurrent();
            }}
          >
            Check current coupon revision
          </Action>
        )}
        {newer &&
          selected &&
          newer.id === selected.id &&
          newer.version > selected.version && (
            <section
              className="catalog-section"
              aria-label="Newer coupon revision"
            >
              <p>
                Saved revision {newer.version}: {newer.definition.name} ·{" "}
                {newer.definition.enabled ? "Enabled" : "Disabled"}. Loading it
                discards local coupon changes.
              </p>
              <Action
                disabled={busy}
                onClick={() => {
                  setSelected(newer);
                  setIssues([]);
                  setNewer(null);
                  setDirty(false);
                  setHistory([]);
                  setNotice("Current saved coupon loaded.");
                }}
              >
                Discard local changes and load current coupon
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
            <p>Leave this page and discard unsaved coupon changes?</p>
            <Action
              disabled={busy}
              onClick={() => {
                blocker.proceed();
              }}
            >
              Discard and leave
            </Action>
            <Action
              onClick={() => {
                blocker.reset();
              }}
            >
              Keep editing
            </Action>
          </div>
        )}
        <fieldset disabled={busy || dirty}>
          <legend>Manage coupons</legend>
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
              New coupon
            </Action>
          </span>
          {!loading && !error && items.length === 0 && (
            <p>No coupons have been configured.</p>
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
                    Edit {item.definition.code}
                  </Action>{" "}
                  · {item.definition.enabled ? "Enabled" : "Disabled"} ·
                  revision {item.version}
                </span>
                <Disclosure
                  className="coupon-view"
                  data-phone-only
                  summary={`View ${item.definition.code}`}
                >
                  <CouponFacts coupon={item} />
                </Disclosure>
              </li>
            ))}
          </ul>
          {next && (
            <Action variant="secondary" onClick={() => void more()}>
              More coupons
            </Action>
          )}
        </fieldset>
        {selected && c && (
          <section key={`${selected.id}:${String(selected.version)}`}>
            <h3>{selected.id ? `Edit ${c.code}` : "Create coupon"}</h3>
            <fieldset data-editor-region disabled={busy || locked}>
              <legend>Coupon definition</legend>
              {selected.id ? (
                <p>Permanent code: {c.code}</p>
              ) : (
                <Text
                  label="Coupon code"
                  name="code"
                  value={c.code}
                  change={(code) => {
                    update({ code: code.toUpperCase() });
                  }}
                  help="3–40 uppercase letters, digits, underscores or hyphens. Codes cannot be renamed or reused."
                />
              )}
              <Text
                label="Coupon name"
                name="name"
                value={c.name}
                change={(name) => {
                  update({ name });
                }}
              />
              <Check
                label="Enable coupon"
                name="enabled"
                value={c.enabled}
                change={(enabled) => {
                  update({ enabled });
                }}
              />
              <Select
                label="Discount kind"
                name="kind"
                value={c.kind}
                change={(kind) => {
                  update({ kind });
                }}
                options={[
                  ["percentage", "Percentage"],
                  ["fixed", "Fixed minor-unit amount"],
                ]}
              />
              <Text
                label="Discount value"
                name="value"
                value={c.value}
                change={(value) => {
                  update({ value });
                }}
                help={
                  c.kind === "percentage"
                    ? "Above zero, at most 100 percent."
                    : "Positive whole minor units."
                }
              />
              <Select
                label="Coupon currency"
                name="currency"
                value={c.currency}
                change={(currency) => {
                  update({ currency });
                }}
                options={[
                  ["", "Select currency"],
                  ["USD", "USD"],
                  ["EUR", "EUR"],
                  ["GBP", "GBP"],
                ]}
              />
              <Text
                label="Starts at"
                name="starts_at"
                value={c.starts_at}
                change={(starts_at) => {
                  update({ starts_at });
                }}
                help="ISO timestamp with explicit timezone, for example 2026-09-10T00:00:00Z."
              />
              <Text
                label="Ends at"
                name="ends_at"
                value={c.ends_at}
                change={(ends_at) => {
                  update({ ends_at });
                }}
                help="The end instant is exclusive. Enter an ISO timestamp with a timezone."
              />
              <Text
                label="Minimum subtotal in minor units"
                name="minimum_subtotal"
                value={c.minimum_subtotal}
                change={(minimum_subtotal) => {
                  update({ minimum_subtotal });
                }}
              />
              <Text
                label="Maximum discount in minor units"
                name="maximum_discount"
                value={c.maximum_discount}
                change={(maximum_discount) => {
                  update({ maximum_discount });
                }}
                help="Leave empty for no additional cap. At least one minor unit remains payable."
              />
              <NumberInput
                label="Global usage limit"
                name="global_limit"
                value={c.global_limit}
                change={(global_limit) => {
                  update({ global_limit });
                }}
              />
              <NumberInput
                label="Per-customer usage limit"
                name="customer_limit"
                value={c.customer_limit}
                change={(customer_limit) => {
                  update({ customer_limit });
                }}
              />
              <p>
                Zero means unlimited. Held and redeemed uses count across every
                revision; editing or refunding a coupon does not reset its
                usage.
              </p>
              <CSV
                key={`${selected.id}:${String(selected.version)}:games`}
                label="Eligible game slugs"
                name="games"
                values={c.games}
                change={(games) => {
                  update({ games });
                }}
                help="Comma-separated permanent game slugs. Empty means any game."
              />
              <CSV
                key={`${selected.id}:${String(selected.version)}:services`}
                label="Eligible service keys"
                name="services"
                values={c.services}
                change={(services) => {
                  update({ services });
                }}
                help="Comma-separated keys; choose game slugs when restricting services."
              />
              <CSV
                key={`${selected.id}:${String(selected.version)}:packages`}
                label="Eligible package keys"
                name="packages"
                values={c.packages}
                change={(packages) => {
                  update({ packages });
                }}
                help="Comma-separated keys; choose game slugs when restricting packages. Empty includes custom services."
              />
              <Check
                name="categories"
                label="Boosting category"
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
                label="Account resale category (platform funded)"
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
                Resale discounts must not reduce accepted seller proceeds.
                Resale checkout becomes available with account commerce.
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
                Save coupon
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
                Discard changes / close
              </Action>
              {selected.id && (
                <Action disabled={dirty} onClick={() => void loadHistory()}>
                  Coupon revision history
                </Action>
              )}
            </fieldset>
            {history.length > 0 && (
              <section>
                <h3>Coupon revision history</h3>
                <p>
                  Saved policy snapshots; existing accepted contracts retain
                  their own snapshots.
                </p>
                {history.map((item) => (
                  <Disclosure
                    key={item.version}
                    summary={<>Revision {item.version}</>}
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
                    Older coupon revisions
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
