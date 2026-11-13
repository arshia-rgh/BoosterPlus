import { type ReactNode, type SubmitEvent } from "react";
import { Disclosure } from "./primitives/disclosure";
import "./filter-disclosure.css";

/** Opt-in presentation for the approved list families. Callers own every query and draft. */
export function FilterDisclosure({
  search,
  searchLabel,
  children,
  applied,
  count,
  dirty,
  onSubmit,
  alwaysVisible,
  searchButtonText = searchLabel,
  applyLabel = "Apply filters",
}: {
  search: ReactNode;
  searchLabel: string;
  children: ReactNode;
  applied: string[];
  count: number;
  dirty: boolean;
  onSubmit: (event: SubmitEvent<HTMLFormElement>) => void;
  alwaysVisible?: ReactNode;
  searchButtonText?: string;
  applyLabel?: string;
}) {
  return (
    <form className="compact-list-filters" onSubmit={onSubmit}>
      {alwaysVisible}
      <div className="compact-filter-search">
        {search}
        <button className="button compact" type="submit">
          {searchButtonText}
        </button>
      </div>
      <Disclosure
        className="compact-filter-disclosure"
        summary={`Filters${count > 0 ? ` (${String(count)})` : ""}`}
      >
        <div className="compact-filter-fields">{children}</div>
        <button className="button compact" type="submit">
          {applyLabel}
        </button>
      </Disclosure>
      {dirty && (
        <p className="quiet compact-filter-draft" role="status">
          Filter edits are not applied yet.
        </p>
      )}
      {applied.length > 0 && (
        <ul className="compact-filter-criteria" aria-label="Applied filters">
          {applied.map((criterion) => (
            <li key={criterion}>{criterion}</li>
          ))}
        </ul>
      )}
    </form>
  );
}
