import { createContext } from "react";

/** The accounts a game features now, for its Accounts page to draw as cards. */
export const FeaturedAccounts = createContext<readonly string[]>([]);
