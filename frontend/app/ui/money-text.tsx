/**
 * AB3 (D1): each "USD n" in a title takes the money style; the words around
 * it stay neutral. The text itself is unchanged.
 */
export function moneyText(text: string) {
  return text.split(/([−+-]?USD [\d,]+\.\d{2})/).map((part, index) =>
    index % 2 ? (
      <span key={index} className="money">
        {part}
      </span>
    ) : (
      part
    ),
  );
}
