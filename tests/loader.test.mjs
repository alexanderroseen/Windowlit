import test from "node:test";
import assert from "node:assert/strict";

// The loader is the only file on every page. Each case gets a fresh page: its own element registry, storage and copy of the module.
const TAGS = ["windowlit-card", "windowlit-quick-card", "windowlit-dashboard-card", "windowlit-adjust-card", "windowlit-zigbee-map", "windowlit-plant-map"];
class Registry {
  constructor(outer) { this.types = new Map(); this.waiting = new Map(); this.outer = outer; }
  get(tag) { return this.types.get(tag); }
  define(tag, type) { this.types.set(tag, type); this.waiting.get(tag)?.done(type); if (this.outer) this.outer.define(tag, class {}); }
  whenDefined(tag) {
    if (this.get(tag)) return Promise.resolve(this.get(tag));
    if (!this.waiting.has(tag)) { let done; const promise = new Promise((r) => { done = r; }); this.waiting.set(tag, { promise, done }); }
    return this.waiting.get(tag).promise;
  }
}
const settle = async () => { for (let i = 0; i < 20; i++) await Promise.resolve(); };
let copy = 0;
globalThis.self ??= globalThis;
globalThis.HTMLElement ??= class {};
Object.defineProperty(globalThis, "customElements", { get: () => window.customElements, configurable: true });
async function page({ path = "/lovelace/0", stored = {}, define = [] } = {}) {
  const kept = { ...stored }, listeners = {};
  const w = { customElements: new Registry(), addEventListener: (n, f) => { (listeners[n] ||= []).push(f); } };
  for (const tag of define) w.customElements.define(tag, class {});
  const store = (o) => ({ getItem: (k) => o[k] ?? null, setItem: (k, v) => { o[k] = String(v); } });
  Object.assign(globalThis, { window: w, localStorage: store(kept), sessionStorage: store({}), location: { pathname: path, reload() { w.reloads = (w.reloads || 0) + 1; } } });
  const loader = await import(`../custom_components/windowlit/www/windowlit/fn/loader.js?page=${++copy}`);
  return { w, kept, loader, navigate: (p) => { location.pathname = p; for (const f of listeners["location-changed"] || []) f(); }, touch: () => { for (const f of listeners.pointerdown || []) f(); } };
}
// The real files need a browser: the test only looks at which file is asked for.
const quiet = (t) => { const said = []; t.mock.method(console, "warn", (m) => said.push(m)); return said; };

test("a page without Windowlit fetches no card", async (t) => {
  const said = quiet(t), { w, kept } = await page();
  w.customElements.whenDefined("some-other-card");
  w.customElements.define("home-assistant", class {});
  await settle();
  assert.deepEqual(said, []);
  assert.deepEqual(kept, {});
  for (const tag of TAGS) assert.equal(w.customElements.get(tag), undefined);
});

test("the card picker lists every card before its code is there, and never twice afterwards", async () => {
  const { w, loader } = await page(), list = w.customCards;
  assert.deepEqual(list.map((c) => c.type), ["windowlit-card", "windowlit-quick-card", "windowlit-dashboard-card", "windowlit-adjust-card", "windowlit-plant-map"]);
  await loader.load("windowlit-quick-card", async () => { w.customCards.push({ type: "windowlit-quick-card", name: "own" }); });
  assert.equal(w.customCards, list, "Home Assistant holds on to the list object");
  assert.deepEqual(list.filter((c) => c.type === "windowlit-quick-card").map((c) => c.name), ["own"]);
  await loader.load("windowlit-card", async () => {});
  assert.equal(list.filter((c) => c.type === "windowlit-card").length, 1);
});

test("a card is fetched once, from its own file, when Home Assistant asks for it", async () => {
  const { w, loader } = await page(), asked = [];
  const fetchCode = async (url) => { asked.push(url); w.customElements.define("windowlit-adjust-card", class {}); };
  await Promise.all([loader.load("windowlit-adjust-card", fetchCode), loader.load("windowlit-adjust-card", fetchCode)]);
  await loader.load("windowlit-adjust-card", fetchCode);
  assert.equal(asked.length, 1);
  assert.match(asked[0], /\/fn\/adjust-card\.js$/);
});

test("every card points at a file that exists and defines that card", async () => {
  const { readFile } = await import("node:fs/promises");
  const { loader } = await page();
  for (const tag of TAGS) {
    let file; await loader.load(tag, async (url) => { file = url; });
    assert.ok((await readFile(new URL(file), "utf8")).includes(`customElements.define("${tag}"`), tag);
  }
});

test("a card that is already there (added by hand as a resource) is not fetched again", async () => {
  const { loader } = await page({ define: ["windowlit-card"] });
  await loader.load("windowlit-card", async () => assert.fail("fetched"));
});

