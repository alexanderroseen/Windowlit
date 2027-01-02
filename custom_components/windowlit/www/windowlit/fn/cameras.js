

import { signSize } from "./sign-size.js";
import { geom, button, esc, kl, notify, release, THREE, tagSign, ovStatus, ovIndoor, character, sprite, cloth } from "../overview.js";
import { TYPE_NAME, TYPE_ORDER, camera, readCameras, saveCamera, customCameras, hiddenOnesCameras, hideCamera, ptzFor } from "./camera-data.js";
import { CctvLive, canSe, cameraMode } from "./camera-live.js";
import { t as tr } from "./lang.js";
import { saverError } from "./commands.js";
import { modelPlace } from "./camera-data.js";
import { Clips } from "./clip.js";
import { turn, aimNow, aimNote, aimHtml, aimState, reading, addPoint, directionTo, presetDirections, choosePreset } from "./camera-aim.js";

const ICON = '<svg class="ovi" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h10a2 2 0 0 1 2 2v1.5l4-2.5v10l-4-2.5V16a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2"/></svg>';
const COLOR = 0xa59c8f, COLOR_ACTIVE = 0xefe4d0, COLOR_DEAD = 0x7a8090;

const SIZE = 0.8, MOST_PX = 44, VIEW = new THREE.Vector2();
/** the symbol's side in metres: SIZE from afar, never more than MOST_PX on a screen that is height pixels high */
export function symbolSize(cam, height, at) {
  return signSize(cam, height, at, SIZE, MOST_PX);
}

function symbol() {
  const c = cloth();
  const x = c.getContext("2d");
  x.beginPath(); x.arc(64, 64, 52, 0, Math.PI * 2); x.fillStyle = "rgba(23,21,18,.92)"; x.fill();
  x.lineWidth = 8; x.strokeStyle = "#f3eee6"; x.stroke();
  x.fillStyle = "#ffffff"; x.fillRect(30, 46, 44, 36); x.beginPath(); x.moveTo(74, 58); x.lineTo(98, 44); x.lineTo(98, 84); x.lineTo(74, 70); x.fill();
  const tex = character(c);
  const sp = sprite(tex);
  sp.renderOrder = 25; sp.scale.set(SIZE, SIZE, 1);
  sp.onBeforeRender = (r, s, cam) => {   // close to a camera the symbol stays as big as the other symbols, instead of covering the wall
    const z = symbolSize(cam, r.getSize(VIEW).y, sp.position); if (z !== sp.scale.x) { sp.scale.set(z, z, 1); sp.updateMatrixWorld(); }
  };
  return sp;
}

function groundHeight(k) {
  const surfaces = Object.entries(k._meshPerName || {}).flatMap(([n, m]) => /^(?:mark_|ground_plot)/.test(n) ? m : []), rc = new THREE.Raycaster(), down = new THREE.Vector3(0, -1, 0);
  return (x, z) => { rc.set(new THREE.Vector3(x, 60, z), down); const t = rc.intersectObjects(surfaces, false)[0]; return (t ? t.point.y : k._data.mark?.level || 0) + 0.06; };
}

function shape(c, height) {
  const [x0, z0] = c.modeKey, a = Math.atan2(c.goal[1] - z0, c.goal[0] - x0), h = (c.fov * Math.PI / 180) / 2, n = 32, R = 10, p = (r, i) => r * (n + 1) + i, pos = [], idx = [], lop = [];
  for (let r = 0; r <= R; r++) for (let i = 0; i <= n; i++) { const v = a - h + 2 * h * i / n, x = x0 + Math.cos(v) * c.range * r / R, z = z0 + Math.sin(v) * c.range * r / R; pos.push(x, height(x, z), z); if (r && i < n) idx.push(p(r - 1, i), p(r, i), p(r, i + 1), p(r - 1, i), p(r, i + 1), p(r - 1, i + 1)); }
  for (let r = 0; r <= R; r++) lop.push(p(r, 0)); for (let i = 1; i <= n; i++) lop.push(p(R, i)); for (let r = R - 1; r > 0; r--) lop.push(p(r, n));
  return [geom(pos, idx), geom(lop.flatMap((j) => pos.slice(j * 3, j * 3 + 3)))];
}
function cone(c, height) {
  const [g, kg] = shape(c, height);
  const surface = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: COLOR, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false, toneMapped: false, polygonOffset: !0, polygonOffsetFactor: -2 }));
  const edge = new THREE.LineLoop(kg, new THREE.LineBasicMaterial({ color: COLOR, transparent: true, opacity: 0.7, toneMapped: false }));
  const grp = new THREE.Group(); grp.add(surface, edge); grp.renderOrder = 20; surface.renderOrder = 20; edge.renderOrder = 21;
  return { grp, surface, edge, dir: directionTo(c.modeKey, c.goal) };
}

