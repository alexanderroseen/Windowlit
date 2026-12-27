/* The drawing tool: how a door looks, the colour of the frame round a door or a window, and a wall of glass with posts. The fields come here through drawer-openings.js
 * (data-ov) and drawer-materials.js (data-fasc), and the same shapes as in the house are seen in the 3D preview. */
import { esc, number } from "../overview.js";
import { say } from "./lang.js";
import { num } from "./opening-type.js";
import { DOOR, GLASS, GLASS_MAX, THICK, WHITE, lookFields } from "./opening-look.js";
import { colourOf, openingPieces, placed, wallPieces } from "./door-build.js";

const COLOUR = /^#[0-9a-f]{6}$/i, LOOK_FIELDS = ["look", "colour", "frame_colour", "handle", "grip", "tint", "thickness"], cm = (v) => number(v * 100, 1), isGlass = (w) => !!w.glass && w.side !== "neighbour";
const LOOK_NAME = [["", "Standard"], ["flat", "Plain door"], ["half", "Half glass"], ["rim", "Glass with a rim"], ["full", "All glass"], ["round", "Round window"], ["panes", "Three small windows"]];
const colourField = (id, attr, label, value) => `<label for="${id}">${esc(say(label))}<input id="${id}" type="color" style="min-height:44px" ${attr} value="${esc(value)}"></label>`;
const numberField = (id, attr, label, value, whole = false) => `<label for="${id}">${esc(say(label))}<input id="${id}" ${attr} inputmode="${whole ? "numeric" : "decimal"}" autocomplete="off" value="${esc(value)}"></label>`;
const choice = (id, attr, label, list, now) => `<label for="${id}">${esc(label)}<select id="${id}" ${attr}>${list.map(([v, t]) => `<option value="${v}"${v === now ? " selected" : ""}>${esc(say(t))}</option>`).join("")}</select></label>`;
/** A number between two limits, in the unit of the field, or null. */
const size = (v, [lo, hi]) => { const n = v.trim() ? num(v) : NaN; return n >= lo && n <= hi ? n : null; };
const outside = ([lo, hi], unit) => (unit ? say("Enter a number between {a} and {b} {c}.", { a: number(lo, 2), b: number(hi, 2), c: unit }) : say("Enter a whole number between {a} and {b}.", { a: lo, b: hi }));