test("asking works in the registry that Home Assistant puts in after the loader", async (t) => {
  const said = quiet(t), { w, kept } = await page({ path: "/house/0" }), first = w.customElements;
  w.customElements = new Registry(first);
  w.customElements.define("home-assistant", class {});
  await settle();
  const wait = w.customElements.whenDefined("windowlit-zigbee-map");
  assert.ok(JSON.parse(kept.windowlit_pages)["/house/0"]["windowlit-zigbee-map"] > 0);
  await wait;   // the real file
  assert.deepEqual(said, []);
});

test("a page that used a card starts it at once next time, other pages do not", async () => {
  const stored = { windowlit_pages: JSON.stringify({ "/house/0": { "windowlit-adjust-card": Date.now(), "not-ours": Date.now() }, "/old/0": { "windowlit-card": Date.now() - 15 * 86400e3 } }) };
  const { w, navigate } = await page({ path: "/lovelace/0", stored });
  w.customElements.define("home-assistant", class {});
  await settle(); navigate("/old/0"); await settle();
  await new Promise((r) => setTimeout(r, 50));
  assert.equal(w.customElements.get("windowlit-adjust-card"), undefined);
  navigate("/house/0");
  await w.customElements.whenDefined("windowlit-adjust-card");   // the real file
});

test("unreadable or full storage does not stop a card", async () => {
  const { w } = await page({ stored: { windowlit_pages: "{broken" } });
  localStorage.setItem = () => { throw new Error("full"); };
  await w.customElements.whenDefined("windowlit-quick-card");
});

test("while Home Assistant restarts the loader asks again every five seconds and then shows the card", async (t) => {
  const said = quiet(t), { w, loader } = await page();
  t.mock.timers.enable({ apis: ["setTimeout"] });
  globalThis.fetch = async () => { throw new TypeError("offline"); };
  let tries = 0, done = false;
  loader.load("windowlit-card", async () => { if (++tries < 5) throw new TypeError("offline"); w.customElements.define("windowlit-card", class {}); }).then(() => { done = true; });
  await settle(); assert.equal(tries, 1);
  t.mock.timers.tick(4999); await settle(); assert.equal(tries, 1);
  t.mock.timers.tick(1); await settle(); assert.equal(tries, 2);
  for (let i = 0; i < 3; i++) { t.mock.timers.tick(loader.RETRY_MS); await settle(); }
  assert.equal(tries, 5); assert.equal(done, true);
  assert.equal(said.length, 1, "one line in the console, not one per attempt");
  assert.equal(w.reloads, undefined);
});

test("a browser that remembers the failure reloads the page once, and never under someone's hands", async (t) => {
  quiet(t); const { w, loader, touch } = await page();
  t.mock.timers.enable({ apis: ["setTimeout", "Date"] });
  globalThis.fetch = async () => ({ ok: true });
  loader.load("windowlit-card", async () => { throw new TypeError("remembered"); });
  const wait = async (ms) => { for (let i = 0; i < ms; i += 5000) { t.mock.timers.tick(5000); await settle(); } };
  await settle(); await wait(20e3); touch(); await wait(20e3);
  assert.equal(w.reloads, undefined, "touched 20 s ago");
  await wait(20e3); assert.equal(w.reloads, 1);
  await wait(120e3); assert.equal(w.reloads, 1, "only once");
});

test("the sidebar panel starts by itself when the card arrives after a failed start", async (t) => {
  t.mock.method(console, "error", () => {});
  const { w } = await page(), node = () => ({ style: {}, setAttribute() {}, append() {}, remove() {}, addEventListener() {} });
  await import("../custom_components/windowlit/www/windowlit/panel.js");
  const panel = Object.assign(new (w.customElements.get("windowlit-panel"))(), { isConnected: true, style: {}, _menuBar: () => null, _hass: {} });
  const shown = []; panel.replaceChildren = () => shown.push("status"); panel.appendChild = () => shown.push("card");
  let broken = true;
  globalThis.document = { createElement: (tag) => { if (tag !== "windowlit-card") return node(); if (broken) throw new Error("not there yet"); return { style: {}, setConfig() {} }; } };
  w.customElements.define("windowlit-card", class {});
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const until = async (ready) => { for (let i = 0; i < 200 && !ready(); i++) await new Promise((r) => setImmediate(r)); };
  await panel.connectedCallback(); await settle();
  assert.deepEqual(shown, ["status"]); assert.equal(panel._card, null);
  broken = false; t.mock.timers.tick(5000); await until(() => panel._card);
  assert.deepEqual(shown, ["status", "status", "card"]);
});
