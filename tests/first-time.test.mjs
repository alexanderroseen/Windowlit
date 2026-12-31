/* What stopped somebody who drew a house for the first time, by the screen alone (INSP29-TID, 2026-12-31). */
import test from "node:test";
import assert from "node:assert/strict";
import { Tool } from "./drawing-promises.mjs";
const F = "../custom_components/windowlit/www/windowlit/fn/", { normPlan } = await import(F + "planbuild.js"), { r3Methods } = await import(F + "draw3d.js"), { roofMethods } = await import(F + "drawer-roof.js");
const L = [[0, 0], [8.3, 0], [8.3, 4.15], [3.15, 4.15], [3.15, 7.3], [0, 7.3]];
const PLAN = () => normPlan({ v: 1, use: true, roof: "gableRoof", roofPitch: 27, wallList: L.map((a, i) => ({ id: "v" + (i + 1), a, b: L[(i + 1) % 6], t: 0.15, storey: 0 })), room: [{ id: "r1", nameLabel: "Hall", p: L }], openings: [] });
test("the roof is seen in 3D in the step Roof until it is turned off there, and elsewhere as it was chosen", () => {
  const rt = Object.assign(Object.create(r3Methods), { r3Kept: () => ({}) }), roof = (mode) => { rt.krMode = mode; return rt.r3Option().roof; }; assert.equal(roof(null), false); assert.equal(roof("roof"), true); rt.r3NoRoof = true; assert.equal(roof("roof"), false); rt.r3Kept = () => ({ roof: true }); assert.equal(roof(null), true);
});
for (const [w, h] of [[388, 334], [824, 646], [620, 300]]) test(`all of the drawing in ${w} × ${h} pixels has room for the measures round it`, () => {
  const T = new Tool("show-home"), { rt } = T; Object.assign(rt, { plan: PLAN(), krMode: null, size: () => ({ w, h, d: 1 }), ul: () => null }); rt.adapt(); const [x0, y0] = rt.toSk([0, 0]), [x1, y1] = rt.toSk([8.3, 7.3]);
  assert.ok(x0 >= 40 && w - x1 >= 40, `${x0} and ${w - x1} beside`); assert.ok(y0 >= 40 && h - y1 >= 55, `${y0} over and ${h - y1} under`); T.stop?.();
});
test("a tool that is chosen says what it does, also while a room is selected, and what was said before is gone", () => {
  const T = new Tool("show-home"), { rt } = T, h = { dataset: {}, hidden: false, textContent: "" }, was = rt.dlg.querySelector.bind(rt.dlg); rt.dlg.querySelector = (q) => (q === "#rtverkh" ? h : was(q)); rt.updTools = () => rt.updHint(); rt.r3Follow = () => {};
  rt.selected = { type: "room", id: rt.plan.room[0].id }; rt.tools = "room"; rt.updHint(); assert.equal(h.hidden, true); rt.chooseTools("door"); assert.equal(h.hidden, false); assert.match(h.textContent, /^Door: tap a wall/); rt.selected = { type: "room", id: rt.plan.room[0].id }; rt.updHint(); assert.equal(h.hidden, true); T.stop?.();
});
test("to split the roof of a house with an angle is offered right under the shapes", () => {
  const T = new Tool("show-home"), { rt } = T; rt.plan = PLAN(); const el = {}; rt.krRoofPanel(el); const i = el.innerHTML.indexOf('data-kr="share"'); assert.ok(i > el.innerHTML.indexOf('data-kr="form:none"') && i < el.innerHTML.indexOf('id="rtkl"'), String(i)); assert.ok(roofMethods.krRoofPanel); T.stop?.();
});
