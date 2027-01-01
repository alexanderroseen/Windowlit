import { keepNames } from "./text.js";
import { roomBounds } from "./room-signs.js";
import { THREE } from "../overview.js";
import { PLAN_CUT, half } from "./plan-camera.js";
import { levelY } from "./floors.js";
import { allGroups, outline, seenRooms, splitGroups } from "./quick-areas.js";

// The dots of the lamps and the signs of the rooms on the live plan of the 3D card: the layer of the quick card (sk-plan.js by way of sk-vy.js), laid on what the camera sees now.
// Where the saved picture is the floor of the plan (plan-floor.js) the quick card draws them itself.
const REST_MS = 140, LOOK_MS = 500, TURNED = 0.01;   // at rest so long before they are laid anew · how often the buttons on the picture are looked for · radians
const EDGE = 1e4, MARK = 14, at = new THREE.Vector3();   // MARK: px, half a symbol of a device or a robot

/** The height the walls are cut at now: over the floor that is shown. */
export const cutOf = (k) => { const S = k._storeys, info = S && S.info(); return PLAN_CUT + (info ? levelY(info, S.selected >= 0 ? S.selected : info.ground || 0) : 0); };
/** Which way is up in the plan, on the floor: [x, z]. */
export function upOf(cam) { const e = cam.matrixWorld.elements, l = Math.hypot(e[4], e[6]) || 1; return [e[4] / l, e[6] / l]; }
export const sameWay = (a, b) => a[0] * b[0] + a[1] * b[1] > Math.cos(TURNED);

/** The devices and the robots that a layer of the 3D card shows on the plan. */
const marksOn = (k) => [...(k._zbOn && k._zbMesh ? k._zbMesh.values() : []), ...(k._entGroup?.visible && k._entMesh ? k._entMesh.values() : []), ...[...(k._robotLayer?.robot?.values() || [])].map((o) => o.body)].filter((o) => o && o.visible);
/** What lies on the picture, as boxes [x0, y0, x1, y1] in it, and what is outside the frame: a sign goes on neither. The pins say that something is wrong in a room, and are pressed. pins: false = only the buttons and the chips, which stay where they are when the view moves. */
export function takenOn(k, pins = true) {
  const f = k._frame_el; if (!f || !f.getBoundingClientRect || !f.querySelectorAll) return [];
  const R = f.getBoundingClientRect(), W = f.clientWidth, H = f.clientHeight, out = [[-EDGE, -EDGE, 0, EDGE], [W, -EDGE, EDGE, EDGE], [-EDGE, -EDGE, EDGE, 0], [-EDGE, H, EDGE, EDGE]];
  for (const e of f.querySelectorAll("button:not(.nl),.sglager>*,.sgev li" + (pins ? ",.nl.syns[data-s=warn] .pk,.nl.syns[data-s=warn] .et" : ""))) {
    const r = e.getBoundingClientRect(); if (!r.width || !r.height || r.width > W * 0.95) continue;
    const b = [r.left - R.left, r.top - R.top, r.right - R.left, r.bottom - R.top].map(Math.round); if (b[2] > 0 && b[3] > 0 && b[0] < W && b[1] < H) out.push(b);
  }
  if (pins && k._cam) for (const o of marksOn(k)) { at.copy(o.position).project(k._cam); const x = Math.round((at.x + 1) / 2 * W), y = Math.round((1 - at.y) / 2 * H); if (at.z <= 1 && x > 0 && y > 0 && x < W && y < H) out.push([x - MARK, y - MARK, x + MARK, y + MARK]); }
  return out;
}

/** The rooms and the lamps as a camera sees them, in the form of the room file of a saved picture. proj gives a point in the house as parts of the frame. */
export function fileOf(k, S, centres, proj, cut, states) {
  const d = k._modelRefData || k._data, rooms = d.room || [], given = allGroups(k._data), { loose, all: out } = S.lampsOutside(k, given, centres, states), every = S.withLoose(k._hass, given, loose, centres, rooms, states), listOf = new Map(given.map((g) => [g.id, g.light])), { seen } = splitGroups(every, rooms, cut), shown = seenRooms(rooms, cut), by = new Map(rooms.filter((r) => r.box && shown.has(r.id)).map((r) => [r.id, r]));
  const room = seen.flatMap((g) => {
    const own = (g.room || []).map((id) => by.get(id)).filter(Boolean), area = own.length ? outline(own.map((r) => r.box)).map(([x, z]) => proj(x, own[0].y || 0, z)).filter(Boolean) : []; if (area.length < 3) return [];
    const box = roomBounds(area);
    return [{ id: g.id, nameLabel: g.nameLabel, light: listOf.get(g.id) || [], area, poly: area, box, surface: (box[2] - box[0]) * (box[3] - box[1]), lamps: S.lampSpots(centres, g.light || [], proj, cut, states) }];
  });
  return { room, outside: S.outsideLamps({ outdoorLamps: out }, every, proj, states) };
}

