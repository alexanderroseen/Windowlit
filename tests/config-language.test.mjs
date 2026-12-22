import test from "node:test";
import assert from "node:assert/strict";

globalThis.self ??= globalThis;   // lang.js runs in a browser
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
const { adaptConfig } = await import("../custom_components/windowlit/www/windowlit/fn/field-names.js");
const { loadLanguage } = await import("../custom_components/windowlit/www/windowlit/fn/lang.js");

// a language pack is requested only when the card resolves to something other than English
async function packRequested() {
  const calls = [];
  globalThis.fetch = async (url) => { calls.push(String(url)); throw new Error("offline"); };
  const hass = { language: "en", callWS: async (m) => { calls.push(m.type); throw new Error("offline"); } };
  await Promise.resolve(loadLanguage(hass)).catch(() => {});
  return calls.length > 0;
}
test("a language inside the demo settings does not lock the card language", async () => {
  assert.equal(adaptConfig({ demo: { language: "sv" } }).demo.language, "sv");
  assert.equal(await packRequested(), false);
});
test("the card's own language setting still wins", async () => {
  adaptConfig({ language: "sv" });
  assert.equal(await packRequested(), true);
  adaptConfig({ language: "" });
});
