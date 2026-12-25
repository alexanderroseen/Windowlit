// "Why?" in the box of a lamp: what it says when it is certain, likely and unknown, who sees it, and that nothing is asked before the press. Every name is made up.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
globalThis.self = globalThis; globalThis.window ??= globalThis;
// Just enough of a page: what is written, what is pressed, and whether it is still there.
class El {
  constructor() { this.html = ""; this.kids = []; this.on = {}; this.attrs = {}; this.dataset = {}; this.hidden = false; this.isConnected = true; this.textContent = ""; this.style = {}; }
  set innerHTML(v) { this.html = v; this.kids = []; } get innerHTML() { return this.html; }
  setAttribute(k, v) { this.attrs[k] = v; } append(...x) { this.kids.push(...x); } appendChild(x) { this.kids.push(x); return x; } replaceChildren(...x) { this.html = ""; this.kids = x; }
  addEventListener(t, f) { this.on[t] = f; } contains() { return false; } getRootNode() { return { activeElement: null }; } querySelector() { return null; }
  get all() { return this.hidden ? "" : `${this.textContent} ${this.html} ${this.kids.map((k) => k.all || "").join(" ")}`; }
}
globalThis.document = { createElement: () => new El() };
const web = "../custom_components/windowlit/www/windowlit/fn/";
const { whyHtml, whyIn, whyOut } = await import(web + "quick-menu.js");
const { LampWhy } = await import(web + "lamp-why.js");
const { ExploreSheet } = await import(web + "mode-sheet.js");
const { AutomationView } = await import(web + "automation-view.js");
const wait = async (done, n = 200) => { while (!done() && n--) await new Promise((r) => setTimeout(r, 5)); assert.ok(done(), "it never came"); };

const iso = (s) => new Date(Date.now() - s * 1000).toISOString();
const st = (state, name, ago = 60, more = {}, context = {}) => ({ state, attributes: { friendly_name: name, ...more }, last_changed: iso(ago), last_updated: iso(ago), context });
const light = (how, ...ids) => ({ triggers: [{ trigger: "time", at: "18:42:00" }], actions: [{ action: "light." + how, target: { entity_id: ids } }] });
/** A home with a lamp and automations. asked: every question that was sent. */
function card({ states = {}, configs = {}, history = null, admin = true, profile = "alla", only = false, travel = false, slow = 0 } = {}) {
  const asked = [], CFG = { "automation.dusk": light("turn_on", "light.hall", "light.other"), "automation.night": light("turn_off", "light.hall"), ...configs }, conn = {};
  const k = { asked, _control: { timeTravel: () => travel }, _fn: { only: () => only, limited: () => profile !== "alla" }, shadowRoot: { activeElement: null }, isAdmin() { return this._hassLive.user.is_admin; },
    _hassLive: { language: "en", connection: conn, user: { id: "me", is_admin: admin }, states: {
      "light.hall": st("on", "Hall lamp", 60, {}, { id: "run1" }), "light.other": st("on", "Other lamp", 60, {}, { id: "run1" }), "light.lonely": st("on", "Lonely lamp", 60, {}, { id: "q" }), "person.ada": st("home", "Ada", 60, { user_id: "ada" }),
      "automation.dusk": st("on", "Dusk", 60, { id: "a1", last_triggered: iso(61) }, { id: "run1" }), "automation.night": st("on", "Night", 60, { id: "a2", last_triggered: iso(9000) }), ...states },
      async callWS(m) { asked.push(m.type); if (slow) await new Promise((r) => setTimeout(r, slow)); if (m.type === "automation/config") { if (!CFG[m.entity_id]) throw new Error("not found"); return { config: CFG[m.entity_id] }; } if (m.type.startsWith("history/")) { if (!history) throw new Error("no recorder"); return { [m.entity_ids[0]]: history }; } return m.type === "blueprint/list" ? {} : []; },
      callService() { asked.push("CHANGED"); }, callApi() { asked.push("api"); } } };
  return k;
}
const press = async (k, id) => { const w = new LampWhy(k, id); w.press("why"); await wait(() => w.phase !== "reading" && w.phase !== "idle"); return w; };
const says = async (k, id) => (await press(k, id)).say.textContent;

