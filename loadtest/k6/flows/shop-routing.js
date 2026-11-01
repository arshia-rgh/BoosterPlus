import { authenticated, recent, request, poll, requireValue } from "./engine.js";
import { poolMember } from "../lib/data.js";

const flow = "lifecycle_shop_routing";
const admin = (name, expect = [200]) => ({ portal: "admin", name, expect });

// A dedicated synthetic MLBB game and two imported simulator offers make a
// positive worker outcome observable independently of the rule's queue receipt.
export function shopRoutingLifecycle() {
  if (__ENV.LT_ISOLATED_EXCLUSIVE_WORKERS !== "1" || __ENV.LT_ALLOW_ISOLATED_PUBLICATION !== "1")
    throw new Error("Exclusive isolated publication is required for shop routing");
  const fixture = poolMember(flow, flow);
  authenticated("owner");
  recent();
  const base = `/api/v1/admin/shop/products/${fixture.id}`;
  const product = "/api/v1/admin/shop/products/{id}";
  const routing = product + "/routing";
  const path = base + "/routing";
  const initial = request(flow, "GET", path, null, admin(routing));
  requireValue(
    initial.game_id === fixture.game_id && !initial.saved,
    "fresh routing draft belongs to the synthetic game",
  );
  const query =
    "connection=" +
    encodeURIComponent(fixture.connection) +
    "&product=" +
    encodeURIComponent(fixture.product_id) +
    "&offer=" +
    encodeURIComponent(fixture.offer_id);
  const source = request(flow, "GET", path + "/source?" + query, null, admin(routing + "/source"));
  const ref = source.reference;
  requireValue(
    !source.blocked &&
      ref.connection === fixture.connection &&
      ref.product_id === fixture.product_id &&
      ref.offer_id === fixture.offer_id &&
      ref.import_id &&
      ref.connection_version > 0,
    "exact current imported offer reviewed",
  );
  const fields = ref.reviewed_fields;
  requireValue(
    fields.length === 2 &&
      ["player_id", "server_id"].every((id) =>
        fields.some((field) => field.id === id && field.required && !field.secret && !field.transient),
      ),
    "both synthetic top-up identifiers reviewed",
  );
  const input = {
    version: initial.version,
    identity: {
      game_id: fixture.game_id,
      edition: "Mobile Legends: Bang Bang",
      benefit: "diamonds",
      units: "86",
      region: "ID",
      delivery: "id",
      conditions: [],
    },
    fields,
    sources: [{ ...ref, inputs: fields.map((field) => ({ field_id: field.id, provider_field_id: field.id })) }],
    pricing: { markup_bps: 1500, override_minor: "" },
  };
  const refused = request(
    flow,
    "POST",
    path,
    { ...input, sources: [input.sources[0], input.sources[0]] },
    admin(routing, [422]),
  );
  requireValue(
    refused.code === "shop_invalid" && refused.issues?.some((i) => i.path === "routing.sources"),
    "multiple supplier offers rejected by the routing fence",
  );
  const saved = request(flow, "POST", path, input, admin(routing));
  requireValue(saved.saved && saved.sources.length === 1 && saved.version > initial.version, "single offer saved");
  request(flow, "POST", path, input, admin(routing, [409]));
  const adopted = request(
    flow,
    "POST",
    path + "/adopt",
    { version: saved.version, binding_id: fixture.id },
    admin(routing + "/adopt"),
  );
  requireValue(
    !adopted.current_release && !adopted.draft.reviewed && adopted.version > saved.version,
    "adoption changed only the unpublished draft",
  );
  const reviewed = request(
    flow,
    "POST",
    base + "/draft",
    { version: adopted.version, definition: { ...adopted.draft, reviewed: true } },
    admin(product + "/draft"),
  );
  const published = request(
    flow,
    "POST",
    base + "/publish",
    { version: reviewed.version },
    admin(product + "/publish"),
  );
  requireValue(published.current_release && published.state === "published", "template published in isolated catalog");
  qualifyAutomation(fixture);
  return true;
}

function qualifyAutomation(fixture) {
  const rulesPath = "/api/v1/admin/shop/automation";
  const rulePath = rulesPath + "/" + fixture.game_id;
  const ruleName = rulesPath + "/{game}";
  const current = request(flow, "GET", rulesPath, null, admin(rulesPath)).rules.find(
    (r) => r.game_id === fixture.game_id,
  );
  requireValue(current?.supported && current.version === 0 && !current.enabled, "fresh MLBB rule");
  const search = `/api/v1/games/${fixture.slug}/shop?q=172%20Diamonds`;
  const publicName = "/api/v1/games/{slug}/shop";
  const wantedTitle = "172 Diamonds · Indonesia";
  const originalPage = request(flow, "GET", search, null, { portal: "customer", name: publicName });
  requireValue(
    !originalPage.items.some((item) => item.definition.title === wantedTitle),
    "automatic listing is absent before enabling the rule",
  );
  const input = { version: current.version, enabled: true, markup_bps: 1500, templates: { diamonds: fixture.id } };
  const enabled = request(flow, "POST", rulePath, input, admin(ruleName));
  requireValue(
    enabled.enabled && enabled.version > current.version && enabled.templates.diamonds === fixture.id,
    "versioned rule uses the reviewed template",
  );
  try {
    request(flow, "POST", rulePath, input, admin(ruleName, [409]));
    const queued = request(
      flow,
      "POST",
      rulePath + "/run",
      { version: enabled.version },
      admin(ruleName + "/run", [202]),
    );
    requireValue(queued.queued === true, "automation job queued");
    const result = poll(
      flow,
      search,
      (page) => page.items.some((item) => item.definition.title === wantedTitle),
      { portal: "customer", name: publicName },
      180,
    );
    const matches = result.items.filter((item) => item.definition.title === wantedTitle);
    requireValue(
      matches.length === 1 && matches[0].id !== fixture.id && matches[0].release_id,
      "worker published the distinct 172-diamond offer exactly once",
    );
    poll(
      flow,
      rulesPath,
      (body) =>
        body.rules.some(
          (r) =>
            r.game_id === fixture.game_id &&
            r.enabled &&
            r.version === enabled.version &&
            r.last_run_at &&
            (r.summary?.published > 0 || r.summary?.updated > 0),
        ),
      admin(rulesPath),
      120,
    );
  } finally {
    recent();
    const disabled = request(
      flow,
      "POST",
      rulePath,
      { ...input, version: enabled.version, enabled: false },
      admin(ruleName),
    );
    requireValue(
      !disabled.enabled && disabled.version > enabled.version,
      "isolated automation disabled after the check",
    );
    request(flow, "POST", rulePath + "/run", { version: disabled.version }, admin(ruleName + "/run", [409]));
  }
}
