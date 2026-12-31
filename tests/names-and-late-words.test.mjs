// Four pieces that touch the same words and the same drawing tool, together in Swedish, English and Portuguese: the current of the phases, what a contact is by its name, the walls in the home binder, and a language file that comes after the page.
// Portuguese has names of doors and windows in its own file (fn/names/pt.json) and no texts in the product, so the few texts are given here. No browser.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { El, body } from "./dashboard-page.mjs";

const SV = new URL("../../lang/sv.json", import.meta.url), W = "../custom_components/windowlit/www/windowlit/", F = new URL(W + "fn/", import.meta.url), at = (f) => import(W + "fn/" + f), rest = async () => { for (let i = 0; i < 12; i++) await new Promise((r) => setTimeout(r)); };
globalThis.MutationObserver ??= class { observe() {} disconnect() {} takeRecords() {} };
const PACKS = { sv: existsSync(SV) ? JSON.parse(readFileSync(SV, "utf8")) : null, pt: { "Door": "Porta", "Hall": "Entrada", "Kitchen": "Cozinha", "{a} between {b} and {c}": "{a} entre {b} e {c}", "Door between {a} and {b}": "Porta entre {a} e {b}", "Wall {n}: {a} / {b}": "Parede {n}: {a} / {b}", "window sensor": "sensor de janela", "door sensor": "sensor de porta", "opening sensor": "sensor de abertura", "Note": "Nota", "Close": "Fechar", "Save": "Guardar" } };
let gate = null; globalThis.fetch = async (u) => { const s = String(u), n = /\/names\/(\w+)\.json/.exec(s), l = /lang\/(\w+)\.json/.exec(s); if (n) return new Response(readFileSync(new URL(`names/${n[1]}.json`, F))); if (l) { if (gate) await gate; return { ok: !!PACKS[l[1]], json: async () => PACKS[l[1]] }; } return { ok: false, status: 404 }; };
const L = await at("lang.js"), N = await at("home-words.js"), P = await at("system/phases.js"), I = await at("item-names.js"), A = await at("away.js"), WV = await at("wall-record-view.js"), WR = await at("wall-record.js"), { default: designer } = await at("drawer.js"), { openingMethods } = await at("drawer-openings.js"), { normPlan } = await at("planbuild.js");
{ const host = document.createElement("i"); host.textContent = "x"; Object.defineProperty(Object.getPrototypeOf(host.firstChild), "nodeValue", { get() { return this.data; }, set(v) { this.data = String(v); } }); }   // the small page has no nodeValue
const files = { version: "1", url: "/w/", files: { "lang/sv.json": 1, "lang/pt.json": 1 } };

/** language, country, [the meter's phases], and contacts: [name, class, what it is]. The last one is the door of the cupboard with the meter in it, on the same device as the meter. */
const HOMES = {
  sv: ["SE", ["Elmätare L1", "Elmätare L2", "Elmätare L3"], [["Köksfönster", "window", "window"], ["Altandörr", "opening", "door"], ["Fönster hall", "window", "window"], ["Dörr till elskåpet", "door", "door"]]],
  en: ["US", ["Main current L1", "Main current L2"], [["Kitchen window", "window", "window"], ["Patio door", "opening", "door"], ["Hall window", "window", "window"], ["Panel door", "door", "door"]]],
  pt: ["PT", ["Contador fase R corrente", "Contador fase S corrente", "Contador fase T corrente"], [["Janela da cozinha", "opening", "window"], ["Porta da varanda", "opening", "door"], ["Janela do quarto", "window", "window"], ["Porta do quadro", "door", "door"], ["X71", "opening", "opening"]]],
};
function home(language) {
  const [country, phases, contacts] = HOMES[language], states = {}, entities = {}, connection = {}, put = (id, device_id, attributes, state) => { states[id] = { entity_id: id, state, attributes }; entities[id] = { entity_id: id, device_id }; };
  phases.forEach((n, i) => put("sensor." + n.toLowerCase().replace(/ä/g, "a").replace(/\W+/g, "_"), "m", { device_class: "current", unit_of_measurement: "A", friendly_name: n }, String(4 + i)));
  contacts.forEach(([n, dc], i) => put("binary_sensor.c" + i, i === 3 ? "m" : "d" + i, { device_class: dc, friendly_name: n }, "on"));
  return { language, locale: { language }, config: { country }, connection, states, entities, devices: Object.fromEntries(["m", "d0", "d1", "d2", "d4"].map((id) => [id, { id }])), areas: {}, callWS: async (m) => (/options/.test(m.type) ? {} : files) };
}
const phases = (h) => P.phasesNow(h, [Object.keys(h.states)[0]], 25)?.list.map((x) => `${x.name}:${x.id}:${x.a}`), kinds = (h) => Object.fromEntries(A.watch(h, { openings: Object.keys(h.states).filter((e) => e.startsWith("binary_sensor.")) }).doors.map((d) => [d.id, d.kind]));

