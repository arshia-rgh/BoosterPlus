import { Disclosure } from "../ui/primitives/disclosure";
import { useEffect, useId, useRef, useState } from "react";
import { Button, StatusBadge } from "../ui/primitives";
import { useRecordDraft } from "../ui/record-drafts";
import "./routing-review.css";

const facts = [
  ["game", "Game"],
  ["edition", "Edition"],
  ["benefit", "What the customer receives"],
  ["units", "Guaranteed amount"],
  ["region", "Region"],
  ["delivery", "Delivery method"],
  ["conditions", "Purchase conditions"],
  ["quantity", "Quantity rules"],
] as const;
export type RoutingFact = (typeof facts)[number][0];
export type RoutingInput = {
  id: string;
  label: string;
  kind: "text" | "number" | "select";
  required: boolean;
  secret: boolean;
};
export type RoutingProductReview = {
  id: string;
  revision: number;
  title: string;
  fields: readonly RoutingInput[];
  comparison: Readonly<
    Record<
      RoutingFact,
      {
        product: string;
        offer: string;
        state: "matches" | "different" | "unknown" | "review";
        explanation?: string;
      }
    >
  >;
  pricing: {
    mode: "markup" | "fixed";
    markupBPS: number;
    overrideMinor: string;
    /** Highest imported cost for ONE unit among available reviewed offers.
     * May include a purchase-disabled source; this is not a live quote.
     * The adapter normalizes exponent notation without losing precision. */
    highestReviewedUnitCostUSD: string | null;
    /** Exact common minimum quantity; imported totals below refer to this. */
    catalogQuantity?: string;
    /** Published unit reference, not an arbitrary-quantity order total. */
    publishedMinor: string | null;
  };
};
export type RoutingLinkReview = {
  snapshotKey: string;
  productID: string;
  productRevision: number;
  offerID: string;
  offerRevision: number;
  confirmedFacts: readonly RoutingFact[];
  inputs: readonly { fieldID: string; providerFieldID: string }[];
  pricing: {
    mode: "markup" | "fixed";
    markupBPS: number;
    overrideMinor: string;
  };
};
export type RoutingReviewProps = {
  /** Presentation boundary only. The integrating staff route/API owns authorization. */
  viewer: { identityKey: string; portal: string; role: string } | null;
  /** Change on any refreshed comparison, mapping or price evidence. */
  snapshotKey: string;
  offer: {
    id: string;
    revision: number;
    source: "nexus" | "fazercards";
    title: string;
    fields: readonly RoutingInput[];
  };
  products: readonly RoutingProductReview[];
  onCancel: () => void;
  onSave: (review: RoutingLinkReview) => Promise<"saved" | "stale" | "failed">;
  saveLabel?: string;
  saveDescription?: string;
};

/** Private review UI. No purchase, publication or recipient values. */
export function RoutingReview(props: RoutingReviewProps) {
  if (
    !props.viewer?.identityKey ||
    props.viewer.portal !== "admin" ||
    !["owner", "administrator"].includes(props.viewer.role)
  )
    return null;
  const key = JSON.stringify([
    props.viewer.identityKey,
    props.viewer.role,
    props.snapshotKey,
    props.offer.id,
    props.offer.revision,
    props.products.map(({ id, revision }) => [id, revision]),
  ]);
  return <PrivateReview key={key} {...props} />;
}

