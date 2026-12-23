import test from "node:test";
import assert from "node:assert/strict";
// Home Assistant answers pages before it has started Windowlit. Until then the card waits, instead of showing another home or saving elsewhere.
globalThis.self ??= globalThis;
globalThis.location ??= new URL("http://ha.example:8123/house/0");
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const root = "../custom_components/windowlit/www/windowlit/fn/";
const { patiently, WAIT_MS } = await import(root + "commands.js");
const { follow, read, write } = await import(root + "ha-storage.js");
const { info } = await import(root + "datadir.js");
const { options } = await import(root + "lang.js");
const settle = async () => { for (let i = 0; i < 50; i++) await Promise.resolve(); };
const unknown = () => Object.assign(new Error("Unknown command."), { code: "unknown_command" });

/** `ha.state` is Home Assistant's own; `ha.windowlit` says whether the integration has started. */
function home(ha) {
  const listeners = {}, asked = [], open = new Set(), system = {};
  const answer = (m) => {
    asked.push(m.type);
    if (ha.gone) throw 3;
    if (m.type === "get_config") return { state: ha.state };
    if (m.type === "frontend/get_system_data") return { value: system[m.key] ?? null };
    if (m.type === "frontend/set_system_data") { system[m.key] = m.value; return {}; }
    if (!ha.windowlit) throw unknown();
    if (m.type === "windowlit/data_info") return { url: `/windowlit_data/${ha.key}/`, files: { "house.json": 1 } };
    if (m.type === "windowlit/options") return { model_url: "/local/mine.json" };
    if (m.type === "windowlit/write") { ha.data[m.key] = m.value; return {}; }
    if (m.type === "windowlit/read") return { value: ha.data[m.key] ?? null, exists: m.key in ha.data };
    throw unknown();
  };
  const connection = {
    addEventListener: (n, f) => (listeners[n] ||= new Set()).add(f), removeEventListener: (n, f) => listeners[n]?.delete(f),
    subscribeMessage: async (cb, m, o) => {
      asked.push(m.type);
      if (!ha.windowlit) throw unknown();
      const s = { key: m.key, send: () => cb({ value: ha.data[m.key] ?? null, exists: m.key in ha.data }), o };
      open.add(s); s.send(); return () => open.delete(s);
    },
  };
  return { asked, open, system, connection, config: { state: "RUNNING" }, callWS: async (m) => answer(m),
    changed: (key) => { for (const s of open) if (s.key === key) s.send(); },
    restart: () => { open.clear(); for (const f of listeners.ready || []) f(); } };   // the connection forgets subscriptions made with resubscribe: false
}
const clock = (t) => { t.mock.timers.enable({ apis: ["setTimeout"] }); return async (ms) => { t.mock.timers.tick(ms); await settle(); }; };

test("the own house is found although Windowlit starts after the page", async (t) => {
  const tick = clock(t), ha = { state: "STARTING", windowlit: false, key: "k", data: { sg_a: 1 } }, h = home(ha);
  let house, own, value;
  info(h).then((r) => { house = r; }); options(h).then((r) => { own = r; }); read(h, "sg_a").then((r) => { value = r; });
  await settle(); await tick(WAIT_MS); await tick(WAIT_MS);
  assert.deepEqual([house, own, value], [undefined, undefined, undefined], "no answer is not an empty answer");
  ha.windowlit = true; await tick(WAIT_MS);
  assert.equal(house.url, "/windowlit_data/k/"); assert.equal(own.model_url, "/local/mine.json"); assert.equal(value, 1);
});
test("nothing is saved in the wrong place while Home Assistant starts", async (t) => {
  const tick = clock(t), ha = { state: "NOT_RUNNING", windowlit: false, data: {} }, h = home(ha);
  const done = write(h, "sg_a", 7); await settle(); await tick(WAIT_MS);
  assert.deepEqual(h.system, {});
  ha.state = "RUNNING"; ha.windowlit = true; await tick(WAIT_MS); await done;
  assert.equal(ha.data.sg_a, 7); assert.deepEqual(h.system, {});
});
test("without the integration the card does not wait once Home Assistant runs", async () => {
  const h = home({ state: "RUNNING", windowlit: false, data: {} });
  assert.equal(await info(h), null);
  await write(h, "sg_a", 1); assert.equal(h.system.sg_a, 1);
});
test("an integration that started between the two questions is used", async () => {
  const ha = { state: "RUNNING", windowlit: false };
  let n = 0;
  assert.equal(await patiently({ config: {}, callWS: async () => { ha.windowlit = true; return { state: "RUNNING" }; } }, async () => { n++; if (!ha.windowlit) throw unknown(); return "yes"; }), "yes");
  assert.equal(n, 2);
});
test("a lost connection ends the waiting, so that the card's own retry takes over", async (t) => {
  const tick = clock(t), ha = { state: "STARTING", windowlit: false, data: {} }, h = home(ha);
  const r = read(h, "sg_a").then(() => "answer", (e) => e);
  await settle(); ha.gone = true; await tick(WAIT_MS);
  assert.equal(await r, 3);
});
test("changes keep arriving after a restart where Windowlit starts late", async (t) => {
  const tick = clock(t), ha = { state: "RUNNING", windowlit: true, data: { sg_a: 1 } }, h = home(ha), got = [];
  const stop = follow(h, "sg_a", (v) => got.push(v)); await settle();
  assert.deepEqual(got, [1]); assert.deepEqual([...h.open][0].o, { resubscribe: false });
  ha.windowlit = false; ha.state = "STARTING"; h.restart(); await settle(); await tick(WAIT_MS);
  ha.data.sg_a = 2; ha.windowlit = true; await tick(WAIT_MS);
  assert.deepEqual(got, [1, 2]); assert.equal(h.open.size, 1);
  stop(); assert.equal(h.open.size, 0); h.restart(); await settle(); assert.equal(h.open.size, 0);
});
test("a replaced data key reaches open cards without a reload", async () => {
  const ha = { state: "RUNNING", windowlit: true, key: "old", data: {} }, h = home(ha);
  assert.equal((await info(h)).url, "/windowlit_data/old/"); await new Promise((r) => setTimeout(r, 20));
  assert.equal((await info(h)).url, "/windowlit_data/old/");
  assert.equal(h.asked.filter((x) => x === "windowlit/data_info").length, 1, "asked once per connection");
  ha.key = "new"; h.changed("data_area"); await settle();
  assert.equal((await info(h)).url, "/windowlit_data/new/");
});
