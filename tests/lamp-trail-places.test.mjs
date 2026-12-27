// Where the layer "What turned on the light" (fn/lamp-trail.js) is chosen, who has it, and that the box of a lamp says what it knows.
import test from "node:test";
import assert from "node:assert/strict";
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get() {}, define() {} }; globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.matchMedia ??= () => ({ matches: false, addEventListener() {} }); globalThis.location ??= new URL("http://localhost/"); globalThis.screen ??= { width: 1280, height: 800 }; globalThis.document ??= { createElement: () => ({ style: {}, setAttribute() {}, append() {} }), addEventListener() {}, documentElement: { style: {} } };
const web = "../custom_components/windowlit/www/windowlit/", L = await import(web + "functions.js"), { moduleFile } = await import(web + "fn/module-file.js"), { whyIn } = await import(web + "fn/quick-menu.js"), ID = "lamp-trail";
const features = (admin, profile) => new L.Features({ _config: profile ? { profile } : {}, _hass: { states: {} }, _data: null, isAdmin: () => admin });

test("a layer of its own that is off on every screen until somebody chooses it", () => {
  const f = L.FEATURES.find((x) => x.id === ID); assert.deepEqual([f.standard, f.admin, f.kind, f.layerGroup, moduleFile(ID)], [[0, 0, 0], true, "layer", "planera", "lamp-trail"]); assert.ok(L.LAYER_TEXT[ID][1]);
  const F = features(true); assert.equal(F.active(ID), false); F.custom[ID] = true; assert.equal(F.active(ID), true);
});
test("chosen on the screen, but a guest, a child and a babysitter neither have it nor see it in Layers", () => {
  for (const [admin, profile] of [[false], [true, "barn"], [true, "barnvakt"], [false, "barn"], [false, "barnvakt"]]) { const F = features(admin, profile); F.custom[ID] = true; assert.deepEqual([F.active(ID), F.finns(ID)], [false, false], `${admin} ${profile}`); }
});
test("the box of the lamp says it at once, in safe text, and is as before without the layer", () => {
  const box = () => { const at = { html: "", firstElementChild: { addEventListener() {} }, insertAdjacentHTML(w, t) { this.html += t; } }; return { at, querySelector: () => at }; };
  const a = box(), b = box(), k = { _lampTrail: { words: (id) => (id === "light.hall" ? "Motion in <the hall> 15:33" : "") } };
  whyIn(k, a, "light.hall"); assert.equal(a.at.html, '<p style="margin:0">Motion in &lt;the hall&gt; 15:33</p>'); whyIn(k, b, "light.desk"); assert.equal(b.at.html, ""); const c = box(); whyIn({}, c, "light.hall"); assert.equal(c.at.html, "");
});
