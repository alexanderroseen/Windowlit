import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

const read = (path) => readFileSync(new URL(`../custom_components/windowlit/www/windowlit/datasource/${path}`, import.meta.url), "utf8");

// The demo buses vanished when the code read a new name for a value that the data still stored under the old one.
test("every computed value in the demo data is read by the demo source", () => {
  const source = read("demo.js");
  const keys = new Set(read("demo-devices.json").match(/"\$[a-z_]+"(?=\s*:)/g).map((key) => key.slice(1, -1)));
  assert.ok(keys.size > 0);
  for (const key of keys) assert.ok(source.includes(`a.${key}`), key);
});

test("every device in a demo home belongs to a room in that home, or outdoors", () => {
  const folder = new URL("../custom_components/windowlit/www/windowlit/demo_homes/", import.meta.url);
  for (const file of readdirSync(folder)) {
    const home = JSON.parse(readFileSync(new URL(file, folder), "utf8"));
    const areas = new Set([...(home.room || home.rooms).map((r) => r.area_id || r.id), "outdoor"]);
    for (const d of home.devices || []) assert.ok(areas.has(d[4]), `${file}: ${d[0]} is in ${d[4]}`);
  }
});

test("the ground is found under both its names", () => {
  // The plot is called ground_plot, other ground surfaces mark_...: snow drifts and lamp light disappeared when only one was looked for.
  for (const file of ["windowlit-card.js", "fn/cameras.js", "fn/light-map.js", "fn/weather-layer.js"]) {
    const text = readFileSync(new URL(`../custom_components/windowlit/www/windowlit/${file}`, import.meta.url), "utf8");
    assert.match(text, /\(\?:mark_\|ground_plot\)/, file);
  }
});

test("every connected thing in a demo home has a device that can say something about it, and a state", async () => {
  const w = "../custom_components/windowlit/www/windowlit/", { houseOutOfPlan, demoSource } = await import(w + "datasource/demo.js");
  const { fits, fitsWork, kindOf, workOf, workText } = await import(w + "fn/item-state.js"), { linksOf } = await import(w + "fn/kit.js"), { LM_TYPES } = await import(w + "fn/lamp-build.js"), { types } = JSON.parse(readFileSync(new URL(w + "fn/catalog.json", import.meta.url), "utf8"));
  for (const name of ["villa-1-storey", "show-home", "flat-2-rooms", "flat-two-levels"]) {
    const plan = JSON.parse(readFileSync(new URL(`${w}demo_homes/${name}.json`, import.meta.url), "utf8")), source = await demoSource({ plan, planName: name, language: "en", permanent: false }), h = source.hass;
    const rows = houseOutOfPlan(plan, "en").deviceList.deviceList, linked = plan.furniture.filter((f) => f.entity);
    assert.ok(linked.length >= 9, `${name}: ${linked.length}`);
    for (const f of linked) {
      const s = h.states[f.entity], a = s?.attributes, where = `${name}: ${f.name} ${f.entity}`;
      assert.ok(s && !["", "unknown", "unavailable"].includes(s.state), where);
      assert.ok((LM_TYPES[f.type] ? ["light"] : linksOf(types[f.type])).includes(f.entity.split(".")[0]), where);   // a lamp of a known make is not in the catalogue, and is always a light
      if ((kindOf(f.type) || workOf(f.type)) && !f.entity.startsWith("light.")) assert.ok(fits(f.type, f.entity, a) || fitsWork(f.type, f.entity, a), where);
      assert.equal(rows.filter((r) => r[0] === f.entity).length, 1, where);
    }
    const machine = linked.find((f) => /_(washer|dishwasher)_status$/.test(f.entity));
    assert.match(workText(h, machine.type, h.states[machine.entity]), /min left, done/, name);
  }
});

test("the copies of the demo homes are the same", () => {
  for (const name of ["villa-1-storey", "show-home", "flat-2-rooms", "flat-two-levels"]) {
    const [a, b] = ["../demo_homes/", "../custom_components/windowlit/www/windowlit/demo_homes/"].map((f) => readFileSync(new URL(`${f}${name}.json`, import.meta.url), "utf8"));
    assert.equal(a, b, name);
  }
});

test("the things of an example home are named in the language of the reader, also when it comes late", async () => {
  const w = "../custom_components/windowlit/www/windowlit/", { demoSource } = await import(w + "datasource/demo.js"), L = await import(w + "fn/lang.js");
  const plan = JSON.parse(readFileSync(new URL(`${w}demo_homes/show-home.json`, import.meta.url), "utf8")), h = (await demoSource({ plan, planName: "names", language: "sv", permanent: false })).hass;
  const washer = Object.values(h.states).find((s) => s.attributes.friendly_name === "Washing machine"), device = Object.values(h.devices).find((d) => d.name === "Washing machine"); assert.ok(washer && device);
  globalThis.self ??= globalThis; globalThis.location ??= { href: "http://home.invalid/" }; const old = globalThis.fetch; globalThis.fetch = async () => ({ ok: true, json: async () => ({ "Washing machine": "Tvättmaskin" }) });
  try {
    const sv = { language: "sv", locale: { language: "sv" }, connection: {}, callWS: async (m) => (/options/.test(m.type) ? {} : { version: "1", url: "/w/", files: { "lang/sv.json": 1 } }) };
    L.lang(sv); await L.loadLanguage(sv);
    assert.equal(washer.attributes.friendly_name, "Tvättmaskin"); assert.equal(device.name, "Tvättmaskin"); assert.equal({ ...washer.attributes }.friendly_name, "Tvättmaskin", "a copy has the name too");
    L.lang({ language: "en" }); await L.loadLanguage({ language: "en", connection: {}, callWS: async () => ({}) }); assert.equal(washer.attributes.friendly_name, "Washing machine", "and back again");
    washer.attributes.friendly_name = "Mine"; assert.equal(washer.attributes.friendly_name, "Mine", "a new name stays as it was written");
  } finally { globalThis.fetch = old; }
});
