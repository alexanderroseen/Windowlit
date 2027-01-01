/* Walk around: what you stand by says how it is, in a small panel where it is, with one button for what one most likely wants.
   The words come from the card of the thing (thing-card.js), the layer of the robots and the cameras, so the panel hides what they hide: guests, children and babysitters see no more here than elsewhere.
   Nothing happens before the button is pressed. Locks, doors and gates open their menu, which asks first. Lamps have the button in the middle of the view instead (walk.js).
   Fetched when the walk starts. */
import { THREE, esc, styleEl } from "../overview.js";
import { camera, customCameras, readCameras } from "./camera-data.js";
import { canSe } from "./camera-live.js";
import { linked } from "./inred-ha.js";
import { cardOf } from "./item-state.js";
import { drawWatering } from "./indoor-plant.js";
import { icon } from "./icons.js";
import { hhmm, say } from "./lang.js";
import { hushed, secret } from "./private-find.js";
import { cardFor } from "./thing-card.js";

/** How near one stands to it, in metres from its edge. A camera hangs high and is seen from further away. */
export const NEAR = { camera: 3.5, car: 1.8, robot: 1.8, door: 1.6, thing: 1.5 };
const SIDE = 0.95, KEEP = 0.4, STILL_MS = 10000, LIST_MS = 3000, WAIT_MS = 8000, GAP = 10;   // SIDE: as far to the side as one still looks at it, in radians
const SMALL = new Set(["detail", "leak"]);   // the small sensors by every door and ceiling: a panel for each of them would be in the way all the time
const dom = (e) => String(e).split(".")[0], DEAD = new Set(["unavailable", "unknown"]);

/** How far it is to the edge of its box on the floor, and how far to the side of where one looks. */
export function standing(box, p, yaw) {
  const dx = Math.max(box.min.x - p.x, 0, p.x - box.max.x), dz = Math.max(box.min.z - p.z, 0, p.z - box.max.z), x = (box.min.x + box.max.x) / 2 - p.x, z = (box.min.z + box.max.z) / 2 - p.z;
  const d = Math.atan2(-x, -z) - yaw; return { far: Math.hypot(dx, dz), side: Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) };
}
/** The one that one stands by, or null. The one that is shown stays until another is clearly nearer, so that the panel does not jump between two things side by side. */
export function nearest(places, p, yaw, was = "", sees = () => true) {
  const l = places.map((q) => ({ q, ...standing(q.box, p, yaw) })).filter(({ q, far, side }) => far <= NEAR[q.kind] + (q.id === was ? KEEP : 0) && side <= SIDE + (q.id === was ? 0.15 : 0))
    .map((x) => ({ ...x, cost: x.far + x.side * 1.5 - (x.q.id === was ? KEEP : 0) })).sort((a, b) => a.cost - b.cost);
  return l.find(({ q }) => sees(q))?.q || null;
}
/** Where the panel is: over the thing, clear of the middle of the view, the row at the top, the button of a lamp and the map. All in pixels: { w, h } the panel, { W, H } the view, top the end of the row, { x, y } the top of the thing, pill and map { l, t, r, b } or null. */
export function putAt({ w, h, W, H, top, x, y, pill, map }) {
  const mid = H / 2 - 16, clamp = (v, a, b) => Math.max(a, Math.min(Math.max(a, b), v)), hits = (l, t, q) => !!q && l < q.r + GAP && l + w > q.l - GAP && t < q.b + GAP && t + h > q.t - GAP;
  let l = clamp(x - w / 2, GAP, W - w - GAP);
  if (top + GAP + h <= mid) return [Math.round(l), Math.round(clamp(Math.min(y - GAP, mid) - h, top + GAP, mid - h))];
  // too little room over the middle: beside it, on the side of the thing when that is free
  const t = clamp(y - h / 2, top + GAP, H - h - GAP), sides = [W / 2 + 24, W / 2 - 24 - w].map((v) => clamp(v, GAP, W - w - GAP)); if (x < W / 2) sides.reverse();
  for (const v of sides) for (const u of [t, top + GAP]) if (!hits(v, u, pill) && !hits(v, u, map)) return [Math.round(v), Math.round(u)];
  return [Math.round(sides[0]), Math.round(top + GAP)];
}

