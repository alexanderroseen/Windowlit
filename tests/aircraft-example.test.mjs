// Two made-up aircraft fly past the show home (datasource/demo.js, fn/aircraft-data.js). The other example homes have none, and nothing moves before the layer is chosen.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.location ??= new URL("http://localhost/"); globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {}, key: () => null, length: 0 };
const web = "../custom_components/windowlit/www/windowlit/", { SOURCES, Aircraft, homeAt, madeUp } = await import(web + "fn/aircraft-data.js"), Demo = await import(web + "datasource/demo.js");
const plan = (n) => JSON.parse(readFileSync(new URL(web + "demo_homes/" + n, import.meta.url), "utf8")), make = Demo[Object.keys(Demo).find((k) => /source/i.test(k))], sources = (s) => Object.values(s.hass.states).filter((x) => SOURCES.state(x));

test("the show home has a list, empty until the layer asks, and no other home has one", async () => {
  for (const n of readdirSync(new URL(web + "demo_homes/", import.meta.url)).filter((f) => f.endsWith(".json"))) assert.equal(sources(await make({ plan: plan(n), planName: n.slice(0, -5), permanent: false })).length, n === "show-home.json" ? 1 : 0, n);
});
test("when the layer asks, two aircraft are in the sky of the example, wherever it is", async () => {
  for (const home of [undefined, { latitude: -36.8, longitude: 174.8 }]) {
    const s = await make({ plan: plan("show-home.json"), planName: "show-home", permanent: false, home }); let told = 0; s.listen(() => told++); assert.deepEqual(sources(s)[0].attributes.flights, []); const at = homeAt(s.hass, null); assert.ok(at);
    s.aircraft((list) => madeUp(list, at)); const [x] = sources(s), a = new Aircraft(); assert.deepEqual([told, x.state, x.attributes.flights.length], [1, "2", 2]); a.read([x]); assert.equal(a.sky(at).length, 2);
  }
});
