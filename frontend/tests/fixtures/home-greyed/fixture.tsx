// Production roots load the token layer first: it declares the cascade layer order.
import "../../../app/ui/tokens.css";
// Test-only fixture (card #456): the greyed hero tool and every shared field
// control inside a greyed region. No network, no account data.
import { createRoot } from "react-dom/client";
import { createBrowserRouter, RouterProvider } from "react-router";
import {
  configurationSchema,
  emptyField,
  type Field,
  type Release,
} from "../../../app/catalog/model";
import GreyedFrame from "../../../app/home/greyed-frame";
import { Greyed as MobileLegendsGreyed } from "../../../app/home/tools/tool-mobile-legends";
import { Greyed as WildRiftGreyed } from "../../../app/home/tools/tool-wild-rift";
import { wildRiftRelease } from "../wild-rift-catalog/release";
import { Greyed as WorldOfWarcraftGreyed } from "../../../app/home/tools/tool-world-of-warcraft";
import { Greyed as Dota2Greyed } from "../../../app/home/tools/tool-dota-2";
import { medalView } from "../home-dota/medals";
import { Greyed as LeagueGreyed } from "../../../app/home/tools/tool-league-of-legends";
import { Greyed as ValorantGreyed } from "../../../app/home/tools/tool-valorant";
import { toolViewFor } from "../../../app/home/tool-view";
import lol from "../lol-catalog/configuration.json";
import prepared from "../mlbb-catalog/configuration.json";
import wowPrepared from "../wow-catalog/configuration.json";
import { ToolField } from "../../../app/home/field-renderer";
import { stageFor } from "../../../app/home/stage";
import type { Game } from "../../../app/catalog/game-state";
import "../../../app/ui/base.css";
import "../../../app/ui/controls.css";
import "../../../app/styles.css";
import "../../../app/ui/design-system.css";
import "../../../app/catalog/discovery.css";
import "../../../app/home/home.css";

const options = ["one", "two", "three"].map((key) => ({
  key,
  label: `Option ${key}`,
  units: 0,
}));
const field = (key: string, type: string, extra: Partial<Field> = {}) =>
  ({ ...emptyField(key), label: key, type, ...extra }) as Field;
const ranks = {
  key: "ranks",
  label: "Ranks",
  kind: "rank",
  options: options.map((option) => ({ ...option, units: 4 })),
};
const game = {
  slug: "wild-rift",
  name: "Wild Rift",
  paused: false,
  capabilities: [],
} as unknown as Game;
const fields = [
  field("Radio cards", "radio", { options }),
  field("Several choices", "multiselect", { options }),
  field("Count", "integer", { min: "0", max: "10" }),
  field("Win rate", "win_rate", { min: "0", max: "100", unit: "%" }),
  field("Server", "select", { options }),
];

// Card #460: Mobile Legends' own greyed climb, its two regions.
const mlbb = {
  slug: "mobile-legends",
  name: "Mobile Legends",
  paused: false,
  capabilities: [],
} as unknown as Game;
const mlbbView = toolViewFor({
  id: "release-1",
  slug: "mobile-legends",
  configuration: configurationSchema.parse(prepared.configuration),
} as Release);

// Card #465: World of Warcraft's greyed board, cards and panel.
const wow = {
  slug: "world-of-warcraft",
  name: "World of Warcraft",
  paused: false,
  capabilities: [],
} as unknown as Game;
const wowView = toolViewFor({
  id: "release-wow",
  slug: "world-of-warcraft",
  configuration: configurationSchema.parse(wowPrepared.configuration),
} as Release);

// Card #461: Dota 2's greyed board, with published medals and without.
const dota = {
  slug: "dota-2",
  name: "Dota 2",
  paused: false,
  capabilities: [],
} as unknown as Game;

// Card #462: League of Legends' greyed ranked column, its three regions:
// radio cards, a plain radio list, the Now/Goal switch, the column's cells,
// the LP stepper and the disabled button.
const lolGame = {
  slug: "league-of-legends",
  name: "League of Legends",
  paused: false,
  capabilities: [],
} as unknown as Game;
const lolView = toolViewFor({
  id: "release-2",
  slug: "league-of-legends",
  configuration: lol,
} as unknown as Release);

