// Dogs and cats in the 3D picture, where their sensors say that they are (fn/pet-place.js). A pet walks from room to room on the same ground as Walk around,
// sits down, and lies down after a while. Nothing is drawn while everybody lies still, and with reduced motion a pet just is where it is.
import { THREE, esc, kl, lightSign, nextCell, ovStatus, release, styleEl, tagSign, textSign } from "../overview.js";
import { assign, say } from "./lang.js";
import { follow } from "./ha-storage.js";
import { roomAt, inRing } from "./room-at.js";
import { wheelRise } from "./ground-height.js";
import { COATS, KINDS, MOST, PETS_KEY, ROLES, choices, normal, petPlace } from "./pet-place.js";
import { petBody, pose, signHeight, speedOf, take } from "./pet-body.js";

const ICON = '<svg class="ovi" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 11.5c-3 0-6 3-6 5.8C6 19 7.2 20 8.8 20c1.2 0 2-.6 3.2-.6s2 .6 3.2.6c1.6 0 2.8-1 2.8-2.7 0-2.8-3-5.8-6-5.8M5 9.2a1.9 2.3 0 1 0 0 4.6 1.9 2.3 0 0 0 0-4.6m14 0a1.9 2.3 0 1 0 0 4.6 1.9 2.3 0 0 0 0-4.6M9 4a1.9 2.5 0 1 0 0 5 1.9 2.5 0 0 0 0-5m6 0a1.9 2.5 0 1 0 0 5 1.9 2.5 0 0 0 0-5"/></svg>';
const ROLE_TEXT = { flap: "In or out (flap or tag)", room: "Which room (sensor that names the room)", tracker: "Position outdoors (GPS)" };
const LIE_MS = 40e3, WANDER_MS = [90e3, 240e3], RUN = 3, TRIP_S = 9, MOVED_M = 3, BESIDE = 0.7, CELL = 0.1, STEP_S = 0.1, ROOM_M = { dog: 0.55, cat: 0.33 };
const between = ([a, b]) => a + Math.random() * (b - a);

/** What a row says about a pet: where it is, and since when. */
export function placeText(p, name) {
  const a = name, k = p.t ? kl(new Date(p.t)) : "";
  if (p.where === "room") return say("{a} is here: {b}", { a, b: p.room.nameLabel || p.room.id });
  if (p.where === "plot") return say(k ? "{a} is out on the plot (position from {k})" : "{a} is out on the plot", { a, k });
  if (p.where === "in") return say("{a} is in, the room is not known", { a });
  if (p.where === "out") return say(k ? "{a} went out at {k}, the place is not known" : "{a} is out, the place is not known", { a, k });
  if (p.where === "home") return say("{a} is at home, the place is not known", { a });
  if (p.where === "away") return p.m == null ? say("{a} is away", { a }) : p.m < 1000 ? say("{a} is away, about {n} m from the plot", { a, n: Math.max(10, Math.round(p.m / 10) * 10) }) : say("{a} is away, about {n} km from the plot", { a, n: Math.round(p.m / 1000) });
  return p.why === "unset" ? say("{a} has no sensor yet", { a }) : p.why === "old" ? say("{a}: the latest position is old ({k})", { a, k }) : say("{a}: the sensor does not answer", { a });
}

