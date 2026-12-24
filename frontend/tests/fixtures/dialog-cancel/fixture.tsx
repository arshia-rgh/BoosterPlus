import "../../../app/ui/tokens.css";
import "../../../app/ui/base.css";
import "../../../app/ui/controls.css";
// The shared dialog alone: what asks which dialog to close. No backend here.
import { useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { Dialog } from "../../../app/ui/primitives/dialog";

function Fixture() {
  const [inner, setInner] = useState(false);
  const [asks, setAsks] = useState(false);
  const [asking, setAsking] = useState(false);
  const stay = useRef<HTMLButtonElement>(null);
  const [heard, setHeard] = useState<string[]>([]);
  const hear = (event: string) => {
    setHeard((events) => [...events, event]);
  };
  return (
    <>
      <Dialog
        title="Outer"
        onCancel={() => {
          hear("outer cancel");
          if (asks) setAsking(true);
        }}
        onClose={() => {
          hear("outer close");
        }}
      >
        <label>
          Proof <input type="file" />
        </label>
        <button
          type="button"
          onClick={() => {
            setInner(true);
          }}
        >
          Open inner
        </button>
        <button
          type="button"
          onClick={() => {
            setAsks(true);
          }}
        >
          Ask before closing
        </button>
        <output aria-label="Heard">{heard.join(", ")}</output>
        <Dialog
          open={inner}
          title="Inner"
          closeLabel="Close inner"
          returnFocus
          onCancel={() => {
            hear("inner cancel");
            setInner(false);
          }}
          onClose={() => {
            hear("inner close");
          }}
        >
          Text
        </Dialog>
      </Dialog>
      {asking && (
        <Dialog
          aria-label="Question"
          initialFocus={stay}
          returnFocus
          onCancel={() => {
            setAsking(false);
          }}
        >
          <button type="button">Leave</button>
          <button
            ref={stay}
            type="button"
            onClick={() => {
              setAsking(false);
            }}
          >
            Stay
          </button>
        </Dialog>
      )}
    </>
  );
}
const root = document.getElementById("root");
if (root) createRoot(root).render(<Fixture />);
