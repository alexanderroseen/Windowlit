import test from "node:test";
import assert from "node:assert/strict";
import { LayerButton } from "../custom_components/windowlit/www/windowlit/fn/layer-button.js";
function button(fetch) {
  const events = [], attrs = {};
  const k = { isConnected: true, _sheet: {}, _fn: { limited: () => false }, _fnLib: { LAYER_GROUPS: [] },
    _control: { receipt: text => events.push(text) } };
  const b = k._layerPanel = new LayerButton(k, fetch);
  b.wait = async () => {};
  b.mount({ querySelector: () => ({ addEventListener() {}, setAttribute(n,v) { attrs[n] = v; }, removeAttribute(n) { delete attrs[n]; } }) });
  return { b, k, events, attrs };
}
test("a missed idle load is retried once for two presses and a lost permission cancels the opening", async t => {
  const saved = globalThis.requestIdleCallback;
  t.after(() => { if (saved) globalThis.requestIdleCallback = saved; else delete globalThis.requestIdleCallback; });
  globalThis.requestIdleCallback = cb => cb();
  const calls = [], gate = Promise.withResolvers();
  let opens = 0;
  const { b, k, attrs } = button(async tail => { calls.push(tail); if (!tail) throw Error(); return gate.promise; });
  b.warm();
  await new Promise(r => setImmediate(r));
  const open = b.openUp();
  assert.equal(open, b.openUp());
  assert.equal(attrs["aria-busy"], "true");
  k._fn.limited = () => true;
  gate.resolve({ LayerPanel: class { openUp() { opens++; } } });
  await open;
  assert.equal(opens, 0);
  assert.deepEqual(calls, ["", "#1"]);
  assert.ok(!("aria-busy" in attrs));
  k._fn.limited = () => false;
  await b.openUp();
  assert.equal(opens, 1);
});
test("a missing module reports failure and a fresh press works", async t => {
  t.mock.method(console, "warn", () => {});
  let fail = true, count = 0;
  const { b, events } = button(async () => { if (fail) throw Error(); return { LayerPanel: class { openUp() { count++; } } }; });
  await b.openUp();
  assert.match(events.at(-1), /Try again/);
  fail = false;
  await b.openUp();
  assert.equal(count, 1);
});
