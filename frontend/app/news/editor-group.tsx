import { useEffect, useRef, type ReactNode } from "react";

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
  const element = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    if (problems && element.current) element.current.open = true;
  }, [problems]);
  return (
    <details className="news-editor-group" ref={element}>
      <summary>
        <strong>{title}</strong>
        <span>
          {problems ? "Needs attention · " : ""}
          {summary}
        </span>
      </summary>
      <div>{children}</div>
    </details>
  );
}
