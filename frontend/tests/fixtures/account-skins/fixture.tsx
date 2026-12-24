// Mirror root.tsx: the token layer loads first and declares the cascade
// layer order that every other stylesheet relies on (DESIGN.md §13).
import "../../../app/ui/tokens.css";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";
import { SellAccountDialog } from "../../../app/submissions/sell-dialog";
import {
  configurationSchema,
  emptyConfiguration,
} from "../../../app/catalog/model";
import type { Submission } from "../../../app/submissions/model";
import type { SellStep } from "../../../app/submissions/sell-dialog";
import configuration from "./configuration.json";
import "../../../app/ui/base.css";
import "../../../app/ui/controls.css";
import "../../../app/styles.css";
// The root layout's SiteFooter brings the shared icon and chrome rules.
import "../../../app/ui/site-chrome.css";
import "../../../app/ui/design-system.css";
import "../../../app/ui/champagne.css";
import "../../../app/ui/workspace.css";
// `?step=review&total=0` opens a filled form for rendered review.
const params = new URLSearchParams(location.search);
const total = params.get("total");
const value: Submission = {
  submission: {
    id: "synthetic-submission",
    version: 1,
    title: "My Mobile Legends account",
    game: "Mobile Legends",
    slug: "mobile-legends",
    state: "draft",
    created_at: "2026-10-23T00:00:00Z",
    updated_at: "2026-10-23T00:00:00Z",
  },
  offer: {
    id: "synthetic-release",
    game_id: "synthetic-game",
    slug: "mobile-legends",
    version: 301,
    configuration: configurationSchema.parse({
      ...emptyConfiguration("Mobile Legends"),
      ...configuration,
    }),
    paused: false,
    created_at: "2026-10-23T00:00:00Z",
  },
  answers:
    total === null
      ? {}
      : {
          attribute_1: "125",
          attribute_2: "option_28",
          attribute_4: "option_8",
          total_skins: total,
          attribute_5: "1500",
          selling_point: "Rare collector skins and a strong ranked record.",
          ...(total === "0"
            ? {}
            : {
                attribute_3: {
                  groups: [
                    {
                      category: "option_1",
                      count: "2",
                      names: ["Aldous", "Yu Zhong"],
                    },
                    ...(params.has("groups")
                      ? [
                          {
                            category: "option_2",
                            count: "3",
                            names: ["Ling", "Fanny", "Gusion"],
                          },
                        ]
                      : []),
                  ],
                },
              }),
        },
  ownership_notes: "",
  ownership_declared: false,
  ownership_statement: "authority",
  note: "",
  conversation_id: "synthetic-thread",
  media: [],
};
const root = document.getElementById("root");
if (!root) throw new Error("Missing fixture root");
createRoot(root).render(
  <BrowserRouter>
    <main
      className="catalog-page"
      style={{ maxWidth: 960, margin: "auto", padding: "1rem" }}
    >
      <h1>Sell your account</h1>
      <SellAccountDialog
        release={null}
        value={value}
        initialStep={(params.get("step") ?? "account") as SellStep}
        onClose={() => {}}
        onSubmitted={() => {}}
      />
    </main>
  </BrowserRouter>,
);
