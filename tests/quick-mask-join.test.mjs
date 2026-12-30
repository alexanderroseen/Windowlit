/* The masks of the lit lamps outside are one picture: 24 of them unpacked took 300 MB, and a phone closed the page. */
import test from "node:test";
import assert from "node:assert/strict";
const W = "../custom_components/windowlit/www/windowlit/fn/"; let open = 0, most = 0, drawn = [], fail = false, n = 0;
globalThis.fetch = async (u) => ({ ok: !fail, status: 404, blob: async () => u });
globalThis.createImageBitmap = async (u) => { open++; most = Math.max(most, open); return { u, width: 40, height: 60, close() { open--; } }; };
globalThis.document = { createElement: () => ({ width: 300, height: 150, getContext: () => ({ drawImage(p, x, y, w, h) { drawn.push([p.u, w, h, this.globalAlpha]); } }), toBlob(f) { f({}); } }) };
URL.createObjectURL = () => `blob:${++n}`; const gone = []; URL.revokeObjectURL = (u) => gone.push(u);
const { join } = await import(W + "quick-mask-join.js"), { outsideMasks } = await import(W + "quick-outside.js"), rest = () => new Promise((r) => setTimeout(r, 5));

test("the masks become one, each with its strength, unpacked one at a time, and the card is told once", async () => {
  let told = 0; const done = () => told++, l = [["a", 1], ["b", 0.5], ["c", 0.25]]; assert.equal(join(l, done), null); assert.equal(join(l, done), null); await rest();
  assert.equal(told, 1); assert.deepEqual(join(l, done), { url: "blob:1" }); assert.equal(most, 1); assert.equal(open, 0); assert.deepEqual(drawn, [["a", 1280, 1920, 1], ["b", 1280, 1920, 0.5], ["c", 1280, 1920, 0.25]]);
});
test("a mask that cannot be read is said, so that the lamps are drawn one by one", async () => { fail = true; const l = [["x", 1], ["y", 1]], w = console.warn; console.warn = () => {}; join(l, () => {}); await rest(); console.warn = w; fail = false; assert.ok(join(l, () => {}).failed); });
test("old ones are given back", async () => { for (let i = 0; i < 15; i++) { join([[`p${i}`, 1]], () => {}); await rest(); } assert.ok(gone.length >= 3); assert.match(join([["p8", 1]], () => {}).url, /^blob:/); });
test("the lit lamps outside give their masks with their strength", () => { const h = { states: { "light.a": { state: "on", attributes: { brightness: 255 } }, "light.b": { state: "off", attributes: {} } } }; assert.deepEqual(outsideMasks(h, [{ light: ["light.a"], mask: "m.png" }, { light: ["light.b"], mask: "n.png" }]), [["m.png", 1]]); assert.deepEqual(outsideMasks(h, undefined), []); });
test("a room where some lamps are lit gives its pools to the same layer, and a wholly lit one gives none", async () => {
  const { maskCss } = await import(W + "quick-lamp-sheet.js"), on = { state: "on", attributes: { brightness: 255 } }, r = { lights: ["light.a", "light.b"], poly: "0.1,0.1 0.5,0.1 0.5,0.5", box: [0.1, 0.1, 0.5, 0.5], lamps: [{ entity: "light.a", xy: [0.2, 0.2] }, { entity: "light.b", xy: [0.4, 0.2] }] };
  const some = [], css = maskCss({ states: { "light.a": on, "light.b": { state: "off", attributes: {} } } }, r, 0.75, "m.png", false, some); assert.match(css, /composite/); const p = some.find((x) => x.round); assert.deepEqual(p.round.slice(0, 2), [0.2, 0.2]); assert.equal(p.strong, 1); assert.equal(some.find((x) => x.clip).clip.length, 3);
  assert.match(css, new RegExp(`ellipse ${(p.round[2] * 100).toFixed(1)}% ${(p.round[3] * 100).toFixed(1)}%`)); const all = []; assert.doesNotMatch(maskCss({ states: { "light.a": on, "light.b": on } }, r, 0.75, "m.png", false, all), /composite/); assert.deepEqual(all, []);
});
