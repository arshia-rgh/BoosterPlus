/** Small decorative media glyphs; text labels always carry the meaning. */
export function MediaGlyph({
  kind,
}: {
  kind: "image" | "video" | "play" | "warning" | "expand";
}) {
  return (
    <svg
      className="media-glyph"
      viewBox="0 0 28 28"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {kind === "image" && (
        <>
          <rect x="3" y="5" width="22" height="18" rx="3" />
          <circle cx="10" cy="11" r="2" />
          <path d="m4 21 7-7 5 5 3-3 6 6" />
        </>
      )}
      {kind === "video" && (
        <>
          <rect x="2.5" y="6" width="17" height="16" rx="3" />
          <path d="m19.5 12 6-3.5v11l-6-3.5" />
        </>
      )}
      {kind === "play" && (
        <path d="M9 6.5v15l12-7.5Z" fill="currentColor" stroke="none" />
      )}
      {kind === "expand" && (
        <path d="M10 4H4v6m14-6h6v6M10 24H4v-6m14 6h6v-6" />
      )}
      {kind === "warning" && (
        <>
          <path d="M14 3.5 26 24H2Z" />
          <path d="M14 11v6m0 3.2v.3" />
        </>
      )}
    </svg>
  );
}