test("certain: the time and the automation, or you, in one sentence", async () => {
  assert.match(await says(card(), "light.hall"), /^Turned on at .*\d by the automation Dusk\.$/);
  assert.match(await says(card({ states: { "light.hall": st("off", "Hall lamp", 60, {}, { id: "x", user_id: "me" }) } }), "light.hall"), /^Turned off at .*\d by you\.$/);
  assert.match(await says(card({ states: { "light.hall": st("on", "Hall lamp", 60, {}, { id: "x", user_id: "ada" }) } }), "light.hall"), /by Ada\.$/);
  assert.match(await says(card({ states: { "light.hall": st("on", "Hall lamp", 60, {}, { id: "x", user_id: "stranger" }) } }), "light.hall"), /by somebody who was logged in/);
  const k = card(); await press(k, "light.hall"); assert.ok(!k.asked.some((x) => x.startsWith("history/")), "nothing more to ask when it is certain");
});

test("likely is called likely, and only what could have done it is named", async () => {
  const s = { "light.hall": st("on", "Hall lamp", 60, {}, { id: "other" }) };
  assert.match(await says(card({ states: s }), "light.hall"), /^Turned on at .*, probably by the automation Dusk, which ran at the same time\.$/);
  const off = { ...s, "automation.dusk": st("on", "Dusk", 60, { last_triggered: iso(9000) }), "automation.night": st("on", "Night", 60, { last_triggered: iso(61) }) };
  assert.doesNotMatch(await says(card({ states: off }), "light.hall"), /Night/, "what only turns it off did not turn it on");
  const two = { ...s, "automation.late": st("on", "Late", 60, { last_triggered: iso(62) }) };
  assert.match(await says(card({ states: two, configs: { "automation.late": light("turn_on", "light.hall") } }), "light.hall"), /not known which one did it: (Dusk and Late|Late and Dusk)/);
});

test("unknown is said, never guessed", async () => {
  const t = await says(card(), "light.lonely"); assert.match(t, /^Turned on at .*What did it is not known/); assert.doesNotMatch(t, /Dusk|Night|probably|by /);
  assert.match(await says(card({ states: { "light.hall": st("unavailable", "Hall lamp") } }), "light.hall"), /does not respond right now/);
  const w = await press(card(), "light.lonely"); assert.match(w.el.all, /No automation controls it\./);
});

test("dimmed after it was turned on: who dimmed it did not turn it on", async () => {
  const dimmed = { ...st("on", "Hall lamp", 60, { brightness: 90 }, { id: "x", user_id: "ada" }), last_updated: iso(5) };
  const t = await says(card({ states: { "light.hall": dimmed } }), "light.hall"); assert.match(t, /probably by the automation Dusk/); assert.doesNotMatch(t, /Ada/);
  // already answered with certainty: that still holds, also in a new press
  const k = card(), w = await press(k, "light.hall"), before = w.say.textContent, n = k.asked.length, was = k._hassLive.states["light.hall"];
  k._hassLive = { ...k._hassLive, states: { ...k._hassLive.states, "light.hall": { ...was, attributes: { ...was.attributes, brightness: 9 }, last_updated: iso(1), context: { id: "x", user_id: "ada" } } } };
  w.live(); assert.equal(w.say.textContent, before); w.press("why"); w.press("why"); await wait(() => w.phase === "ready" && w.open); await new Promise((r) => setTimeout(r, 10));
  assert.equal(w.say.textContent, before); assert.equal(k.asked.length, n);
});

