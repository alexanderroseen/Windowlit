/* The drawing tool: the edge round a roof, the joints of a facade and what a kerb has besides its points. The fields come here through drawer-roof.js (data-krf),
 * drawer-materials.js (data-fasc) and drawer-green.js (data-ute), and the same shapes as in the house are seen in the 3D preview. */
import { esc, number } from "../overview.js";
import { say } from "./lang.js";
import { num } from "./opening-type.js";
import { bodyOf, buildHouse, isApartment, normPlan, planMode, planParts } from "./planbuild.js";
import { buildAllRoof } from "./planbuild-roof.js";
import { outerWalls } from "./planbuild-materials.js";
import { buildEdges } from "./edge-build.js";
import { roundView } from "./round-build.js";
import { EDGE, EDGE_MAX, JOINTS, KERB, KERB_MAX, STONE, hasEdges } from "./edge-fields.js";

const COLOUR = /^#[0-9a-f]{6}$/i, JOINT_COLOUR = "#8b8a85", KERB_COLOUR = "#c8c5bc", r3 = (v) => Math.round(v * 1000) / 1000, cm = (v) => number(v * 100, 1);
const colourField = (id, attr, label, value) => `<label for="${id}">${label}<input id="${id}" type="color" style="min-height:44px" ${attr} value="${esc(value)}"></label>`;
const numberField = (id, attr, label, value) => `<label for="${id}">${label}<input id="${id}" ${attr} inputmode="decimal" autocomplete="off" value="${esc(value)}"></label>`;
/** A number between two limits, in the unit of the field, or null. */
const size = (v, lo, hi) => { const n = v.trim() ? num(v) : NaN; return n >= lo && n <= hi ? n : null; };
const outside = (lo, hi, unit) => say("Enter a number between {a} and {b} {c}.", { a: number(lo, 2), b: number(hi, 2), c: unit });

/** Under Roof colour in the panel of a roof. t: the roof. */
export function edgeHtml(t) {
  if (t.form === "none") return ""; const e = t.edge;
  return `${numberField("rtkeh", 'data-krf="edge-h"', "Edge round the roof: height (cm), 0 for none", e ? cm(e.h) : "0")}
    ${e ? `<div class="rtpar">${numberField("rtkeo", 'data-krf="edge-out"', "The edge sticks out (cm)", cm(e.out))}${colourField("rtkec", 'data-krf="edge-colour"', "Colour of the edge", e.colour)}</div>` : ""}`;
}
/** A field of the edge. now: the edge there is, or null. Gives { edge } or { error } with what was wrong. */
export function edgeChange(now, what, v) {
  if (what === "colour") return now && COLOUR.test(v) ? { edge: { ...now, colour: v.toLowerCase() } } : { edge: now };
  if (what === "h" && v.trim() && num(v) === 0) return { edge: null };
  const [lo, hi] = EDGE_MAX[what].map((x) => x * 100), n = size(v, lo, hi); if (n == null) return { error: outside(lo, hi, "cm") };
  return { edge: { ...EDGE, ...now, [what]: r3(n / 100) } };
}

const common = (walls, f) => (walls.every((w) => f(w) === f(walls[0])) ? f(walls[0]) : null);
const outdoors = (plan, walls) => { const all = new Set(outerWalls(plan)); return walls.filter((w) => all.has(w)); };
/** Under the colour of the facade: for one wall, those that are marked, or the whole house. */
export function jointsHtml(plan, walls) {
  const l = outdoors(plan, walls); if (!l.length) return ""; const step = common(l, (w) => w.joints?.step || 0), any = l.find((w) => w.joints)?.joints;
  return `${numberField("rtvjs", 'data-fasc="joints:step"', "Joints in the facade: distance (cm), 0 for none", step == null ? "" : cm(step))}
    ${any ? `<div class="rtpar">${numberField("rtvjf", 'data-fasc="joints:from"', "Joints from (m above the floor)", number(any.from || 0, 2))}${colourField("rtvjc", 'data-fasc="joints:colour"', "Colour of the joints", any.colour || JOINT_COLOUR)}</div>` : ""}`;
}
/** A field of the joints. Gives false when it is not one of these. */
export function jointsField(rt, t, walls) {
  const [a, what] = String(t.dataset.fasc || "").split(":"); if (a !== "joints") return false;
  const v = t.value, l = outdoors(rt.plan, walls), wrong = (s) => { t.setAttribute("aria-invalid", "true"); rt.notify(s, true); return true; };
  let f, message;
  if (what === "step") {
    if (v.trim() && num(v) === 0) { f = (w) => { delete w.joints; }; message = say("There are no joints."); }
    else { const [lo, hi] = JOINTS.step.map((x) => x * 100), n = size(v, lo, hi); if (n == null) return wrong(outside(lo, hi, "cm")); f = (w) => { w.joints = { ...w.joints, step: r3(n / 100) }; }; message = say("There are {a} cm between the joints.", { a: number(n, 1) }); }
  } else if (what === "from") { const n = size(v, ...JOINTS.from); if (n == null) return wrong(outside(...JOINTS.from, "m")); f = (w) => { if (!w.joints) return; if (n) w.joints.from = r3(n); else delete w.joints.from; }; message = say("The height of the joints is changed."); }
  else { if (!COLOUR.test(v)) return true; f = (w) => { if (w.joints) w.joints.colour = v.toLowerCase(); }; message = say("The colour is changed."); }
  rt.before(); l.forEach(f); rt.after(""); rt.drawSide(); rt.draw(); rt.dlg?.querySelector?.("#" + t.id)?.focus({ preventScroll: true }); rt.notify(message); return true;
}

