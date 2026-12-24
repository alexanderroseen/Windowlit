import test from "node:test";
import assert from "node:assert/strict";
// "untouched since" is when the lock or the door was used, not when its sensor came back after a gap.
const { lastMove, movedAt, sinceWhen } = await import("../custom_components/windowlit/www/windowlit/fn/last-move.js");
const NOW = Date.now(), MIN = 6e4, ago = (m) => NOW - m * MIN, row = (s, m) => ({ s, lu: ago(m) / 1000 }), tick = () => new Promise((r) => setTimeout(r, 5));
const home = (states, log, fail) => { const h = { states: {}, asked: [], connection: {}, callWS: async (m) => { h.asked.push(m.entity_ids); if (fail && fail()) throw new Error("down"); return log; } };
  for (const [id, [state, m]] of Object.entries(states)) h.states[id] = { state, last_changed: new Date(ago(m)).toISOString() }; return h; };
const same = (a, b) => assert.ok(Math.abs(a - b) < 2, `${(NOW - a) / MIN} min ago, expected ${(NOW - b) / MIN}`);

test("silence is not a change, and the same state again is not one either", () => {
  same(lastMove([row("off", 500), row("on", 90), row("off", 80), row("unavailable", 10), row("off", 5)]).at, ago(80));
  same(lastMove([row("locked", 900), row("unknown", 3), row("locked", 2)]).at, ago(900));
  assert.equal(lastMove([]).at, 0); assert.equal(lastMove(undefined).at, 0); assert.equal(lastMove([row("unavailable", 9)]).at, 0);
});

test("all are asked for together, nothing is said before the answer, and a gap in the wifi does not count", async () => {
  const h = home({ "lock.a": ["locked", 5], "cover.g": ["closed", 4] }, { "lock.a": [row("unlocked", 700), row("locked", 600), row("unavailable", 6), row("locked", 5)], "cover.g": [row("open", 95), row("closed", 90), row("unavailable", 9), row("closed", 4)] });
  let told = 0; const again = () => told++;
  assert.equal(movedAt(h, "lock.a", again, NOW), 0); assert.equal(movedAt(h, "cover.g", again, NOW), 0); await tick();
  assert.deepEqual(h.asked, [["lock.a", "cover.g"]]); assert.equal(told, 1);
  same(movedAt(h, "lock.a", again, NOW), ago(600)); same(movedAt(h, "cover.g", again, NOW), ago(90)); await tick(); assert.equal(h.asked.length, 1);
  h.states["cover.g"] = { state: "open", last_changed: new Date(NOW).toISOString() }; same(movedAt(h, "cover.g", again, NOW), NOW); await tick(); assert.equal(h.asked.length, 1);   // seen to open
});

test("no answer: nothing is claimed, and it is asked again after a while, not at every change", async () => {
  let down = true; const h = home({ "lock.a": ["locked", 5] }, { "lock.a": [row("locked", 600)] }, () => down);
  assert.equal(movedAt(h, "lock.a", null, NOW), 0); await tick(); assert.equal(movedAt(h, "lock.a", null, NOW + MIN), 0); await tick(); assert.equal(h.asked.length, 1);
  down = false; assert.equal(movedAt(h, "lock.a", null, NOW + 6 * MIN), 0); await tick(); assert.equal(h.asked.length, 2); same(movedAt(h, "lock.a", null, NOW + 6 * MIN), ago(600));
});

test("a change older than a week, a lock that does not answer, and a home that cannot be asked", () => {
  const h = home({ "lock.old": ["locked", 20000], "lock.dead": ["unavailable", 5], "lock.b": ["locked", 7] }, {});
  same(movedAt(h, "lock.old", null, NOW), ago(20000)); assert.equal(movedAt(h, "lock.dead", null, NOW), 0); delete h.callWS; same(movedAt(h, "lock.b", null, NOW), ago(7));
});

test("two homes with the same entity id do not share an answer", async () => {
  const a = home({ "lock.a": ["locked", 5] }, { "lock.a": [row("unlocked", 60), row("locked", 50)] }), b = home({ "lock.a": ["locked", 5] }, { "lock.a": [row("unlocked", 40), row("locked", 30)] });
  movedAt(a, "lock.a", null, NOW); movedAt(b, "lock.a", null, NOW); await tick(); same(movedAt(a, "lock.a", null, NOW), ago(50)); same(movedAt(b, "lock.a", null, NOW), ago(30));
});

test("in Time travel the states carry their own times: nothing is asked, and the answer for now is kept", async () => {
  const h = home({ "lock.a": ["locked", 5] }, { "lock.a": [row("locked", 600)] }); movedAt(h, "lock.a", null, NOW); await tick();
  const then = { ...h, timeTravel: ago(3000), states: { "lock.a": { state: "unlocked", last_changed: new Date(ago(3100)).toISOString() } } };
  same(movedAt(then, "lock.a", null, NOW), ago(3100)); await tick(); assert.equal(h.asked.length, 1); same(movedAt(h, "lock.a", null, NOW), ago(600));
});

test("what nobody saw change is only known to be at least that old: no time is said for it", async () => {
  const week = 7 * 24 * 60, log = { "lock.still": [row("locked", week), row("unavailable", 6), row("locked", 5)], "lock.back": [row("unavailable", week), row("locked", 5)], "lock.used": [row("unlocked", week), row("locked", 600), row("unavailable", 6), row("locked", 5)] };
  const h = home({ "lock.still": ["locked", 5], "lock.back": ["locked", 5], "lock.used": ["locked", 5] }, log), ids = Object.keys(log); for (const id of ids) sinceWhen(h, id, null, NOW); await tick();
  assert.equal(sinceWhen(h, "lock.still", null, NOW), 0); assert.equal(sinceWhen(h, "lock.back", null, NOW), 0); same(sinceWhen(h, "lock.used", null, NOW), ago(600));
  assert.ok(movedAt(h, "lock.still", null, NOW) > 0, "the latest of all doors can still be worked out"); await tick(); assert.equal(h.asked.length, 1);
  h.states["lock.still"] = { state: "unlocked", last_changed: new Date(NOW).toISOString() }; same(sinceWhen(h, "lock.still", null, NOW), NOW);
});
