import "./product-notices.css";

/** Server-derived product restrictions; never infer a supplier from a title. */
export function ProductNotices({
  notices,
}: {
  notices?: string[] | undefined;
}) {
  if (!notices?.length) return null;
  return (
    <div
      className="shop-product-notices"
      role="note"
      aria-label="Account restrictions"
    >
      <strong>Account restrictions</strong>
      {notices.map((notice) => (
        <p key={notice}>{notice}</p>
      ))}
    </div>
  );
}
