// What is inside a wall: what can be written, where it is on the wall, and that it follows the wall when that is moved, split, bent, turned or removed.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { R, at, copy, plan } from "./wall-record-box.mjs";
const { splitWall } = await at("fn/wall-split.js"), FACE = await at("fn/wall-record-face.js"), en = { language: "en", states: {} };
const mark = (o) => ({ id: "m1", side: "plus", kind: "wire", how: "measured", from: "a", p: [[0.5, 1.1], [5, 1.1]], ...o }), wallOf = (p, id = "v1") => p.wallList.find((w) => w.id === id), write = (p, e, id = "v1") => R.placed(p, wallOf(p, id), e);
/** Where a mark is in the drawing: every point as [x, z, height], for straight walls. */
const spots = (p, id, m) => { const w = wallOf(p, id), f = R.faceOf(p, w, m.side), L = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]), u = [(w.b[0] - w.a[0]) / L, (w.b[1] - w.a[1]) / L]; return m.p.map(([x, y]) => { const s = m.from === "a" ? f.from + x : f.to - x; return [w.a[0] + u[0] * s, w.a[1] + u[1] * s, y]; }); };
const near = (a, b, d = 0.006) => a.length === b.length && a.every((p, i) => p.every((v, j) => Math.abs(v - b[i][j]) <= d));
const cut = (p, id, s, as = "v9") => { const x = splitWall({ walls: p.wallList, openings: p.openings, rooms: p.room }, id, s, as); return { ...copy(p), wallList: x.walls, openings: x.openings }; };
const slid = (p, by, only) => { const x = copy(p); for (const w of x.wallList) if (!only || only.includes(w.id)) { w.a = [w.a[0], w.a[1] + by]; w.b = [w.b[0], w.b[1] + by]; } return x; };

