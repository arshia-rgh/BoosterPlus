// Production roots load the token layer first: it declares the cascade
// layer order and the colour, spacing and z-index tokens. Every root also
// renders the site chrome, which carries the base .icon size.
import "../../../app/ui/tokens.css";
import "../../../app/ui/base.css";
import "../../../app/ui/controls.css";
import "../../../app/ui/site-chrome.css";
// Isolated draft-navigation example. No backend or financial action exists here.
import { useState } from "react";
import { createRoot } from "react-dom/client";
import {
  createBrowserRouter,
  RouterProvider,
  Link,
  useSearchParams,
} from "react-router";
import { RecordDraftBoundary } from "../../../app/ui/record-drafts";
import { WorkspaceDialog } from "../../../app/ui/detail-dialog";
import { FormDialog, useFormGuard } from "../../../app/support/forms/dialog";
import "../../../app/styles.css";
import "../../../app/ui/design-system.css";
import "../../../app/support/forms/forms.css";
function Draft({
  busy,
  setBusy,
}: {
  busy: boolean;
  setBusy: (value: boolean) => void;
}) {
  const [note, setNote] = useState("");
  useFormGuard(!!note, busy);
  return (
    <>
      <label>
        Decision note
        <textarea
          value={note}
          onChange={(event) => {
            setNote(event.target.value);
          }}
        />
      </label>
      <button
        type="button"
        onClick={() => {
          setBusy(!busy);
        }}
      >
        {busy ? "Finish simulated pending state" : "Simulate pending state"}
      </button>
    </>
  );
}
function Review() {
  const [params] = useSearchParams(),
    [open, setOpen] = useState(false),
    [busy, setBusy] = useState(false);
  return (
    <>
      <h1>Review workspace</h1>
      <button
        type="button"
        onClick={() => {
          setOpen(true);
        }}
      >
        Open review
      </button>
      {params.get("kind") === "form" ? (
        open && (
          <FormDialog
            title="Private settings"
            close={() => {
              setOpen(false);
            }}
            header={<></>}
          >
            <Draft busy={busy} setBusy={setBusy} />
          </FormDialog>
        )
      ) : (
        <WorkspaceDialog
          title="Delivery review"
          open={open}
          onClose={() => {
            setOpen(false);
          }}
          busy={busy}
        >
          <Draft busy={busy} setBusy={setBusy} />
        </WorkspaceDialog>
      )}
    </>
  );
}
const root = document.getElementById("root");
if (!root) throw Error("Missing fixture root");
createRoot(root).render(
  <RouterProvider
    router={createBrowserRouter([
      {
        path: "/",
        element: (
          <main>
            <h1>Outside workspace</h1>
            <Link to="/record?kind=workspace">Open delivery workspace</Link>
            <Link to="/record?kind=form">Open settings workspace</Link>
          </main>
        ),
      },
      {
        path: "/record",
        element: (
          <main>
            <RecordDraftBoundary record="review">
              <Review />
            </RecordDraftBoundary>
          </main>
        ),
      },
    ])}
  />,
);
