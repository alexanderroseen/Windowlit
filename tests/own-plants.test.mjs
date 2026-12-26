import test from "node:test";
import assert from "node:assert/strict";

globalThis.self ??= globalThis;
globalThis.location ??= { href: "http://ha.example/", hostname: "ha.example" };
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const { loadOwn } = await import("../custom_components/windowlit/www/windowlit/fn/plant-registry.js");
const BUNDLED = "/windowlit_static/windowlit/plants/plants.json";
const plant = { id: "V001", category: "Berry bushes", type: "Currant", nameLabel: "By the shed", guess: [1, 2] };
globalThis.fetch = async (url) => ({ ok: true, json: async () => ({ plants: [{ ...plant, nameLabel: String(url).includes("windowlit_data") ? "own file" : "example" }] }) });

function home({ files = {}, saved = null } = {}) {
  return { callWS: async (m) => {
    if (m.type === "windowlit/data_info") return { url: "/windowlit_data/", files };
    if (/get_user_data|data\/get|storage/.test(m.type)) return { value: m.key === "sg_vaxter" ? saved : null };
    return null;
  } };
}
test("the bundled example plants never appear in someone's home", async () => {
  assert.deepEqual((await loadOwn(home(), BUNDLED)).plants, []);
});
test("plants.json in the data area is shown", async () => {
  assert.equal((await loadOwn(home({ files: { "plants.json": 1 } }), BUNDLED)).plants[0].nameLabel, "own file");
});
test("an address set in the card is shown", async () => {
  assert.equal((await loadOwn(home(), "/local/my-plants.json", true)).plants.length, 1);
});

test("the plant map finds its files beside itself, and the home's own file wins under every address of the example", async () => {
  const at = new URL("../custom_components/windowlit/www/windowlit/plants/", import.meta.url), { plantFile } = await import(new URL("plantdata.js", at)), own = home({ files: { "plants.json": 7, "care.json": 8 } });
  for (const url of [BUNDLED, new URL("plants.json", at).href, new URL("plants.json", at).href + "?v=3"]) {
    assert.equal(await plantFile(own, url), "http://ha.example/windowlit_data/plants.json?v=7"); assert.equal(await plantFile(home(), url), url, "no file of its own"); assert.equal(await plantFile({ ...own, demo: true }, url), url);
  }
  for (const url of ["/local/plants.json", "https://other.example/windowlit_static/windowlit/plants/plants.json"]) assert.equal(await plantFile(own, url), url); assert.equal(await plantFile(own, undefined), undefined);
  const { readFileSync, existsSync } = await import("node:fs"), map = readFileSync(new URL("windowlit-plant-map.js", at), "utf8"); assert.doesNotMatch(map, /windowlit_static/);
  const files = [...map.matchAll(/\bhere\("([^"]+)"\)|new URL\("\.\/([\w-]+\.js)"/g)].map((m) => m[1] || m[2]); assert.ok(files.length >= 10, files.join()); for (const f of files) assert.ok(existsSync(new URL(f, at)), f);
});
