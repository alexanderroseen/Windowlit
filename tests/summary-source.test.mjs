/* How many locks and doors that answer is said where the sentence is about them, and never beside a battery (F31-C2). */
import test from "node:test";
import assert from "node:assert/strict";
const { story } = await import("../custom_components/windowlit/www/windowlit/fn/summary.js");
const h = { states: {}, language: "en", locale: { language: "en" }, connected: true };
const give = (o) => ({ read: 3, opened: 9, tot: 12, responding: 12, latest: 0, ...o });
const battery = [{ keyName: "b", order: 5, text: "Battery 1 %: Dimmer sauna" }];
const say = (o) => { const s = story({ h, poster: [], give: give(), ...o }); return `${s.sentence} | ${s.under}`.replace(/<[^>]*>/g, ""); };
test("a battery to replace says nothing about locks and doors that answer", () => {
  const t = say({ poster: battery }); assert.match(t, /battery needs replacing/); assert.doesNotMatch(t, /12|answer/);
});
test("when something is silent it is said, whatever the sentence is about", () => {
  assert.match(say({ poster: battery, give: give({ responding: 10 }) }), /2 sensors not responding/); assert.match(say({ give: give({ responding: 11 }) }), /1 sensors? not responding/);
});
test("that all locks and doors answer is said when they are what the sentence is about", () => {
  assert.match(say({}), /Everything is locked and closed\. \| .*[Aa]ll 12 locks and doors answer/);
  assert.match(say({ poster: [{ keyName: "d", type: "door", nameLabel: "Back door", t: 1 }] }), /Back door stands open.*all 12 locks and doors answer/);
});
