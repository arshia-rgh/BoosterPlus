import { createContext, type ReactNode } from "react";

export type SignInScene = {
  /** The pictures behind the page (sign-in-art.tsx, loaded lazily). */
  art: (props: { paused: boolean; still: boolean }) => ReactNode;
  /** "Animated scenes: Off": one still picture and no Pause. */
  still: () => boolean;
};

/**
 * The customer sign-in art. Only the storefront root provides it, so the
 * admin and booster builds carry no scene code or scene preference
 * (check-scene-budget.mjs --boundary).
 */
export const SignInSceneContext = createContext<SignInScene | null>(null);