export const KERB_LINE = ["Kerb", KERB.h, KERB_COLOUR, []];
/** What a kerb that is drawn now begins with. */
export const newKerb = () => ({ stone: STONE });
/** The fields of kerb number i in the list, beside its height. */
export const kerbHtml = (l, i, name) => `<div class="rtpar">${numberField(`rtug-lw-${i}`, `data-ute="glw:${i}"`, esc(say("{a}: width (m)", { a: name })), number(l.w || KERB.w, 2))}${colourField(`rtug-lc-${i}`, `data-ute="glc:${i}"`, esc(say("{a}: colour", { a: name })), l.colour || KERB_COLOUR)}</div>${numberField(`rtug-ls-${i}`, `data-ute="gls:${i}"`, esc(say("{a}: length of the stones (m), 0 for a whole kerb", { a: name })), l.stone ? number(l.stone, 2) : "0")}`;
/** What a field of a kerb changes: { fresh } or { error }. what: glh, glw, glc or gls. */
export function kerbChange(what, v) {
  if (what === "glc") return { fresh: COLOUR.test(v) ? { colour: v.toLowerCase() } : {} };
  if (what === "gls" && v.trim() && num(v) === 0) return { fresh: { stone: null } };
  const k = { glh: "h", glw: "w", gls: "stone" }[what], n = size(v, ...KERB_MAX[k]); return n == null ? { error: outside(...KERB_MAX[k], "m") } : { fresh: { [k]: r3(n) } };
}

/** The edges and the joints of the drawing as triangles in metres, each with its colour. roof: also what goes away with the roof. */
export function edgePieces(plan, roof) {
  const own = roundView(normPlan(plan)); if (!hasEdges(own) || isApartment(own)) return [];
  const d = buildHouse(own), { dx, dz } = planMode(own); if (planParts(own).roof) buildAllRoof(d, own); buildEdges(d, own);
  const storeyOf = Object.fromEntries(own.wallList.map((w) => ["yta_fog_" + w.id, w.storey]));
  return d.object.filter((o) => /^yta_fog_/.test(o.n) || (roof && /^tak_fasad_/.test(o.n))).flatMap((o) => o.d.map((q) => ({ n: o.n, storey: storeyOf[o.n] ?? null, colour: d.material[q.m].c, i: q.i, p: q.p.map((v, k) => v / 100 - (k % 3 === 0 ? dx : k % 3 === 2 ? dz : 0)) })));
}
/** The same in the 3D preview. roof: it is shown, and the highest floor is chosen. */
export function preview(rt, THREE, group, box, roof) {
  const { mat } = rt.r3;
  for (const s of edgePieces(rt.plan, roof)) {
    if (s.storey != null && s.storey > (rt.storey || 0)) continue;
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(s.p, 3)); g.setIndex(s.i); const flat = g.toNonIndexed(); g.dispose(); flat.computeVertexNormals();
    const me = new THREE.Mesh(flat, (mat["surface" + s.colour] ||= new THREE.MeshLambertMaterial({ color: s.colour, side: THREE.DoubleSide }))); me.raycast = () => {}; group.add(me); if (box) box.expandByObject(me);
  }
}