function usd(minor: bigint | string) {
  const amount = BigInt(minor);
  return `USD ${(amount / 100n).toString()}.${(amount % 100n).toString().padStart(2, "0")}`;
}
function decimal(value: string) {
  const parts = value.split(".");
  const [whole = "", fraction = ""] = parts;
  if (
    parts.length > 2 ||
    !/^\d{1,12}$/.test(whole) ||
    (whole.length > 1 && whole.startsWith("0")) ||
    (parts.length === 2 && !/^\d{1,18}$/.test(fraction))
  )
    return null;
  const result = {
    value: BigInt(whole + fraction),
    scale: 10n ** BigInt(fraction.length),
  };
  return result.value <= 999999999999n * result.scale ? result : null;
}
function minor(value: string) {
  return /^[1-9]\d{0,11}$/.test(value) ? BigInt(value) : null;
}
function percentage(value: string) {
  const parts = value.split(".");
  const [whole = "", fraction = ""] = parts;
  if (
    parts.length > 2 ||
    !/^\d{1,4}$/.test(whole) ||
    (parts.length === 2 && !/^\d{1,2}$/.test(fraction))
  )
    return null;
  const bps = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  return bps <= 100000 ? bps : null;
}
function pricePreview(
  product: RoutingProductReview | undefined,
  mode: "markup" | "fixed",
  markup: string,
  fixed: string,
) {
  const cost = decimal(product?.pricing.highestReviewedUnitCostUSD ?? "");
  const quantity = decimal(product?.pricing.catalogQuantity ?? "1");
  if (!cost || cost.value <= 0n || !quantity || quantity.value <= 0n)
    return {
      error: "Refresh reviewed source costs before saving this review.",
    };
  const costTotal = cost.value * quantity.value;
  const totalScale = cost.scale * quantity.scale;
  // Positive source costs round up to a cent; shop totals have no USD 1 floor.
  const floor = (costTotal * 100n + totalScale - 1n) / totalScale;
  if (mode === "fixed") {
    const savedBPS = product?.pricing.markupBPS;
    if (
      savedBPS === undefined ||
      !Number.isInteger(savedBPS) ||
      savedBPS < 0 ||
      savedBPS > 100000
    )
      return {
        error:
          "The saved markup is invalid. Reload corrected pricing before saving.",
      };
    const amount = decimal(fixed);
    if (!amount || amount.scale > 100n || amount.value <= 0n)
      return { error: "Enter a USD price with at most two decimal places." };
    const cents = (amount.value * 100n) / amount.scale;
    if (minor(cents.toString()) === null)
      return { error: "The unit price cannot exceed USD 9999999999.99." };
    const numerator = cents * quantity.value;
    const total = (numerator * 2n + quantity.scale) / (quantity.scale * 2n);
    if (total > 999999999999n)
      return { error: "The reference total cannot exceed USD 9999999999.99." };
    if (total < floor)
      return {
        error: `The total for quantity ${product?.pricing.catalogQuantity ?? "1"} must be at least ${usd(floor)}.`,
      };
    return { amount: total, unitMinor: cents, bps: savedBPS };
  }
  const bps = percentage(markup);
  if (bps === null)
    return {
      error: "Enter a markup from 0 to 1,000%, with up to two decimal places.",
    };
  const numerator = costTotal * 100n * BigInt(10000 + bps);
  const denominator = totalScale * 10000n;
  const rounded = (numerator * 2n + denominator) / (denominator * 2n);
  if (rounded > 999999999999n)
    return { error: "The unit price cannot exceed USD 9999999999.99." };
  if (rounded < floor)
    return {
      error: `This markup gives a total below ${usd(floor)} for quantity ${product?.pricing.catalogQuantity ?? "1"}. Increase the markup or set a valid fixed unit price.`,
    };
  return { amount: rounded, bps };
}
function compatible(from: RoutingInput, to: RoutingInput) {
  return (
    (from.kind === to.kind || (from.kind === "text" && to.kind === "number")) &&
    (!to.required || from.required) &&
    (!to.secret || from.secret)
  );
}

function comparisonFact(
  comparison: RoutingProductReview["comparison"],
  key: RoutingFact,
) {
  switch (key) {
    case "game":
      return comparison.game;
    case "edition":
      return comparison.edition;
    case "benefit":
      return comparison.benefit;
    case "units":
      return comparison.units;
    case "region":
      return comparison.region;
    case "delivery":
      return comparison.delivery;
    case "conditions":
      return comparison.conditions;
    case "quantity":
      return comparison.quantity;
  }
}

