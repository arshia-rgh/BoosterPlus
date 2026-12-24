import { useState } from "react";
import type { OrderReview } from "./model";

/** One purchase's review on a page: whether it changed elsewhere, and whether
    what the buyer typed outlives the refresh that follows (DESIGN §8.5). */
export function useReviewDraft(value: OrderReview | null, reload: () => void) {
  const live = `${value?.policy?.release_id ?? ""}-${String(value?.review?.review.version ?? 0)}`;
  const [dirty, setDirty] = useState(false);
  const [sending, setSending] = useState(false);
  const [held, setHeld] = useState<{
    live: string;
    key: string;
    kept: boolean;
    refused: OrderReview | null;
  }>({ live, key: live, kept: false, refused: null });
  // Whatever brought the newer review here, text being typed outlives it.
  if (held.live !== live)
    setHeld({ ...held, live, kept: dirty, key: dirty ? held.key : live });
  return {
    /** The editor's key: a new revision opens a fresh form unless kept. */
    key: held.key,
    /** The text on the page was typed over an older saved review. */
    kept: held.kept,
    dirty,
    /** The server refused this read of the review; only a newer one helps. */
    conflict: !!value && held.refused === value,
    refused: () => {
      setHeld((current) => ({ ...current, refused: value }));
    },
    typed: setDirty,
    /** A send is on its way; a withdrawal waits for its answer. */
    sending,
    setSending,
    refresh: reload,
    /** This buyer's own save: the next revision is theirs, so start fresh. */
    release: () => {
      setDirty(false);
    },
  };
}
export type ReviewDraft = Pick<
  ReturnType<typeof useReviewDraft>,
  | "kept"
  | "conflict"
  | "refused"
  | "typed"
  | "refresh"
  | "sending"
  | "setSending"
>;