/** From where the handle is seen, and whether the start of the wall is to the left from there. */
function seenFrom(rt, o, w) {
  const front = rt.roomBeside(o, w, 1), back = front ? null : rt.roomBeside(o, w, -1), r = front || back;
  return { label: r ? say("Handle, seen from {a}", { a: r.nameLabel || say("the room") }) : say("Handle, seen from the front of the wall"), startLeft: !back };
}
/** The lock of a garage door is seen from outside, so left and right are the other way round there. A wall without a room on either side is seen from its front. */
const lockLeft = (rt, o, w) => seenFrom(rt, o, w).startLeft === !(rt.roomBeside(o, w, 1) || rt.roomBeside(o, w, -1)) ? "start" : "end";
export function lockHtml(rt, o, w) {
  const side = !o.lock ? "" : o.lock === lockLeft(rt, o, w) ? "left" : "right";
  return choice("rtogl", 'data-ov="lock"', say("Lock, seen from outside"), [["", "None"], ["left", "On the left"], ["right", "On the right"]], side);
}
export const lockValue = (rt, v, o, w) => { const left = lockLeft(rt, o, w); return v === "left" ? left : v === "right" ? (left === "start" ? "end" : "start") : ""; };
export const lookName = (o) => (o.look && (LOOK_NAME.find(([v]) => v === o.look) || [])[1]) || "";
/** The fields of a door or a window, under Appearance. */
export function lookHtml(rt, o, w) {
  if (o.passage || o.type === "garageDoor") return "";
  const door = o.type === "door", frame = choice("rtolf", 'data-ov="look:frame"', say("Frame"), [["", door ? "None" : "Standard"], ["own", "Own colour"]], o.frame_colour ? "own" : "") + (o.frame_colour ? colourField("rtolfc", 'data-ov="look:frame_colour"', "Colour of the frame", o.frame_colour) : "");
  if (!door) return `<div class="rtpar">${frame}</div>`;
  const at = seenFrom(rt, o, w), side = !o.look ? "" : o.handle === "none" ? "none" : (o.handle === "start") === at.startLeft ? "left" : "right", glass = o.look && o.look !== "flat";
  return `${choice("rtol", 'data-ov="look:look"', say("Look of the door"), LOOK_NAME, o.look || "")}
    ${o.look ? `<div class="rtpar">${o.look === "full" ? "" : colourField("rtolc", 'data-ov="look:colour"', "Colour of the door", o.colour || DOOR.colour)}${glass ? choice("rtolg", 'data-ov="look:tint"', say("Glass"), [["", "Clear glass"], ["dark", "Dark glass"]], o.tint || "") : ""}</div>
    <div class="rtpar">${choice("rtolh", 'data-ov="look:handle"', at.label, [["left", "On the left"], ["right", "On the right"], ["none", "None"]], side)}${o.handle === "none" ? "" : choice("rtolk", 'data-ov="look:grip"', say("Kind of handle"), [["", "Lever"], ["bar", "Horizontal bar"]], o.grip || "")}</div>
    ${numberField("rtolt", 'data-ov="look:thickness"', "Thickness of the door (cm)", cm(o.thickness || DOOR.thickness))}` : ""}<div class="rtpar">${frame}</div>`;
}
/** A field of the look. Gives false when it is not one of these. */
export function lookOthers(rt, t, o, w) {
  const [a, what] = String(t.dataset.ov || "").split(":"); if (a !== "look") return false;
  const v = t.value, n = { ...o }; let message = say("The colour is changed.");
  if (what === "look") { if (v) n.look = v; else for (const k of LOOK_FIELDS) if (k !== "frame_colour") delete n[k]; if (!v) delete n.frame_colour; message = say("The door: {a}.", { a: say(LOOK_NAME.find(([k]) => k === v)[1]) }); }
  else if (what === "frame") { if (v) n.frame_colour = WHITE; else delete n.frame_colour; message = say("The frame: {a}.", { a: say(v ? "Own colour" : o.type === "door" ? "None" : "Standard") }); }
  else if (what === "handle") { const start = seenFrom(rt, o, w).startLeft ? "left" : "right"; if (v === "none") n.handle = "none"; else if (v === start) n.handle = "start"; else delete n.handle; message = say("The handle is changed."); }
  else if (what === "grip" || what === "tint") { if (v) n[what] = v; else delete n[what]; message = say(what === "grip" ? "The handle is changed." : "The glass is changed."); }
  else if (what === "thickness") {
    const lim = THICK.map((x) => x * 100), x = size(v, lim); if (x == null) { t.setAttribute("aria-invalid", "true"); rt.notify(outside(lim, "cm"), true); return true; }
    n.thickness = Math.round(x * 10) / 1000; if (n.thickness === DOOR.thickness) delete n.thickness; message = say("The door is {a} cm thick.", { a: number(x, 1) });
  } else { if (!COLOUR.test(v)) return true; n[what] = v.toLowerCase(); }
  const to = { type: o.type }; lookFields(n, to); t.removeAttribute?.("aria-invalid");
  rt.before(); clearLook(o); for (const k of LOOK_FIELDS) if (k in to) o[k] = to[k];
  rt.after(""); rt.drawSide(); rt.draw(); focus(rt, t.id); rt.notify(message); return true;
}
const focus = (rt, id) => rt.dlg?.querySelector?.("#" + id)?.focus({ preventScroll: true });
/** When the opening becomes another kind: only the colour of its frame goes with it, and not to a garage door. */
export function clearLook(o, keep = null) { for (const k of LOOK_FIELDS) if (!keep || k !== "frame_colour" || keep.type === "garageDoor") delete o[k]; }

