import { createContext, type ComponentType, type ReactNode } from "react";
import type { Session } from "./api";
export interface FrameProps {
  session: Session | null;
  /**
   * Round 13 (M1): the page's session read hasn't answered yet (every route
   * mounts its own identity, so this is true for a moment on each
   * navigation). Not set on the sign-in page, after a failed read or while
   * a signed-out visitor is being sent to sign-in.
   */
  pending?: boolean;
  /** The session read failed: who is signed in is unknown, not "nobody". */
  failed?: boolean;
  title: string;
  children: ReactNode;
  navigation?: ReactNode;
}
export const IdentityFrame = createContext<ComponentType<FrameProps>>(
  ({ children, navigation }) => (
    <>
      {navigation}
      {children}
    </>
  ),
);

export const AuthorizedIdentity = createContext<{
  session: Session;
  refresh: () => Promise<void>;
} | null>(null);
