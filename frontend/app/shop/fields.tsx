import { formatQuantity } from "./price-format";
import { useI18n } from "../i18n/provider";
import { Link } from "../portal-router";
import { AgreementTemplate } from "../resale/agreement-template";
import ArtworkUpload from "../artwork/upload";
import {
  Action,
  Check,
  NumberInput,
  Select,
  Text,
  nextKey,
} from "../catalog/controls";
import type { Definition, RecipientField, Variant } from "./model";
import { instantDeliveryLabel } from "./delivery-method";

export function ProductFields({
  section,
  value,
  change,
}: {
  section: string;
  value: Definition;
  change: (value: Definition) => void;
}) {
  const { t, locale } = useI18n("shop");
  const patch = (part: Partial<Definition>) => {
    change({ ...value, ...part, reviewed: false });
  };
  const policy = (part: Partial<Definition["policy"]>) => {
    patch({ policy: { ...value.policy, ...part } });
  };
  return (
    <>
      {section === "basics" && (
        <>
          <h2 className="section-heading">
            {t("fields.productDetails", { defaultValue: "Product details" })}
          </h2>
          <p>
            {t("fields.describeExactlyWhatTheCustomerReceivesThese", {
              defaultValue:
                "Describe exactly what the customer receives. These details become public after an approved revision is published.",
            })}
          </p>
          <div className="catalog-grid">
            <Text
              name="title"
              dir="auto"
              label={t("fields.productTitle", {
                defaultValue: "Product title",
              })}
              value={value.title}
              change={(title) => {
                patch({ title });
              }}
            />
            <Text
              name="category"
              dir="auto"
              label={t("fields.category", { defaultValue: "Category" })}
              value={value.category}
              change={(category) => {
                patch({ category });
              }}
            />
          </div>
          <Text
            name="description"
            dir="auto"
            label={t("fields.productDescription", {
              defaultValue: "Product description",
            })}
            multiline
            value={value.description}
            change={(description) => {
              patch({ description });
            }}
          />
          <ArtworkUpload
            purpose="product"
            pathLabel={t("fields.approvedArtworkPath", {
              defaultValue: "Approved artwork path",
            })}
            value={value.asset}
            change={(asset) => {
              patch({ asset });
            }}
          />
          <div className="catalog-grid">
            <Text
              name="asset_alt"
              dir="auto"
              label={t("fields.artworkAlternativeText", {
                defaultValue: "Artwork alternative text",
              })}
              value={value.asset_alt}
              change={(asset_alt) => {
                patch({ asset_alt });
              }}
            />
            <Text
              name="asset_source"
              dir="auto"
              label={t("fields.artworkSourceAndPermission", {
                defaultValue: "Artwork source and permission",
              })}
              multiline
              value={value.asset_source}
              change={(asset_source) => {
                patch({ asset_source });
              }}
            />
          </div>
        </>
      )}
      {value.supplier &&
        (section === "variants" || section === "recipient") && (
          <section>
            <h2 className="section-heading">
              {section === "variants"
                ? t("fields.reviewedSupplierOffer", {
                    defaultValue: "Reviewed supplier offer",
                  })
                : t("fields.requiredDeliveryDetails", {
                    defaultValue: "Required delivery details",
                  })}
            </h2>
            <p>{instantDeliveryLabel(value.supplier.method, t)}</p>
            <p>
              {value.supplier.quantity.kind === "one"
                ? t("fields.quantityOne", {
                    defaultValue: "Quantity: One item",
                  })
                : t("fields.quantityRange", {
                    defaultValue:
                      "Quantity: {{minimum}} minimum \u00b7 {{step}} steps",
                    minimum: formatQuantity(
                      value.supplier.quantity.min,
                      locale,
                    ),
                    step: formatQuantity(value.supplier.quantity.step, locale),
                  })}
            </p>
            <ul>
              {value.supplier.fields.map((field) => (
                <li key={field.id}>
                  {field.secret
                    ? field.required
                      ? t("fields.protectedRequiredField", {
                          defaultValue: "{{label}} (required) · protected",
                          label: field.label,
                        })
                      : t("fields.protectedOptionalField", {
                          defaultValue: "{{label}} (optional) · protected",
                          label: field.label,
                        })
                    : field.required
                      ? t("fields.requiredField", {
                          defaultValue: "{{label}} (required)",
                          label: field.label,
                        })
                      : t("fields.optionalField", {
                          defaultValue: "{{label}} (optional)",
                          label: field.label,
                        })}
                </li>
              ))}
            </ul>
            <p>
              {t("fields.supplierRequirementsAreLockedToTheReviewed", {
                defaultValue:
                  "Supplier requirements are locked to the reviewed offer. Customer prices refresh before acceptance. Changes in the supplier library require a refreshed draft and publication.",
              })}
            </p>
            <Link
              className="ui-button"
              data-variant="secondary"
              to="/admin/shop/suppliers"
            >
              {t("fields.openSupplierLibrary", {
                defaultValue: "Open supplier library",
              })}
            </Link>
          </section>
        )}
      {section === "variants" && !value.supplier && (
        <>
          <h2 className="section-heading">
            {t("fields.variantsAndPrices", {
              defaultValue: "Variants and prices",
            })}
          </h2>
          <p>
            {t("fields.eachVariantHasItsOwnCompatibilityQuantity", {
              defaultValue:
                "Each variant has its own compatibility, quantity limits and stock. Keep its key stable once published. Prices are exact minor units: 1234 means 12.34 in the selected currency.",
            })}
          </p>
          {value.variants.map((variant, i) => (
            <VariantFields
              key={i}
              value={variant}
              index={i}
              change={(v) => {
                patch({
                  variants: value.variants.map((old, index) =>
                    index === i ? v : old,
                  ),
                });
              }}
              remove={() => {
                patch({
                  variants: value.variants.filter((_, index) => index !== i),
                });
              }}
            />
          ))}
          <Action
            disabled={value.variants.length >= 30}
            onClick={() => {
              patch({
                variants: [
                  ...value.variants,
                  {
                    key: nextKey("variant", value.variants),
                    label: "",
                    region: "",
                    platform: "",
                    server: "",
                    currency: "",
                    unit_amount_minor: "",
                    min_quantity: 1,
                    max_quantity: 1,
                    enabled: false,
                  },
                ],
              });
            }}
          >
            {t("fields.addVariant", { defaultValue: "Add variant" })}
          </Action>
        </>
      )}
      {section === "recipient" && !value.supplier && (
        <>
          <h2 className="section-heading">
            {t("fields.deliveryInformation", {
              defaultValue: "Delivery information",
            })}
          </h2>
          <p>
            {t("fields.requestOnlyIdentifiersStaffNeedToDeliver", {
              defaultValue:
                "Request only identifiers staff need to deliver the item. Never request passwords, verification codes or recovery information.",
            })}
          </p>
          {value.recipient.map((field, i) => (
            <fieldset className="catalog-item" key={field.key}>
              <legend>{field.label}</legend>
              <Text
                name={`recipient.${String(i)}.label`}
                label={t("fields.fieldLabel", { defaultValue: "Field label" })}
                value={field.label}
                change={(label) => {
                  patch({
                    recipient: value.recipient.map((old, index) =>
                      index === i ? { ...old, label } : old,
                    ),
                  });
                }}
              />
              <Text
                name={`recipient.${String(i)}.help`}
                label={t("fields.customerGuidance", {
                  defaultValue: "Customer guidance",
                })}
                value={field.help}
                change={(help) => {
                  patch({
                    recipient: value.recipient.map((old, index) =>
                      index === i ? { ...old, help } : old,
                    ),
                  });
                }}
              />
              <NumberInput
                name={`recipient.${String(i)}.max_length`}
                label={t("fields.maximumCharacters", {
                  defaultValue: "Maximum characters",
                })}
                value={field.max_length}
                change={(max_length) => {
                  patch({
                    recipient: value.recipient.map((old, index) =>
                      index === i ? { ...old, max_length } : old,
                    ),
                  });
                }}
              />
              <Check
                label={t("fields.requiredForDelivery", {
                  defaultValue: "Required for delivery",
                })}
                value={field.required}
                change={(required) => {
                  patch({
                    recipient: value.recipient.map((old, index) =>
                      index === i ? { ...old, required } : old,
                    ),
                  });
                }}
              />
              <Action
                onClick={() => {
                  patch({
                    recipient: value.recipient.filter(
                      (_, index) => index !== i,
                    ),
                  });
                }}
              >
                {t("fields.removeField", {
                  defaultValue: "Remove {{label}}",
                  label: field.label,
                })}
              </Action>
            </fieldset>
          ))}
          <div className="catalog-actions">
            {recipientOptions
              .filter(
                ([key]) => !value.recipient.some((field) => field.key === key),
              )
              .map(([key, label]) => (
                <Action
                  key={key}
                  onClick={() => {
                    patch({
                      recipient: [
                        ...value.recipient,
                        {
                          key,
                          label: t(`fields.recipient.${key}`, {
                            defaultValue: label,
                          }),
                          help: "",
                          required: false,
                          max_length: 80,
                        },
                      ],
                    });
                  }}
                >
                  {t("fields.addField", {
                    defaultValue: "Add {{label}}",
                    label: t(`fields.recipient.${key}`, {
                      defaultValue: label.toLowerCase(),
                    }),
                  })}
                </Action>
              ))}
          </div>
        </>
      )}
      {section === "terms" && (
        <>
          <h2 className="section-heading">
            {t("fields.deliveryAndCommercialTerms", {
              defaultValue: "Delivery and commercial terms",
            })}
          </h2>
          <p>
            {t("fields.reviewTheDeliveryMethodAndApprovedCommercial", {
              defaultValue:
                "Review the delivery method and approved commercial terms before saving.",
            })}
          </p>
          <div className="catalog-grid">
            {value.supplier ? (
              <div>
                <strong>
                  {t("fields.deliveryMethod", {
                    defaultValue: "Delivery method",
                  })}
                </strong>
                <p>{instantDeliveryLabel(value.supplier.method, t)}</p>
                <p>
                  {t("fields.setByTheReviewedSupplierOfferDelivery", {
                    defaultValue:
                      "Set by the reviewed supplier offer. Delivery starts after verified payment and complete required details.",
                  })}
                </p>
              </div>
            ) : (
              <>
                <NumberInput
                  name="policy.delivery_min_hours"
                  label={t("fields.minimumDeliveryHours", {
                    defaultValue: "Minimum delivery hours",
                  })}
                  value={value.policy.delivery_min_hours}
                  change={(delivery_min_hours) => {
                    policy({ delivery_min_hours });
                  }}
                />
                <NumberInput
                  name="policy.delivery_max_hours"
                  label={t("fields.maximumDeliveryHours", {
                    defaultValue: "Maximum delivery hours",
                  })}
                  value={value.policy.delivery_max_hours}
                  change={(delivery_max_hours) => {
                    policy({ delivery_max_hours });
                  }}
                />
              </>
            )}
            <NumberInput
              name="policy.reservation_minutes"
              label={t("fields.reservationMinutes", {
                defaultValue: "Reservation minutes",
              })}
              value={value.policy.reservation_minutes}
              change={(reservation_minutes) => {
                policy({ reservation_minutes });
              }}
            />
          </div>
          <AgreementTemplate
            label={t("fields.replacePolicyTextWithApprovedShopTerms", {
              defaultValue: "Replace policy text with approved shop terms",
            })}
            apply={(defaults) => {
              policy({
                delivery_terms: defaults.shop.delivery_terms ?? "",
                cancellation_terms: defaults.shop.cancellation_terms ?? "",
                refund_terms: defaults.shop.refund_terms ?? "",
                fees: defaults.shop.fees ?? "",
                review_terms: defaults.shop.review_terms ?? "",
              });
            }}
          />
          <p>
            {t("fields.confirmThisProductSActualAvailabilityDeliveryMethod", {
              defaultValue:
                "Confirm this product’s actual availability, delivery method and recipient requirements before publishing.",
            })}
          </p>
          <Text
            name="policy.delivery_terms"
            label={t("fields.deliveryTerms", {
              defaultValue: "Delivery terms",
            })}
            multiline
            value={value.policy.delivery_terms}
            change={(delivery_terms) => {
              policy({ delivery_terms });
            }}
          />
          <Text
            name="policy.cancellation_terms"
            label={t("fields.cancellationTerms", {
              defaultValue: "Cancellation terms",
            })}
            multiline
            value={value.policy.cancellation_terms}
            change={(cancellation_terms) => {
              policy({ cancellation_terms });
            }}
          />
          <Text
            name="policy.refund_terms"
            label={t("fields.refundTerms", { defaultValue: "Refund terms" })}
            multiline
            value={value.policy.refund_terms}
            change={(refund_terms) => {
              policy({ refund_terms });
            }}
          />
          <Text
            name="policy.fees"
            label={t("fields.feesAndIncludedCharges", {
              defaultValue: "Fees and included charges",
            })}
            multiline
            value={value.policy.fees}
            change={(fees) => {
              policy({ fees });
            }}
          />
          <p>
            {value.supplier
              ? t("fields.deliveryFollowsVerifiedSupplierStatusPartialOr", {
                  defaultValue:
                    "Delivery follows verified supplier status. Partial or uncertain delivery requires support review.",
                })
              : t("fields.staffMustSubmitDeliveryEvidenceForReview", {
                  defaultValue:
                    "Staff must submit delivery evidence for review before completion.",
                })}
          </p>
          <Check
            label={t("fields.allowVerifiedCustomerReviewsForThisProduct", {
              defaultValue: "Allow verified customer reviews for this product",
            })}
            value={value.policy.review_enabled}
            change={(review_enabled) => {
              policy({ review_enabled });
            }}
          />
          {value.policy.review_enabled && (
            <Text
              name="policy.review_terms"
              label={t("fields.customerReviewTerms", {
                defaultValue: "Customer review terms",
              })}
              multiline
              value={value.policy.review_terms}
              change={(review_terms) => {
                policy({ review_terms });
              }}
            />
          )}
        </>
      )}
    </>
  );
}
const recipientOptions: readonly (readonly [RecipientField["key"], string])[] =
  [
    ["player_id", "Player identifier"],
    ["server_id", "Server identifier"],
    ["character_name", "Character name"],
    ["delivery_note", "Delivery note"],
  ];
