import test from "node:test";
import assert from "node:assert/strict";
import { follow } from "../custom_components/windowlit/www/windowlit/fn/ha-storage.js";

const flush = () => new Promise(resolve => setImmediate(resolve));
function bench() {
  const active = new Set(), listeners = new Set(), values = [], reads = [];
  const connection = {
    addEventListener(_, f) { listeners.add(f); },
    removeEventListener(_, f) { listeners.delete(f); },
    async subscribeMessage(f) { active.add(f); return () => active.delete(f); }
  };
  const h = { connection, async callWS({ type }) {
    if (type !== "frontend/get_system_data") return {};
    const q = Promise.withResolvers(); reads.push(q); return q.promise;
  } };
  const stop = follow(h, "example", x => values.push(x));
  return { active, listeners, stop, reads, values, ready() { for (const f of listeners) f(); } };
}
test("a late fallback, a failed read and a closed screen cannot erase a newer value", async () => {
  const b = bench(); await flush();
  const [send] = b.active;
  send({ exists: false }); send({ exists: true, value: 2 });
  b.reads[0].resolve({ value: 1 }); await flush();
  send({ exists: false }); b.reads[1].reject(3); await flush();
  send({ exists: false }); b.stop(); b.reads[2].reject(3); await flush();
  assert.deepEqual(b.values, [2]);
});
test("twenty ready events keep one subscription and leave none on close", async () => {
  const b = bench(); await flush();
  const [old] = b.active;
  for (let i = 0; i < 20; ++i) { b.ready(); await flush(); }
  old({ exists: true, value: 1 });
  assert.equal(b.active.size, 1);
  assert.deepEqual(b.values, []);
  b.stop();
  assert.equal(b.active.size + b.listeners.size, 0);
});
test("a read that fails is asked again and the answer arrives", async t => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const b = bench(); await flush();
  const [send] = b.active;
  send({ exists: false }); b.reads[0].reject(3); await flush();
  assert.deepEqual(b.values, []);
  t.mock.timers.tick(15001); await flush();
  b.reads[1].resolve({ value: 4 }); await flush();
  assert.deepEqual(b.values, [4]);
  b.stop();
});