/* What a robot can do, by the numbers of Home Assistant: [state] → [service, word, the feature that it takes]. */
const ROBOT = {
  vacuum: { cleaning: ["pause", "Pause", 4], paused: ["start", "Continue", 8192], idle: ["start", "Start", 8192], docked: ["start", "Start", 8192] },
  lawn_mower: { mowing: ["pause", "Pause", 2], paused: ["start_mowing", "Continue", 1], docked: ["start_mowing", "Start", 1] },
};
/** The button for what one most likely wants: { what, word, service }, or null. what: "menu" asks first, "call" sends the service, "switch", "player", "live". */
export function likely(k, q, card) {
  const c = k._control, s = k._stat(q.ent), d = dom(q.ent); if (!s || DEAD.has(s.state) || c.timeTravel() || (k._fn && k._fn.only()) || !k.profileAllows(q.ent)) return null;
  if (q.kind === "camera") return s.attributes?.entity_picture ? { what: "live", word: "Show live" } : null;
  if (q.kind === "robot") { const r = ROBOT[d]?.[s.state]; return r && (Number(s.attributes?.supported_features) & r[2]) ? { what: "call", word: r[1], service: r[0] } : null; }
  if (d === "lock") return /^(locked|unlocked)$/.test(s.state) ? { what: "menu", word: s.state === "locked" ? "Unlock …" : "Lock …" } : null;
  if (d === "cover") return /^(open|closed)$/.test(s.state) ? { what: "menu", word: s.state === "closed" ? "Open …" : "Close …" } : null;
  if (d === "media_player") return { what: "player", word: "Open the player" };
  const b = card?.buttons?.[0]; return b && c.responding(b.ent) ? { what: "switch", ent: b.ent, word: c.turnedOn(b.ent) ? "Switch off" : "Switch on" } : null;
}

const CSS = `.gapanel{position:absolute;left:0;top:0;z-index:7;box-sizing:border-box;width:min(260px,calc(100% - 20px));padding:10px 12px;border:1px solid var(--sg-kant);border-radius:var(--sg-r-stor);background:var(--sg-yta-panel);color:var(--sg-text);font-size:var(--sg-fs);line-height:1.35;box-shadow:0 2px 14px rgba(0,0,0,.45);pointer-events:none}
  .gapanel[hidden],.gastreck[hidden]{display:none}
  .gapanel h3{margin:0;font-size:var(--sg-fs);overflow-wrap:anywhere}.gapanel p{margin:0;overflow-wrap:anywhere}
  .gapanel dl{display:grid;grid-template-columns:auto 1fr;gap:0 10px;margin:4px 0 0}.gapanel dd{margin:0;text-align:right;overflow-wrap:anywhere}
  .gapanel img{display:block;width:100%;aspect-ratio:16/9;object-fit:cover;margin-top:6px;border-radius:var(--sg-r);background:#000}
  .gapanel .gapk{display:flex;gap:8px;margin-top:8px}.gapanel button{pointer-events:auto;min-height:44px;min-width:44px;padding:0 12px;border:1px solid var(--sg-kant);border-radius:var(--sg-r);background:var(--sg-kontroll);color:var(--sg-text);font:inherit;cursor:pointer}
  .gapanel .gapk button:first-child:not(.gainfo),.gapanel [data-watering] button{flex:1;border-color:var(--sg-aktiv);font-weight:700}.gapanel .gainfo{display:grid;place-items:center;padding:0;flex:0 0 44px}
  .gapanel [data-watering]{display:grid;gap:4px;margin-top:4px}.gapanel [data-watering] button{width:100%}.gapanel button[aria-disabled=true]{opacity:.6}
  .gapanel.tight img,.gapanel.tight dl{display:none}
  .gapanel kbd{margin-left:6px;padding:1px 6px;border:1px solid var(--sg-kant);border-radius:var(--sg-r-xs);font:inherit;font-size:var(--sg-fs-s)}.kort.smal .gapanel kbd{display:none}
  .gapanel button:focus-visible{outline:3px solid var(--sg-aktiv);outline-offset:2px}
  .gastreck{position:absolute;left:0;top:0;z-index:6;width:2px;background:var(--sg-aktiv);box-shadow:0 0 0 1px rgba(0,0,0,.45);transform-origin:0 0;pointer-events:none}`;