const BLINK_MS = 10000, LOOK_MS = 60000;   // "Look here" waits a minute for its tap
export default {
  async start(ctx) {
    this.k = ctx.card; this.admin = !!ctx.admin; this.rad = this.k._ovRow("cameras");
    this.live = new CctvLive(this.k); this.k._cctvLayer = this;
    this.clips = new Clips(this.k, () => { if (this.stopped) return; this.html = null; this.draw(); }, (t) => { if (!this.stopped) this.notify(t); });
    this.indoor = ovIndoor();
    this.statusEl = ovStatus();
    this.rad.append(this.indoor, this.statusEl);
    this.open = false; this.image = null; this.moves = null; this.ko = new Map();
    this.rad.addEventListener("click", (e) => this.click(e));
    this.rad.addEventListener("change", (e) => { const sel = e.target.closest("select"); if (sel && sel.dataset.act) this.othersChoice(sel); });
    this.rad.addEventListener("toggle", (e) => { if (e.target.tagName === "DETAILS") { this.open = e.target.open; this.blink(true); } }, true);
    try { await readCameras(this.k); } catch (e) { this.k._cctvMode = this.k._cctvMode || { cameras: {} }; this.error = "Could not read the camera locations in HA – default locations are shown."; this.notify(""); }
    if (this.stopped) return;
    this.custom = cameraMode(this.k) ? customCameras(this.k._hassLive || this.k._hass, this.k._config?.camera).filter((c) => this.k.profileAllows(c.image)) : []; this.customSig = this.custom.map((c) => c.id).join();
    if (this.custom.length) this.build3d();
    this.sig3d = null;
    this.update(this.k._hass);
    this.blinkTm = setInterval(() => this.blink(), 600);
  },

  modeKey(h) {
    const S = (h && h.states) || {}, out = new Map();
    for (const c of this.custom || []) {

      const activeOnes = [], finns = [c.image, ...Object.values(c.sensors)].filter((e) => S[e]), responding = finns.some((e) => !["unavailable", "unknown"].includes(S[e].state));
      for (const t of TYPE_ORDER) { const e = c.sensors[t]; if (e && S[e] && S[e].state === "on") activeOnes.push(t); }

      let latest = null;
      for (const t of TYPE_ORDER) { const e = c.sensors[t], s = e && S[e]; if (!s || !s.last_changed) continue; const ms = Date.parse(s.last_changed); if (s.state === "off" && (!latest || ms > latest.ms + 60e3)) latest = { type: t, ms }; }

      const now = this.k._hassLive && h !== this.k._hassLive ? 0 : Date.now();
      const recent = activeOnes.some((t) => t !== "motion" && !(now - Date.parse(S[c.sensors[t]].last_changed) >= 6e5));
      out.set(c.id, { activeOnes, recent, responding: finns.length > 0 && responding });
      out.get(c.id).latest = latest;
    }
    return out;
  },
  update(h) {
    if (this.stopped || !this.k) return;
    this.h = h || this.k._hass;
    this.admin = this.k.isAdmin?.() ?? this.admin;
    this.k._clipSheet?.check(); this.lining?.check(); this.laid?.check();
    this.clips?.check();
    if (!cameraMode(this.k)) return this.conceal();
    if (!this.admin) this.image = null;
    const custom = cameraMode(this.k) ? customCameras(this.k._hassLive || this.h, this.k._config?.camera).filter((c) => this.k.profileAllows(c.image)) : [], es = custom.map((c) => c.id).join();
    if (es !== this.customSig || this.modelSig() !== this.modelsAt) { this.custom = custom; this.customSig = es; this.build3d(); this.sig3d = null; }
    this.l = this.modeKey(this.h);
    const sig = [...this.l].map(([id, x]) => id + x.activeOnes.join() + x.recent + x.responding).join("|");
    this.follow();
    if (sig !== this.sig3d) {
      this.sig3d = sig;
      for (const [id, x] of this.l) { const o = this.ko.get(id); if (o) { const was = o.active; o.active = x.activeOnes.length > 0; if (o.active && !was) o.since = Date.now(); o.someone = x.recent; o.dead = !x.responding; if (!o.active) this.colorize(o, false); } }
      this.blink(true);
    }
    this.draw();
    this.live?.update();
    if (this.k._security) this.k._security.update();
  },
  conceal() {
    if (this.moves) this.cancelMove();
    this.lining?.end(); this.laid?.end();
    this.live?.close();
    this.clips?.clear();
    this.image = this.html = null;
    this.indoor.textContent = this.statusEl.textContent = "";
    this.takeAway3d();
    this.custom = [];
    this.customSig = this.sig3d = null;
    this.k._drawNow?.();
  },
  colorize(o, turnedOn) {
    const f = o.dead ? COLOR_DEAD : o.active ? COLOR_ACTIVE : COLOR;
    o.surface.material.color.setHex(f); o.edge.material.color.setHex(f);
    o.surface.material.opacity = o.active ? (turnedOn ? 0.2 : 0.07) : o.dead ? 0.08 : 0.16;
    o.grp.visible = (this.open || !!this.moves || !!o.someone) && ![this.lining, this.laid].some((x) => x && this.ko.get(x.id) === o);   // the picture lies there instead
  },
  // The camera with the direction it has right now. In Time travel the direction then is not known, so the saved one is shown.
  now(id) { return aimNow(this.k, camera(this.k, id)); },
  // "Look here" needs saved positions to choose between and a camera that tells how it is turned. Null when it has none, or nothing may be controlled now.
  positions(c) {
    const k = this.k, h = k._hassLive || k._hass; if (!this.admin || k._timeT != null || (k._fn && k._fn.only()) || !["follows", "lost"].includes(aimState(h, c))) return null;
    const p = ptzFor(c, h); return p && p.preset ? h.states[p.preset].attributes.options : null;
  },
  follow() {
    if (!this.grp) return;
    let turned = false;
    for (const [id, o] of this.ko) {
      if (!(this.open || this.moves || o.someone)) continue;   // a cone nobody sees is turned when it is shown
      const c = this.now(id), dir = directionTo(c.modeKey, c.goal); if (Math.abs(turn(dir - o.dir)) < 1) continue;
      const [g, kg] = shape(c, this.ground); o.surface.geometry.dispose(); o.edge.geometry.dispose();
      o.surface.geometry = g; o.edge.geometry = kg; o.dir = dir; turned = true;
    }
    if (turned) this.k._drawNow();
  },
  // Where the models are that cameras are connected to: the cones are drawn again when one of them is moved, turned or connected.
  modelSig() { return JSON.stringify((this.custom || []).map((c) => modelPlace(this.k, c))); },
  blink(direct) {
    if (!this.k || !this.k._scen) return;
    if (direct) this.follow();
    const calm = this.k._withoutMotion(); if (calm && !direct) return;
    let modified = !!direct;
    this.phase = !this.phase;
    for (const o of this.ko.values()) {
      if (!direct && !(o.active && o.grp.visible)) continue;

      const steady = calm || (o.active && Date.now() - (o.since || 0) > BLINK_MS);
      if (!direct && steady) { if (o.steady) continue; o.steady = true; this.colorize(o, true); modified = true; continue; }
      o.steady = false; this.colorize(o, steady ? true : this.phase); modified = true;
    }
    if (modified) this.k._drawNow();
  },
  build3d() {
    const k = this.k; if (!k._scen) return;
    this.takeAway3d(); this.modelsAt = this.modelSig();
    this.grp = new THREE.Group(); this.grp.name = "cameras"; const mh = this.ground = groundHeight(k);
    for (const c0 of this.custom || []) {
      const c = this.now(c0.id), o = cone(c, mh), sp = symbol();
      sp.position.set(c.modeKey[0], c.height + 0.35, c.modeKey[1]); sp.name = "kamera_" + c.id; tagSign(sp, "cameras", c.id);
      const post = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(c.modeKey[0], mh(c.modeKey[0], c.modeKey[1]), c.modeKey[1]), new THREE.Vector3(c.modeKey[0], c.height, c.modeKey[1])]), new THREE.LineBasicMaterial({ color: COLOR, transparent: true, opacity: 0.6, toneMapped: false }));
      this.grp.add(o.grp, sp); if (!c.model) this.grp.add(post); else release(post);   // the model itself shows where it is mounted
      const gl = this.ko.get(c.id); o.active = gl ? gl.active : false; o.someone = gl ? gl.someone : false; o.dead = gl ? gl.dead : false;
      this.ko.set(c.id, o); this.colorize(o, false);
    }
    k._scen.add(this.grp); k._drawNow();
  },
  takeAway3d() { if (this.grp) { release(this.grp); this.grp = null; this.ko = new Map(); } },
  draw() {
    if (!this.l || !cameraMode(this.k)) return;
    const time = this.k._timeT != null, d2 = this.k.dataset.design === "2", now = [], rows = [];
    for (const c0 of this.custom || []) {
      const c = camera(this.k, c0.id), x = this.l.get(c.id);
      const h = this.k._hass, types = x.activeOnes.filter((t) => t !== "motion" || x.activeOnes.length === 1).map((t) => tr(h, TYPE_NAME[t])).join(", ");
      const what = !x.responding ? tr(h, "not responding") : x.activeOnes.length ? tr(h, time ? "{what} then" : "{what} now", { what: types }) : tr(h, "quiet");
      if (x.responding && x.activeOnes.length) now.push(d2 ? tr(h, "{what} at {name}", { what: types, name: c.nameLabel }) : `${c.nameLabel}: ${what}`);
      const later = x.latest && !x.activeOnes.length ? " · " + tr(h, "latest {what} {k}", { what: tr(h, TYPE_NAME[x.latest.type]), k: kl(new Date(x.latest.ms)) }) : "";
      const cat = what + later + (this.admin && !c.moved ? " · " + tr(h, c.fresh ? "new camera – move it into place" : "the location is a guess") : "");
      const live = this.k._hassLive || h, unsure = aimNote(live, c, time), where = cat + (unsure ? ` · ${unsure}` : "");
      let buttons = "";
      if (!this.admin && canSe(this.k, c)) buttons = `<span class="ovk-in"><button type="button" data-act="live" data-id="${c.id}">Live</button></span>`;
      if (this.admin) {
        buttons = `<span class="ovk-in"><button type="button" data-act="image" data-id="${c.id}" aria-pressed="${this.image === c.id}">Snapshot</button>` +
          `<button type="button" data-act="live" data-id="${c.id}">Live</button>` +
          (c.tilt != null && this.mayLineUp(c) ? `<button type="button" data-act="lay" data-id="${c.id}" aria-pressed="${this.laid?.id === c.id}">${esc(tr(h, "On the ground"))}</button>` : "") +
          (this.positions(c) ? `<button type="button" data-act="look" data-id="${c.id}" aria-pressed="${!!this.moves && this.moves.id === c.id && this.moves.what === "look"}">${esc(tr(h, "Look here"))}</button>` : "") +
          `<button type="button" data-act="mow" data-id="${c.id}" aria-expanded="${this.clips.id === c.id}">Clips</button>` +
          `<button type="button" data-act="placed" data-id="${c.id}" aria-expanded="${this.placed === c.id}">Position</button>` +
          `<button type="button" data-act="hide" data-id="${c.id}" aria-label="${esc(tr(h, "Hide {a} – not a surveillance camera", { a: c.nameLabel }))}">Hide</button></span>`;
        if (this.placed === c.id) buttons += (c.model ? `<p class="ovs">${esc(tr(h, "The field of view starts at the model of the camera. Move or turn the model to change it."))}</p>` : "") + `<span class="ovk-in">` +
          (c.model ? "" : `<button type="button" data-act="relocate" data-id="${c.id}" aria-pressed="${this.moves && this.moves.id === c.id && this.moves.what === "modeKey"}">Move in 3D</button>`) +
          (c.model || aimState(live, c) === "follows" ? "" : `<button type="button" data-act="rikta" data-id="${c.id}" aria-pressed="${this.moves && this.moves.id === c.id && this.moves.what === "goal"}">Aim in 3D</button>`) +
          (this.mayLineUp(c) ? `<button type="button" data-act="lineup" data-id="${c.id}" aria-pressed="${this.lining?.id === c.id}">${esc(tr(h, "Line up with the picture"))}</button>` : "") +
          `<label>Field of view <select data-act="fov" data-id="${c.id}">${[...new Set([60, 90, 110, 140, 180, c.fov])].sort((p, q) => p - q).map((v) => `<option value="${v}"${v === c.fov ? " selected" : ""}>${v}°</option>`).join("")}</select></label>` +
          `<label>Range <select data-act="range" data-id="${c.id}">${[...new Set([5, 7, 10, 14, 20, 30, c.range])].sort((p, q) => p - q).map((v) => `<option value="${v}"${v === c.range ? " selected" : ""}>${v} m</option>`).join("")}</select></label></span>` + aimHtml(live, c, esc, this.moves && this.moves.id === c.id && this.moves.what === "looks");
      }
      const image = this.admin && this.image === c.id ? this.imageHtml(c) : "";
      const mow = this.admin && this.clips.id === c.id ? this.clips.html(c) : "";
      rows.push(`<li><button type="button" class="ovpost" data-act="fly" data-id="${c.id}">${esc(c.nameLabel)}<span class="kat">${esc(where)}</span></button>${buttons}${image}${mow}</li>`);
    }
    const h = this.k._hass, n = rows.length, noneOfResponding = n > 0 && [...this.l.values()].every((x) => !x.responding);

    let sam = !n ? `<b>${esc(tr(h, "No cameras connected"))}</b>` : noneOfResponding ? `<b>${esc(tr(h, n === 1 ? "Camera is not responding" : "Cameras are not responding"))}</b>` : now.length ? `<b>${esc(now.join(" · "))}</b>` : `<b>${esc(tr(h, time ? "all quiet then" : "all calm"))}</b>`;
    if (d2) sam = (n && !noneOfResponding && !now.length ? `<b>${esc(tr(h, time ? "All quiet at the cameras then" : "All quiet at the cameras"))}</b>` : sam.replace(/<b>(.)/, (_, c) => "<b>" + c.toUpperCase())) + (now.length && time ? " " + esc(tr(h, "then")) : "");
    const word = d2 ? "" : esc(tr(h, "Cameras")) + " ";
    const html = !n ? ICON + `<span class="ovt">${word}${sam} <span class="ovs">· add cameras in Home Assistant and they will show up here</span></span>` : ICON + `<span class="ovt">${word}${sam}</span>` +
      `<details class="ovlista"${this.open ? " open" : ""}><summary>${esc(tr(h, "Cameras ({n})", { n }))}</summary>${this.k.dataset.design === "2" ? `<p><button type="button" data-act="sakerhet">Security overview</button></p>` : ""}<ul>${rows.join("")}</ul>` + (this.admin ? hiddenOnesCameras(this.k._hassLive || this.h).map((c) => `<p class="ovs">${esc(tr(h, "{a} is hidden", { a: c.nameLabel }))} <button type="button" data-act="show" data-id="${c.id}" aria-label="${esc(tr(h, "Show {a} again", { a: c.nameLabel }))}">Show again</button></p>`).join("") : "") +
      `<p class="ovs">${esc([tr(h, canSe(this.k, this.custom[0] && camera(this.k, this.custom[0].id)) ? "Tap a camera to fly there, or on the camera symbol in 3D for the live image." : "Tap a camera to fly there."), tr(h, "The cone on the ground shows roughly what the camera sees. When the list is closed it is only visible if the camera sees a person, a vehicle or an animal."), this.admin ? tr(h, "All cameras can be rotated (PTZ) – aim the cone to match how the camera is mounted.") : ""].filter(Boolean).join(" "))}</p></details>`;
    if (html === this.html) return;
    const current = this.k.shadowRoot.activeElement, focus = current && this.indoor.contains(current) ? (current.dataset.act || current.tagName) + "|" + (current.dataset.id || "") : null;
    this.indoor.innerHTML = html; this.html = html;
    this.clips.place(this.indoor);
    if (focus) { const el = [...this.indoor.querySelectorAll("button,summary,select")].find((x) => (x.dataset.act || x.tagName) + "|" + (x.dataset.id || "") === focus) || this.indoor.querySelector("summary"); if (el) el.focus(); }
  },

  imageHtml(c) {
    if (!this.k.isAdmin() || !canSe(this.k, c)) return "";
    const live = this.k._hassLive, s = live && live.states && live.states[c.image], src = s && s.attributes.entity_picture;
    if (!src) return `<p class="ovs">${esc(tr(this.k._hass, "No image from {a} right now.", { a: c.nameLabel }))}</p>`;
    const t = this.imageT || (this.imageT = Date.now());
    return `<img class="ovkamera" alt="${esc(tr(this.k._hass, "Still image from {a}, {k}", { a: c.nameLabel, k: kl(new Date(t)) }))}" src="${esc(src + (src.includes("?") ? "&" : "?") + "t=" + t)}" loading="lazy" referrerpolicy="same-origin">` +
      (this.k._timeT != null ? `<p class="ovs">The image is from now, not from the time chosen in Time travel.</p>` : "");
  },

  openUpMow(c) {
    if (this.clips.id === c.id) return this.closeMow(tr(this.k._hass, "Clips are closed."));
    this.open = true; return this.clips.find(c, this.k._now());
  },
  closeMow(t) { if (this.clips) this.clips.clear(); if (t) { this.html = null; this.draw(); this.notify(t); } },
  notify,
  async click(e) {
    if (!cameraMode(this.k)) return;
    const b = button(e, this.rad); if (!b) return;
    const a = b.dataset.act, id = b.dataset.id, c = id && camera(this.k, id);
    if (a === "sakerhet") return import("./security.js").then((m) => m.security(this.k).openUp()).catch(console.error);
    if (a === "fly" && c) this.k._flyTo(c.modeKey[0], c.modeKey[1], 14);
    else if (a === "live" && c) this.live.openUp(id);
    else if (!this.k.isAdmin() || !canSe(this.k, c)) return;
    else if (a === "image") { this.image = this.image === id ? null : id; this.imageT = null; this.open = true; this.html = null; this.draw(); this.notify(this.image ? tr(this.k._hass, "Still image from {a}.", { a: c.nameLabel }) : tr(this.k._hass, "The image is closed.")); }
    else if (a === "hide" || a === "show") {
      try { await hideCamera(this.k, id, a === "hide"); this.html = null; this.update(this.k._hass); this.notify(a === "hide" ? "The camera is hidden on all screens." : "The camera is shown again."); } catch (err) { this.notify(saverError(err)); }
    }
    else if (a === "mow") this.openUpMow(c);
    else if (a === "klippspela") this.clips.play(c, Number(b.dataset.nr));
    else if (a === "looks") this.beginMove(id, "looks");
    else if (a === "look") this.beginLook(id, c);
    else if (a === "forget") this.save(id, (x) => { delete x.heading; delete x.presets; }, tr(this.k._hass, "{name}: the saved directions are gone.", { name: c.nameLabel }));
    else if (a === "placed") { this.placed = this.placed === id ? null : id; if (!this.placed) this.cancelMove(null); this.html = null; this.draw(); }
    else if (a === "lineup") await this.lineUp(id);
    else if (a === "lay") await this.lay(id);
    else if (a === "relocate" || a === "rikta") this.beginMove(id, a === "relocate" ? "modeKey" : "goal");
  },
  async othersChoice(sel) {
    if (!this.admin) return;
    const id = sel.dataset.id, f = sel.dataset.act, v = Number(sel.value);
    await this.save(id, (x) => { x[f] = v; }, tr(this.k._hass, f === "fov" ? "{a}: field of view {n}°." : "{a}: range {n} m.", { a: camera(this.k, id).nameLabel, n: v }));
  },
  async save(id, others, text) {
    try { await saveCamera(this.k, id, others); this.build3d(); this.sig3d = null; this.update(this.k._hass); this.notify(text + tr(this.k._hass, " Saved for all screens.")); return true; }
    catch (err) { this.notify(saverError(err)); this.why = saverError(err); return false; }
  },
  // The still image laid on the ground while the direction, the tilt, the field of view and the height are changed (camera-picture.js).
  mayLineUp(c) { return this.admin && this.k._timeT == null && !this.k._fn?.only?.() && canSe(this.k, c); },
  async lineUp(id) {
    const k = this.k, was = this.lining?.id, live = () => k._hassLive || k._hass; this.lining?.end(); if (was === id || !this.mayLineUp(camera(k, id))) return;
    this.cancelMove(null); this.laid?.end();
    const m = await import("./camera-picture.js"); if (this.stopped || this.lining || !this.mayLineUp(camera(k, id))) return;
    const c = this.now(id), name = c.nameLabel; let before = null;
    const mine = this.lining = { id, end() {}, check() {} };
    Object.assign(mine, m.begin(k, { c, follows: aimState(live(), c) === "follows", ground: this.ground || groundHeight(k), may: () => !this.stopped && this.mayLineUp(camera(k, id)),
      picture: () => { before = reading(live(), c); const src = live().states[c.image]?.attributes.entity_picture; return src ? src + (src.includes("?") ? "&" : "?") + "t=" + Date.now() : null; },
      save: async (v, say) => {
        const now = reading(live(), c); if (before && now?.pan !== before.pan) { say("{name} turned meanwhile. Wait until it is still and take a new picture.", { name }); return false; }
        const ok = await this.save(id, (x) => {
          Object.assign(x, v); const t = this.tiltNow(c); if (t == null) delete x.tiltAt; else x.tiltAt = t; if (!v.goal) return; if (!x.modeKey) x.modeKey = c.modeKey;
          const r = now ? addPoint(c.heading, now, directionTo(c.modeKey, v.goal)) : {}; if (r.points) x.heading = r.points;   // the same as "It looks here now"
        }, tr(live(), "{a} is lined up with its picture.", { a: name }));
        if (!ok) say(this.why); return ok;
      },
      done: (focus) => { if (this.lining === mine) this.lining = null; if (this.stopped) return; this.html = null; this.draw(); this.blink(true); if (focus) this.indoor.querySelector('[data-act="lineup"]')?.focus({ preventScroll: true }); } }));
    this.html = null; this.draw(); this.blink(true);
  },
  // What the camera says about its tilt. The number has no unit, so it only tells whether the camera is tilted as when it was lined up.
  tiltNow(c) { return c.position?.tilt ? reading(this.k._hassLive || this.k._hass, { position: { pan: c.position.tilt } })?.pan ?? null : null; },
  // The picture of a camera that is lined up, on the ground it covers, until the button is pressed again.
  async lay(id) {
    const k = this.k, was = this.laid?.id, at = () => camera(k, id); this.laid?.end(); if (was === id || !this.mayLineUp(at()) || at().tilt == null) return;
    const m = await import("./camera-picture.js"); if (this.stopped || this.laid || this.lining || !this.mayLineUp(at())) return;
    const mine = this.laid = { id, end() {}, check() {} }, name = at().nameLabel, again = () => { this.html = null; this.draw(); this.blink(true); };
    Object.assign(mine, m.keep(k, { c: () => this.now(id), ground: this.ground || groundHeight(k), may: () => !this.stopped && this.mayLineUp(at()) && at().tilt != null,
      fits: () => { const c = at(); return c.tiltAt == null || Math.abs((this.tiltNow(c) ?? Infinity) - c.tiltAt) <= 1; },
      picture: () => { const src = (k._hassLive || k._hass).states[at().image]?.attributes.entity_picture; return src ? src + (src.includes("?") ? "&" : "?") + "t=" + Date.now() : null; },
      done: (why) => { mine.over = true; if (this.laid === mine) this.laid = null; if (this.stopped) return; again();
        if (why) this.notify(tr(k._hass, why === "tilted" ? "{a} is not tilted as when it was lined up, so its picture would lie in the wrong place." : "No image from {a} right now.", { a: name })); } }));
    if (mine.over) return; again(); this.notify(tr(k._hass, "The picture from {a} lies on the ground.", { a: name })); const c = this.now(id), part = c.range * 0.4 / (Math.hypot(c.goal[0] - c.modeKey[0], c.goal[1] - c.modeKey[1]) || 1);
    k._flyTo(c.modeKey[0] + (c.goal[0] - c.modeKey[0]) * part, c.modeKey[1] + (c.goal[1] - c.modeKey[1]) * part, Math.max(14, c.range * 1.6));   // to the picture, not to the camera
  },
  beginLook(id, c) {
    const h = this.k._hassLive || this.k._hass, options = this.positions(c); if (!options) return;
    if (aimState(h, c) === "follows" && !presetDirections(h, c, options).length) return this.showLive(id, this.lookText(h, c, { why: "unknown" }));
    this.beginMove(id, "look");
  },
  lookText(h, c, r) {
    return tr(h, r.name ? "{a} is moving to {n}, the saved position that sees that spot best." : { unknown: "No direction is known yet for the saved positions of {a}. Choose each one once here and wait until the camera is still.",
      far: "That spot is further away than {a} sees. Turn it yourself here if you want.", hidden: "Something is in the way between {a} and that spot. Turn it yourself here if you want." }[r.why] || "No saved position of {a} sees that spot. Turn it yourself here.", { a: c.nameLabel, n: r.name });
  },
  async showLive(id, text) { await this.live.openUp(id); this.say(text); },
  // at the foot of the open panel: on a phone the end of the row lies further down than one sees
  say(t) { const s = this.k._sheet; if (s && s.v) s.status(t); else this.notify(t); },
  // The only press in 3D that turns a camera: the one right after "Look here".
  async look(id, at) {
    const { obstacle, cameraSer } = await import("./rays.js"), k = this.k; if (this.stopped) return;
    const h = k._hassLive || k._hass, c = camera(k, id), options = this.positions(c); if (!options) return this.say(tr(h, "{name} cannot be turned right now.", { name: c.nameLabel }));
    const occ = obstacle(k), r = choosePreset(h, c, options, [at.x, at.z], (x) => cameraSer(occ, x, at));
    if (r.name && !(await this.live.go(id, r.name))) return;
    return this.showLive(id, this.lookText(h, c, r));
  },
  beginMove(id, what) {
    if (this.moves && this.moves.id === id && this.moves.what === what) return this.cancelMove("Cancelled.");
    this.cancelMove(null); this.lining?.end();
    this.moves = { id, what }; this.html = null; this.draw();
    const n = camera(this.k, id).nameLabel, h = this.k._hassLive || this.k._hass, before = what === "looks" || what === "look" ? reading(h, camera(this.k, id)) : null;
    if ((what === "looks" || what === "look") && !before) return this.cancelMove(tr(h, "{name} does not report how it is turned right now. Try again later.", { name: n }));
    this.escL = (e) => { if (e.key === "Escape" && this.moves) this.cancelMove("Cancelled."); };
    document.addEventListener("keydown", this.escL);
    const list = () => (this.k._sheet && this.k._sheet.v ? this.k._sheet.v.id : null), from = list();
    if (what === "look") this.lookT = setTimeout(() => this.cancelMove("Cancelled."), LOOK_MS);
    if (what === "look") this.say(tr(h, "Tap the spot in the house or the garden that {name} should look at. Press Esc to cancel.", { name: n })); else this.notify(what === "looks" ? tr(h, "Tap the ground in the middle of what {name} sees right now. Press Esc to cancel.", { name: n }) : tr(h, what === "modeKey" ? "Tap the ground where {a} is mounted. Press Esc to cancel." : "Tap the ground where {a} is pointing. Press Esc to cancel.", { a: n }));
    this.k._pressHook = (e) => {
      if (what === "look" && list() && list() !== from) { this.cancelMove(null); return false; }   // something else was opened meanwhile: this tap means that, and turns no camera
      const hit = what === "look" && this.k._pickUp(e), p = hit ? hit.point.clone() : this.k._groundPoint(e); if (!p) { this.notify("Tap the ground. Esc cancels."); return true; }
      const f = this.moves; this.cancelMove(null);
      if (f.what === "look") { this.look(f.id, p).catch((err) => { console.error("sg-hus-3d: look here", err); this.notify(saverError(err)); }); return true; }
      const modeKey = [Math.round(p.x * 100) / 100, Math.round(p.z * 100) / 100];
      if (f.what === "looks") { this.saveDirection(f.id, modeKey, before); return true; }
      this.save(f.id, (x) => {
        const c = camera(this.k, f.id);
        if (f.what === "modeKey") { const dx = c.goal[0] - c.modeKey[0], dz = c.goal[1] - c.modeKey[1]; x.modeKey = modeKey; x.goal = [modeKey[0] + dx, modeKey[1] + dz]; }
        else { x.goal = modeKey; if (!x.modeKey) x.modeKey = c.modeKey; }
      }, tr(h, f.what === "modeKey" ? "{a} has been moved." : "{a} is aimed.", { a: n }));
      return true;
    };
  },
  // "It looks here now": the pan the camera reports and the direction on the ground belong together.
  saveDirection(id, at, before) {
    const k = this.k, c = camera(k, id), h = k._hassLive || k._hass, now = reading(h, c), name = c.nameLabel;
    if (!now || now.pan !== before.pan) return this.notify(tr(h, "{name} turned meanwhile. Wait until it is still and try again.", { name }));
    const r = addPoint(c.heading, now, directionTo(c.modeKey, at));
    if (r.error) return this.notify(r.error === "near" ? tr(h, "That is almost the same direction as before. Turn the camera about a quarter turn and try again.") : tr(h, "That is almost half a turn from before. Turn the camera back a little and try again."));
    const text = r.points.length > 1 || now.degrees ? tr(h, "{name}: the cone follows the camera.", { name }) : tr(h, "{name}: one direction is saved. Turn the camera about a quarter turn and save one more.", { name });
    return this.save(id, (x) => { x.heading = r.points; x.goal = at; if (!x.modeKey) x.modeKey = c.modeKey; }, text);
  },
  cancelMove(t) {
    clearTimeout(this.lookT);
    if (this.escL) { document.removeEventListener("keydown", this.escL); this.escL = null; }
    const var_ = !!this.moves, look = var_ && this.moves.what === "look"; this.moves = null;
    if (this.k && this.k._pressHook) this.k._pressHook = null;
    if (t) (look ? this.say(t) : this.notify(t));
    if (var_) { this.html = null; this.draw(); this.blink(true); }
  },

  pickUp(e) {
    const k = this.k; if (!k._cam || !this.grp || this.moves || k._entMove || k._lampMove || k._plantMove || k._zbMove || (k._networkLayer && k._networkLayer.move) || (k._networkPanelModule && k._networkPanelModule.turnedOn())) return null;
    const r = k._canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, v = new THREE.Vector3(); let bestOf = null, spacing = Infinity;
    for (const sp of this.grp.children) {
      if (!sp.isSprite || !sp.visible || !sp.name.startsWith("kamera_")) continue;   // a symbol that is hidden cannot be pressed
      v.copy(sp.position); const l = v.distanceTo(k._cam.position); v.project(k._cam); if (v.z > 1 || v.z < -1) continue;
      const pxm = r.height / (2 * Math.tan(k._cam.fov * Math.PI / 360) * l) * (k._cam.zoom || 1), half = Math.max(24, sp.scale.x / 2 * pxm);
      const w = sp.scale.x * pxm, dx = Math.abs((v.x + 1) / 2 * r.width + (0.5 - sp.center.x) * w - x), dy = Math.abs((1 - v.y) / 2 * r.height - (0.5 - sp.center.y) * w - y);   // center: moved aside from another camera (sign-room.js)
      if (dx <= half && dy <= half && dx + dy < spacing) { spacing = dx + dy; bestOf = sp.name.slice(7); }
    }
    return bestOf;
  },
  show(id) { this.live.openUp(id); },
  stop() {
    clearInterval(this.blinkTm); clearTimeout(this.stm);
    if (this.live) { this.live.moving = null; this.live.close(); }
    if (this.k && this.k._cctvLayer === this) this.k._cctvLayer = null;
    this.stopped = true; if (!this.k) return;
    this.cancelMove(null); this.lining?.end(); this.laid?.end(); this.closeMow(null);
    this.takeAway3d(); this.k._ovTakeAway("cameras"); this.k._drawNow();
  },
};
