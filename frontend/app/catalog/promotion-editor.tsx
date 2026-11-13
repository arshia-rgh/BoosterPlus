import ArticlePromotionTarget from "./article-promotion-target";
import ShopPromotionTarget from "./shop-promotion-target";
import { useState } from "react";
import {
  Action,
  Check,
  ErrorNotice,
  NumberInput,
  Select,
  Text,
} from "./controls";
import { price, type Configuration } from "./model";
import type { Promotion } from "./discovery-model";
import { useResource } from "../orders/resource";
import { publicListingsSchema } from "../resale/model";
import { Disclosure } from "../ui/primitives/disclosure";

const LIMIT_ERROR = "Enter a whole number from 1 to 10,000, or leave it empty.";

/** Optional purchase limit. Empty means no limit; an invalid entry is kept
 *  as 0 so the server rejects it on this field instead of dropping it. */
function PurchaseLimit({
  name,
  value,
  change,
}: {
  name: string;
  value: number | undefined;
  change: (value: number | undefined) => void;
}) {
  const [draft, setDraft] = useState({
    value,
    text: value == null ? "" : String(value),
  });
  if (!Object.is(value, draft.value))
    setDraft({ value, text: value == null ? "" : String(value) });
  const trimmed = draft.text.trim();
  const invalid =
    trimmed !== "" &&
    !(
      /^\d+$/.test(trimmed) &&
      Number(trimmed) >= 1 &&
      Number(trimmed) <= 10000
    );
  return (
    <Text
      name={name}
      label="Purchase limit (optional)"
      inputMode="numeric"
      value={draft.text}
      help="Paid purchases of this item count from the offer's start time. The offer disappears from the game page when the limit is reached. Leave empty for no limit."
      error={invalid ? LIMIT_ERROR : undefined}
      change={(text) => {
        const next = text.trim();
        const parsed =
          next === ""
            ? undefined
            : /^\d+$/.test(next) && Number(next) >= 1 && Number(next) <= 10000
              ? Number(next)
              : 0;
        setDraft({ value: parsed, text });
        change(parsed);
      }}
    />
  );
}

function AccountTarget({
  slug,
  value,
  change,
}: {
  slug: string;
  value: Promotion;
  change: (patch: Partial<Promotion>) => void;
}) {
  const [after, setAfter] = useState("");
  const resource = useResource(
    `/accounts?slug=${encodeURIComponent(slug)}&after=${encodeURIComponent(after)}`,
    publicListingsSchema,
  );
  const items =
    resource.data?.items.filter(
      (item) => item.slug === slug && item.state === "published",
    ) ?? [];
  const selected = items.some(
    (item) =>
      item.id === value.listing_id && item.release_id === value.release_id,
  );
  return (
    <>
      <p>
        Choose a current published listing. Its exact release and price are
        checked again at publication and purchase.
      </p>
      <ErrorNotice error={resource.error} />
      {!resource.data && !resource.error && (
        <p role="status">Loading published accounts…</p>
      )}
      <Select
        label="Published account"
        value={selected ? value.listing_id : ""}
        options={[
          [
            "",
            value.listing_id
              ? "Saved selection — choose again to replace"
              : "Choose an account",
          ],
          ...items.map(
            (item) =>
              [
                item.id,
                `${item.product.title} · ${price(item.product)}`,
              ] as const,
          ),
        ]}
        change={(id) => {
          const item = items.find((candidate) => candidate.id === id);
          if (item)
            change({ listing_id: item.id, release_id: item.release_id });
        }}
      />
      {value.listing_id && (
        <p className="quiet">
          Saved listing: <span className="record-id">{value.listing_id}</span>.
          Saved revision: <span className="record-id">{value.release_id}</span>.
        </p>
      )}
      {resource.data != null && items.length === 0 && (
        <p>No published accounts on this page.</p>
      )}
      <div className="catalog-actions">
        {after && (
          <Action
            onClick={() => {
              setAfter("");
            }}
          >
            First accounts
          </Action>
        )}
        {resource.data?.next && (
          <Action
            onClick={() => {
              setAfter(resource.data?.next ?? "");
            }}
          >
            More accounts
          </Action>
        )}
        {resource.error != null && (
          <Action onClick={resource.reload}>Retry accounts</Action>
        )}
      </div>
    </>
  );
}

