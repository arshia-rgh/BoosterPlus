import { useI18n } from "../i18n/provider";
import { useCallback, useContext, useId, useState } from "react";
import { FieldValidation, fieldError } from "../ui/form-validation";
import { listingSkinCollection, namedSkins } from "./account-summary";
import { Action, Text } from "../catalog/controls";
import CosmeticsInput from "../catalog/cosmetics-input";
import {
  cosmeticsSchema,
  emptyField,
  emptyConfiguration,
  optionsFor,
} from "../catalog/model";
import type { Submission } from "../submissions/model";
import type { Product } from "./model";
import { lowerSkinTotal } from "./validation";

/** A seller's whole-number answer, ignored when absent or outside 0–10,000. */
function claimedCount(value: unknown): number | undefined {
  return typeof value === "string" &&
    /^(0|[1-9]\d{0,4})$/.test(value) &&
    Number(value) <= 10000
    ? Number(value)
    : undefined;
}

/** Explicitly mapped, ordinary seller claims. Staff choose whether to copy and publish. */
export function sellerSummary(submission: Submission): Partial<Product> {
  const config = submission.offer.configuration;
  const form = config.intake,
    map = form?.summary;
  if (!form || !map) return {};
  const result: Partial<Product> = {};
  const hero = claimedCount(submission.answers[map.hero_count]);
  if (hero !== undefined) result.hero_count = hero;
  // Older pinned releases map no total, so staff keep what they entered.
  const total = map.skin_count
    ? claimedCount(submission.answers[map.skin_count])
    : undefined;
  if (total !== undefined) result.skin_count = total;
  const point = submission.answers[map.selling_point];
  if (typeof point === "string") result.selling_point = point;
  const skins = cosmeticsSchema.safeParse(
    submission.answers[map.skin_collection],
  ).data;
  const field = form.fields.find(
    (f) => f.key === map.skin_collection && f.type === "cosmetics",
  );
  if (field && skins) {
    result.skin_collection = {
      groups: skins.groups.map((g) => ({
        ...g,
        names: [...g.names],
        category:
          optionsFor(field, config).find((o) => o.key === g.category)?.label ??
          g.category,
      })),
    };
  } else if (map.has_skins && submission.answers[map.has_skins] === false)
    result.skin_collection = { groups: [] };
  return result;
}

/** Keeps what staff typed while the product holds a number, or NaN to report. */
function CountField({
  name,
  label,
  help,
  value,
  error,
  change,
}: {
  name: string;
  label: string;
  help: string;
  value: number | undefined;
  error?: string | undefined;
  change: (value: number | undefined) => void;
}) {
  const { t } = useI18n("resale");
  const [draft, setDraft] = useState({
    value,
    text: value === undefined ? "" : String(value),
  });
  if (!Object.is(draft.value, value))
    setDraft({ value, text: value === undefined ? "" : String(value) });
  return (
    <Text
      name={name}
      label={label}
      inputMode="numeric"
      value={draft.text}
      error={
        value !== undefined &&
        (!Number.isInteger(value) || value < 0 || value > 10000)
          ? t("summaryFields.enterAWholeNumberFrom0To", {
              defaultValue: "Enter a whole number from 0 to 10,000.",
            })
          : error
      }
      change={(text) => {
        const next =
          text === ""
            ? undefined
            : /^(0|[1-9]\d*)$/.test(text)
              ? Number(text)
              : Number.NaN;
        setDraft({ value: next, text });
        change(next);
      }}
      help={help}
    />
  );
}

