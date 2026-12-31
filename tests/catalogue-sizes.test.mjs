import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

// Every model can be drawn in the smallest and in the largest size that the form takes: something is drawn, every point is a number, and it does not become a million surfaces.
globalThis.self ??= globalThis;
const base = new URL("../custom_components/windowlit/www/windowlit/fn/", import.meta.url);
const { types, buildObject, validOnesMeasure } = await import(new URL("kit.js", base));
const registry = await types(async (path) => JSON.parse(await readFile(new URL(path, base), "utf8")));
const [SMALLEST, LARGEST, LONGEST] = [0.5, 2000, 5000], MOST = 20000;

for (const [name, size] of [["the smallest size", () => [SMALLEST, SMALLEST, SMALLEST]], ["a quarter of its size", (m) => m.map((v) => Math.max(SMALLEST, v / 4))], ["the largest size", (m, line) => [line ? LONGEST : LARGEST, LARGEST, LARGEST]]]) test("the whole catalogue in " + name, () => {
  const bad = [];
  for (const [type, row] of Object.entries(registry)) {
    const m = size(row.m, row.line);
    try {
      const { d } = buildObject("fm_test", { type, m, f: row.f, x: 0, y: 0, z: 0 }).o, triangles = d.reduce((n, q) => n + q.i.length / 3, 0);
      if (!triangles) bad.push(type + ": nothing is drawn"); if (triangles > MOST) bad.push(`${type}: ${triangles} triangles`);
      if (!d.every((q) => q.p.every(Number.isFinite) && q.i.every((k) => k * 3 < q.p.length))) bad.push(type + ": a point that is not a number");
    } catch (e) { bad.push(`${type}: ${e.message}`); }
  }
  assert.deepEqual(bad, []);
});

test("the sizes above are the limits of the form", () => {
  const fits = (m, row = registry.chair) => validOnesMeasure(m, row);
  assert.ok(fits([SMALLEST, SMALLEST, SMALLEST])); assert.ok(fits([LARGEST, LARGEST, LARGEST])); assert.ok(!fits([SMALLEST / 2, 50, 50])); assert.ok(!fits([LARGEST + 1, 50, 50]));
  assert.ok(fits([LONGEST, 50, 50], { line: 1 })); assert.ok(!fits([LONGEST + 1, 50, 50], { line: 1 }));
});