export class WalkPanel {
  constructor(walk) { this.walk = walk; this.k = walk.k; this.q = null; this.html = ""; this.cams = []; this.listT = -Infinity; this.size = null; }
  /** The nodes, to be put in the view by the walk, which also takes them away. */
  mount() {
    const style = styleEl(CSS), line = document.createElement("div"), el = document.createElement("section");
    line.className = "gastreck"; line.hidden = true; line.setAttribute("aria-hidden", "true"); el.className = "gapanel"; el.hidden = true;
    el.addEventListener("click", (e) => { const b = e.target.closest?.("button[data-p]"); if (b) this.press(b.dataset.p); });
    el.addEventListener("keydown", (e) => this.walk.panelKey(e));
    this.el = el; this.line = line; this.tick = setInterval(() => { if (!globalThis.document?.hidden) this.aim(); }, 1000);   // the home changes, a robot moves and a still picture grows old while one stands there
    readCameras(this.k).then(() => { this.listT = -Infinity; if (this.el) this.aim(); }, () => {});
    return [style, line, el];
  }
  stop() { this.el = this.line = this.q = null; clearTimeout(this.waitT); clearInterval(this.tick); this.waits = null; }

  /** Everything that has something to say, with its box in the house. */
  places() {
    const now = performance.now(), k = this.k, d = k._data; if (this.list && now - this.listT < LIST_MS) return this.list;
    const out = [], seen = new Set(), whole = (id, ent, kind) => {
      const box = new THREE.Box3(), own = (k._meshPerName || {})[id] || []; for (const m of own) { if (!m.visible || m.parent?.visible === false) continue; m.geometry.boundingBox || m.geometry.computeBoundingBox(); box.union(m.geometry.boundingBox.clone().translate(m.position)); }
      if (!box.isEmpty()) { seen.add(id); out.push({ id, ent, kind, box, own }); }
    };
    for (const [id, raw] of Object.entries({ ...d.planItems, ...k._fmStorage })) {
      if (!raw?.type || raw.hidden) continue; const f = linked(raw), e = f.ent; if (!e || /^(light|camera)$/.test(dom(e))) continue;
      if (/^(vacuum|lawn_mower)$/.test(dom(e))) { whole(id, e, "robot"); continue; }   // its station, while it stands there
      const kind = cardOf(f.type, e); if ((kind && !(SMALL.has(kind) && dom(e) === "binary_sensor")) || /^(lock|cover|media_player)$/.test(dom(e))) whole(id, e, kind === "car" ? "car" : /^(lock|cover)$/.test(dom(e)) ? "door" : "thing");
    }
    for (const [id, e] of Object.entries(d.clickable || {})) if (!seen.has(id) && typeof e === "string" && /^(lock|cover|media_player)$/.test(dom(e))) whole(id, e, dom(e) === "media_player" ? "thing" : "door");
    const car = d.entityList?.car_place, G = [k._carU, k._carG].find((g) => g?.visible); if (car && G) out.push({ id: "car", ent: car, kind: "car", box: new THREE.Box3().setFromObject(G), own: G.children });
    for (const c of customCameras(k._hassLive || k._hass, k._config?.camera).map((c) => camera(k, c.id))) if (c?.modeKey) { const [x, z] = c.modeKey, y = c.height || 2.5; out.push({ id: "cam:" + c.id, ent: c.image, kind: "camera", cam: c, box: new THREE.Box3(new THREE.Vector3(x - 0.1, y - 0.1, z - 0.1), new THREE.Vector3(x + 0.1, y + 0.1, z + 0.1)), own: [] }); }
    this.listT = now; return (this.list = out);
  }
  /** The robots move, so they are asked for each time. */
  robots() {
    const R = this.k._robotLayer, out = []; for (const [id, o] of R?.robot || []) { const b = o.body; if (!b?.visible || !b.parent || b.parent.visible === false) continue; const { x, y, z } = b.position; out.push({ id, ent: id, kind: "robot", box: new THREE.Box3(new THREE.Vector3(x - 0.2, y, z - 0.2), new THREE.Vector3(x + 0.2, y + 0.15, z + 0.2)), own: b.children }); }
    return out;
  }
  /** Nothing of the house stands between: a wall, a floor or a closed door. A little in front of it is the thing itself, or what it stands on. */
  sees(q, goal) {
    const k = this.k, eye = k._cam.position, c = q.box.getCenter(new THREE.Vector3()), near = q.box.clampPoint(eye, new THREE.Vector3()).lerp(c, 0.1), lamps = k._data.hooks?.lampObject || {};
    if (q.box.max.y < this.walk.y - 2.2 || q.box.min.y > this.walk.y + 2.2) return false;   // another floor
    const at = k._roomAt(c.x, c.z, c.y), slack = (at?.id || null) === (this.walk.roomHere()?.id || null) ? 0.3 : 0.05;   // what hangs on the other side of a wall is close behind it
    return [c, near].some((p) => { const [hit, far] = k._towards(p, goal); return !hit || hit.distance > far - slack || q.own.includes(hit.object) || lamps[hit.object.name] === q.ent; });
  }
  /** Looks for what one stands by. Called by the walk a moment after each step and each change in the home. */
  aim() {
    const k = this.k, el = this.el; if (!el) return;
    if (!this.walk.panelOn || this.walk.tipsEl?.hidden === false) return this.show(null);
    const why = hushed(k), may = (q) => k.profileAllows(q.ent) && !k._hides?.(q.ent) && !secret(k, q.ent, why) && (q.kind !== "camera" || (canSe(k, q.cam) && !k._control.timeTravel())) && (q.kind !== "robot" || !(k._childMode?.()));
    const out = this.robots(), at = (q) => q.kind !== "robot" || (k._stat(q.ent)?.state === "docked" && !out.some((o) => o.ent === q.ent)), goal = k._pickGoal.filter((m) => m.visible && m.parent?.visible !== false), l = [...this.places().filter(at), ...out].filter(may);
    if (el.contains(k.shadowRoot?.activeElement) && this.q && l.some((q) => q.id === this.q.id)) { const q = l.find((x) => x.id === this.q.id); if (standing(q.box, this.walk.p, this.walk.yaw).far <= NEAR[q.kind] + KEEP) return this.show(q); }   // the one with the focus stays while one stands there
    this.show(nearest(l, this.walk.p, this.walk.yaw, this.q?.id, (q) => this.sees(q, goal)));
  }
  /** What it says: { name, state, rows, img, pot, canWater, act }, or null. */
  read(q) {
    const k = this.k, h = k._hass, s = k._stat(q.ent);
    if (q.kind === "camera") { const live = k._hassLive || h, src = live.states[q.ent]?.attributes?.entity_picture; return { name: q.cam.nameLabel, state: src ? "" : say("No image from {a} right now.", { a: q.cam.nameLabel }), rows: [], src, act: likely(k, q) }; }
    if (q.kind === "robot") {
      const R = k._robotLayer, r = R?.itemList?.find((x) => x.id === q.ent), t = s && R.condition(s), b = Number(s?.attributes?.battery ?? R.sensor(r?.o, "battery")?.state ?? NaN); if (!r || !t) return null;
      return { name: r.nameLabel, state: [t.desc && t.desc.charAt(0).toUpperCase() + t.desc.slice(1), R.roomNow(q.ent)].filter(Boolean).join(" · "), rows: Number.isFinite(b) ? [{ label: say("Battery"), text: `${Math.round(b)} %` }] : [], act: likely(k, q) };
    }
    const c = cardFor(k, q.ent); if (c?.secret) return null;
    if (c) return { ...c, rows: c.rows.slice(0, 3), act: c.pot ? null : likely(k, q, c) };
    return s ? { name: k._name(q.ent), state: k._control.modeText(q.ent), rows: [], act: likely(k, q) } : null;
  }
  show(q) {
    const el = this.el, k = this.k, c = q && this.read(q), focus = el.contains(k.shadowRoot?.activeElement) ? k.shadowRoot.activeElement.dataset.p || "water" : "";
    if (!c) { if (!el.hidden) { el.hidden = this.line.hidden = true; if (focus) this.walk.surface?.focus({ preventScroll: true }); } this.q = null; this.html = ""; return; }
    const other = q.id !== this.q?.id; this.q = q; this.c = c; if (other || (this.waits && this.waits !== k._stat(q.ent)?.state)) { clearTimeout(this.waitT); this.waits = null; }
    const act = c.act, busy = this.waits ? ' aria-disabled="true" aria-busy="true"' : "", key = act && !this.walk.sightlineE ? '<kbd aria-hidden="true">F</kbd>' : "";   // a lamp in the middle of the view has the key
    const html = `<h3>${esc(c.name)}</h3>${c.state ? `<p data-p-state>${esc(c.state)}</p>` : ""}${c.rows.length ? `<dl>${c.rows.map((r) => `<dt>${esc(r.label)}</dt><dd>${esc(r.text)}</dd>`).join("")}</dl>` : ""}${c.src ? '<img alt="" referrerpolicy="same-origin">' : ""}${c.pot ? `<div data-watering><p hidden></p><span role="status"></span><button type="button" data-p="water">${esc(say("Watered"))}</button></div>` : ""}
      <div class="gapk">${act ? `<button type="button" data-p="act"${busy}>${esc(say(act.word))}${key}</button>` : ""}${q.kind === "camera" ? "" : act ? `<button type="button" class="gainfo" data-p="info" aria-label="${esc(say("More info"))}">${icon("info")}</button>` : `<button type="button" data-p="info">${esc(say("More info"))}</button>`}</div>`;
    const was = this.html; if (html !== was || other) {
      // the watering keeps its own words and its Undo: only what is said above it is written again
      const keep = !other && c.pot ? el.querySelector("[data-watering]") : null, img = !other && el.querySelector("img"); el.innerHTML = this.html = html; this.size = null; el.setAttribute("aria-label", c.name);
      if (keep) el.querySelector("[data-watering]").replaceWith(keep); else if (c.pot) drawWatering(k, { ...c, panel: el, allowed: () => this.q?.id === q.id });
      if (img && c.src) el.querySelector("img").replaceWith(img);
      if (focus) (el.querySelector(`[data-p="${focus}"]`) || this.walk.surface)?.focus({ preventScroll: true });
    }
    const img = el.querySelector("img"); if (img && (!img.src || Date.now() - this.imgT > STILL_MS)) { this.imgT = Date.now(); img.alt = say("Still image from {a}, {k}", { a: c.name, k: hhmm(k._hass, new Date()) }); img.src = c.src + (c.src.startsWith("data:") ? "" : (c.src.includes("?") ? "&" : "?") + "t=" + this.imgT); }
    el.hidden = false; this.place();
  }
  /** Follows the thing while one walks and turns. Only moves what is there. */
  place() {
    const el = this.el, k = this.k, q = this.q; if (!el || el.hidden || !q) return;
    const W = k._canvas.clientWidth, H = k._canvas.clientHeight, at = (v) => { const p = v.applyMatrix4(k._cam.matrixWorldInverse), behind = p.z > -0.05; if (behind) p.z = -0.05; p.applyMatrix4(k._cam.projectionMatrix); return [(p.x + 1) / 2 * W, (1 - p.y) / 2 * H]; };
    k._cam.updateMatrixWorld(); const c = q.box.getCenter(new THREE.Vector3()), [x, y] = at(new THREE.Vector3(c.x, q.box.max.y, c.z)), [cx, cy] = at(c.clone());
    const base = k._canvas.getBoundingClientRect(), rect = (e) => { if (!e || e.hidden) return null; const r = e.getBoundingClientRect(); return { l: r.left - base.left, t: r.top - base.top, r: r.right - base.left, b: r.bottom - base.top }; };
    const top = rect(this.walk.rad2)?.b || 0, key = `${W} ${H} ${top}`; if (!this.size || this.sizeKey !== key) { this.sizeKey = key; el.classList.remove("tight"); if (el.offsetHeight > H - top - 2 * GAP) el.classList.add("tight"); this.size = [el.offsetWidth, el.offsetHeight]; }   // a low view: the name, how it is and the button
    const [w, h] = this.size, [l, t] = putAt({ w, h, W, H, top, x, y, pill: rect(this.walk.sightlineEl), map: rect(this.walk.mapEl) });
    el.style.transform = `translate(${l}px,${t}px)`;
    const sx = Math.max(l + 16, Math.min(l + w - 16, cx)), sy = t + h, long = Math.hypot(cx - sx, cy - sy), draw = cy > sy + 8 && cx > 0 && cx < W; this.line.hidden = !draw;
    if (draw) { this.line.style.height = `${Math.round(Math.min(long, H))}px`; this.line.style.transform = `translate(${sx - 1}px,${sy}px) rotate(${(Math.atan2(sx - cx, cy - sy) * 180 / Math.PI).toFixed(1)}deg)`; }
  }
  /** F on the keyboard, when no lamp is in view. False when there is nothing to do here. */
  main() { if (!this.q || this.el.hidden) return false; if (this.c.pot) { const b = this.el.querySelector('[data-p="water"]'); if (!b || b.hidden || b.disabled) return false; b.click(); return true; } if (!this.c.act) return false; this.press("act"); return true; }
  press(what) {
    const k = this.k, q = this.q, a = this.c?.act; if (!q || what === "water") return;
    if (what === "info") { if (q.kind === "robot") return k._robotLayer.show(q.ent, true); return k._control.open(q.ent); }
    if (secret(k, q.ent)) return this.aim();   // it was shown before the guests came
    const now = q.ent && likely(k, q, this.c); if (!a || !now || now.word !== a.word) return this.aim();   // it has changed since the word was read
    if (a.what === "menu") return k._menu.openUp(q.ent);
    if (a.what === "live") return k._cctvLayer?.live ? k._cctvLayer.live.openUp(q.cam.id) : k._moreInfo(q.ent);
    if (a.what === "player") return import("./player-panel.js").then((m) => m.playerPanel(k).openUp(q.ent)).catch(() => k._moreInfo(q.ent));
    if (this.waits) return;
    if (a.what === "switch") return k._control.toggle(a.ent, { receipt: true });
    this.waits = k._stat(q.ent).state; this.waitT = setTimeout(() => { this.waits = null; if (this.el) this.aim(); }, WAIT_MS); this.show(q);
    return k._control.service(dom(q.ent), a.service, q.ent).then((ok) => { if (!ok && this.el) { clearTimeout(this.waitT); this.waits = null; this.aim(); } });
  }
}
