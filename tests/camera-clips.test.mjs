import test from "node:test";
import assert from "node:assert/strict";
globalThis.self ||= globalThis;
const { mowAt } = await import("../custom_components/windowlit/www/windowlit/fn/clip.js");

// The memory card as Home Assistant's media library shows it: cameras, then days, then files named by their start and end.
const two = (n) => String(n).padStart(2, "0"), stamp = (t) => { const d = new Date(t); return `${d.getFullYear()}${two(d.getMonth() + 1)}${two(d.getDate())}${two(d.getHours())}${two(d.getMinutes())}${two(d.getSeconds())}`; };
const NOW = new Date(2026, 5, 10, 14, 0, 0).getTime(), MIN = 60e3, asked = [];
const files = [[NOW - 90 * MIN, 20, "Motion"], [NOW - 30 * MIN, 30, "Motion Person"], [NOW, 40, "Motion Vehicle"], [NOW + 5 * MIN, 15, "Motion Animal"], [NOW + 50 * MIN, 15, "Motion"], [NOW - 14.2 * 60 * MIN, 60, "Motion Visitor"]];
const h = { callWS: async (m) => {
  const id = m.media_content_id; asked.push(id);
  if (id === "media-source://reolink") return { children: [{ title: "Tradgarden", media_content_id: "media-source://reolink/CAM|abc|0" }] };
  const [, , , , y, mo, d] = id.split("|").map((x, i) => (i > 3 ? +x : x)), on = (t) => { const q = new Date(t); return q.getFullYear() === y && q.getMonth() + 1 === mo && q.getDate() === d; };
  return { children: files.filter(([t]) => on(t)).map(([t, s, what]) => ({ title: `${new Date(t).toTimeString().slice(0, 8)} 0:00:${s} ${what}`, media_content_id: `media-source://reolink/FILE|abc|0|sub|x|${stamp(t)}|${stamp(t + s * 1000)}` })) };
} };
const garden = { id: "tradgarden", nameLabel: "Trädgården" };

test("the clip that was being recorded is found, with the nearest ones around it, in order", async () => {
  const r = await mowAt(h, garden, NOW + 10e3);
  assert.equal(r.covered.start, NOW); assert.deepEqual(r.covered.types, ["vehicle"]);
  assert.equal(r.mow.length, 4); assert.deepEqual(r.mow.map((x) => x.start), [...r.mow.map((x) => x.start)].sort((a, b) => a - b));
  assert.ok(r.mow.includes(r.covered));
});

test("a moment without a clip gets the nearest ones and none is said to cover it", async () => {
  const r = await mowAt(h, garden, NOW + 25 * MIN);
  assert.equal(r.covered, null); assert.equal(r.mow.length, 4);
});

test("just after midnight the day before is read as well", async () => {
  const t = new Date(2026, 5, 10, 0, 10, 0).getTime(), n = asked.length; await mowAt(h, garden, t);
  assert.deepEqual(asked.slice(n).filter((x) => x.includes("/DAY|")).map((x) => +x.split("|").at(-1)).sort((a, b) => a - b), [9, 10]);
});

test("a camera without a memory card is missing, not empty", async () => {
  assert.deepEqual(await mowAt(h, { id: "garaget", nameLabel: "Garaget" }, NOW), { missing: true });
});