test("a restart is not when the lamp was turned on", async () => {
  const at = (s) => Date.now() / 1000 - s, s = { "light.hall": st("on", "Hall lamp", 60, {}, { id: "boot" }), "automation.dusk": st("on", "Dusk", 60, { last_triggered: iso(7201) }) };
  const t = await says(card({ states: s, history: [{ s: "off", lu: at(9000) }, { s: "on", lu: at(7200) }, { s: "unavailable", lu: at(70) }, { s: "on", lu: at(60) }] }), "light.hall");
  assert.match(t, /probably by the automation Dusk/, "the time from the recorder is what the automation is compared with");
  const old = await says(card({ states: s, history: [{ s: "on", lu: at(7 * 86400 + 5) }, { s: "unavailable", lu: at(70) }, { s: "on", lu: at(60) }] }), "light.hall");
  assert.match(old, /like this since .* or earlier\. What did it is not known\.$/);
});

test("what else controls it: three rows at most, the one that did it left out, and the rest counted", async () => {
  const more = {}, cfg = {}; for (let i = 0; i < 5; i++) { more["automation.x" + i] = st("on", "Extra " + i, 60, { last_triggered: iso(5000 + i) }); cfg["automation.x" + i] = light("turn_on", "light.hall"); }
  const w = await press(card({ states: more, configs: cfg }), "light.hall"), h = w.box.innerHTML;
  assert.equal(h.split("<li>").length - 1, 3); assert.match(h, /Extra 0.*Extra 1.*Extra 2/s); assert.doesNotMatch(h, /Dusk/); assert.match(h, /3 more on the map/); assert.match(h, /Also controls it/);
  const half = await press(card({ states: { "automation.locked": st("on", "Locked away") } }), "light.hall"); assert.match(half.el.all, /could not be read/);
});

test("the same answer for a cover, the heating and a contact", async () => {
  const states = { "cover.blind": st("closed", "Blind", 60, {}, { id: "run1" }), "climate.hall": st("heat", "Heating", 60, {}, { id: "x", user_id: "me" }), "binary_sensor.door": st("on", "Front door", 60, { device_class: "door" }, { id: "z" }) };
  const configs = { "automation.dusk": { triggers: [{ trigger: "state", entity_id: "binary_sensor.door", to: "on" }], actions: [{ action: "cover.close_cover", target: { entity_id: "cover.blind" } }] } }, k = card({ states, configs });
  assert.match(await says(k, "cover.blind"), /^Closed at .* by the automation Dusk\.$/); assert.match(await says(k, "climate.hall"), /^Changed to .* by you\.$/);
  const w = await press(k, "binary_sensor.door"); assert.match(w.say.textContent, /It is a sensor/); assert.match(w.box.innerHTML, /It starts these.*Dusk/s);
});

