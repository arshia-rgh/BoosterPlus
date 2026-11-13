import { Fragment } from "react";
import "./title-text.css";

/**
 * A "Part · Part" title whose "·" stays on the line of the word before it,
 * so a wrapped line never starts with the separator ("55 Diamonds ·" /
 * "Global"). The text, and so the accessible name, is unchanged.
 */
export function TitleText({ text }: { text: string }) {
  const parts = text.split(/\s+·\s+/);
  return (
    <>
      {parts.map((part, index) => {
        if (index === parts.length - 1)
          return <Fragment key={index}>{part}</Fragment>;
        const split = /^(.*?)(\S+)$/s.exec(part);
        return (
          <Fragment key={index}>
            {split?.[1] ?? ""}
            <span className="title-glue">
              {(split?.[2] ?? part) + " ·"}
            </span>{" "}
          </Fragment>
        );
      })}
    </>
  );
}