export default function PromotionEditor({
  config,
  slug,
  value,
  change,
}: {
  config: Configuration;
  slug: string;
  value: Promotion[];
  change: (value: Promotion[]) => void;
}) {
  const patch = (key: string, fields: Partial<Promotion>) => {
    change(value.map((p) => (p.key === key ? { ...p, ...fields } : p)));
  };
  return (
    <section className="featured-promotion-editor" aria-label="Featured offers">
      <h2 className="catalog-section-title">Featured offers</h2>
      <p>
        Pin reviewed packages, accounts, shop products or editorial updates.
        Articles have no purchase price. Prices come from the selected offering;
        this editor cannot invent a sale price. Dates use UTC and the end is
        exclusive. Offers disappear when they expire, run out or no longer match
        their reviewed revision.
      </p>
      {value.length === 0 && <p>No featured offers configured.</p>}
      {value.map((p, i) => (
        <fieldset key={p.key} className="catalog-item">
          <legend>
            Offer {i + 1}
            {p.title ? ` · ${p.title}` : ""}
          </legend>
          <Text
            label="Offer title"
            name={`discovery.promotions.${String(i)}.title`}
            value={p.title}
            change={(title) => {
              patch(p.key, { title });
            }}
          />
          <Text
            label="Offer description"
            multiline
            name={`discovery.promotions.${String(i)}.description`}
            value={p.description}
            change={(description) => {
              patch(p.key, { description });
            }}
          />
          <Select
            label="Offer type"
            name={`discovery.promotions.${String(i)}.target`}
            value={p.target}
            options={[
              ["package", "Boost package"],
              ["account", "Account listing"],
              ["shop", "Shop product"],
              ["news", "News article"],
            ]}
            change={(target) => {
              patch(p.key, {
                target:
                  target === "news"
                    ? "news"
                    : target === "shop"
                      ? "shop"
                      : target === "account"
                        ? "account"
                        : "package",
                product_id: "",
                article_id: "",
                article_slug: "",
                package: "",
                variant: "",
                listing_id: "",
                release_id: "",
                coupon_code: "",
                coupon_version: 0,
                show_quantity: false,
                count_limit: undefined,
              });
            }}
          />
          {p.target === "package" ? (
            <>
              <Select
                label="Package"
                name={`discovery.promotions.${String(i)}.package`}
                value={p.package}
                options={[
                  ["", "Choose a package"],
                  ...config.packages.map(
                    (pack) => [pack.key, pack.name] as const,
                  ),
                ]}
                change={(pack) => {
                  patch(p.key, {
                    package: pack,
                    variant: "",
                    show_quantity: false,
                  });
                }}
              />
              <Select
                label="Package variant"
                name={`discovery.promotions.${String(i)}.variant`}
                value={p.variant}
                options={[
                  ["", "Choose a variant"],
                  ...(
                    config.packages.find((pack) => pack.key === p.package)
                      ?.variants ?? []
                  ).map((v) => [v.key, v.name] as const),
                ]}
                change={(variant) => {
                  patch(p.key, { variant, show_quantity: false });
                }}
              />
              <Disclosure summary="Optional reviewed coupon">
                <p>
                  Enter the exact code and current version from Coupon
                  management. The coupon must cover the complete offer interval
                  and this package. Leave empty for the standard price.
                </p>
                <Text
                  label="Coupon code"
                  name={`discovery.promotions.${String(i)}.coupon_code`}
                  value={p.coupon_code}
                  change={(coupon_code) => {
                    patch(p.key, {
                      coupon_code,
                      coupon_version: coupon_code ? p.coupon_version : 0,
                    });
                  }}
                />
                {p.coupon_code && (
                  <NumberInput
                    label="Reviewed coupon version"
                    name={`discovery.promotions.${String(i)}.coupon_version`}
                    value={p.coupon_version}
                    change={(coupon_version) => {
                      patch(p.key, { coupon_version });
                    }}
                  />
                )}
              </Disclosure>
            </>
          ) : p.target === "news" ? (
            <ArticlePromotionTarget
              slug={slug}
              value={p}
              change={(fields) => {
                patch(p.key, fields);
              }}
            />
          ) : p.target === "shop" ? (
            <ShopPromotionTarget
              slug={slug}
              value={p}
              change={(fields) => {
                patch(p.key, fields);
              }}
            />
          ) : (
            <AccountTarget
              slug={slug}
              value={p}
              change={(fields) => {
                patch(p.key, fields);
              }}
            />
          )}
          <div className="catalog-grid">
            <Text
              label="Starts at (UTC)"
              name={`discovery.promotions.${String(i)}.starts_at`}
              value={p.starts_at}
              help="Example: 2026-10-01T12:00:00Z"
              change={(starts_at) => {
                patch(p.key, { starts_at });
              }}
            />
            <Text
              label="Ends at (UTC)"
              name={`discovery.promotions.${String(i)}.ends_at`}
              value={p.ends_at ?? ""}
              help={
                p.coupon_code
                  ? "Set an end time within the reviewed coupon’s validity."
                  : p.target === "package" || p.target === "shop"
                    ? "Set an end time, a purchase limit, or both. The offer disappears when either limit is reached."
                    : "An end time is required. Use Z or a timezone offset."
              }
              change={(ends_at) => {
                patch(p.key, { ends_at: ends_at || undefined });
              }}
            />
            {(p.target === "package" || p.target === "shop") && (
              <PurchaseLimit
                name={`discovery.promotions.${String(i)}.count_limit`}
                value={p.count_limit}
                change={(count_limit) => {
                  patch(p.key, { count_limit });
                }}
              />
            )}
            <NumberInput
              label="Priority (0–100, highest first)"
              name={`discovery.promotions.${String(i)}.priority`}
              value={p.priority}
              change={(priority) => {
                patch(p.key, { priority });
              }}
            />
          </div>
          {p.target !== "news" && (
            <Check
              label={
                p.target === "account"
                  ? "Show stock left from real inventory"
                  : "Also show stock left from real inventory"
              }
              hint={
                p.target === "package" || p.target === "shop"
                  ? "Customers see one “N remaining” count — the lower of stock and purchase limit."
                  : undefined
              }
              name={`discovery.promotions.${String(i)}.show_quantity`}
              value={p.show_quantity}
              change={(show_quantity) => {
                patch(p.key, { show_quantity });
              }}
            />
          )}
          <Check
            label="Include this offer when the catalog is published"
            name={`discovery.promotions.${String(i)}.enabled`}
            value={p.enabled}
            change={(enabled) => {
              patch(p.key, { enabled });
            }}
          />
          <Action
            onClick={() => {
              change(value.filter((item) => item.key !== p.key));
            }}
          >
            Remove offer {i + 1}
          </Action>
        </fieldset>
      ))}
      <Action
        disabled={value.length >= 12}
        onClick={() => {
          change([
            ...value,
            {
              key: `offer_${crypto.randomUUID().replaceAll("-", "")}`,
              title: "",
              description: "",
              enabled: false,
              target: "package",
              package: "",
              variant: "",
              listing_id: "",
              release_id: "",
              coupon_code: "",
              coupon_version: 0,
              starts_at: new Date().toISOString(),
              priority: 0,
              show_quantity: false,
            },
          ]);
        }}
      >
        Add featured offer
      </Action>
    </section>
  );
}