test("one reading for the next lamp, a new one when an automation is added, and only questions", async () => {
  const k = card(); await press(k, "light.hall"); const n = k.asked.filter((x) => !x.startsWith("history/")).length; assert.ok(n > 2);
  k._hassLive = { ...k._hassLive, states: { ...k._hassLive.states, "light.other": st("off", "Other lamp", 5, {}, { id: "run2", user_id: "me" }) } };
  assert.match(await says(k, "light.other"), /^Turned off at .* by you\.$/, "the states are those of now"); assert.equal(k.asked.filter((x) => !x.startsWith("history/")).length, n);
  k._hassLive = { ...k._hassLive, states: { ...k._hassLive.states, "automation.new": st("on", "New") } }; await press(k, "light.other"); assert.ok(k.asked.filter((x) => !x.startsWith("history/")).length > n);
  assert.ok(!k.asked.includes("CHANGED"));
  const src = fs.readFileSync(new URL(web + "lamp-why.js", import.meta.url), "utf8"); assert.doesNotMatch(src, /callService|callApi|sendMessage/); assert.deepEqual([...src.matchAll(/callWS\(\{ type: "([^"]+)"/g)].map((m) => m[1]), ["history/history_during_period"]);
});

test("a reading that is stopped asks nothing more and is not used", async () => {
  const many = {}; for (let i = 0; i < 60; i++) many["automation.m" + i] = st("on", "M" + i);
  const k = card({ states: many, slow: 10 }), w = new LampWhy(k, "light.hall"); w.press("why"); assert.equal(w.phase, "reading"); assert.match(w.el.all, /Reading the automations …/); assert.match(w.el.all, /Stop/);
  await new Promise((r) => setTimeout(r, 25)); w.press("stop"); assert.match(w.say.textContent, /^Stopped\./); const n = k.asked.length;
  await new Promise((r) => setTimeout(r, 80)); assert.equal(k.asked.length, n); assert.equal(w.phase, "stopped"); assert.match(w.box.innerHTML, /Read again/);
  w.press("again"); await wait(() => w.phase === "ready"); assert.match(w.say.textContent, /Dusk/);
  const gone = card({ states: many, slow: 10 }), g = new LampWhy(gone, "light.hall"); g.press("why"); await new Promise((r) => setTimeout(r, 25)); g.el.isConnected = false; const m = gone.asked.length;
  await new Promise((r) => setTimeout(r, 400)); assert.ok(gone.asked.length <= m + 12, "at most what was already on its way"); assert.notEqual(g.phase, "ready");
  const esc = new LampWhy(card({ states: many, slow: 10 }), "light.hall"); esc.press("why"); let kept = 0; esc.el.on.keydown({ key: "Escape", preventDefault() { kept++; }, stopPropagation() { kept++; } }); assert.equal(esc.phase, "stopped"); assert.equal(kept, 2, "Escape stops the reading and leaves the box open");
});

test("no contact: it says so", async () => {
  const k = card(); k._hassLive.connected = false; assert.match(await says(k, "light.hall"), /does not answer/); assert.equal(k.asked.length, 0);
});

test("who sees the row: an administrator, now, in a home with automations", () => {
  assert.match(whyHtml(card()), /Why\?/);
  for (const [o, who] of [[{ admin: false }, "an ordinary user"], [{ profile: "gast" }, "a guest"], [{ only: true }, "a screen that only shows"], [{ travel: true }, "the time travel"]]) assert.equal(whyHtml(card(o)), "", who);
  const none = card(); none._hassLive.states = { "light.hall": st("on", "Hall lamp") }; assert.equal(whyHtml(none), "");
});

test("nothing is asked before the press, and the answer stays when the box is drawn anew", async () => {
  const k = card(), at = new El(), b = new El(), box = new El(); at.firstElementChild = b; box.querySelector = (s) => (s === "[data-why]" ? at : null);
  whyIn(k, box, "light.hall"); assert.equal(k.asked.length, 0); assert.ok(!k._why);
  await b.on.click({ currentTarget: b }); await wait(() => k._why.view.phase === "ready"); const el = k._why.view.el; assert.equal(at.kids[0], el);
  const fresh = new El(); fresh.firstElementChild = new El(); box.querySelector = () => fresh; whyIn(k, box, "light.hall"); assert.equal(fresh.kids[0], el);
  fresh.firstElementChild = new El(); whyIn(k, box, "light.other"); assert.equal(k._why, null, "another lamp starts closed"); whyOut(k);
  for (const f of ["quick-menu.js", "devices3d.js", "mode-sheet.js"]) assert.doesNotMatch(fs.readFileSync(new URL(web + f, import.meta.url), "utf8"), /^import .*(lamp-why|automation-)/m, f);
});

test("the way to the map: the lamp is chosen and the same reading is used", async () => {
  const k = card(); let mode = null; k._mode = { swap: async (m) => { mode = m; return true; } }; k._statusRow = { active: true }; k.shadowRoot.querySelector = () => null; k.shadowRoot.querySelectorAll = () => [];
  const U = new ExploreSheet(k); k._modesSheet = { utforska: U };
  const w = await press(k, "light.hall"), n = k.asked.length; assert.match(w.box.innerHTML, /automation map/); w.press("map"); await wait(() => mode);
  assert.equal(mode, "utforska"); assert.equal(U.tab, "why"); assert.ok(U.why instanceof AutomationView); assert.deepEqual(U.why.at, { id: "light.hall" });
  U.why.jumps = U.why.gaps = () => ""; U.why.mount(new El()); assert.equal(U.why.phase, "ready"); assert.equal(k.asked.length, n); assert.match(U.why.body.innerHTML, /Hall lamp.*Dusk/s);
});