/** The fields of the selected wall. */
export function glassHtml(w) {
  if (w.side === "neighbour") return ""; const g = w.glass && { ...GLASS, ...w.glass };
  return `<div class="rtfas">${choice("rtvw", 'data-fasc="glass:on"', say("The wall is made of"), [["", "Solid wall"], ["glass", "Glass with posts"]], g ? "glass" : "")}
    ${g ? `<div class="rtpar">${numberField("rtvwp", 'data-fasc="glass:post"', "Width of a post (cm)", cm(g.post))}${numberField("rtvwn", 'data-fasc="glass:posts"', "Posts between the ends", String(g.posts || 0), true)}</div>
    ${numberField("rtvwh", 'data-fasc="glass:header"', "Wall above the glass (cm), 0 for none", cm(g.header))}
    <div class="rtpar">${colourField("rtvwc", 'data-fasc="glass:colour"', "Colour of the posts", g.colour)}${g.header ? colourField("rtvwd", 'data-fasc="glass:header_colour"', "Colour above the glass", g.header_colour) : ""}</div>
    <p class="rthj">${esc(say("Two walls of glass that meet share the post in the corner. Daylight comes in to the rooms beside the wall."))}</p>` : ""}</div>`;
}
/** A field of the glass. Gives false when it is not one of these. */
export function glassField(rt, t, w) {
  const [a, what] = String(t.dataset.fasc || "").split(":"); if (a !== "glass") return false; if (!w) return true;
  const v = t.value, now = { ...GLASS, ...w.glass }; let fresh, message = say("The colour is changed.");
  if (what === "on") { fresh = v ? now : null; message = say(v ? "The wall is made of glass, with posts." : "The wall is solid."); }
  else if (/^(post|posts|header)$/.test(what)) {
    const many = what === "posts", lim = many ? GLASS_MAX.posts : GLASS_MAX[what].map((x) => x * 100), n = size(v, lim);
    if (n == null || (many && n % 1)) { t.setAttribute("aria-invalid", "true"); rt.notify(outside(lim, many ? "" : "cm"), true); return true; }
    fresh = { ...now, [what]: many ? n : Math.round(n * 10) / 1000 }; message = say("The size is changed.");
  } else { if (!COLOUR.test(v)) return true; fresh = { ...now, [what]: v.toLowerCase() }; }
  if (fresh && !fresh.posts) delete fresh.posts;
  rt.before(); if (fresh) w.glass = fresh; else delete w.glass; rt.after(""); rt.drawSide(); rt.draw(); focus(rt, t.id); rt.notify(message); return true;
}
/** A wall of glass seen from above: the wall is only an outline, with the glass as a thin line in it. */
export function glassDraw(x, w, [ax, ay], [bx, by], width, RF) {
  if (!isGlass(w)) return; const L = Math.hypot(bx - ax, by - ay) || 1, e = Math.min(width / 2, L / 3), ux = (bx - ax) / L * e, uy = (by - ay) / L * e;
  const line = (colour, wide) => { x.strokeStyle = colour; x.lineWidth = wide; x.beginPath(); x.moveTo(ax + ux, ay + uy); x.lineTo(bx - ux, by - uy); x.stroke(); };
  const cap = x.lineCap; x.lineCap = "butt"; line(RF.bg, Math.max(1.5, width - 3)); line("#c4cfdc", 1.5); x.lineCap = cap;
}

/** The leaves, the frames and the walls of glass of the drawing as triangles in metres. glass: seen through. id: the door they belong to, or null. */
export function lookPieces(plan, floor, high) {
  const L = [], H = plan.ceilHeight * 100, add = (list, a, u, storey, id) => { for (const x of placed(list, a, u, storey * high * 100)) L.push({ id, glass: x.m === "glass", colour: x.m === "glass" ? null : colourOf(x.m), i: x.i, p: x.p.map((v) => v / 100) }); };
  for (const w of plan.wallList) {
    const storey = w.storey || 0, long = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]); if (storey !== floor || long < 0.01) continue;
    const u = [(w.b[0] - w.a[0]) / long, (w.b[1] - w.a[1]) / long], holes = plan.openings.filter((o) => o.wall === w.id);
    if (isGlass(w)) add(wallPieces(plan, w, holes, H).body, w.a, u, storey, null);
    for (const o of holes) if (o.look || o.frame_colour) {
      const y0 = (o.sill || 0) * 100, x = openingPieces(o, { s0: Math.max(0, o.pos - o.width / 2), s1: Math.min(long, o.pos + o.width / 2), y0, y1: Math.min(H, y0 + o.height * 100), t: w.t, out: o.out });
      add([...(x.leaf || []), ...x.frame], w.a, u, storey, o.id);
    }
  }
  return L;
}
/** The same in the 3D preview. A tap on a door selects it. */
export function preview(rt, THREE, group, high) {
  const { mat } = rt.r3;
  for (const s of lookPieces(rt.plan, rt.storey || 0, high)) {
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(s.i.flatMap((k) => s.p.slice(k * 3, k * 3 + 3)), 3)); g.computeVertexNormals();
    const me = new THREE.Mesh(g, s.glass ? mat.glass : (mat["look" + s.colour] ||= new THREE.MeshLambertMaterial({ color: s.colour }))); me.userData.v = s.id ? { type: "opening", id: s.id } : null; group.add(me);
  }
}
