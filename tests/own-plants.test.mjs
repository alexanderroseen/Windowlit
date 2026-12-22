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