function Page() {
  return (
    <main className="home-page wrap">
      <p id="state">Paused. Boosting is paused for Wild Rift.</p>
      <section aria-label="Shared frame, published">
        <GreyedFrame
          game={game}
          stage={stageFor("wild-rift")}
          climb={null}
          describedBy="state"
          primary={null}
          view={{
            slug: "wild-rift",
            config: { references: [ranks] as never },
            services: [
              {
                key: "rank_boost",
                name: "Rank boost",
                description: "",
                evaluator: "rank-v1",
                fields: [
                  field("from_rank", "rank", { reference: "ranks" }),
                  field("to_rank", "rank", { reference: "ranks" }),
                ],
                rules: [
                  {
                    key: "climb",
                    kind: "progression",
                    message: "",
                    from: "from_rank",
                    to: "to_rank",
                    from_units: "",
                    to_units: "",
                  },
                ],
              },
            ] as never,
          }}
        />
      </section>
      <section aria-label="Shared frame, blank">
        <GreyedFrame
          game={game}
          stage={stageFor("wild-rift")}
          climb={null}
          describedBy="state"
          primary={{
            label: "Browse accounts",
            to: "/games/wild-rift/accounts",
          }}
          view={null}
        />
      </section>
      <section aria-label="Mobile Legends" className="home-hero">
        <MobileLegendsGreyed
          game={mlbb}
          stage={stageFor("mobile-legends")}
          climb={null}
          describedBy="state"
          primary={null}
          view={mlbbView}
        />
      </section>
      <section aria-label="Wild Rift" className="home-hero">
        {/* Card #464: the thumb climb's one region, published, then blank. */}
        <WildRiftGreyed
          game={game}
          stage={stageFor("wild-rift")}
          climb={null}
          describedBy="state"
          primary={null}
          view={toolViewFor(wildRiftRelease)}
        />
        <WildRiftGreyed
          game={game}
          stage={stageFor("wild-rift")}
          climb={null}
          describedBy="state"
          primary={null}
          view={null}
        />
      </section>
      <section aria-label="World of Warcraft" className="home-hero">
        <WorldOfWarcraftGreyed
          game={wow}
          stage={stageFor("world-of-warcraft")}
          climb={null}
          describedBy="state"
          primary={null}
          view={wowView}
        />
      </section>
      {[medalView(), null].map((view) => (
        <section
          key={view ? "published" : "blank"}
          aria-label={`Dota 2, ${view ? "published" : "blank"}`}
          className="home-hero"
        >
          <Dota2Greyed
            game={dota}
            stage={stageFor("dota-2")}
            climb={null}
            describedBy="state"
            primary={null}
            view={view}
          />
        </section>
      ))}
      <section aria-label="League of Legends" className="home-hero">
        <LeagueGreyed
          game={lolGame}
          stage={stageFor("league-of-legends")}
          climb={null}
          describedBy="state"
          primary={null}
          view={lolView}
        />
      </section>
      <section aria-label="VALORANT" className="home-hero">
        {/* Card #463: the readout (outside the fieldset), the radio cards,
            the rank selects, the RR range and number field, the region. */}
        <ValorantGreyed
          game={{ ...game, slug: "valorant", name: "VALORANT" }}
          stage={stageFor("valorant")}
          climb={null}
          describedBy="state"
          primary={null}
          view={{
            slug: "valorant",
            config: {
              references: [ranks, { ...ranks, key: "regions" }] as never,
            },
            services: ["rank_boost", "duo_boost"].map((key) => ({
              key,
              name: key,
              description: "",
              evaluator: "pricing-v1",
              fields: [
                field("from_rank", "rank", {
                  reference: "ranks",
                  stage: "estimate",
                }),
                field("from_units", "integer", {
                  unit: "RR",
                  stage: "estimate",
                }),
                field("to_rank", "rank", {
                  reference: "ranks",
                  stage: "estimate",
                }),
                field("region", "select", {
                  reference: "regions",
                  stage: "estimate",
                }),
              ],
              rules: [
                {
                  key: "climb",
                  kind: "progression",
                  message: "",
                  from: "from_rank",
                  to: "to_rank",
                  from_units: "from_units",
                  to_units: "",
                },
              ],
            })),
          }}
        />
      </section>
      <section aria-label="Every field control">
        <fieldset className="tool-fieldset" disabled aria-describedby="state">
          <legend className="visually-hidden">Boosting for Wild Rift</legend>
          <div className="tool-greyed home-frame" data-greyed>
            {fields.map((item) => (
              <ToolField
                key={item.key}
                field={item}
                config={{ references: [] }}
              />
            ))}
            <div className="home-hero-actions">
              <button
                type="button"
                className="btn"
                data-variant="primary"
                data-size="lg"
                disabled
              >
                Build this boost
              </button>
            </div>
          </div>
        </fieldset>
      </section>
    </main>
  );
}

const root = document.getElementById("root");
if (!root) throw new Error("Missing fixture root");
createRoot(root).render(
  <RouterProvider
    router={createBrowserRouter([{ path: "*", element: <Page /> }])}
  />,
);
