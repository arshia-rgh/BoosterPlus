import {
  localizedText,
  resolveLocalizedText,
  type LocalizedText,
} from "../i18n/message";
import { Trans } from "react-i18next";
import { useI18n } from "../i18n/provider";
import { Disclosure } from "../ui/primitives/disclosure";
import { useEditorLock } from "../ui/editor-lock";
import {
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Action, Check, ErrorNotice, Text } from "../catalog/controls";
import { post } from "../identity/api";
import { AuthorizedIdentity } from "../identity/frame";
import { Link } from "../portal-router";
import { useResource } from "../orders/resource";
import { denied } from "../support/chat-state";
import { ActionFields, rejectInvalidFields } from "../ui/action-fields";
import { FieldValidation, fieldError } from "../ui/form-validation";
import { Loading } from "../ui/loading";
import { useRecordDraft } from "../ui/record-drafts";
import { queuedSyncSchema } from "../shop/model";
import { shortTime } from "../shop/price-format";
import { centsText, markupBPS } from "./model";
import {
  automationRuleSchema,
  automationRulesSchema,
  getTemplateKinds,
  templateKindLabel,
  type AutomationRule,
  type TemplateKind,
} from "./automation-model";
import { AutomationTemplate } from "./automation-template";
import "./automation.css";
import { Button } from "../ui/primitives";

