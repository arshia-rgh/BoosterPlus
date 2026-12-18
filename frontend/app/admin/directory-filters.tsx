import { directoryState } from "./labels";
import { useI18n } from "../i18n/provider";
import { useSearchParams } from "../portal-router";
import { ListFilters, type FilterValues } from "../ui/list-filters";
export function directorySearch(raw: string): string {
  const input = new URLSearchParams(raw),
    out = new URLSearchParams();
  const customer = input.get("customer"),
    state = input.get("state"),
    after = input.get("after");
  if (
    customer &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(
      customer,
    )
  )
    out.set("customer", customer);
  if (
    state &&
    /^(pending|uploaded|queued|ready|rejected|deleted|active|suppressed|unsubscribed)$/.test(
      state,
    )
  )
    out.set("state", state);
  if (after && /^[a-zA-Z0-9_-]{1,180}$/.test(after)) out.set("after", after);
  return out.toString();
}
export function useDirectoryFilters() {
  const [params, setParams] = useSearchParams();
  const query = directorySearch(params.toString());
  const current = new URLSearchParams(query);
  return {
    query,
    after: current.get("after") ?? "",
    setAfter: (v: string) => {
      setParams((previous) => {
        const next = new URLSearchParams(directorySearch(previous.toString()));
        if (v) next.set("after", v);
        else next.delete("after");
        return next;
      });
    },
    /** Set one filter, on the latest URL: a pending search stays (#658). */
    apply: (key: "customer" | "state", value: string) => {
      setParams((previous) => {
        const next = new URLSearchParams({
          // Raw, as typed: an incomplete ID stays to be named as incomplete.
          customer: previous.get("customer") ?? "",
          state:
            new URLSearchParams(directorySearch(previous.toString())).get(
              "state",
            ) ?? "",
        });
        next.set(key, value);
        return next;
      });
    },
  };
}
const accountID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/**
 * Media and Alerts filters (04 §14.1 A, DESIGN §6.9 ListFilters): the
 * account ID is the search, status a grouped filter, applied values chips.
 */
export function DirectoryFilters({
  query,
  apply,
  states,
  customerLabel,
}: {
  query: string;
  apply: (customer: string, state: string) => void;
  states: readonly string[];
  customerLabel?: string;
}) {
  const { t } = useI18n("admin");
  const current = new URLSearchParams(query);
  const values: FilterValues = Object.fromEntries(
    (["customer", "state"] as const).flatMap((key) => {
      const value = current.get(key);
      return value ? [[key, value]] : [];
    }),
  );
  return (
    <ListFilters
      title={t("directoryFilters.filterThisList", {
        defaultValue: "Filter this list",
      })}
      values={values}
      search={{
        key: "customer",
        label:
          customerLabel ??
          t("admin:copy.customerID", { defaultValue: "Customer ID" }),
        maxLength: 36,
      }}
      fields={[
        {
          key: "state",
          label: t("admin:copy.status", { defaultValue: "Status" }),
          options: [
            ["", t("admin:copy.allStatuses", { defaultValue: "All statuses" })],
            ...states.map(
              (state) => [state, directoryState(state, t, true)] as const,
            ),
          ],
        },
      ]}
      validate={(next) => ({
        customer:
          next.customer && !accountID.test(next.customer)
            ? t(
                "admin:copy.enterACompleteAccountIDOrLeaveItBlankForAllAccounts",
                {
                  defaultValue:
                    "Enter a complete account ID, or leave it blank for all accounts.",
                },
              )
            : "",
      })}
      apply={(next) => {
        apply(next.customer ?? "", next.state ?? "");
      }}
    />
  );
}
export function mediaReturn(state: unknown): string | null {
  if (
    !state ||
    typeof state !== "object" ||
    !("mediaSearch" in state) ||
    typeof state.mediaSearch !== "string" ||
    state.mediaSearch.length > 2048
  )
    return null;
  const search = directorySearch(state.mediaSearch);
  return "/admin/media" + (search ? `?${search}` : "");
}