export class PlanSigns {
  constructor(k) {
    this.k = k; this.gone = false; const el = (this.el = document.createElement("div")); el.className = "sgps"; this.moved = document.createElement("div"); el.inert = true; el.setAttribute("aria-hidden", "true"); el.hidden = true;
    el.style.cssText = "position:absolute;inset:0;overflow:hidden;border-radius:inherit;pointer-events:none"; this.moved.style.cssText = "position:absolute;inset:0;transform-origin:0 0"; el.append(this.moved); k._canvas.after(el); this.v = new THREE.Vector3();
    this.start().catch((e) => { console.warn("windowlit: plan-signs.js", e); this.off(); });
  }
  async start() {
    const [spots, out, card, vy, changes, lamp] = await Promise.all(["lamp-spots", "quick-outside", "quick-card", "sk-vy", "quick-changes", "quick-lamp-sheet"].map((f) => import(`./${f}.js`))); if (this.gone) return;
    this.S = { ...spots, ...out, roomMode: card.roomMode, layer: vy.layer, hasLitDot: lamp.hasLitDot, litEdge: lamp.litEdge }; this.changes = new changes.Changes();
    const s = this.moved.attachShadow({ mode: "open" }); s.innerHTML = `<style>${vy.CSS}.edge{position:absolute;inset:0}</style><div class="e"></div><div class="s"></div>`; keepNames(this.k._hass, s); [, this.edge, this.signs] = s.children;   // in a shadow of their own: a room called Plan keeps its name
    this.k._drawNow();
  }
  // The visual overlay is inert. The canvas describes even rooms too small for a sign.
  get names() {
    const rooms = this.el.hidden ? this.k._plan2d?.floor?.card?._L?.room : this.file?.room;
    return [...new Set((rooms || []).map((r) => r.nameLabel).filter(Boolean))];
  }
  hide() { if (!this.el.hidden) { this.el.hidden = true; clearTimeout(this.wait); } this.at = null; }
  /** Every picture. on: the plan is live, and nobody is working in it. */
  frame(on) {
    const { k, S } = this; if (this.gone || !S) return; if (!on || !k._hass) {
      this.hide();
      const rooms = k._plan2d?.floor?.card?._L?.room;
      if (rooms !== this.saved) { this.saved = rooms; k._label?.(); }
      return;
    }
    const e = k._frame_el, W = e.clientWidth, H = e.clientHeight; if (!W || !H) return this.hide(); k._cam.updateMatrixWorld();
    const t = k._controls.target, up = upOf(k._cam), high = 2 * (k._cam.position.distanceTo(t) + t.y) * half(k._cam.fov), cut = cutOf(k), a = this.at, now = performance.now();
    if (!a || a.W !== W || a.H !== H || a.cut !== cut || a.scene !== k._scen) return this.lay({ x: t.x, z: t.z, high, up, W, H, cut, scene: k._scen });
    const px = H / high, dx = a.x - t.x, dz = a.z - t.z, s = a.high / high, turned = !sameWay(up, a.up), x = (dx * -up[1] + dz * up[0]) * px + W / 2 * (1 - s), y = -(dx * up[0] + dz * up[1]) * px + H / 2 * (1 - s);
    const sig = turned ? "turned" + up.map((v) => v.toFixed(3)) : [x.toFixed(1), y.toFixed(1), s.toFixed(4)].join();
    if (sig !== this.sig) {   // moved: they follow, and are laid anew when it rests. Turned they would lie on their side, so they wait
      this.sig = sig; this.moved.style.visibility = turned ? "hidden" : ""; if (!turned) this.moved.style.transform = `translate(${x.toFixed(2)}px,${y.toFixed(2)}px) scale(${s.toFixed(5)})`;
      clearTimeout(this.wait); if (sig !== "0.0,0.0,1.0000") this.wait = setTimeout(() => { this.at = null; k._drawNow(); }, REST_MS); return;
    }
    if (k._hass !== this.hass || now - (this.looked || 0) > LOOK_MS) this.draw();
  }
  lay(at) {
    clearTimeout(this.wait); const { k, S, v } = this, cam = k._cam;
    this.at = at; this.sig = "0.0,0.0,1.0000"; Object.assign(this.moved.style, { transform: "none", visibility: "" }); if (this.el.hidden) { this.el.hidden = false; this.centres = null; }
    if (this.centresOf !== k._lamps || this.scene !== at.scene || !this.centres) { this.centresOf = k._lamps; this.scene = at.scene; this.centres = S.lampCentres(k); }
    const proj = (x, y, z) => { v.set(x, y, z).project(cam); return v.z > 1 ? null : [(v.x + 1) / 2, (1 - v.y) / 2]; };
    this.file = fileOf(k, S, this.centres, proj, at.cut, k._hass.states); this.draw(); k._label?.();
  }
  draw() {
    const { k, S, at, file } = this, h = (this.hass = k._hass), c = k._config || {}, dots = c.lamp_dots !== false, signs = c.room_signs !== false; this.looked = performance.now();
    const L = S.roomMode(h, file.room, at.W, at.W / at.H, "", this.changes.take(h)), bare = L.room.filter((r) => !dots || !S.hasLitDot(h, r));
    const html = S.layer(h, L, this.moved, 1, null, "landscape", S.outsideDots(file.outside), { temps: true, dots, signs, taken: takenOn(k), zoom: k._plan2d?.zoom?.(at.high) || 1, compass: false }), edge = S.litEdge(bare, dots ? [] : S.outsideSpots(h, file.outside)) || "";
    if (this.html !== html) this.signs.innerHTML = this.html = html; if (this.edgeHtml !== edge) this.edge.innerHTML = this.edgeHtml = edge;
  }
  off() { this.k._label?.(); this.gone = true; clearTimeout(this.wait); this.el.remove(); }
}