export default {
  async start(ctx) {
    this.k = ctx.card; this.stopped = false; this.pets = []; this.body = new Map(); this.html = "";
    this.rad = this.k._ovRow("pets"); this.rad.innerHTML = `${ICON}<span class="ovt"></span><div class="petdel" data-pets></div>`;
    this.statusEl = ovStatus(); this.rad.append(this.statusEl, styleEl(CSS));
    this.rad.addEventListener("click", (e) => this.click(e)); this.rad.addEventListener("submit", (e) => { e.preventDefault(); this.save(); });
    this.grp = new THREE.Group(); this.grp.name = "pets"; this.k._scen?.add(this.grp);
    this.draw();
    this.walkLib = await import("./walk.js"); if (this.stopped) return;
    const h = this.k._hassLive || this.k._hass;
    try { this.put(await this.k._readOut(PETS_KEY)); } catch { this.unread = true; this.draw(); }
    if (this.stopped) return;
    if (h?.connection?.subscribeMessage) this.unfollow = follow(h, PETS_KEY, (v) => { if (!this.stopped) { this.unread = false; this.put(v); } });
    this.timer = setInterval(() => this.quiet(), 5000);
  },
  put(v) { this.pets = normal(v).pets; this.update(); },
  get rooms() { return this.k._room || this.k._data?.room || []; },
  name(p) { return p.name || say(KINDS[p.kind]); },

  update(h) {
    if (this.stopped || !this.k?._scen || !this.k._data) return;
    this.h = this.k._hassLive || h || this.k._hass; this.back = this.k._timeT != null;
    const seen = new Set();
    this.at = new Map(this.pets.map((p) => [p.id, petPlace(this.h, p, this.k._data, { rooms: this.rooms })]));
    for (const p of this.pets) {
      const q = this.at.get(p.id); let o = this.body.get(p.id);
      if (this.back || (q.where !== "room" && q.where !== "plot") || !this.ground()) continue;
      const look = p.kind + p.coat; if (o && o.look !== look) { this.drop(p.id); o = null; }
      if (!o) this.body.set(p.id, o = this.make(p, look));
      if (this.send(o, q)) seen.add(p.id);
      const n = this.name(p); if (n !== o.name) { o.name = n; o.sign.userData.draw([n]); }
    }
    for (const id of [...this.body.keys()]) if (!seen.has(id)) this.drop(id);
    this.draw(); this.floors();
  },
  make(p, look) {
    const g = petBody(p.kind, p.coat), sign = tagSign(textSign([this.name(p)], { width: 300, height: 100, scale: 0.8, frame: "#f0b429", dense: true }), "pets", p.id); sign.userData.small = true;   // near a pet its name does not cover it
    this.grp.add(g, sign); return { look, kind: p.kind, g, sign, name: this.name(p), x: null, z: null, y: 0, angle: Math.random() * 6, way: [], gone: 0, level: 0 };
  },
  drop(id) { const o = this.body.get(id); if (!o) return; this.body.delete(id); release(o.g); release(o.sign); this.k._drawNow(); },

  /** The ground to walk on. Made anew when the drawing or the furniture is another. */
  ground() {
    const k = this.k, W = this.walkLib, d = k._data; if (!W || !d) return null;
    const items = { ...d.planItems, ...k._fmStorage }, sig = Object.entries(items).map(([n, f]) => (f ? [n, f.x, f.z, f.v, f.hidden ? 1 : 0].join() : n)).join("|");
    if (this.net && this.netD === d && this.netSig === sig) return this.net;
    const t = performance.now(), { N, main } = W.networkFor(d, W.limits(d), items); this.netD = d; this.netSig = sig; this.net = { N, main, parts: new Map() }; this.netMs = Math.round(performance.now() - t);
    return this.net;
  },
  cell(x, z, level) { const { N } = this.net, i = N.ix(x), j = N.iz(z); return i < 0 || j < 0 || i >= N.W || j >= N.H ? -1 : level * N.P + j * N.W + i; },
  centre(k) { const { N } = this.net; return [(k % N.W + 0.5) * CELL + N.gx0, (Math.floor((k % N.P) / N.W) + 0.5) * CELL + N.gz0]; },
  height(x, z, level) {
    const { N } = this.net, k = this.cell(x, z, level), d = this.k._data; if (k < 0) return 0;
    return N.floor[k] + (level === 0 && !roomAt(d.room, x, z) ? wheelRise(d, x, z) : 0);
  },
  /** The ground that hangs together with a room: the main part of the home, or its own when it cannot be walked to, as a room behind a closed wall. */
  part(room) {
    const { N, main, parts } = this.net, W = this.walkLib, [a, b, c, e] = room.box, level = W.levelOf(N, room); if (parts.has(room.id)) return parts.get(room.id);
    const own = W.nearestReachable(N, main, (a + c) / 2, (b + e) / 2, room.box, undefined, level) >= 0 ? main : W.reachable(N, W.nearestFree(N, (a + c) / 2, (b + e) / 2, room.box, level)); parts.set(room.id, own); return own;
  },
  /** Room for the whole body, whichever way it lies: the ground around is free as far as r metres. */
  clear(k, r, main) { const [x, z] = this.centre(k), level = Math.floor(k / this.net.N.P); for (let i = 0; i < 12; i++) for (const q of [r / 2, r]) { const n = this.cell(x + Math.cos(i * Math.PI / 6) * q, z + Math.sin(i * Math.PI / 6) * q, level); if (n < 0 || !main[n]) return false; } return true; },
  /** A place in the room where one can lie, not on top of another pet. fixed: the same every time. */
  spot(o, room, fixed) {
    const { N } = this.net, W = this.walkLib, main = this.part(room), [a, b, c, e] = room.box, level = W.levelOf(N, room), others = [...this.body.values()].filter((q) => q !== o && q.x != null);
    const good = (k) => { if (k < 0) return false; const [x, z] = this.centre(k); return (!(room.poly?.length > 2) || inRing(room.poly, x, z)) && !others.some((q) => Math.hypot((q.goal || q).x - x, (q.goal || q).z - z) < BESIDE); };
    for (let i = 0; i < 72; i++) {
      const need = ROOM_M[o.kind] * [1, 0.6, 0][Math.floor(i / 24)];   // a crowded room: smaller and smaller places will do
      const u = fixed ? 0.5 + 0.38 * Math.cos(i * 2.4) * Math.sqrt((i % 24) / 24) : Math.random(), v = fixed ? 0.5 + 0.38 * Math.sin(i * 2.4) * Math.sqrt((i % 24) / 24) : Math.random();
      const k = W.nearestReachable(N, main, a + (c - a) * u, b + (e - b) * v, null, 0.5, level); if (good(k) && (!need || this.clear(k, need, main))) return k;
    }
    return W.nearestReachable(N, main, (a + c) / 2, (b + e) / 2, room.box, undefined, level);
  },
  /** Send the pet to where it is said to be. False when there is nowhere to stand. */
  send(o, q) {
    const W = this.walkLib, { N, main } = this.net, still = this.k._withoutMotion(), moved = o.net !== this.net; o.net = this.net;
    if (q.where === "room") {
      if (o.room === q.room.id && o.x != null && !moved) return true;
      const k = this.spot(o, q.room, still); if (k < 0) return false;
      o.room = q.room.id; o.home = q.room; this.go(o, k, o.x == null || still);
    } else {
      if (o.room === null && o.said && !moved && Math.hypot(o.said[0] - q.x, o.said[1] - q.z) < MOVED_M) return true;
      const k = W.nearestReachable(N, main, q.x, q.z, null, 6, 0); if (k < 0) return false;
      o.room = null; o.home = null; o.said = [q.x, q.z]; this.go(o, k, o.x == null || still);
    }
    return true;
  },
  go(o, goal, atOnce) {
    const W = this.walkLib, { N } = this.net, [x, z] = this.centre(goal), level = Math.floor(goal / N.P);
    o.goal = { x, z }; o.arrived = performance.now(); o.next = o.arrived + between(WANDER_MS);
    const start = atOnce ? -1 : W.nearestFree(N, o.x, o.z, null, o.level), way = start >= 0 && W.road(N, start, goal);
    if (!way) { Object.assign(o, { x, z, level, way: [], y: this.height(x, z, level) }); take(o.g, "sit", true); this.place(o); return this.k._drawNow(); }
    o.way = W.even(N, way).map((q) => [q[0], q[1], q[2] || 0]); let L = 0, p = [o.x, o.z]; for (const q of o.way) { L += Math.hypot(q[0] - p[0], q[1] - p[1]); p = q; }
    o.pace = Math.min(RUN, Math.max(speedOf(o.kind), L / TRIP_S)); if (o.way.length) take(o.g, "stand"); this.last = 0; this.k._drawNow();
  },
  place(o) { o.g.position.set(o.x, o.y, o.z); o.g.rotation.y = -o.angle; o.sign.position.set(o.x, o.y + signHeight(o.kind), o.z); },

  /** Once for every picture that is drawn. Asks for the next one only while somebody moves. */
  instant(now) {
    if (this.stopped || !this.body.size) return;
    const dt = this.last ? Math.min(STEP_S, (now - this.last) / 1000) : 0; let on = false;
    for (const o of this.body.values()) {
      const u = o.g.userData.pet; if (!o.way.length && u.k >= 1) continue; on = true;
      let left = o.way.length ? o.pace * dt : 0, turn = null;
      if (o.way.length && u.k < 0.6) left = 0;   // up on its feet first
      while (left > 0 && o.way.length) {
        const [x, z, level] = o.way[0], dx = x - o.x, dz = z - o.z, L = Math.hypot(dx, dz); if (L > 0.01) turn = Math.atan2(dz, dx);
        const s = Math.min(L, left); if (L > 0) { o.x += dx / L * s; o.z += dz / L * s; } o.gone += s; left -= s; o.level = level; if (L - s < 0.01) o.way.shift();
      }
      if (turn != null) { const a = Math.atan2(Math.sin(turn - o.angle), Math.cos(turn - o.angle)); o.angle += a * Math.min(1, dt * 8); o.y += (this.height(o.x, o.z, o.level) - o.y) * Math.min(1, dt * 10); }
      const walking = o.way.length > 0 && turn != null; if (!o.way.length && u.name === "stand") { take(o.g, "sit"); o.arrived = now; o.y = this.height(o.x, o.z, o.level); }
      pose(o.g, dt, walking ? o.gone : null); this.place(o);
    }
    this.last = on ? now : 0; if (on) { this.floors(); nextCell(this.k); }
  },
  /** Every fifth second: lie down after a while, and now and then take a turn in the same room. */
  quiet() {
    const k = this.k; if (this.stopped || !this.body.size || k._visible === false || k._paused || this.back) return;
    const now = performance.now(), still = k._withoutMotion();
    for (const o of this.body.values()) {
      if (o.way.length) continue; const name = o.g.userData.pet.name;
      if (!still && k._q !== "low" && o.home && now > o.next) { const goal = this.spot(o, o.home); if (goal >= 0) this.go(o, goal); } else if (name === "sit" && now - o.arrived > LIE_MS) { take(o.g, "lie", still); this.last = 0; k._drawNow(); }
    }
  },
  /** A pet upstairs is not seen when a lower floor is shown alone. */
  floors() { const s = this.k._storey; for (const o of this.body.values()) { const on = s == null || o.level <= s; if (o.g.visible !== on) this.k._drawNow(); o.g.visible = on; lightSign(o.sign, on && !this.k._symbHiddenOnes); } },

  // ---- the row and the form ----
  draw() {
    const box = this.rad?.querySelector("[data-pets]"); if (!box || this.form) return;
    const admin = this.k.isAdmin(), rows = this.back ? [] : this.pets.map((p) => { const q = this.at?.get(p.id); return q ? placeText(q, this.name(p)) : ""; }).filter(Boolean);
    const text = this.unread ? say("The pets could not be read.") : !this.pets.length ? say(admin ? "No pets yet. Add a dog or a cat and choose its sensors." : "No pets yet. An administrator can add them.") : this.back ? say("Pets are shown for now only.") : rows.join(" · ");
    assign(this.rad.querySelector(".ovt"), text);
    const show = this.back ? "" : this.pets.filter((p) => this.body.has(p.id)).map((p) => `<button type="button" data-act="fly" data-key="pet-${esc(p.id)}" data-id="${esc(p.id)}">${esc(say("Show {a}", { a: this.name(p) }))}</button>`).join("");
    const edit = admin && !this.unread ? `<button type="button" data-act="edit" data-key="pet-edit">${esc(say(this.pets.length ? "Change pets" : "Add a pet"))}</button>` : "", html = show || edit ? `<div class="ovk">${show}${edit}</div>` : "";
    if (html === this.html) return; const focus = this.k.shadowRoot?.activeElement?.dataset?.key; this.html = html; box.innerHTML = html;
    if (focus && box.querySelector) box.querySelector(`[data-key="${focus}"]`)?.focus({ preventScroll: true });
  },
  formHtml() {
    const option = (l, sel) => l.map(([v, t]) => `<option value="${esc(v)}"${v === (sel || "") ? " selected" : ""}>${esc(t)}</option>`).join(""), words = (o) => Object.entries(o).map(([v, t]) => [v, say(t)]);
    return `<form data-f="pets" aria-label="${esc(say("Pets"))}">${this.form.map((p, i) => `<fieldset class="petfalt" data-i="${i}"><legend>${esc(p.name || say("New pet"))}</legend><div class="ovform">
      <label>${esc(say("Name"))}<input name="name" type="text" maxlength="30" autocomplete="off" value="${esc(p.name)}"></label>
      <label>${esc(say("Kind"))}<select name="kind">${option(words(KINDS), p.kind)}</select></label><label>${esc(say("Coat"))}<select name="coat">${option(words(COATS), p.coat)}</select></label>
      ${ROLES.map((r) => `<label>${esc(say(ROLE_TEXT[r]))}<select name="${r}">${option([["", say("None")], ...choices(this.h, r, this.rooms, p[r]).map((x) => [x.id, x.name])], p[r])}</select></label>`).join("")}</div>
      <button type="button" data-act="remove" data-i="${i}">${esc(say("Remove {a}", { a: p.name || say("New pet") }))}</button></fieldset>`).join("")}
      <p class="petlead">${esc(say("One sensor is enough. With a flap and a room sensor the pet is shown in the right room, with GPS out on the plot."))}</p>
      <div class="ovk">${this.form.length < MOST ? `<button type="button" data-act="add">${esc(say("Add another pet"))}</button>` : ""}<button type="submit">${esc(say("Save"))}</button><button type="button" data-act="cancel">${esc(say("Cancel"))}</button></div></form>`;
  },
  drawForm(focus) { const box = this.rad.querySelector("[data-pets]"); this.html = ""; box.innerHTML = this.formHtml(); (focus && box.querySelector(focus))?.focus(); },
  readForm() { for (const f of this.rad.querySelectorAll("fieldset[data-i]")) { const p = this.form[Number(f.dataset.i)]; for (const e of f.querySelectorAll("input,select")) if (e.value.trim()) p[e.name] = e.value.trim(); else if (e.name === "name") p.name = ""; else delete p[e.name]; } },
  add() { let id; do id = "p" + Math.random().toString(36).slice(2, 9); while (this.form.some((p) => p.id === id)); this.form.push({ id, name: "", kind: "dog", coat: "brown" }); },
  closeForm(text = "") { this.form = null; this.html = ""; this.draw(); this.rad.querySelector('[data-act="edit"]')?.focus({ preventScroll: true }); this.tell(text); },
  tell(text) { this.statusEl.textContent = text; clearTimeout(this.tellT); if (text) this.tellT = setTimeout(() => { this.statusEl.textContent = ""; }, 8000); },
  click(e) {
    const b = e.target.closest("button[data-act]"), a = b?.dataset.act; if (!a) return; e.stopImmediatePropagation();   // the row would fold when the button is gone
    if (a === "fly") { const o = this.body.get(b.dataset.id); if (o) this.k._flyTo(o.x, o.z, 6, o.y + 0.3); return; }
    if (!this.k.isAdmin()) return;
    if (a === "edit") { this.form = this.pets.map((p) => ({ ...p })); this.before = this.form.map((p) => p.id); if (!this.form.length) this.add(); this.drawForm("input"); } else if (!this.form) return;
    else if (a === "cancel") this.closeForm();
    else if (a === "add") { this.readForm(); this.add(); this.drawForm(`fieldset[data-i="${this.form.length - 1}"] input`); }
    else if (a === "remove") { this.readForm(); this.form.splice(Number(b.dataset.i), 1); this.drawForm('[data-act="add"]'); }
  },
  /** Only the pets that were in the form are changed: one that another screen has added meanwhile stays. */
  async save() {
    if (!this.form || this.saving || !this.k.isAdmin()) return; this.readForm(); this.saving = true;
    const mine = this.form, gone = new Set(this.before.filter((id) => !mine.some((p) => p.id === id)));
    try {
      const v = await this.k._others(PETS_KEY, (r) => { const now = normal(r).pets.filter((p) => !gone.has(p.id)), known = new Map(mine.map((p) => [p.id, p])); r.v = 1; r.pets = normal({ pets: [...now.map((p) => known.get(p.id) || p), ...mine.filter((p) => !now.some((q) => q.id === p.id))] }).pets; });
      if (this.stopped) return; this.form = null; this.put(v); this.closeForm(say("Saved for every screen."));
    } catch { if (!this.stopped) this.tell(say("Could not save. Try again.")); } finally { this.saving = false; }
  },
  stop() {
    this.stopped = true; clearInterval(this.timer); clearTimeout(this.tellT); this.unfollow?.(); if (!this.k) return;
    for (const id of [...this.body.keys()]) this.drop(id);
    if (this.grp) { release(this.grp); this.grp = null; }
    this.k._ovTakeAway("pets"); this.k._drawNow();
  },
};
const CSS = `.petfalt{border:1px solid var(--sg-kant);border-radius:var(--sg-r);margin:0 0 8px;padding:4px 10px 10px;min-width:0}.petfalt legend{font-weight:700;padding:0 4px}.petlead{margin:4px 0;line-height:1.4}.petdel{flex:1 1 100%;min-width:0}.petdel:empty{display:none}.petdel button{min-height:44px;padding:4px 12px;font:inherit;font-size:var(--sg-fs)}`;