function PrivateReview({
  snapshotKey,
  offer,
  products,
  onCancel,
  onSave,
  saveLabel = "Save private review",
  saveDescription = "Saves a private review only. No publication, purchase or activation.",
}: RoutingReviewProps) {
  const id = useId();
  const heading = useRef<HTMLLegendElement>(null);
  const errorBox = useRef<HTMLDivElement>(null);
  const alive = useRef(true),
    lock = useRef(false);
  const [step, setStep] = useState(0),
    [productID, setProductID] = useState("");
  const [confirmed, setConfirmed] = useState<ReadonlySet<RoutingFact>>(
    new Set(),
  );
  const [mapping, setMapping] = useState<ReadonlyMap<string, string>>(
    new Map(),
  );
  const [mode, setMode] = useState<"markup" | "fixed">("markup");
  const [markup, setMarkup] = useState("15"),
    [fixed, setFixed] = useState("");
  const [acknowledged, setAcknowledged] = useState(false);
  const [busy, setBusy] = useState(false),
    [saved, setSaved] = useState(false);
  const [error, setError] = useState("");
  const product = products.find((item) => item.id === productID);
  const preview = pricePreview(product, mode, markup, fixed);
  const titles = [
    "Choose a product",
    "Compare and map",
    "Review price and save",
  ];
  useRecordDraft(!!productID && !saved, busy);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  useEffect(() => {
    heading.current?.focus();
  }, [step]);
  useEffect(() => {
    if (error) errorBox.current?.focus();
  }, [error]);

  function selectProduct(value: string) {
    const selected = products.find((item) => item.id === value);
    setProductID(value);
    setConfirmed(new Set());
    setMapping(new Map());
    setAcknowledged(false);
    setError("");
    setMode(selected?.pricing.mode ?? "markup");
    setMarkup(String((selected?.pricing.markupBPS ?? 1500) / 100));
    const amount = minor(selected?.pricing.overrideMinor ?? "");
    setFixed(amount === null ? "" : usd(amount).slice(4));
  }
  function mappingIssue() {
    if (!product) return "Choose the PLAYORA product to review.";
    if (product.fields.length !== offer.fields.length)
      return "The customer and supplier forms have different fields. Update the reviewed forms before linking.";
    if (
      new Set(product.fields.map((f) => f.id)).size !== product.fields.length ||
      new Set(offer.fields.map((f) => f.id)).size !== offer.fields.length
    )
      return "The form contains duplicate field IDs. Reload corrected field definitions.";
    const used = new Set<string>();
    for (const field of offer.fields) {
      const source = product.fields.find(
        (item) => item.id === mapping.get(field.id),
      );
      if (!source || !compatible(source, field))
        return `Choose a compatible customer field for ${field.label}.`;
      if (used.has(source.id)) return "Use each customer field only once.";
      used.add(source.id);
    }
    return "";
  }
  function comparisonIssue() {
    if (!product) return "Choose the PLAYORA product to review.";
    for (const [key, label] of facts) {
      if (
        !["matches", "review"].includes(
          comparisonFact(product.comparison, key).state,
        )
      )
        return `${label} needs review. Resolve the difference before linking.`;
      if (!confirmed.has(key))
        return `Confirm ${label.toLowerCase()} after checking both offers.`;
    }
    return mappingIssue();
  }
  function next() {
    const issue =
      step === 0
        ? product
          ? ""
          : "Choose the PLAYORA product to review."
        : comparisonIssue();
    if (issue) {
      setError(issue);
      return;
    }
    setError("");
    setStep((old) => Math.min(2, old + 1));
  }
  async function save() {
    if (lock.current || saved) return;
    const issue =
      comparisonIssue() ||
      preview.error ||
      (!acknowledged ? "Confirm this private review before saving." : "");
    if (issue || !product || preview.amount === undefined) {
      setError(issue || "Refresh the price preview before saving.");
      return;
    }
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      const result = await onSave({
        snapshotKey,
        productID: product.id,
        productRevision: product.revision,
        offerID: offer.id,
        offerRevision: offer.revision,
        confirmedFacts: facts.map(([key]) => key),
        inputs: offer.fields.map((field) => ({
          fieldID: mapping.get(field.id) ?? "",
          providerFieldID: field.id,
        })),
        pricing: {
          mode,
          markupBPS: preview.bps,
          overrideMinor:
            mode === "fixed" ? (preview.unitMinor?.toString() ?? "") : "",
        },
      });
      if (!alive.current) return;
      if (result === "saved") setSaved(true);
      else
        setError(
          result === "stale"
            ? "This catalog changed. Close the review and reload the latest offer before trying again."
            : "The review could not be saved. Your selections are still here.",
        );
    } catch {
      if (alive.current)
        setError(
          "The save could not be confirmed. Check the saved review before trying again.",
        );
    } finally {
      lock.current = false;
      if (alive.current) setBusy(false);
    }
  }

  return (
    <section className="routing-review" aria-labelledby={`${id}-heading`}>
      <header>
        <p className="routing-review-eyebrow">Private supplier review</p>
        <h2 id={`${id}-heading`}>{offer.title}</h2>
        <p>
          {offer.source === "fazercards" ? "FazerCards" : "Nexus"} ·{" "}
          {product?.title ?? "Choose a PLAYORA product"}
        </p>
      </header>
      {offer.source === "fazercards" && (
        <aside
          className="routing-review-notice"
          aria-label="FazerCards purchase status"
        >
          <strong>Purchasing is managed separately</strong>
          <p>
            Saving a link does not enable purchases or change a published
            product. Manage purchasing in Supplier catalog. FazerCards digital
            codes are not enabled for purchase.
          </p>
        </aside>
      )}
      <ol className="routing-review-steps" aria-label="Review steps">
        {titles.map((title, index) => (
          <li key={title} aria-current={step === index ? "step" : undefined}>
            <span aria-hidden="true">{index + 1}</span>
            {title}
          </li>
        ))}
      </ol>
      {error && (
        <div
          className="routing-review-error"
          role="alert"
          tabIndex={-1}
          ref={errorBox}
        >
          {error}
        </div>
      )}
      {saved ? (
        <div role="status" className="routing-review-notice">
          <h3>Private review saved</h3>
          <p>Publication and purchasing controls are unchanged.</p>
          <Button onClick={onCancel}>Return to product</Button>
        </div>
      ) : (
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            if (step === 2) void save();
            else next();
          }}
        >
          <fieldset disabled={busy}>
            <legend
              ref={heading}
              tabIndex={-1}
              className="routing-review-heading"
            >
              {titles.at(step)}
            </legend>
            {step === 0 && (
              <div className="routing-review-choice">
                <label htmlFor={`${id}-product`}>PLAYORA product</label>
                <select
                  id={`${id}-product`}
                  value={productID}
                  onChange={(event) => {
                    selectProduct(event.target.value);
                  }}
                >
                  <option value="">Choose a product</option>
                  {products.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.title}
                    </option>
                  ))}
                </select>
                <p>
                  {products.length
                    ? "Match the exact item and region. Similar names do not confirm equivalence."
                    : "No products are available to link. Create a private product draft first."}
                </p>
              </div>
            )}
            {step === 1 && product && (
              <>
                <div className="routing-review-comparisons">
                  {facts.map(([key, label]) => {
                    const row = comparisonFact(product.comparison, key);
                    return (
                      <section
                        key={key}
                        className="routing-review-comparison"
                        aria-label={label}
                      >
                        <div className="routing-review-row-heading">
                          <h3>{label}</h3>
                          <StatusBadge
                            tone={
                              row.state === "matches" ? "positive" : "warning"
                            }
                          >
                            {row.state === "matches"
                              ? "Matches"
                              : row.state === "review"
                                ? "Check manually"
                                : row.state === "different"
                                  ? "Different"
                                  : "Not confirmed"}
                          </StatusBadge>
                        </div>
                        <dl>
                          <div>
                            <dt>PLAYORA product</dt>
                            <dd>{row.product || "Not specified"}</dd>
                          </div>
                          <div>
                            <dt>Supplier offer</dt>
                            <dd>{row.offer || "Not specified"}</dd>
                          </div>
                        </dl>
                        {row.explanation && <p>{row.explanation}</p>}
                        <label className="routing-review-check">
                          <input
                            type="checkbox"
                            checked={confirmed.has(key)}
                            disabled={
                              !["matches", "review"].includes(row.state)
                            }
                            onChange={(event) => {
                              const next = new Set(confirmed);
                              if (event.target.checked) next.add(key);
                              else next.delete(key);
                              setConfirmed(next);
                              setAcknowledged(false);
                              setError("");
                            }}
                          />
                          Confirm {label.toLowerCase()}
                        </label>
                      </section>
                    );
                  })}
                </div>
                <section
                  className="routing-review-mapping"
                  aria-labelledby={`${id}-mapping`}
                >
                  <h3 id={`${id}-mapping`}>Customer delivery fields</h3>
                  <p>
                    Map every supplier field once. Values stay unchanged;
                    constants and transformations are not supported.
                  </p>
                  {offer.fields.length === 0 && product.fields.length === 0 && (
                    <p>No customer delivery fields are required.</p>
                  )}
                  {offer.fields.map((field, index) => (
                    <div className="routing-review-field" key={field.id}>
                      <label htmlFor={`${id}-field-${String(index)}`}>
                        {field.label}
                        <span>
                          {field.required ? "Required" : "Optional"}
                          {field.secret ? " · Protected" : ""}
                        </span>
                      </label>
                      <select
                        id={`${id}-field-${String(index)}`}
                        value={mapping.get(field.id) ?? ""}
                        onChange={(event) => {
                          setMapping(
                            new Map(mapping).set(field.id, event.target.value),
                          );
                          setAcknowledged(false);
                          setError("");
                        }}
                      >
                        <option value="">Choose customer field</option>
                        {product.fields
                          .filter((candidate) => compatible(candidate, field))
                          .map((candidate) => (
                            <option key={candidate.id} value={candidate.id}>
                              {candidate.label}
                            </option>
                          ))}
                      </select>
                      <small>Supplier field: {field.id}</small>
                    </div>
                  ))}
                  {mappingIssue() && (
                    <p className="routing-review-hint">{mappingIssue()}</p>
                  )}
                </section>
              </>
            )}
            {step === 2 && product && (
              <>
                <section
                  className="routing-review-pricing"
                  aria-labelledby={`${id}-pricing`}
                >
                  <h3 id={`${id}-pricing`}>Product price rule</h3>
                  <label htmlFor={`${id}-mode`}>Price rule</label>
                  <select
                    id={`${id}-mode`}
                    value={mode}
                    onChange={(event) => {
                      setMode(
                        event.target.value === "fixed" ? "fixed" : "markup",
                      );
                      setAcknowledged(false);
                      setError("");
                    }}
                  >
                    <option value="markup">
                      Highest eligible cost + markup
                    </option>
                    <option value="fixed">Fixed customer unit price</option>
                  </select>
                  {mode === "markup" ? (
                    <>
                      <label htmlFor={`${id}-markup`}>Markup (%)</label>
                      <input
                        id={`${id}-markup`}
                        inputMode="decimal"
                        value={markup}
                        maxLength={7}
                        aria-invalid={!!preview.error}
                        aria-describedby={
                          preview.error ? `${id}-price-error` : undefined
                        }
                        onChange={(event) => {
                          setMarkup(event.target.value);
                          setAcknowledged(false);
                          setError("");
                        }}
                      />
                    </>
                  ) : (
                    <>
                      <label htmlFor={`${id}-fixed`}>Unit price (USD)</label>
                      <input
                        id={`${id}-fixed`}
                        inputMode="decimal"
                        value={fixed}
                        maxLength={13}
                        aria-invalid={!!preview.error}
                        aria-describedby={
                          preview.error ? `${id}-price-error` : undefined
                        }
                        onChange={(event) => {
                          setFixed(event.target.value);
                          setAcknowledged(false);
                          setError("");
                        }}
                      />
                    </>
                  )}
                  <dl className="routing-review-price-facts">
                    <div>
                      <dt>Highest reviewed unit cost</dt>
                      <dd>
                        {product.pricing.highestReviewedUnitCostUSD
                          ? `USD ${product.pricing.highestReviewedUnitCostUSD}`
                          : "Needs refresh"}
                      </dd>
                    </div>
                    <div>
                      <dt>Previously published reference</dt>
                      <dd>
                        {product.pricing.publishedMinor &&
                        minor(product.pricing.publishedMinor) !== null
                          ? usd(product.pricing.publishedMinor)
                          : "Not loaded for this review"}
                      </dd>
                    </div>
                    <div>
                      <dt>
                        Imported total · quantity{" "}
                        {product.pricing.catalogQuantity ?? "1"}
                      </dt>
                      <dd aria-live="polite">
                        {preview.amount === undefined
                          ? "Needs review"
                          : usd(preview.amount)}
                      </dd>
                    </div>
                  </dl>
                  {preview.error && (
                    <p id={`${id}-price-error`} className="routing-review-hint">
                      {preview.error}
                    </p>
                  )}
                  <p>
                    This total uses the stated minimum quantity and imported
                    costs, not a live quote. They may include a source with
                    purchasing paused. Customer totals use current eligible
                    sources and quantity, checked again by the server.
                  </p>
                </section>
                <Disclosure
                  className="routing-review-routing"
                  summary="How purchasing works"
                >
                  <p>
                    After verified payment, eligible sources are checked again
                    and the lowest current cost is selected once. A selected
                    source is never replaced automatically. Uncertain purchases
                    are checked on that same source.
                  </p>
                  <p>
                    Fixed prices and accepted customer totals stay protected. An
                    unavoidable FazerCards price change after its final check is
                    PLAYORA’s cost; the customer is never charged extra.
                  </p>
                </Disclosure>
                <label className="routing-review-check">
                  <input
                    type="checkbox"
                    checked={acknowledged}
                    onChange={(event) => {
                      setAcknowledged(event.target.checked);
                      setError("");
                    }}
                  />
                  I reviewed this offer, its field mappings and the product
                  price rule.
                </label>
                <p className="routing-review-hint">{saveDescription}</p>
              </>
            )}
          </fieldset>
          <footer className="routing-review-actions">
            <Button variant="text" disabled={busy} onClick={onCancel}>
              Cancel review
            </Button>
            {step > 0 && (
              <Button
                variant="secondary"
                disabled={busy}
                onClick={() => {
                  setError("");
                  setStep((old) => old - 1);
                }}
              >
                Back
              </Button>
            )}
            <Button type="submit" busy={busy} busyLabel="Saving review…">
              {step === 2 ? saveLabel : "Continue"}
            </Button>
          </footer>
        </form>
      )}
    </section>
  );
}
