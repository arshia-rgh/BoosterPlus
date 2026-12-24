import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useI18n } from "../i18n/provider";
import {
  command,
  errorMessage,
  get,
  post,
  sessionSchema,
} from "../identity/api";
import { useShownUser } from "../identity/shown-user";
import { sessionEventMatches } from "../identity/portal";
import { useLocation, useNavigate } from "../portal-router";
import { Icon } from "../ui/icon";
import { favoriteSchema, favoritesSchema } from "./model";

type Saved = {
  /** False also while the sign-in is being read. */
  signedOut: boolean;
  /** Favorite ids by account. */
  ids: ReadonlyMap<string, string>;
  set: (listing: string, id: string) => void;
};
const SavedAccounts = createContext<Saved>({
  signedOut: false,
  ids: new Map(),
  set: () => {},
});

/** Reads once which accounts are saved, for every heart on the page. */
export function SavedAccountsProvider({ children }: { children: ReactNode }) {
  const [ids, setIds] = useState<ReadonlyMap<string, string>>(() => new Map());
  const [signedOut, setSignedOut] = useState(false);
  const [person, setPerson] = useState<string>();
  const [revision, setRevision] = useState(0);
  // A heart saves only for the person this page shows (#862).
  useShownUser("customer", person);
  useEffect(() => {
    const lifecycle = new AbortController();
    const left = () => lifecycle.signal.aborted;
    void (async () => {
      try {
        const session = await get("/auth/session", sessionSchema, "customer");
        if (left()) return;
        const known = !!session.user && !session.mfa_required;
        setSignedOut(!known);
        setPerson(session.user?.id);
        if (!known) {
          setIds(new Map());
          return;
        }
        // shortcut: the first 50 favorites; an older one shows as not saved
        // and saving it again is harmless. Filter by account when that matters.
        const list = await get("/me/favorites", favoritesSchema, "customer");
        if (!left())
          setIds(
            new Map(
              list.favorites
                .filter((item) => item.kind === "account")
                .map((item) => [item.package, item.id]),
            ),
          );
      } catch {
        // The hearts still save; only their first state is unknown.
      }
    })();
    return () => {
      lifecycle.abort();
    };
  }, [revision]);
  useEffect(() => {
    const changed = (event: Event) => {
      if (sessionEventMatches(event, "customer")) {
        setIds(new Map());
        setRevision((value) => value + 1);
      }
    };
    window.addEventListener("boosterplus:session-changed", changed);
    return () => {
      window.removeEventListener("boosterplus:session-changed", changed);
    };
  }, []);
  return (
    <SavedAccounts
      value={{
        signedOut,
        ids,
        set: (listing, id) => {
          setIds((current) => {
            const next = new Map(current);
            if (id) next.set(listing, id);
            else next.delete(listing);
            return next;
          });
        },
      }}
    >
      {children}
    </SavedAccounts>
  );
}

/** The heart on an account: saves it, or takes it out of the favorites. */
export function SaveAccountButton({
  listing,
  text = false,
}: {
  listing: { id: string; slug: string; product: { title: string } };
  /** With its word, in the buy card. */
  text?: boolean;
}) {
  const { t, locale } = useI18n("catalog");
  const { signedOut, ids, set } = useContext(SavedAccounts);
  const location = useLocation();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const lock = useRef(false);
  const id = ids.get(listing.id);
  async function press() {
    if (lock.current) return;
    if (signedOut) {
      await navigate(
        "/login?returnTo=" +
          encodeURIComponent(location.pathname + location.search),
      );
      return;
    }
    lock.current = true;
    setBusy(true);
    setError(null);
    try {
      if (id) {
        await command(`/me/favorites/${id}/remove`);
        set(listing.id, "");
      } else {
        const saved = await post(
          "/me/favorites",
          {
            kind: "account",
            slug: listing.slug,
            service: "",
            package: listing.id,
          },
          favoriteSchema,
        );
        set(listing.id, saved.id);
      }
    } catch (cause) {
      setError(cause);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <>
      <button
        type="button"
        className={text ? "ui-button save-account-text" : "save-account"}
        data-variant={text ? "text" : undefined}
        data-size={text ? "sm" : undefined}
        // The name stays; the pressed state says whether it is saved.
        aria-pressed={!!id}
        aria-busy={busy || undefined}
        aria-label={
          text
            ? undefined
            : t("favorites.saveThisAccount", {
                defaultValue: "Save this account: {{title}}",
                title: listing.product.title,
              })
        }
        onClick={() => void press()}
      >
        <Icon name={id ? "heart-fill" : "heart"} />
        {text &&
          (id
            ? t("favorites.saved", { defaultValue: "Saved" })
            : t("favorites.save", { defaultValue: "Save" }))}
      </button>
      {!!error && (
        <p className="save-account-error" role="alert">
          {errorMessage(error, t, locale)}
        </p>
      )}
    </>
  );
}
