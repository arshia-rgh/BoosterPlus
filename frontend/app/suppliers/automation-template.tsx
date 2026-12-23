import { ConnectionNotice } from "../ui/connection-notice";
import { useI18n } from "../i18n/provider";
import { useId, useState } from "react";
import { useEditorLock } from "../ui/editor-lock";
import { Action, ErrorNotice, Text } from "../catalog/controls";
import { useResource } from "../orders/resource";
import { productsSchema } from "../shop/model";
import { Loading } from "../ui/loading";
import { Dialog } from "../ui/primitives/dialog";

export function AutomationTemplate({
  gameID,
  label,
  select,
  close,
}: {
  gameID: string;
  label: string;
  select: (id: string, title: string) => void;
  close: () => void;
}) {
  const { t } = useI18n("suppliers");
  const titleID = useId();
  const locked = useEditorLock();
  const [text, setText] = useState(""),
    [query, setQuery] = useState(""),
    [after, setAfter] = useState("");
  const params = new URLSearchParams({
    game: gameID,
    state: "published",
    q: query,
    after,
  });
  const resource = useResource(
    `/admin/shop/products?${params.toString()}`,
    productsSchema,
  );
  const candidates = resource.data?.items.filter(
    (item) => item.game_id === gameID && item.state === "published",
  );
  return (
    <Dialog
      suspended={locked}
      className="supplier-template-dialog"
      aria-labelledby={titleID}
      initialFocus="first-field"
      onClose={close}
    >
      <header>
        <h3 id={titleID}>
          {t("automationTemplate.chooseATemplateFor", {
            defaultValue: "Choose a template for {{value}}",
            value: label.toLowerCase(),
          })}
        </h3>
        <Action onClick={close} variant="secondary">
          {t("automationTemplate.close", { defaultValue: "Close" })}
        </Action>
      </header>
      <ConnectionNotice />
      <p>
        {t("automationTemplate.chooseAPublishedProductFromThisGame", {
          defaultValue:
            "Choose a published product from this game. Its artwork and terms will be reused for matching new products.",
        })}
      </p>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          setQuery(text.trim());
          setAfter("");
        }}
      >
        <div>
          <Text
            label={t("automationTemplate.findAPublishedProduct", {
              defaultValue: "Find a published product",
            })}
            value={text}
            change={setText}
            maxLength={120}
          />
        </div>
        <button className="button secondary" type="submit">
          {t("automationTemplate.searchTemplates", {
            defaultValue: "Search templates",
          })}
        </button>
      </form>
      <ErrorNotice error={resource.error} />
      {!!resource.error && (
        <Action onClick={resource.reload}>
          {t("automationTemplate.retryTemplates", {
            defaultValue: "Retry templates",
          })}
        </Action>
      )}
      {resource.loading ? (
        <Loading
          compact
          label={t("automationTemplate.loadingPublishedProducts", {
            defaultValue: "Loading published products…",
          })}
        />
      ) : (
        <ul className="supplier-template-results">
          {candidates?.map((item) => (
            <li key={item.id}>
              <span>{item.title}</span>
              <button
                className="button secondary"
                type="button"
                onClick={() => {
                  select(item.id, item.title);
                }}
                aria-label={t("automationTemplate.useAsTemplate", {
                  defaultValue: "Use {{title}} as template",
                  title: item.title,
                })}
              >
                {t("automationTemplate.useTemplate", {
                  defaultValue: "Use template",
                })}
              </button>
            </li>
          ))}
        </ul>
      )}
      {!resource.loading && candidates?.length === 0 && (
        <p>
          {t("automationTemplate.noPublishedProductsMatchThisSearch", {
            defaultValue: "No published products match this search.",
          })}
        </p>
      )}
      <div className="button-row">
        {after && (
          <Action
            disabled={resource.loading}
            onClick={() => {
              setAfter("");
            }}
          >
            {t("automationTemplate.firstResults", {
              defaultValue: "First results",
            })}
          </Action>
        )}
        {resource.data?.next && (
          <Action
            disabled={resource.loading}
            onClick={() => {
              setAfter(resource.data?.next ?? "");
            }}
          >
            {t("automationTemplate.moreTemplates", {
              defaultValue: "More templates",
            })}
          </Action>
        )}
      </div>
    </Dialog>
  );
}
