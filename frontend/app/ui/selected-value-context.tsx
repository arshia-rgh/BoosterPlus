import { useLayoutEffect, useState } from "react";
import "./selected-value-context.css";

/** Opt in only when a shortened native selection has no adjacent full context. */
export function SelectedValueContext({
  selectId,
  value,
}: {
  selectId: string;
  value: string;
}) {
  const [text, setText] = useState("");
  useLayoutEffect(() => {
    const select = document.getElementById(selectId);
    if (!(select instanceof HTMLSelectElement)) return;
    let mounted = true;
    const measure = () => {
      if (!mounted) return;
      const selected = select.selectedOptions[0];
      if (!value || !selected || !select.getClientRects().length) {
        setText("");
        return;
      }
      // A one-option native clone includes the browser's own arrow/padding;
      // canvas text width alone cannot tell whether a native label fits.
      const probe = select.cloneNode(false) as HTMLSelectElement;
      probe.removeAttribute("id");
      probe.removeAttribute("name");
      probe.setAttribute("aria-hidden", "true");
      probe.tabIndex = -1;
      probe.classList.add("selected-value-measure");
      probe.append(selected.cloneNode(true));
      select.after(probe);
      const clipped =
        probe.getBoundingClientRect().width >
        select.getBoundingClientRect().width + 0.5;
      probe.remove();
      setText(clipped ? selected.label : "");
    };
    measure();
    const observer =
      typeof ResizeObserver === "undefined"
        ? undefined
        : new ResizeObserver(measure);
    observer?.observe(select);
    const mutations = new MutationObserver(measure);
    mutations.observe(select, {
      attributes: true,
      childList: true,
      characterData: true,
      subtree: true,
    });
    window.addEventListener("resize", measure);
    if ("fonts" in document) void document.fonts.ready.then(measure);
    return () => {
      mounted = false;
      observer?.disconnect();
      mutations.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [selectId, value]);
  // The native select already exposes its complete value to assistive tech.
  return (
    <span className="quiet selected-value-context" hidden={!text} aria-hidden>
      {text}
    </span>
  );
}
