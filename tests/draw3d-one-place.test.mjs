// On a phone the drawing and 3D stand in the same place (RIT-TEL-3D): which one is shown, and what brings the drawing back.
import test from "node:test";
import assert from "node:assert/strict";
const { r3Methods } = await import("../custom_components/windowlit/www/windowlit/fn/draw3d.js"), store = new Map(); let small = true, turned = null;
globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)) };
globalThis.matchMedia = () => ({ get matches() { return small; }, addEventListener: (_, f) => { turned = f; }, removeEventListener() {} });
const el = () => { const e = { attributes: {}, setAttribute: (k, v) => { e.attributes[k] = v; }, classList: { toggle: (k, on) => { e.shown = on; } } }; return e; };
function tool() {
  const view = el(), surface = { ...el(), querySelector: () => view }, button = el(), said = [];
  return { ...r3Methods, tools: "wall", selected: { type: "opening", id: "d" }, said, view, button, dlg: { open: true, querySelector: (q) => (q === ".rtyta" ? surface : button) }, r3Create() { this.r3 = { zoom: (f) => said.push(f) }; }, r3Upd() {}, r3Close() { this.r3 = null; }, draw() {}, notify: (x) => said.push(x) };
}
test("one place on a phone: the drawing first, 3D with a tap, and the same thing selected", () => {
  small = true; store.set("sg_r3_bredvid", "1"); const t = tool(); t.r3Init(); assert.equal(t.r3on, false); assert.equal(t.view.hidden, true); assert.equal(t.button.attributes["aria-label"], "Show in 3D");
  store.clear(); t.r3Toggle(); assert.equal(t.r3Alone(), true); assert.equal(t.view.hidden, false); assert.equal(t.button.attributes["aria-pressed"], "true"); assert.match(t.said.at(-1), /in place of the drawing/); assert.deepEqual(t.selected, { type: "opening", id: "d" });
  assert.equal(store.size, 0, "a wide screen keeps its own choice"); t.r3Toggle(); assert.equal(t.r3on, false); assert.match(t.said.at(-1), /shown again/);
});
test("zoom is for what is seen", () => {
  small = true; const t = tool(); t.r3Init(); assert.equal(t.r3Zoom(1.4), false); t.r3Toggle(); assert.equal(t.r3Zoom(1.4), true); assert.equal(t.said.at(-1), 1.4); t.r3Zoom(0); assert.equal(t.said.at(-1), 0); t.r3 = null; assert.equal(t.r3Zoom(1.4), true, "no WebGL: nothing breaks");
  small = false; assert.equal(t.r3Zoom(1.4), false);
});
test("what has to be tapped in the drawing brings it back, and choosing in 3D does not", () => {
  small = true; const t = tool(); t.r3Follow(); t.r3Toggle(); t.r3Follow(); assert.equal(t.r3on, true, "the tool that was on already"); t.tools = "choose"; t.r3Follow(); assert.equal(t.r3on, true);
  for (const more of [{ tools: "door" }, { ulMode: "scale" }, { facadePick: new Set() }, { floorPart: "r" }, { many: new Set(["w"]) }]) {
    Object.assign(t, { tools: "choose", ulMode: null, facadePick: null, floorPart: null, many: null }); t.r3Follow(); t.r3Assign(true, false); Object.assign(t, more); t.r3Follow(); assert.equal(t.r3on, false, Object.keys(more)[0]);
  }
  t.r3Assign(true, false); t.r3Aside(); assert.equal(t.r3on, false); small = false; t.r3Assign(true, false); t.r3Aside(); assert.equal(t.r3on, true, "beside each other nothing has to go");
});
test("a tablet that is turned has both where there is room, and the drawing where there is not", () => {
  store.clear(); small = false; const t = tool(); t.r3Init(); t.r3Toggle(); assert.equal(store.get("sg_r3_bredvid"), "1"); small = true; turned(); assert.equal(t.r3on, false); small = false; turned(); assert.equal(t.r3on, true);
  t.dlg.open = false; small = true; turned(); assert.equal(t.r3on, true, "a closed drawing is left alone");
});