export function ShopAutomation({
  accessLost,
  compact = false,
  onSettled,
}: {
  accessLost: () => void;
  compact?: boolean;
  /** Called once the rules read has answered (Y2: the page reveals together). */
  onSettled?: () => void;
}) {
  const { t } = useI18n("suppliers");
  const identity = useContext(AuthorizedIdentity);
  const resource = useResource("/admin/shop/automation", automationRulesSchema);
  const settled = !!resource.data || !!resource.error;
  useEffect(() => {
    if (settled) onSettled?.();
  }, [settled, onSettled]);
  const enabledGames =
    resource.data?.rules.filter((rule) => rule.enabled).length ?? 0;
  const [editing, setEditing] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const attention =
    !!resource.error ||
    !!resource.data?.rules.some(
      (rule) => rule.issue || (rule.summary?.exceptions ?? 0) > 0,
    );
  // Open the disclosure whenever attention or editing changes to a truthy
  // state (adjusting state during render rather than in an effect).
  const [seen, setSeen] = useState({
    attention: false,
    editing: null as string | null,
  });
  if (seen.attention !== attention || seen.editing !== editing) {
    setSeen({ attention, editing });
    if (attention || editing) setOpen(true);
  }
  useEffect(() => {
    if (denied(resource.error)) accessLost();
  }, [resource.error, accessLost]);
  if (
    identity?.session.portal !== "admin" ||
    identity.session.mfa_required ||
    !identity.session.user ||
    !["owner", "administrator"].includes(identity.session.user.role)
  )
    return null;
  const content = (
    <section
      className="shop-automation"
      aria-label={t("automation.shopAutomation", {
        defaultValue: "Shop automation",
      })}
    >
      <header>
        <div>
          <p className="eyebrow">
            {t("automation.publishLessManageExceptions", {
              defaultValue: "Publish less, manage exceptions",
            })}
          </p>
          <h2>
            {t("automation.shopAutomation", {
              defaultValue: "Shop automation",
            })}
          </h2>
        </div>
        <Action
          variant="secondary"
          disabled={resource.loading || !!editing}
          onClick={resource.reload}
        >
          {t("automation.refreshAutomation", {
            defaultValue: "Refresh automation",
          })}
        </Action>
      </header>
      <p>
        {t(
          "automation.publishesFazerCardsProductsAutomaticallyWithYourArtwork",
          {
            defaultValue:
              "Publishes FazerCards products automatically with your artwork, terms and markup. Nexus products are published by staff. Nexus listings at the default markup are updated separately.",
          },
        )}
      </p>
      <ErrorNotice error={resource.error} />
      {resource.loading && !resource.data && (
        <Loading
          compact
          label={t("automation.loadingAutomationSettings", {
            defaultValue: "Loading automation settings…",
          })}
        />
      )}
      <div className="shop-automation-games">
        {resource.data?.rules
          .filter((rule) => rule.supported)
          .map((rule) => (
            <AutomationGame
              key={rule.game_id}
              rule={rule}
              editing={editing === rule.game_id}
              otherEditing={!!editing && editing !== rule.game_id}
              edit={() => {
                setEditing(rule.game_id);
              }}
              close={() => {
                setEditing(null);
              }}
              changed={resource.reload}
              accessLost={accessLost}
            />
          ))}
      </div>
      {!!resource.data?.rules.some((rule) => !rule.supported) && (
        <Disclosure
          className="shop-automation-other"
          summary={t("automation.otherGames", { defaultValue: "Other games" })}
        >
          <div className="shop-automation-games">
            {resource.data.rules
              .filter((rule) => !rule.supported)
              .map((rule) => (
                <AutomationGame
                  key={rule.game_id}
                  rule={rule}
                  editing={false}
                  otherEditing={!!editing}
                  edit={() => {}}
                  close={() => {}}
                  changed={resource.reload}
                  accessLost={accessLost}
                />
              ))}
          </div>
        </Disclosure>
      )}
    </section>
  );
  return compact ? (
    <Disclosure
      className="supplier-disclosure supplier-automation-disclosure"
      open={open}
      onToggle={setOpen}
      summary={
        <>
          {t("automation.shopAutomation", { defaultValue: "Shop automation" })}{" "}
          <span>
            {attention
              ? t("automation.needsAttention", {
                  defaultValue: "Needs attention",
                })
              : resource.loading
                ? t("automation.checkingSettings", {
                    defaultValue: "Checking settings…",
                  })
                : t("automation.enabledGames", {
                    defaultValue: "{{count, number}} enabled games",
                    count: enabledGames,
                  })}
          </span>
        </>
      }
    >
      {content}
    </Disclosure>
  ) : (
    content
  );
}
function AutomationGame({
  rule,
  editing,
  otherEditing,
  edit,
  close,
  changed,
  accessLost,
}: {
  rule: AutomationRule;
  editing: boolean;
  otherEditing: boolean;
  edit: () => void;
  close: () => void;
  changed: () => void;
  accessLost: () => void;
}) {
  const { t, i18n, locale } = useI18n("suppliers");
  const [error, setError] = useState<unknown>(null),
    [busy, setBusy] = useState(false),
    [notice, setNotice] = useState<LocalizedText>("");
  const manage = useRef<HTMLButtonElement>(null);
  const locked = useEditorLock();
  const previousEditing = useRef(editing);
  useEffect(() => {
    if (previousEditing.current && !editing) manage.current?.focus();
    previousEditing.current = editing;
  }, [editing]);
  const alive = useRef(true),
    lock = useRef(false);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  async function run() {
    if (lock.current || !rule.enabled) return;
    lock.current = true;
    setBusy(true);
    setError(null);
    setNotice("");
    try {
      await post(
        `/admin/shop/automation/${rule.game_id}/run`,
        { version: rule.version },
        queuedSyncSchema,
        "admin",
        () => alive.current,
      );
      if (alive.current) {
        setNotice(
          localizedText(
            "suppliers:automation.catalogRefreshRequestedCheckTheLatestResult",
            {
              defaultValue:
                "Catalog refresh requested. Check the latest result shortly.",
            },
          ),
        );
        changed();
      }
    } catch (cause) {
      if (alive.current) {
        setError(cause);
        if (denied(cause)) accessLost();
      }
    } finally {
      lock.current = false;
      if (alive.current) setBusy(false);
    }
  }
  return (
    <article className="shop-automation-game">
      <div className="shop-automation-heading">
        <h3>{rule.game}</h3>
        <span className="supplier-badge">
          {!rule.supported
            ? t("automation.notSupportedYet", {
                defaultValue: "Not supported yet",
              })
            : rule.enabled
              ? t("automation.automaticUpdatesOn", {
                  defaultValue: "Automatic updates on",
                })
              : t("automation.automationOff", {
                  defaultValue: "Automation off",
                })}
        </span>
      </div>
      {!rule.supported ? (
        <p className="quiet">
          <Trans
            i18n={i18n}
            t={t}
            i18nKey="automation.automaticMatchingIsNotAvailableForThis"
            defaults="Automatic matching is not available for this game yet. Manage its products individually in <link/>."
            values={{}}
            components={{
              link: (
                <Link to={`/admin/shop?game=${rule.game_id}`}>
                  {t("automation.shopProducts", {
                    defaultValue: "Shop products",
                  })}
                </Link>
              ),
            }}
          />
        </p>
      ) : null}
      {rule.supported && editing && (
        <div hidden={locked}>
          <AutomationEditor
            key={rule.game_id}
            rule={rule}
            changed={changed}
            close={(saved) => {
              if (saved)
                setNotice(
                  localizedText(
                    "suppliers:automation.automationSettingsSavedPurchasingControlsAreUnchanged",
                    {
                      defaultValue:
                        "Automation settings saved. Purchasing controls are unchanged.",
                    },
                  ),
                );
              close();
            }}
            accessLost={accessLost}
          />
        </div>
      )}
      {rule.supported && (!editing || locked) && (
        <>
          <p className="quiet">
            {t("automation.markupFixedPricesAndStaff", {
              defaultValue:
                "{{value}}% markup · Fixed prices and staff pauses stay unchanged.",
              value: centsText(String(rule.markup_bps)),
            })}
          </p>
          {rule.last_run_at && (
            <p className="quiet">
              <Trans
                i18n={i18n}
                t={t}
                i18nKey="automation.lastRun"
                defaults="Last run <content/>"
                values={{}}
                components={{
                  content: (
                    <time dateTime={rule.last_run_at}>
                      {shortTime(rule.last_run_at, undefined, locale)}
                    </time>
                  ),
                }}
              />
            </p>
          )}
          {rule.summary && (
            <dl className="shop-automation-counts">
              <div>
                <dt>
                  {t("automation.fazerCardsPublished", {
                    defaultValue: "FazerCards published",
                  })}
                </dt>
                <dd>{rule.summary.published}</dd>
              </div>
              <div>
                <dt>
                  {t("automation.fazerCardsUpdated", {
                    defaultValue: "FazerCards updated",
                  })}
                </dt>
                <dd>{rule.summary.updated}</dd>
              </div>
              <div>
                <dt>
                  {t("automation.needsAttention", {
                    defaultValue: "Needs attention",
                  })}
                </dt>
                <dd>{rule.summary.exceptions}</dd>
              </div>
              {rule.summary.nexus_updated !== undefined && (
                <div>
                  <dt>
                    {t("automation.nexusListingsUpdated", {
                      defaultValue: "Nexus listings updated",
                    })}
                  </dt>
                  <dd>{rule.summary.nexus_updated}</dd>
                </div>
              )}
            </dl>
          )}
          {!!rule.issue && (
            <p role="status">
              {t("automation.someProductsNeedAttentionOpenTheProduct", {
                defaultValue:
                  "Some products need attention. Open the product list to review their latest checks.",
              })}
            </p>
          )}
          <ErrorNotice error={error} />
          {notice && (
            <p role="status">{resolveLocalizedText(notice, t, locale)}</p>
          )}
          <div className="button-row">
            {!locked && (
              <>
                <button
                  ref={manage}
                  type="button"
                  className="button compact secondary"
                  disabled={busy || otherEditing}
                  onClick={() => {
                    setNotice("");
                    edit();
                  }}
                >
                  {t("automation.manageAutomation", {
                    defaultValue: "Manage automation",
                  })}
                </button>
                <Action
                  variant="secondary"
                  disabled={otherEditing || !rule.enabled}
                  onClick={() => void run()}
                  busy={busy}
                  busyLabel={t("automation.requestingRefresh", {
                    defaultValue: "Requesting refresh…",
                  })}
                >
                  {t("automation.refreshCatalogNow", {
                    defaultValue: "Refresh catalog now",
                  })}
                </Action>
              </>
            )}
            <Link
              className="button secondary"
              to={`/admin/shop?game=${rule.game_id}`}
            >
              {t("automation.viewProducts", { defaultValue: "View products" })}
            </Link>
          </div>
        </>
      )}
    </article>
  );
}
function AutomationEditor({
  rule,
  changed,
  close,
  accessLost,
}: {
  rule: AutomationRule;
  changed: () => void;
  close: (saved?: boolean) => void;
  accessLost: () => void;
}) {
  const { t } = useI18n("suppliers");
  const [savedVersion] = useState(rule.version);
  const stale = savedVersion !== rule.version;
  const [enabled, setEnabled] = useState(rule.enabled),
    [markup, setMarkup] = useState(centsText(String(rule.markup_bps)));
  const [templates, setTemplates] = useState(rule.templates),
    [titles, setTitles] = useState(rule.template_titles ?? {});
  const [chooser, setChooser] = useState<TemplateKind | null>(null),
    [error, setError] = useState<unknown>(null),
    [busy, setBusy] = useState(false);
  const alive = useRef(true),
    lock = useRef(false),
    triggers = useRef(new Map<TemplateKind, HTMLButtonElement>());
  const dirty =
    enabled !== rule.enabled ||
    markup !== centsText(String(rule.markup_bps)) ||
    JSON.stringify(templates) !== JSON.stringify(rule.templates);
  useRecordDraft(dirty, busy);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  function closeChooser() {
    const old = chooser;
    setChooser(null);
    if (old) requestAnimationFrame(() => triggers.current.get(old)?.focus());
  }
  async function save() {
    if (lock.current || stale) return;
    lock.current = true;
    setBusy(true);
    setError(null);
    try {
      const bps = markupBPS(markup);
      rejectInvalidFields(
        bps === null
          ? [
              {
                path: "markup_bps",
                message: localizedText(
                  "suppliers:automation.enterAMarkupFrom0To1000",
                  {
                    defaultValue: "Enter a markup from 0 to 1,000%.",
                  },
                ),
              },
            ]
          : [],
      );
      rejectInvalidFields(
        enabled && !Object.values(templates).some(Boolean)
          ? [
              {
                path: "templates",
                message: localizedText(
                  "suppliers:automation.chooseAtLeastOnePublishedProductTemplate",
                  {
                    defaultValue:
                      "Choose at least one published product template before enabling automation.",
                  },
                ),
              },
            ]
          : [],
      );
      await post(
        `/admin/shop/automation/${rule.game_id}`,
        { version: savedVersion, enabled, markup_bps: bps, templates },
        automationRuleSchema,
        "admin",
        () => alive.current,
      );
      if (alive.current) {
        changed();
        close(true);
      }
    } catch (cause) {
      if (alive.current) {
        setError(cause);
        if (denied(cause)) accessLost();
      }
    } finally {
      lock.current = false;
      if (alive.current) setBusy(false);
    }
  }
  return (
    <ActionFields error={error} busy={busy}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
      >
        {stale && (
          <p role="alert">
            {t("automation.automationSettingsChangedCancelThisEditAnd", {
              defaultValue:
                "Automation settings changed. Cancel this edit and reopen the latest settings before saving.",
            })}
          </p>
        )}
        <fieldset disabled={busy || stale}>
          <Check
            name="enabled"
            label={t(
              "automation.automaticallyPublishMatchingProductsAndUpdateTheir",
              {
                defaultValue:
                  "Automatically publish matching products and update their prices",
              },
            )}
            value={enabled}
            change={setEnabled}
          />
          <Text
            name="markup_bps"
            label={t("automation.defaultMarkup", {
              defaultValue: "Default markup (%)",
            })}
            value={markup}
            change={setMarkup}
            inputMode="decimal"
            help={t("automation.appliedToTheHighestEligibleSupplierCost", {
              defaultValue:
                "Applied to the highest eligible supplier cost. Individual fixed prices stay unchanged.",
            })}
          />
          <TemplateGroup>
            <p className="quiet">
              {t(
                "automation.onlySelectedProductKindsPublishAutomaticallyUnknown",
                {
                  defaultValue:
                    "Only selected product kinds publish automatically. Unknown requirements stay private for review.",
                },
              )}
            </p>
            {getTemplateKinds(t).map(([kind, label]) => {
              const selectedID = Object.entries(templates).find(
                ([key]) => key === kind,
              )?.[1];
              const selectedTitle = Object.entries(titles).find(
                ([key]) => key === kind,
              )?.[1];
              return (
                <div className="shop-automation-template" key={kind}>
                  <div>
                    <strong>{label}</strong>
                    {selectedID ? (
                      <Link to={`/admin/shop/${selectedID}`}>
                        {selectedTitle ??
                          t("automation.viewSavedPublishedTemplate", {
                            defaultValue: "View saved published template",
                          })}
                      </Link>
                    ) : (
                      <span className="quiet">
                        {t("automation.notConfigured", {
                          defaultValue: "Not configured",
                        })}
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    className="button secondary"
                    ref={(element) => {
                      if (element) triggers.current.set(kind, element);
                      else triggers.current.delete(kind);
                    }}
                    onClick={() => {
                      setChooser(kind);
                    }}
                  >
                    {t("automation.chooseTemplate", {
                      defaultValue: "Choose {{value}} template",
                      value: label.toLowerCase(),
                    })}
                  </button>
                  {selectedID && (
                    <button
                      type="button"
                      className="button secondary shop-automation-remove"
                      aria-label={t("automation.removeTemplate", {
                        defaultValue: "Remove {{value}} template",
                        value: label.toLowerCase(),
                      })}
                      onClick={() => {
                        setTemplates((old) =>
                          Object.fromEntries(
                            Object.entries(old).filter(([key]) => key !== kind),
                          ),
                        );
                      }}
                    >
                      {t("automation.remove", { defaultValue: "Remove" })}
                    </button>
                  )}
                </div>
              );
            })}
          </TemplateGroup>
        </fieldset>
        <p className="quiet">
          {t("automation.savingEnabledRulesAllowsMatchingNewProducts", {
            defaultValue:
              "Saving enabled rules allows matching new products to publish. Purchasing controls remain separate.",
          })}
        </p>
        <ErrorNotice error={error} />
        <div className="button-row">
          <Button
            type="submit"
            className="button"
            disabled={stale}
            busy={busy}
            busyLabel={t("automation.savingAutomation", {
              defaultValue: "Saving automation…",
            })}
          >
            {t("automation.saveAutomation", {
              defaultValue: "Save automation",
            })}
          </Button>
          <Action
            disabled={busy}
            onClick={() => {
              close();
            }}
            variant="secondary"
          >
            {t("automation.cancel", { defaultValue: "Cancel" })}
          </Action>
        </div>
      </form>
      {chooser && (
        <AutomationTemplate
          gameID={rule.game_id}
          label={templateKindLabel(chooser, t)}
          close={closeChooser}
          select={(id, title) => {
            setTemplates((old) => ({ ...old, [chooser]: id }));
            setTitles((old) => ({ ...old, [chooser]: title }));
            closeChooser();
          }}
        />
      )}
    </ActionFields>
  );
}

function TemplateGroup({ children }: { children: ReactNode }) {
  const { t, locale } = useI18n("suppliers");
  const id = useId();
  const validation = useContext(FieldValidation);
  const register = validation?.register;
  useEffect(
    () =>
      register?.({
        name: "templates",
        id,
        label: t("automation.artworkAndTermsTemplates", {
          defaultValue: "Artwork and terms templates",
        }),
      }),
    [register, id, t],
  );
  const error = fieldError(validation, "templates", t, locale);
  return (
    <fieldset
      id={id}
      className="shop-automation-templates"
      tabIndex={-1}
      aria-describedby={error ? `${id}-error` : undefined}
    >
      <legend>
        {t("automation.artworkAndTermsTemplates", {
          defaultValue: "Artwork and terms templates",
        })}
      </legend>
      {children}
      {error && (
        <p className="field-error" id={`${id}-error`}>
          {error}
        </p>
      )}
    </fieldset>
  );
}