export default function SummaryFields({
  product,
  submission,
  change,
  staff = false,
}: {
  product: Product;
  submission: Submission | undefined;
  change: (value: Product) => void;
  /** PLAYORA-created listings have no seller claims to check. */
  staff?: boolean;
}) {
  const { t, locale } = useI18n("resale");
  const claimed = submission ? sellerSummary(submission) : {};
  const config = submission?.offer.configuration ?? emptyConfiguration("");
  const validation = useContext(FieldValidation),
    register = validation?.register;
  const skinsID = useId();
  const skinsRef = useCallback(
    (node: HTMLDivElement | null) => {
      if (node && register)
        return register({
          name: "product.skin_collection",
          id: skinsID,
          label: t("summaryFields.publicSkinCollection", {
            defaultValue: "Public skin collection",
          }),
        });
    },
    [register, skinsID, t],
  );
  const skinsError = fieldError(
    validation,
    "product.skin_collection",
    t,
    locale,
  );
  // A saved “lower than the named skins” error goes stale when the groups
  // change. The live check below re-evaluates it from the current values.
  const correctTotal = () => {
    validation?.correct("product.skin_count");
  };
  const skinGroups = product.skin_collection
    ? listingSkinCollection(product.skin_collection)
    : undefined;
  const named = namedSkins(skinGroups);
  const namedOfTotal =
    named === undefined
      ? t("summaryFields.checkQuantities", { defaultValue: "check quantities" })
      : product.skin_count === undefined || Number.isNaN(product.skin_count)
        ? String(named)
        : t("summaryFields.of", {
            defaultValue: "{{value}} of {{value1}}",
            value: String(named),
            value1: String(product.skin_count),
          });
  return (
    <section className="catalog-section">
      <h2 className="section-heading">
        {t("summaryFields.accountCardSummary", {
          defaultValue: "Account card summary",
        })}
      </h2>
      <p>
        {staff
          ? t("summaryFields.customersSeeTheseFactsBeforeOpeningThe", {
              defaultValue:
                "Customers see these facts before opening the listing. Check each fact against the account before publication.",
            })
          : t("summaryFields.customersSeeTheseFactsBeforeOpeningThe2", {
              defaultValue:
                "Customers see these facts before opening the listing. Check the seller’s claims before publication.",
            })}
      </p>
      {Object.keys(claimed).length > 0 && (
        <Action
          variant="secondary"
          onClick={() => {
            change({ ...product, ...claimed });
            correctTotal();
          }}
        >
          {t("summaryFields.useSellerSSummaryForReview", {
            defaultValue: "Use seller’s summary for review",
          })}
        </Action>
      )}
      <CountField
        name="product.hero_count"
        label={t("summaryFields.heroCount", { defaultValue: "Hero count" })}
        help={t("summaryFields.010000LeaveBlankOnlyWhenNotKnown", {
          defaultValue: "0–10,000. Leave blank only when not known.",
        })}
        value={product.hero_count}
        change={(value) => {
          const next = { ...product };
          if (value === undefined) delete next.hero_count;
          else next.hero_count = value;
          change(next);
        }}
      />
      <CountField
        name="product.skin_count"
        label={t("summaryFields.totalSkins", { defaultValue: "Total skins" })}
        help={t("summaryFields.010000IncludingSkinsNotListedBelowLeave", {
          defaultValue:
            "0–10,000, including skins not listed below. Leave blank only when not known.",
        })}
        value={product.skin_count}
        error={
          named !== undefined &&
          product.skin_count !== undefined &&
          product.skin_count < named
            ? lowerSkinTotal(named, t)
            : undefined
        }
        change={(value) => {
          const next = { ...product };
          if (value === undefined) delete next.skin_count;
          else next.skin_count = value;
          change(next);
        }}
      />
      <Text
        name="product.selling_point"
        label={t("summaryFields.whyChooseThisAccount", {
          defaultValue: "Why choose this account?",
        })}
        value={product.selling_point ?? ""}
        change={(selling_point) => {
          change({ ...product, selling_point });
        }}
        help={t("summaryFields.oneSpecificReasonUpTo180Characters", {
          defaultValue:
            "One specific reason, up to 180 characters. Keep credentials and contact details private.",
        })}
      />
      <div>
        <div
          ref={skinsRef}
          id={skinsID}
          role="group"
          aria-label={t("summaryFields.skinCollectionFeedback", {
            defaultValue: "Skin collection feedback",
          })}
          hidden={!skinsError}
          tabIndex={-1}
          aria-describedby={skinsError ? skinsID + "-error" : undefined}
        >
          {skinsError && (
            <p className="field-error" id={skinsID + "-error"}>
              {skinsError}
            </p>
          )}
        </div>
        {product.skin_collection ? (
          <>
            {product.skin_collection.groups.length > 0 && (
              <p>
                {t("summaryFields.skinsNamedBelow", {
                  defaultValue: "Skins named below: {{namedOfTotal}}",
                  namedOfTotal: namedOfTotal,
                })}
              </p>
            )}
            <CosmeticsInput
              name="product.skin_collection"
              label={t("summaryFields.publicSkinCollection", {
                defaultValue: "Public skin collection",
              })}
              field={{ ...emptyField("skins"), type: "cosmetics" }}
              config={config}
              value={product.skin_collection}
              change={(value) => {
                const parsed = cosmeticsSchema.safeParse(value);
                if (parsed.success)
                  change({ ...product, skin_collection: parsed.data });
                validation?.correct("product.skin_collection");
                correctTotal();
              }}
              invalid={!!skinsError}
              describedBy={skinsError ? skinsID + "-error" : undefined}
              publicReview
            />
            <Action
              variant="secondary"
              onClick={() => {
                const next = { ...product };
                delete next.skin_collection;
                // A total of 0 would still tell buyers the account has no skins.
                if (next.skin_count === 0) delete next.skin_count;
                change(next);
                correctTotal();
              }}
            >
              {t("summaryFields.markSkinDetailsAsNotKnown", {
                defaultValue: "Mark skin details as not known",
              })}
            </Action>
          </>
        ) : (
          <div className="actions">
            <Action
              variant="secondary"
              onClick={() => {
                change({
                  ...product,
                  skin_collection: {
                    groups: [{ category: "", count: "", names: [] }],
                  },
                });
              }}
            >
              {t("summaryFields.addSkinDetails", {
                defaultValue: "Add skin details",
              })}
            </Action>
            <Action
              variant="secondary"
              onClick={() => {
                change({
                  ...product,
                  skin_collection: { groups: [] },
                  skin_count: 0,
                });
                correctTotal();
              }}
            >
              {t("summaryFields.confirmThisAccountHasNoSkins", {
                defaultValue: "Confirm this account has no skins",
              })}
            </Action>
          </div>
        )}
      </div>
    </section>
  );
}