const box = (x) => [[x, 0], [x + 4, 0], [x + 4, 3], [x, 3]], HOUSE = { v: 1, use: true, nameLabel: "Home", wallList: [["v1", [0, 0], [8, 0]], ["v2", [8, 0], [8, 3]], ["v3", [8, 3], [0, 3]], ["v4", [0, 3], [0, 0]], ["v5", [4, 0], [4, 3]]].map(([id, a, b]) => ({ id, a, b, t: 0.1 })), room: [{ id: "r1", nameLabel: "Hall", p: box(0) }, { id: "r2", nameLabel: "Kitchen", p: box(4) }], openings: [{ id: "o1", wall: "v5", type: "door", pos: 1.5, width: 0.9, out: 1 }] };
const tool = () => Object.assign(Object.create(designer), openingMethods, { k: { _hass: { areas: {}, states: {} } }, plan: normPlan(structuredClone(HOUSE)), storey: 0 });
const WANT = { sv: ["Dörr mellan Hall och Kök", "Vägg 5: "], en: ["Door between Hall and Kitchen", "Wall 5: "], pt: ["Porta entre Entrada e Cozinha", "Parede 5: "] };

test("a meter with phases and contacts with names of three languages in one home: none takes the other's, in whatever order the languages come", async () => {
  for (const order of [["sv", "en", "pt"], ["pt", "sv", "en"], ["en", "pt", "sv"]]) for (const l of order) {
    if (!PACKS[l] && l !== "en") continue; const h = home(l), n = HOMES[l][1].length; L.lang(h); const before = phases(h); assert.equal(before?.length, n, l); await L.loadLanguage(h); await N.loadNames(h);
    assert.deepEqual(phases(h), before, `${l}: the phases are the same with the names of the country`); assert.ok(before.every((x) => /^L[123]:sensor\./.test(x)), l);
    assert.deepEqual(kinds(h), Object.fromEntries(HOMES[l][2].map(([, , k], i) => ["binary_sensor.c" + i, k])), l);
    for (const [name, dc, k] of HOMES[l][2]) assert.equal(I.sensorKind(name, dc), L.say(k + " sensor"), `${l} ${name}`);
  }
});
test("the drawing tool and the home binder say the same rooms, in the language of the home, before and after its file has come", async () => {
  for (const l of ["en", "sv", "pt", "en"]) {
    if (!PACKS[l] && l !== "en") continue; const h = home(l), rt = tool(), [door, wall] = WANT[l]; let open; if (l !== "en") gate = new Promise((ok) => (open = ok)); L.lang(h); const wait = L.loadLanguage(h); await rest();
    const card = { _hass: h, _data: null }, name = () => WV.wallName(h, rt.plan, rt.plan.wallList[4]); if (open) { assert.doesNotMatch(rt.openingName(rt.plan.openings[0]), /\{|undefined/); assert.doesNotMatch(name(), /\{|undefined/); open(); gate = null; } await wait; await N.loadNames(h);
    assert.equal(rt.openingName(rt.plan.openings[0]), door, l); assert.ok(name().startsWith(wall), name()); for (const r of rt.plan.room) assert.ok(name().includes(L.say(r.nameLabel)), `${l}: ${name()}`); assert.equal(card._hass, h);
  }
});
test("a page of the binder that is open when the language file comes: its own words change, and what somebody is writing does not", async () => {
  if (!PACKS.sv) return; const h = home("sv"), rt = tool(), w = rt.plan.wallList[4], host = document.createElement("div"); body.append(host); const root = host.attachShadow();
  // Swedish is known since the tests above: another language in between, and the file held back.
  L.lang(home("en")); await L.loadLanguage(home("en")); const B = { plan: rt.plan, card: { _hass: h, _data: null }, walls: {}, wall: (id) => rt.plan.wallList.find((x) => x.id === id), name: () => WV.wallName(h, rt.plan, w) }, draft = { layers: [{ kind: "board", mm: 13, text: "Close" }], marks: [], photos: [], note: "Close", date: "", studs: "", paint: {} };
  root.innerHTML = `<button title="Close">Close</button><textarea>Close</textarea>${WV.pageHtml(home("en"), B, "v5", draft).replace(/<style>[^]*?<\/style>/g, "")}`;
  const area = root.querySelector("textarea"), button = root.querySelector("button"), fields = () => root.querySelectorAll("input").map((e) => e.getAttribute("value")), was = fields(), text = () => root.textContent.replace(/\s+/g, " "), english = text(); assert.ok(was.includes("Close"), "the layer is in its field");
  L.lang(h); const done = L.followLanguage(h, root); await done; await rest(); assert.equal(button.textContent, "Stäng"); assert.equal(button.getAttribute("title"), "Stäng"); assert.equal(area.textContent, "Close"); assert.deepEqual(fields(), was); assert.notEqual(text(), english);
  const en = home("en"); L.lang(en); await L.followLanguage(en, root); await rest(); assert.equal(button.textContent, "Close"); assert.equal(text(), english, "and back again"); assert.deepEqual(fields(), was); host.remove();
});
test("what is written about a wall is the same record in every language", async () => {
  const seen = []; for (const l of ["sv", "en", "pt"]) { if (!PACKS[l] && l !== "en") continue; const h = home(l), rt = tool(); L.lang(h); await L.loadLanguage(h); await N.loadNames(h); const e = WR.placed(rt.plan, rt.plan.wallList[4], { layers: [{ kind: "board", mm: 13 }], note: "Close" }); seen.push(JSON.stringify(e)); assert.ok(WR.validWall("v5", e)); }
  assert.equal(new Set(seen).size, 1, seen.join("\n"));
});
