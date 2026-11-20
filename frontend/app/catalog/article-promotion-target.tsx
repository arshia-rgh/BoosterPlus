import { useI18n } from "../i18n/provider";
import { Anchor } from "../portal-router";
import { articlePath } from "../news/model";
import { useState } from "react";
import { Action, ErrorNotice, Select } from "./controls";
import type { Promotion } from "./discovery-model";
import { useResource } from "../orders/resource";
import { publicPageSchema, publicSchema } from "../news/model";
export default function ArticlePromotionTarget({
  slug,
  value,
  change,
}: {
  slug: string;
  value: Promotion;
  change: (patch: Partial<Promotion>) => void;
}) {
  const { t } = useI18n("catalogAdmin");
  const [after, setAfter] = useState("");
  const r = useResource(
    `/games/${encodeURIComponent(slug)}/news?after=${encodeURIComponent(after)}`,
    publicPageSchema,
  );
  const items = r.data?.items ?? [];
  return (
    <>
      <p>
        {t(
          "articlePromotionTarget.featureAnExactPublishedArticleRevisionThere",
          {
            defaultValue:
              "Feature an exact published article revision. There is no price, coupon or stock for editorial content. A correction requires reviewing the featured revision again.",
          },
        )}
      </p>
      <ErrorNotice error={r.error} />
      {r.loading && (
        <p role="status">
          {t("articlePromotionTarget.loadingPublishedArticles", {
            defaultValue: "Loading published articles…",
          })}
        </p>
      )}
      <Select
        label={t("articlePromotionTarget.publishedArticle", {
          defaultValue: "Published article",
        })}
        value={value.article_id ?? ""}
        disabled={r.loading || !!r.error}
        options={[
          [
            "",
            t("articlePromotionTarget.chooseAPublishedArticle", {
              defaultValue: "Choose a published article",
            }),
          ],
          ...(value.article_id && !items.some((v) => v.id === value.article_id)
            ? [
                [
                  value.article_id,
                  t("articlePromotionTarget.selectedArticleDetailsBelow", {
                    defaultValue: "Selected article — details below",
                  }),
                ] as const,
              ]
            : []),
          ...items.map((v) => [v.id, v.definition.title] as const),
        ]}
        change={(id) => {
          const v = items.find((a) => a.id === id);
          if (v)
            change({
              article_id: v.id,
              article_slug: v.definition.slug,
              release_id: v.revision_id,
            });
        }}
      />
      {!!value.article_slug && (
        <Selected slug={slug} value={value} change={change} />
      )}
      {items.length === 0 && !r.loading && !r.error && (
        <p>
          {t("articlePromotionTarget.noPublishedArticlesOnThisPage", {
            defaultValue: "No published articles on this page.",
          })}
        </p>
      )}
      <div className="catalog-actions">
        {r.data?.next && (
          <Action
            disabled={r.loading}
            onClick={() => {
              setAfter(r.data?.next ?? "");
            }}
          >
            {t("articlePromotionTarget.moreArticles", {
              defaultValue: "More articles",
            })}
          </Action>
        )}
        {after && (
          <Action
            onClick={() => {
              setAfter("");
            }}
          >
            {t("articlePromotionTarget.firstArticles", {
              defaultValue: "First articles",
            })}
          </Action>
        )}
        {!!r.error && (
          <Action onClick={r.reload}>
            {t("articlePromotionTarget.retryArticles", {
              defaultValue: "Retry articles",
            })}
          </Action>
        )}
      </div>
    </>
  );
}
function Selected({
  slug,
  value,
  change,
}: {
  slug: string;
  value: Promotion;
  change: (patch: Partial<Promotion>) => void;
}) {
  const { t } = useI18n("catalogAdmin");
  const r = useResource(
    `/games/${encodeURIComponent(slug)}/news/${encodeURIComponent(value.article_slug ?? "")}`,
    publicSchema,
  );
  const revised =
    r.data &&
    (r.data.revision_id !== value.release_id || r.data.id !== value.article_id);
  return (
    <section
      aria-label={t("articlePromotionTarget.selectedArticle", {
        defaultValue: "Selected article",
      })}
    >
      <ErrorNotice error={r.error} />
      {r.loading && (
        <p role="status">
          {t("articlePromotionTarget.checkingSelectedArticle", {
            defaultValue: "Checking selected article…",
          })}
        </p>
      )}
      {!!r.error && (
        <p>
          {t(
            "articlePromotionTarget.theSavedArticleIsUnavailableItsSelection",
            {
              defaultValue:
                "The saved article is unavailable. Its selection remains in this draft; retry or choose another published article.",
            },
          )}
        </p>
      )}
      {r.data && (
        <>
          <h3 className="catalog-promotion-target-title">
            {r.data.definition.title}
          </h3>
          <Anchor
            href={articlePath(slug, r.data.definition.slug)}
            target="_blank"
            rel="noopener noreferrer"
          >
            {t("articlePromotionTarget.readCurrentPublishedArticleOpensANew", {
              defaultValue: "Read current published article (opens a new tab)",
            })}
          </Anchor>
          <p>
            {r.data.definition.author} · {r.data.definition.kind}
          </p>
          {revised && (
            <section role="alert">
              <p>
                {t(
                  "articlePromotionTarget.thisArticleHasChangedTheOldFeatured",
                  {
                    defaultValue:
                      "This article has changed. The old featured revision is no longer shown. Review the current article before replacing it.",
                  },
                )}
              </p>
              <Action
                disabled={r.loading || !!r.error}
                onClick={() => {
                  if (r.data)
                    change({
                      article_id: r.data.id,
                      article_slug: r.data.definition.slug,
                      release_id: r.data.revision_id,
                    });
                }}
              >
                {t("articlePromotionTarget.useCurrentPublishedArticle", {
                  defaultValue: "Use current published article",
                })}
              </Action>
            </section>
          )}
        </>
      )}
      <Action variant="secondary" disabled={r.loading} onClick={r.reload}>
        {t("articlePromotionTarget.refreshSelectedArticle", {
          defaultValue: "Refresh selected article",
        })}
      </Action>
    </section>
  );
}