function VariantFields({
  value,
  index,
  change,
  remove,
}: {
  value: Variant;
  index: number;
  change: (value: Variant) => void;
  remove: () => void;
}) {
  const { t, formatNumber } = useI18n("shop");
  const patch = (part: Partial<Variant>) => {
    change({ ...value, ...part });
  };
  return (
    <fieldset className="catalog-item">
      <legend>
        {t("fields.variantNumber", {
          defaultValue: "Variant {{number}}",
          number: formatNumber(index + 1),
        })}
        {value.label ? ` · ${value.label}` : ""}
      </legend>
      <div className="catalog-grid">
        <Text
          name={`variants.${String(index)}.key`}
          label={t("fields.stableVariantKey", {
            defaultValue: "Stable variant key",
          })}
          value={value.key}
          change={(key) => {
            patch({ key });
          }}
        />
        <Text
          name={`variants.${String(index)}.label`}
          label={t("fields.variantLabel", { defaultValue: "Variant label" })}
          value={value.label}
          change={(label) => {
            patch({ label });
          }}
        />
        <Text
          name={`variants.${String(index)}.region`}
          label={t("fields.supportedRegion", {
            defaultValue: "Supported region",
          })}
          value={value.region}
          change={(region) => {
            patch({ region });
          }}
        />
        <Text
          name={`variants.${String(index)}.platform`}
          label={t("fields.supportedPlatform", {
            defaultValue: "Supported platform",
          })}
          value={value.platform}
          change={(platform) => {
            patch({ platform });
          }}
        />
        <Text
          name={`variants.${String(index)}.server`}
          label={t("fields.supportedServer", {
            defaultValue: "Supported server",
          })}
          value={value.server}
          change={(server) => {
            patch({ server });
          }}
        />
        <Select
          name={`variants.${String(index)}.currency`}
          label={t("fields.priceCurrency", { defaultValue: "Price currency" })}
          value={value.currency}
          options={[
            [
              "",
              t("fields.chooseCurrency", { defaultValue: "Choose currency" }),
            ],
            ["USD", "USD"],
            ["EUR", "EUR"],
            ["GBP", "GBP"],
          ]}
          change={(currency) => {
            patch({ currency });
          }}
        />
        <Text
          name={`variants.${String(index)}.unit_amount_minor`}
          label={t("fields.unitPriceInMinorUnits", {
            defaultValue: "Unit price in minor units",
          })}
          value={value.unit_amount_minor}
          change={(unit_amount_minor) => {
            patch({ unit_amount_minor });
          }}
        />
        <NumberInput
          name={`variants.${String(index)}.min_quantity`}
          label={t("fields.minimumQuantity", {
            defaultValue: "Minimum quantity",
          })}
          value={value.min_quantity}
          change={(min_quantity) => {
            patch({ min_quantity });
          }}
        />
        <NumberInput
          name={`variants.${String(index)}.max_quantity`}
          label={t("fields.maximumQuantity", {
            defaultValue: "Maximum quantity",
          })}
          value={value.max_quantity}
          change={(max_quantity) => {
            patch({ max_quantity });
          }}
        />
      </div>
      <Check
        label={t("fields.offerThisVariantWhenPublished", {
          defaultValue: "Offer this variant when published",
        })}
        value={value.enabled}
        change={(enabled) => {
          patch({ enabled });
        }}
      />
      <Action onClick={remove}>
        {t("fields.removeVariant", {
          defaultValue: "Remove variant {{number}}",
          number: formatNumber(index + 1),
        })}
      </Action>
    </fieldset>
  );
}
