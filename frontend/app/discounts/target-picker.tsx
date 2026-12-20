import { useI18n } from "../i18n/provider";
import type { Translator } from "../i18n/runtime";
import { useCallback, useContext, useEffect, useId, useState } from "react";
import { errorMessage } from "../identity/api";
import { FieldValidation, fieldError } from "../ui/form-validation";
import { Button } from "../ui/primitives";
import {
  disabledReason,
  fallbackTitle,
  kindLabel,
  loadTargets,
  priceText,
  targetRef,
  type Picked,
  type TargetKind,
  type TargetView,
} from "./admin-model";

type Results = {
  signature: string;
  request: string;
  items: TargetView[];
  next: string;
  error: unknown;
};

/**
 * Searchable item picker. One kind per list; seller-owned listings arrive
 * disabled from the server and stay unselectable here.
 */
export function TargetPicker({
  name,
  legend,
  kinds,
  kind,
  changeKind,
  picked,
  change,
  max,
  game = "",
  lockKind = false,
  browse = true,
  learn,
}: {
  name: "items" | "exclusions";
  legend: string;
  kinds: readonly TargetKind[];
  kind: TargetKind;
  changeKind: (kind: TargetKind) => void;
  picked: readonly Picked[];
  change: (picked: Picked[]) => void;
  max: number;
  game?: string;
  lockKind?: boolean;
  learn?: (views: readonly TargetView[]) => void;
  /** Optional lists (exclusions) stay collapsed until staff search. */
  browse?: boolean;
}) {
  const { t, locale, formatNumber } = useI18n("discounts");
  const id = useId();
  const validation = useContext(FieldValidation);
  const register = validation?.register;
  const error = fieldError(validation, name, t, locale);
  const searchRef = useCallback(
    (input: HTMLInputElement | null) => {
      if (input && register) return register({ name, id, label: legend });
    },
    [register, name, id, legend],
  );
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [after, setAfter] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [results, setResults] = useState<Results>({
    signature: "",
    request: "",
    items: [],
    next: "",
    error: null,
  });
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setQuery(search);
    }, 300);
    return () => {
      window.clearTimeout(timer);
    };
  }, [search]);
  const signature = `${kind}|${game}|${query}`;
  const request = `${signature}|${after}|${String(attempt)}`;
  const idle = !browse && !query.trim();
  useEffect(() => {
    if (idle) return;
    let active = true;
    loadTargets(kind, query, after, game)
      .then((page) => {
        if (!active) return;
        learn?.(page.items);
        setResults((old) => ({
          signature,
          request,
          items:
            after && old.signature === signature
              ? [...old.items, ...page.items]
              : page.items,
          next: page.next,
          error: null,
        }));
      })
      .catch((cause: unknown) => {
        if (active)
          setResults((old) => ({
            ...old,
            signature,
            request,
            error: cause,
          }));
      });
    return () => {
      active = false;
    };
    // `learn` is a stable label registry; re-running on identity changes would refetch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind, game, query, after, signature, request, idle]);
  const loading = results.request !== request;
  const shown = results.signature === signature ? results.items : [];
  const chosen = new Set(picked.map((item) => targetRef(item.target)));
  const full = picked.length >= max;
  const kindName = kindLabel(kind, true, t).toLowerCase();
  return (
    <fieldset className="discount-picker" aria-describedby={`${id}-count`}>
      <legend>{legend}</legend>
      {kinds.length > 1 && (
        <div
          className="discount-segmented"
          role="radiogroup"
          aria-label={t("targetPicker.itemType", { defaultValue: "Item type" })}
        >
          {kinds.map((option) => {
            const locked = lockKind && picked.length > 0 && option !== kind;
            return (
              <label key={option} data-checked={option === kind || undefined}>
                <input
                  type="radio"
                  name={`${id}-kind`}
                  checked={option === kind}
                  disabled={locked}
                  onChange={() => {
                    setAfter("");
                    changeKind(option);
                  }}
                />
                {kindLabel(option, true, t)}
              </label>
            );
          })}
        </div>
      )}
      {lockKind && picked.length > 0 && kinds.length > 1 && (
        <p className="discount-hint">
          {t("targetPicker.oneItemTypePerDiscountRemoveThe", {
            defaultValue:
              "One item type per discount. Remove the chosen items to pick another type.",
          })}
        </p>
      )}
      <div className="ui-field">
        <label htmlFor={id}>
          {t("targetPicker.searchKind", {
            defaultValue: "Search {{kind}}",
            kind: kindName,
          })}
        </label>
        <input
          ref={searchRef}
          id={id}
          type="search"
          value={search}
          maxLength={80}
          autoComplete="off"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          onChange={(event) => {
            setAfter("");
            setSearch(event.target.value);
          }}
        />
        {error && (
          <p className="field-error" id={`${id}-error`}>
            {error}
          </p>
        )}
      </div>
      {idle ? null : results.error && !loading ? (
        <p role="alert" className="discount-inline-error">
          {errorMessage(results.error, t, locale)}{" "}
          <Button
            variant="text"
            onClick={() => {
              setAttempt((value) => value + 1);
            }}
          >
            {t("targetPicker.tryAgain", { defaultValue: "Try again" })}
          </Button>
        </p>
      ) : (
        <>
          {!loading && shown.length === 0 && (
            <p className="discount-hint">
              {t("targetPicker.noMatching", {
                defaultValue: "No matching {{kind}}.",
                kind: kindName,
              })}
            </p>
          )}
          <ul
            className="discount-picker-results"
            aria-label={t("targetPicker.results", {
              defaultValue: "{{legend}} results",
              legend,
            })}
          >
            {shown.map((view) => {
              const ref = targetRef(view.target);
              const checked = chosen.has(ref);
              const blocked = view.disabled || (!checked && full);
              return (
                <li key={ref}>
                  <label
                    className="discount-option"
                    data-disabled={blocked || undefined}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={blocked}
                      onChange={() => {
                        validation?.correct(name);
                        change(
                          checked
                            ? picked.filter(
                                (item) => targetRef(item.target) !== ref,
                              )
                            : [
                                ...picked,
                                { target: view.target, title: view.title },
                              ],
                        );
                      }}
                    />
                    <strong>{view.title}</strong>
                    <small>
                      {gameDetail(
                        t,
                        view.game_name,
                        view.disabled
                          ? disabledReason(view.reason, t)
                          : priceText(view.currency, view.amount_minor, locale),
                      )}
                    </small>
                  </label>
                </li>
              );
            })}
          </ul>
          {loading && (
            <p role="status" className="discount-hint">
              {t("targetPicker.loadingKind", {
                defaultValue: "Loading {{kind}}…",
                kind: kindName,
              })}
            </p>
          )}
          {!!results.next && !loading && results.signature === signature && (
            <Button
              variant="secondary"
              onClick={() => {
                setAfter(results.next);
              }}
            >
              {t("targetPicker.moreKind", {
                defaultValue: "More {{kind}}",
                kind: kindName,
              })}
            </Button>
          )}
        </>
      )}
      <p className="discount-hint" id={`${id}-count`}>
        {t(full ? "targetPicker.fullCount" : "targetPicker.chosenCount", {
          defaultValue: full
            ? "{{chosen}} of {{max}} chosen. Remove one to choose another."
            : "{{chosen}} of {{max}} chosen.",
          chosen: formatNumber(picked.length),
          max: formatNumber(max),
        })}
      </p>
      {picked.length > 0 && (
        <ul
          className="discount-chips"
          aria-label={t("targetPicker.chosenLegend", {
            defaultValue: "Chosen {{legend}}",
            legend,
          })}
        >
          {picked.map((item) => (
            <li key={targetRef(item.target)}>
              <span>
                {item.generatedTitle
                  ? fallbackTitle(item.target, t)
                  : item.title}
              </span>
              <button
                type="button"
                aria-label={t("targetPicker.remove", {
                  defaultValue: "Remove {{title}}",
                  title: item.generatedTitle
                    ? fallbackTitle(item.target, t)
                    : item.title,
                })}
                onClick={() => {
                  change(
                    picked.filter(
                      (other) =>
                        targetRef(other.target) !== targetRef(item.target),
                    ),
                  );
                }}
              >
                <span aria-hidden="true">✕</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </fieldset>
  );
}

/** "Game · price or reason" as one message; either part may be missing. */
function gameDetail(t: Translator, game: string | undefined, detail: string) {
  return game && detail
    ? t("targetPicker.gameDetail", {
        defaultValue: "{{game}} · {{detail}}",
        game,
        detail,
      })
    : game || detail;
}
