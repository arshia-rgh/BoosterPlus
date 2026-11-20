import { useI18n } from "../i18n/provider";
import { useState, type ReactNode } from "react";
import { Disclosure } from "../ui/primitives/disclosure";

/** Sections stay mounted so closing one cannot discard an article draft. */
export function ArticleGroup({
  title,
  summary,
  problems = "",
  children,
}: {
  title: string;
  summary: string;
  problems?: string;
  children: ReactNode;
}) {
  const { t } = useI18n("news");
  const [open, setOpen] = useState(Boolean(problems));
  // New problems open the group (again); fixing them leaves it as it is.
  const [seenProblems, setSeenProblems] = useState(problems);
  if (problems !== seenProblems) {
    setSeenProblems(problems);
    if (problems) setOpen(true);
  }
  return (
    <Disclosure
      className="news-editor-group"
      open={open}
      onToggle={setOpen}
      summary={
        <>
          <strong>{title}</strong>
          <span>
            {problems
              ? t("news:messages.needsAttention", {
                  defaultValue: "Needs attention · {{summary}}",
                  summary,
                })
              : summary}
          </span>
        </>
      }
    >
      <div>{children}</div>
    </Disclosure>
  );
}
