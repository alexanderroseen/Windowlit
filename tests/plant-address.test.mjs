import test from "node:test";
import assert from "node:assert/strict";

// The plant file has one address, however Home Assistant is opened. The card reads the page's host when it loads, so
// every host gets its own copy of the module.
const elements = {};
globalThis.self ??= globalThis;
globalThis.window ??= globalThis;
globalThis.HTMLElement ??= class {};
globalThis.customElements ??= { get: (n) => elements[n], define: (n, type) => { elements[n] = type; } };
const HOSTS = ["http://ha.example:8123/", "http://localhost:8123/", "http://127.0.0.1:8123/", "http://[::1]:8123/", "https://home.example/"];
const address = {};
for (const [i, host] of HOSTS.entries()) {
  Object.defineProperty(globalThis, "location", { value: new URL(host), configurable: true, writable: true });
  delete elements["windowlit-card"];
  await import(`../custom_components/windowlit/www/windowlit/windowlit-card.js?host=${i}`);
  const card = elements["windowlit-card"];   // kept now: the next import replaces it
  address[host] = (config) => card.prototype._plantUrl.call({ _config: config });
}

for (const host of HOSTS) {
  test(`the plant file is found from ${host}`, () => {
    assert.equal(address[host]({}), "/windowlit_static/windowlit/plants/plants.json");
  });
  test(`an address set in the card still wins on ${host}`, () => {
    assert.equal(address[host]({ plants_url: "/local/my-plants.json" }), "/local/my-plants.json");
  });
}
