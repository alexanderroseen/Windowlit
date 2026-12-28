// The panel for a draft: what is chosen comes first, the draft itself (name, new, remove, download) is folded away last.
import test from "node:test";
import assert from "node:assert/strict";
globalThis.self ??= globalThis; globalThis.location ??= { search: "", hash: "", pathname: "/" }; globalThis.localStorage ??= {};
Object.defineProperty(globalThis, "navigator", { value: { userAgent: "test" }, configurable: true });
const { default: Plan } = await import(new URL("../custom_components/windowlit/www/windowlit/fn/planning.js", import.meta.url).href);
const sofa = (id) => ({ id, type: "sofa", nameLabel: "Sofa", x: 0, z: 0, y: 0, b: 2.2, d: 0.9, h: 0.8, rotation: 0 }), deck = (id, nameLabel) => ({ id, nameLabel, move: {}, freshOnes: [sofa("f" + id)] });
const panel = (drafts, over = {}) => { const indoor = { innerHTML: "", querySelector: () => null, querySelectorAll: () => [], contains: () => false }; const p = Object.assign(Object.create(Plan), { k: { shadowRoot: { activeElement: null } }, admin: true, modeKey: "draft", selected: null, step: 0.1, U: { v: 1, active: drafts[0].id, draft: drafts }, matList: [], indoor, last: true }, over); p.draw(); return indoor.innerHTML; };
const order = (html, ...parts) => { const at = parts.map((x) => html.indexOf(x)); assert.ok(at.every((x) => x >= 0), "missing: " + parts.filter((_, i) => at[i] < 0)); assert.deepEqual(at, [...at].sort((a, b) => a - b), parts.join(" → ")); };

test("the chosen thing is above what can be added, the changes and the draft itself", () => {
  order(panel([deck("a", "Deck")], { selected: "n:fa" }), 'data-act="arrow"', 'data-act="add"', 'data-d="utk"', 'data-d="draft"', 'id="plnamn"', 'data-act="taborturk"');
});
test("the draft is chosen from a list only when there are several, and that list is always in sight", () => {
  assert.doesNotMatch(panel([deck("a", "Deck")]), /id="plutk"/);
  order(panel([deck("a", "Deck"), deck("b", "Lawn")]), 'id="plutk"', 'data-act="add"', 'data-d="draft"');
});
test("the draft itself is folded away until it is opened, and stays open when the panel is drawn again", () => {
  assert.match(panel([deck("a", "A <b>")]), /<details class="ovlista" data-d="draft"><summary>[^<]*: A &lt;b&gt;<\/summary>/);
  assert.match(panel([deck("a", "Deck")], { draftOpen: true }), /<details class="ovlista" open data-d="draft">/);
});