test("what can be written, and what cannot", () => {
  const ok = (e) => assert.equal(R.validWall("v1", e), true), no = (e) => assert.notEqual(R.validWall("v1", e), true, JSON.stringify(e)); ok({ note: "x" }); ok({ layers: [{ kind: "panel" }] }); ok({ marks: [mark()] }); ok(write(plan(), { marks: [mark()] }));
  no(null); no([]); no({ note: "see https://example.com" }); no({ note: "javascript:alert(1)" }); no({ date: "2026-02-30" }); no({ layers: [{ kind: "panel", mm: -1 }] }); no({ layers: [{ kind: "panel", mm: "22" }] }); no({ marks: [mark({ side: "up" })] }); no({ marks: [mark({ p: [] })] }); no({ marks: [mark({ p: [[0, NaN]] })] }); no({ marks: [mark(), mark()] });
});
test("one entry that cannot be read is left alone, and the others are there", () => { const r = R.readWalls({ v1: { note: "a" }, v2: { layers: "x" }, v3: { note: "b" } }); assert.deepEqual([Object.keys(r.walls), r.bad], [["v1", "v3"], ["v2"]]); assert.deepEqual(R.readWalls(null), { walls: {}, bad: [] }); });
test("each side has its own length: the room inside, the whole wall outside", () => {
  const p = plan(), f = R.faceOf(p, wallOf(p), "plus"), g = R.faceOf(p, wallOf(p), "minus"), l = [f, g].map((x) => Math.round(x.length * 1000) / 1000).sort(); assert.deepEqual(l, [5.8, 6.2]); assert.equal(R.outsideOf(p, wallOf(p)), g.rooms.length ? "plus" : "minus");
});
test("the sum of the layers beside the drawn thickness: thicker, thinner, unknown", () => { assert.deepEqual(R.sumOf([{ mm: 22 }, { mm: 28 }, { mm: 145 }, { mm: 13 }], 0.2), { mm: 208, drawn: 200, off: -8, unknown: 0 }); assert.deepEqual(R.sumOf([{ mm: 100 }, {}], 0.2), { mm: 100, drawn: 200, off: 100, unknown: 1 }); });
test("a wall that is moved keeps every measure, and nothing is said about it", () => { const p = plan(), e = write(p, { marks: [mark()], layers: [{ kind: "panel", mm: 22 }] }), q = slid(p, -1); const r = R.follow({ v1: e }, q); assert.deepEqual(r.entries.v1.marks, e.marks); assert.deepEqual(r.news, []); assert.deepEqual(R.since(q, wallOf(q), r.entries.v1), {}); });
test("a wall that is split at any place: every point is where it was, both parts have the layers, and Undo gives back the same", () => {
  const p = plan(), e = write(p, { layers: [{ kind: "panel", mm: 22 }], paint: { plus: "A", minus: "B" }, marks: [mark(), mark({ id: "m2", kind: "box", side: "minus", from: "b", p: [[0.4, 0.2]] }), mark({ id: "m3", kind: "pipe", from: "b", p: [[1, 0], [1, 2.3]] })] });
  for (const s of [0.7, 1.9, 3, 3.5, 5.2]) for (const known of [true, false]) {
    const q = cut(p, "v1", s), r = R.follow({ v1: e }, q, known ? R.cutsOf(p, q) : {}); assert.deepEqual(Object.keys(r.entries).sort(), ["v1", "v9"], `${s}`); assert.deepEqual(r.news.map((x) => x.how), ["split"]);
    const all = ["v1", "v9"].flatMap((id) => { assert.deepEqual(r.entries[id].layers, e.layers); assert.deepEqual(r.entries[id].paint, e.paint); assert.equal(R.validWall(id, r.entries[id]), true); return (r.entries[id].marks || []).map((m) => [m, spots(q, id, m)]); });
    for (const m of e.marks) { const want = spots(p, "v1", m), got = all.filter(([x]) => x.kind === m.kind).flatMap(([, l]) => l); for (const w of want) assert.ok(got.some((g) => near([w], [g])), `${m.kind} at ${w} after a cut at ${s}: ${JSON.stringify(got)}`); }
    const back = R.follow(r.entries, p), one = back.entries.v1; assert.deepEqual([Object.keys(back.entries), back.gone, one.marks.length], [["v1"], [], 3], `${s}`); assert.deepEqual({ ...one, marks: 0 }, { ...e, marks: 0 }); if (s > 1.9 && s < 5) assert.deepEqual(one, e);
    for (const m of e.marks) { const x = one.marks.find((y) => y.kind === m.kind), l = spots(p, "v1", x); assert.ok(near(l, spots(p, "v1", m)) || near([...l].reverse(), spots(p, "v1", m)), `${m.kind} back after a cut at ${s}`); }   // a measure may be from the other corner, but the place is the same
  }
});
test("split and then moved before it is saved: only the drawing tool knows, and both parts still have theirs", () => {
  const p = plan(), e = write(p, { layers: [{ kind: "panel", mm: 22 }], marks: [mark()] }), q = cut(p, "v1", 3.5), z = slid(q, -1, ["v9"]), r = R.follow({ v1: e }, z, R.cutsOf(q, z, R.cutsOf(p, q))); assert.equal(r.entries.v9.layers.length, 1); assert.equal(r.entries.v9.marks.length, 1); assert.equal(r.entries.v1.marks.length, 1);
});
test("a shorter wall keeps the measures from the same corner, and what is beyond the end is said", () => {
  const p = plan(), e = write(p, { marks: [mark({ from: R.faceOf(p, wallOf(p), "plus").left })] }), q = copy(p); for (const w of q.wallList) for (const k of ["a", "b"]) if (w[k][0] === 6) w[k][0] = 4; for (const r of q.room) r.p = r.p.map((c) => (c[0] === 6 ? [4, c[1]] : c));
  const r = R.follow({ v1: e }, q), f = R.faceOf(q, wallOf(q), "plus"); assert.deepEqual(r.entries.v1.marks, e.marks); assert.equal(R.misfit(f, r.entries.v1.marks[0]).why, "beyond"); assert.ok(R.since(q, wallOf(q), r.entries.v1).longer.plus < -1.9); assert.match(FACE.whyText(f, r.entries.v1.marks[0]), /\w/);
});
test("a round wall: the measures go along it, each side with its own length, and that it was bent is said", () => {
  const p = plan(), e = write(p, { marks: [mark({ p: [[0.5, 1]] })] }), q = copy(p); wallOf(q).arc = 60; const r = R.follow({ v1: e }, q); assert.deepEqual(r.entries.v1.marks, e.marks); assert.equal(R.since(q, wallOf(q), r.entries.v1).bent, true); const a = R.faceOf(q, wallOf(q), "plus").length, b = R.faceOf(q, wallOf(q), "minus").length; assert.ok(Math.max(a, b) > 6.2 && Math.abs(a - b) > 0.15, `${a} ${b}`);
});
test("a wall that is gone keeps everything and is told, and is found again when it comes back", () => {
  const p = plan(), e = write(p, { note: "x", marks: [mark()] }), q = copy(p); q.wallList = q.wallList.filter((w) => w.id !== "v1"); const r = R.follow({ v1: e }, q); assert.deepEqual(r.entries, { v1: e }); assert.deepEqual(r.gone, ["v1"]); assert.deepEqual(R.follow(r.entries, p), { entries: { v1: e }, gone: [], news: [], changed: false });
});
test("what is in the way: above the ceiling, in a window, and nothing wrong beside it", () => {
  const p = plan([], { openings: [{ id: "o1", wall: "v1", type: "windowPane", pos: 1.5, width: 1, height: 1.2, sill: 0.9 }] }), f = R.faceOf(p, wallOf(p), "plus"), at1 = (x, y) => R.misfit(f, mark({ from: "a", p: [[x, y]] }))?.why; assert.equal(at1(1.4, 1.5), "opening"); assert.equal(at1(1.4, 0.4), undefined); assert.equal(at1(4, 1.5), undefined); assert.equal(at1(4, 9), "above"); assert.equal(R.misfit(f, mark({ p: [[0.2, 1.5], [3, 1.5]] })).why, "opening", "a line that crosses the window");
});
test("the entry never changes the drawing, and what is given to follow() is left alone", () => { const p = plan(), e = write(p, { marks: [mark()] }), before = JSON.stringify([p, e]); R.follow({ v1: e }, p); R.follow({ v1: e }, cut(p, "v1", 2)); assert.equal(JSON.stringify([p, e]), before); });
test("the words of a mark say how it is known, in metres and in feet", () => {
  const p = plan(), f = R.faceOf(p, wallOf(p), "plus"), feet = { language: "en", states: {}, config: { unit_system: { length: "mi" } } }; for (const [how, text] of Object.entries(R.HOWS)) assert.ok(FACE.markText(en, f, mark({ how })).includes(text), how); assert.match(FACE.markText(feet, f, mark()), /′|″/); assert.equal(FACE.thick(feet, 12.7), '1/2″');
});
test("feet and inches: every measure in centimetres is turned by feet.js, in Swedish too, and a thickness in inches is left to the page", async () => {
  const { unitOf } = await at("fn/feet.js"), sv = JSON.parse(readFileSync([new URL("../custom_components/windowlit/lang/sv.json", import.meta.url), new URL("../../lang/sv.json", import.meta.url)].find((f) => existsSync(f)), "utf8")), own = (k) => { assert.ok(sv[k], k); return [k, sv[k]]; };
  for (const k of ["From the corner (cm)", "Above the floor (cm)", "Between the studs, from centre to centre (cm)"]) for (const l of own(k)) assert.equal(unitOf(l), "cm", l); for (const l of own("Thickness (inches)")) assert.equal(unitOf(l), "", l);
});
test("a drawing that came in the place of another has cut nothing, though its walls lie where the others lay", () => {
  const p = plan(), q = copy(p); for (const w of q.wallList) w.id = "n" + w.id; assert.deepEqual(R.cutsOf(p, q), {}); assert.deepEqual(Object.keys(R.cutsOf(p, cut(p, "v1", 3))), ["v9"]);
});
