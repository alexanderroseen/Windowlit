

import { geom, button, esc, kl, notify, release, THREE, ovStatus, ovIndoor, character, sprite, cloth } from "../overview.js";
import { TYPE_NAME, TYPE_ORDER, camera, readCameras, saveCamera, customCameras, hiddenOnesCameras, hideCamera } from "./camera-data.js";
import { CctvLive, canSe } from "./camera-live.js";
import { t as tr } from "./lang.js";

const ICON = '<svg class="ovi" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h10a2 2 0 0 1 2 2v1.5l4-2.5v10l-4-2.5V16a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2"/></svg>';
const COLOR = 0x8fd8ff, COLOR_ACTIVE = 0xffd060, COLOR_DEAD = 0x7a8090;
const saverError = (e) => (/unauthor/i.test(String(e && (e.code || e.message))) ? "Only an admin can change this." : "Could not save in HA. Try again.");

function symbol() {
  const c = cloth();
  const x = c.getContext("2d");
  x.beginPath(); x.arc(64, 64, 52, 0, Math.PI * 2); x.fillStyle = "rgba(20,26,46,0.92)"; x.fill();
  x.lineWidth = 8; x.strokeStyle = "#8fd8ff"; x.stroke();
  x.fillStyle = "#ffffff"; x.fillRect(30, 46, 44, 36); x.beginPath(); x.moveTo(74, 58); x.lineTo(98, 44); x.lineTo(98, 84); x.lineTo(74, 70); x.fill();
  const tex = character(c);
  const sp = sprite(tex);
  sp.renderOrder = 25; sp.scale.set(0.8, 0.8, 1);
  return sp;
}

function groundHeight(k) {
  const surfaces = Object.entries(k._meshPerName || {}).flatMap(([n, m]) => /^(?:mark_|ground_plot)/.test(n) ? m : []), rc = new THREE.Raycaster(), down = new THREE.Vector3(0, -1, 0);
  return (x, z) => { rc.set(new THREE.Vector3(x, 60, z), down); const t = rc.intersectObjects(surfaces, false)[0]; return (t ? t.point.y : k._data.mark?.level || 0) + 0.06; };
}

function cone(c, height) {
  const [x0, z0] = c.modeKey, a = Math.atan2(c.goal[1] - z0, c.goal[0] - x0), h = (c.fov * Math.PI / 180) / 2, n = 32, R = 10, p = (r, i) => r * (n + 1) + i, pos = [], idx = [], lop = [];
  for (let r = 0; r <= R; r++) for (let i = 0; i <= n; i++) { const v = a - h + 2 * h * i / n, x = x0 + Math.cos(v) * c.range * r / R, z = z0 + Math.sin(v) * c.range * r / R; pos.push(x, height(x, z), z); if (r && i < n) idx.push(p(r - 1, i), p(r, i), p(r, i + 1), p(r - 1, i), p(r, i + 1), p(r - 1, i + 1)); }
  for (let r = 0; r <= R; r++) lop.push(p(r, 0)); for (let i = 1; i <= n; i++) lop.push(p(R, i)); for (let r = R - 1; r > 0; r--) lop.push(p(r, n));
  const g = geom(pos, idx);
  const surface = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: COLOR, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false, toneMapped: false, polygonOffset: !0, polygonOffsetFactor: -2 }));
  const kg = geom(lop.flatMap((j) => pos.slice(j * 3, j * 3 + 3)));
  const edge = new THREE.LineLoop(kg, new THREE.LineBasicMaterial({ color: COLOR, transparent: true, opacity: 0.7, toneMapped: false }));
  const grp = new THREE.Group(); grp.add(surface, edge); grp.renderOrder = 20; surface.renderOrder = 20; edge.renderOrder = 21;
  return { grp, surface, edge };
}

const BLINK_MS = 10000;
export default {
  async start(ctx) {
    this.k = ctx.card; this.admin = !!ctx.admin; this.rad = this.k._ovRow("cameras");
    this.live = new CctvLive(this.k); this.k._cctvLayer = this;
    this.indoor = ovIndoor();
    this.statusEl = ovStatus();
    this.rad.append(this.indoor, this.statusEl);
    this.open = false; this.image = null; this.moves = null; this.ko = new Map();
    this.rad.addEventListener("click", (e) => this.click(e));
    this.rad.addEventListener("change", (e) => { const sel = e.target.closest("select"); if (sel && sel.dataset.act) this.othersChoice(sel); });
    this.rad.addEventListener("toggle", (e) => { if (e.target.tagName === "DETAILS") { this.open = e.target.open; this.blink(true); } }, true);
    try { await readCameras(this.k); } catch (e) { this.k._cctvMode = this.k._cctvMode || { cameras: {} }; this.error = "Could not read the camera locations in HA – default locations are shown."; this.notify(""); }
    if (this.stopped) return;
    this.custom = customCameras(this.k._hassLive || this.k._hass, this.k._config?.camera); this.customSig = this.custom.map((c) => c.id).join();
    this.build3d(); this.sig3d = null;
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
    const custom = customCameras(this.k._hassLive || this.h, this.k._config?.camera), es = custom.map((c) => c.id).join();
    if (es !== this.customSig) { this.custom = custom; this.customSig = es; this.build3d(); this.sig3d = null; }
    this.l = this.modeKey(this.h);
    const sig = [...this.l].map(([id, x]) => id + x.activeOnes.join() + x.recent + x.responding).join("|");
    if (sig !== this.sig3d) {
      this.sig3d = sig;
      for (const [id, x] of this.l) { const o = this.ko.get(id); if (o) { const was = o.active; o.active = x.activeOnes.length > 0; if (o.active && !was) o.since = Date.now(); o.someone = x.recent; o.dead = !x.responding; if (!o.active) this.colorize(o, false); } }
      this.blink(true);
    }
    this.draw();
    if (this.live) this.live.update();
    if (this.k._security) this.k._security.update();
  },
  colorize(o, turnedOn) {
    const f = o.dead ? COLOR_DEAD : o.active ? COLOR_ACTIVE : COLOR;
    o.surface.material.color.setHex(f); o.edge.material.color.setHex(f);
    o.surface.material.opacity = o.active ? (turnedOn ? 0.2 : 0.07) : o.dead ? 0.08 : 0.16;
    o.grp.visible = this.open || !!this.moves || !!o.someone;
  },
  blink(direct) {
    if (!this.k || !this.k._scen) return;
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
    this.takeAway3d();
    this.grp = new THREE.Group(); this.grp.name = "cameras"; const mh = groundHeight(k);
    for (const c0 of this.custom || []) {
      const c = camera(k, c0.id), o = cone(c, mh), sp = symbol();
      sp.position.set(c.modeKey[0], c.height + 0.35, c.modeKey[1]); sp.name = "kamera_" + c.id;
      const post = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(c.modeKey[0], mh(c.modeKey[0], c.modeKey[1]), c.modeKey[1]), new THREE.Vector3(c.modeKey[0], c.height, c.modeKey[1])]), new THREE.LineBasicMaterial({ color: COLOR, transparent: true, opacity: 0.6, toneMapped: false }));
      this.grp.add(o.grp, sp, post);
      const gl = this.ko.get(c.id); o.active = gl ? gl.active : false; o.someone = gl ? gl.someone : false; o.dead = gl ? gl.dead : false;
      this.ko.set(c.id, o); this.colorize(o, false);
    }
    k._scen.add(this.grp); k._drawNow();
  },
  takeAway3d() { if (this.grp) { release(this.grp); this.grp = null; this.ko = new Map(); } },
  draw() {
    if (!this.l) return;
    const time = this.k._timeT != null, d2 = this.k.dataset.design === "2", now = [], rows = [];
    for (const c0 of this.custom || []) {
      const c = camera(this.k, c0.id), x = this.l.get(c.id);
      const h = this.k._hass, types = x.activeOnes.filter((t) => t !== "motion" || x.activeOnes.length === 1).map((t) => tr(h, TYPE_NAME[t])).join(", ");
      const what = !x.responding ? "not responding" : x.activeOnes.length ? `${types} ${tr(h, time ? "then" : "now")}` : "quiet";
      if (x.responding && x.activeOnes.length) now.push(d2 ? tr(h, "{what} at {name}", { what: types, name: c.nameLabel }) : `${c.nameLabel}: ${what}`);
      const later = x.latest && !x.activeOnes.length ? ` · latest ${TYPE_NAME[x.latest.type]} ${kl(new Date(x.latest.ms))}` : "";
      const cat = what + later + (this.admin && !c.moved ? (c.fresh ? " · new camera – move it into place" : " · the location is a guess") : "");
      let buttons = "";
      if (!this.admin && canSe(this.k, c)) buttons = `<span class="ovk-in"><button type="button" data-act="live" data-id="${c.id}">Live</button></span>`;
      if (this.admin) {
        buttons = `<span class="ovk-in"><button type="button" data-act="image" data-id="${c.id}" aria-pressed="${this.image === c.id}">Snapshot</button>` +
          `<button type="button" data-act="live" data-id="${c.id}">Live</button>` +
          `<button type="button" data-act="mow" data-id="${c.id}" aria-expanded="${!!(this.mow && this.mow.id === c.id)}">Clips</button>` +
          `<button type="button" data-act="placed" data-id="${c.id}" aria-expanded="${this.placed === c.id}">Position</button>` +
          `<button type="button" data-act="hide" data-id="${c.id}" aria-label="Hide ${esc(c.nameLabel)} – not a surveillance camera">Hide</button></span>`;
        if (this.placed === c.id) buttons += `<span class="ovk-in">` +
          `<button type="button" data-act="relocate" data-id="${c.id}" aria-pressed="${this.moves && this.moves.id === c.id && this.moves.what === "modeKey"}">Move in 3D</button>` +
          `<button type="button" data-act="rikta" data-id="${c.id}" aria-pressed="${this.moves && this.moves.id === c.id && this.moves.what === "goal"}">Aim in 3D</button>` +
          `<label>Field of view <select data-act="fov" data-id="${c.id}">${[60, 90, 110, 140, 180].map((v) => `<option value="${v}"${v === c.fov ? " selected" : ""}>${v}°</option>`).join("")}</select></label>` +
          `<label>Range <select data-act="range" data-id="${c.id}">${[5, 7, 10, 14, 20, 30].map((v) => `<option value="${v}"${v === c.range ? " selected" : ""}>${v} m</option>`).join("")}</select></label></span>`;
      }
      const image = this.admin && this.image === c.id ? this.imageHtml(c) : "";
      const mow = this.admin && this.mow && this.mow.id === c.id ? this.mowHtml(c) : "";
      rows.push(`<li><button type="button" class="ovpost" data-act="fly" data-id="${c.id}">${esc(c.nameLabel)}<span class="kat">${esc(cat)}</span></button>${buttons}${image}${mow}</li>`);
    }
    const n = rows.length, noneOfResponding = n > 0 && [...this.l.values()].every((x) => !x.responding);

    let sam = !n ? "<b>No cameras connected</b>" : noneOfResponding ? `<b>${n === 1 ? "Camera is not responding" : "Cameras are not responding"}</b>` : now.length ? `<b>${esc(now.join(" · "))}</b>` : `<b>${time ? "all quiet then" : "all calm"}</b>`;
    if (d2) sam = (n && !noneOfResponding && !now.length ? `<b>All quiet at the cameras${time ? " then" : ""}</b>` : sam.replace(/<b>(.)/, (_, c) => "<b>" + c.toUpperCase())) + (now.length && time ? " then" : "");
    const word = d2 ? "" : "Cameras ";
    const html = !n ? ICON + `<span class="ovt">${word}${sam} <span class="ovs">· add cameras in Home Assistant and they will show up here</span></span>` : ICON + `<span class="ovt">${word}${sam}</span>` +
      `<details class="ovlista"${this.open ? " open" : ""}><summary>Cameras (${n})</summary>${this.k.dataset.design === "2" ? `<p><button type="button" data-act="sakerhet">Security overview</button></p>` : ""}<ul>${rows.join("")}</ul>` + (this.admin ? hiddenOnesCameras(this.k._hassLive || this.h).map((c) => `<p class="ovs">${esc(c.nameLabel)} is hidden <button type="button" data-act="show" data-id="${c.id}" aria-label="Show ${esc(c.nameLabel)} again">Show again</button></p>`).join("") : "") +
      `<p class="ovs">Tap a camera to fly there${canSe(this.k, this.custom[0] && camera(this.k, this.custom[0].id)) ? ", or on the camera symbol in 3D for the live image" : ""}. The cone on the ground shows roughly what the camera sees. When the list is closed it is only visible if the camera sees a person, a vehicle or an animal.${this.admin ? " All cameras can be rotated (PTZ) – aim the cone to match how the camera is mounted." : ""}</p></details>`;
    if (html === this.html) return;
    const current = this.k.shadowRoot.activeElement, focus = current && this.indoor.contains(current) ? (current.dataset.act || current.tagName) + "|" + (current.dataset.id || "") : null;
    this.indoor.innerHTML = html; this.html = html;
    const place = this.indoor.querySelector(".ovklippspel"); if (place && this.playEl) place.append(this.playEl);
    if (focus) { const el = [...this.indoor.querySelectorAll("button,summary,select")].find((x) => (x.dataset.act || x.tagName) + "|" + (x.dataset.id || "") === focus) || this.indoor.querySelector("summary"); if (el) el.focus(); }
  },

  imageHtml(c) {
    const live = this.k._hassLive, s = live && live.states && live.states[c.image], src = s && s.attributes.entity_picture;
    if (!src) return `<p class="ovs">No image from ${esc(c.nameLabel)} right now.</p>`;
    const t = this.imageT || (this.imageT = Date.now());
    return `<img class="ovkamera" alt="Still image from ${esc(c.nameLabel)}, ${kl(new Date(t))}" src="${esc(src + (src.includes("?") ? "&" : "?") + "t=" + t)}" loading="lazy" referrerpolicy="same-origin">` +
      (this.k._timeT != null ? `<p class="ovs">The image is from now, not from the time chosen in Time travel.</p>` : "");
  },

  mowHtml(c) {
    const K = this.mow, when = kl(new Date(K.t)), time = this.k._timeT != null;
    let in_ = "";
    if (K.loading) in_ = `<p class="ovs" aria-busy="true">Looking for clips from ${esc(c.nameLabel)} around ${when} …</p>`;
    else if (K.error) in_ = `<p class="ovs">${esc(K.error)}</p>`;
    else if (K.missing) in_ = `<p class="ovs">${esc(c.nameLabel)} has no recordings in HA (the memory card does not appear in the media library).</p>`;
    else if (!K.mow.length) in_ = `<p class="ovs">No clips from ${esc(c.nameLabel)} that day.</p>`;
    else {
      const rub = K.covered ? `Clips around ${when}${time ? " (selected time)" : ""}. What was going on then plays:` : `No clip right ${when}${time ? " (chosen time)" : ""}. Next clip:`;
      in_ = `<p class="ovs">${esc(rub)}</p><span class="ovk-in">` + K.mow.map((x, i) => {
        const s = Math.max(1, Math.round((x.end - x.start) / 1000)), txt = `${kl(new Date(x.start))} · ${s < 90 ? s + " s" : Math.round(s / 60) + " min"} · ${x.types.join(", ")}`;
        return `<button type="button" data-act="klippspela" data-id="${c.id}" data-nr="${i}" aria-pressed="${K.playing === i}">${esc(txt)}</button>`;
      }).join("") + `</span>` + (K.playing != null ? `<div class="ovklippspel"></div>` : "") +
        `<p class="ovs">From the camera's memory card (about 35 days back), low resolution. Not saved anywhere else.</p>`;
    }
    return `<div class="ovklipp" role="group" aria-label="Clip from ${esc(c.nameLabel)}">${in_}</div>`;
  },
  async openUpMow(c) {
    if (this.mow && this.mow.id === c.id) return this.closeMow("Clips are closed.");
    this.closeMow(null);
    const t = this.k._now(), nr = (this.mowNr = (this.mowNr || 0) + 1);
    this.mow = { id: c.id, t, loading: true }; this.open = true; this.html = null; this.draw();
    try {
      const h = this.k._hassLive || this.k._hass, M = await import("./clip.js"), r = await M.mowAt(h, c, t);
      if (nr !== this.mowNr || this.stopped) return;
      this.mow = Object.assign({ id: c.id, t, mow: [] }, r, { loading: false });
      this.notify(r.missing ? `${c.nameLabel} has no recordings in HA.` : r.mow.length ? `${r.mow.length} ${r.mow.length === 1 ? "clip" : "clips"} from ${c.nameLabel}.` : `No clips from ${c.nameLabel} that day.`);
      if (r.covered) this.play(c, r.mow.indexOf(r.covered));
    } catch (e) {
      if (nr !== this.mowNr) return;
      this.mow = { id: c.id, t, error: "Could not fetch the clips from HA. Try again." }; this.notify(this.mow.error);
    }
    this.html = null; this.draw();
  },
  async play(c, i) {
    const K = this.mow, x = K && K.mow && K.mow[i]; if (!x) return;
    if (K.playing === i) { this.playEl = null; K.playing = null; this.html = null; this.draw(); return this.notify("The clip is closed."); }
    K.playing = i; this.playEl = null; this.html = null; this.draw();
    const nr = (this.mowNr = (this.mowNr || 0) + 1);
    try {
      const h = this.k._hassLive || this.k._hass, M = await import("./clip.js"), url = await M.link(h, x.id);
      if (nr !== this.mowNr || this.stopped) return;
      const el = await M.player(h, url, `Clip from ${c.nameLabel} ${kl(new Date(x.start))}`, c.image);
      if (nr !== this.mowNr || this.stopped) return;
      this.playEl = el;
      this.notify(`Playing the clip from ${c.nameLabel} ${kl(new Date(x.start))}.`);
    } catch (e) { if (nr === this.mowNr) { K.playing = null; this.notify("Could not play the clip. Try again."); } }
    this.html = null; this.draw();
  },
  closeMow(t) { this.mowNr = (this.mowNr || 0) + 1; this.mow = null; this.playEl = null; if (t) { this.html = null; this.draw(); this.notify(t); } },
  notify,
  async click(e) {
    const b = button(e, this.rad); if (!b) return;
    const a = b.dataset.act, id = b.dataset.id, c = id && camera(this.k, id);
    if (a === "sakerhet") return import("./security.js").then((m) => m.security(this.k).openUp()).catch(console.error);
    if (a === "fly" && c) this.k._flyTo(c.modeKey[0], c.modeKey[1], 14);
    else if (a === "live" && c) this.live.openUp(id);
    else if (!this.admin) return;
    else if (a === "image") { this.image = this.image === id ? null : id; this.imageT = null; this.open = true; this.html = null; this.draw(); this.notify(this.image ? `Still image from ${c.nameLabel}.` : "The image is closed."); }
    else if (a === "hide" || a === "show") {
      try { await hideCamera(this.k, id, a === "hide"); this.html = null; this.update(this.k._hass); this.notify(a === "hide" ? "The camera is hidden on all screens." : "The camera is shown again."); } catch (err) { this.notify(saverError(err)); }
    }
    else if (a === "mow") this.openUpMow(c);
    else if (a === "klippspela") this.play(c, Number(b.dataset.nr));
    else if (a === "placed") { this.placed = this.placed === id ? null : id; if (!this.placed) this.cancelMove(null); this.html = null; this.draw(); }
    else if (a === "relocate" || a === "rikta") this.beginMove(id, a === "relocate" ? "modeKey" : "goal");
  },
  async othersChoice(sel) {
    if (!this.admin) return;
    const id = sel.dataset.id, f = sel.dataset.act, v = Number(sel.value);
    await this.save(id, (x) => { x[f] = v; }, `${camera(this.k, id).nameLabel}: ${f === "fov" ? "bildvinkel " + v + "°" : "range " + v + " m"}.`);
  },
  async save(id, others, text) {
    try { await saveCamera(this.k, id, others); this.build3d(); this.sig3d = null; this.update(this.k._hass); this.notify(text + " Saved for all screens."); }
    catch (err) { this.notify(saverError(err)); }
  },
  beginMove(id, what) {
    if (this.moves && this.moves.id === id && this.moves.what === what) return this.cancelMove("Cancelled.");
    this.cancelMove(null);
    this.moves = { id, what }; this.html = null; this.draw();
    const n = camera(this.k, id).nameLabel;
    this.escL = (e) => { if (e.key === "Escape" && this.moves) this.cancelMove("Cancelled."); };
    document.addEventListener("keydown", this.escL);
    this.notify(what === "modeKey" ? `Tap the ground where ${n} is mounted. Press Esc to cancel.` : `Tap the ground where ${n} is pointing. Press Esc to cancel.`);
    this.k._pressHook = (e) => {
      const p = this.k._groundPoint(e); if (!p) { this.notify("Tap the ground. Esc cancels."); return true; }
      const f = this.moves; this.cancelMove(null);
      const modeKey = [Math.round(p.x * 100) / 100, Math.round(p.z * 100) / 100];
      this.save(f.id, (x) => {
        const c = camera(this.k, f.id);
        if (f.what === "modeKey") { const dx = c.goal[0] - c.modeKey[0], dz = c.goal[1] - c.modeKey[1]; x.modeKey = modeKey; x.goal = [modeKey[0] + dx, modeKey[1] + dz]; }
        else { x.goal = modeKey; if (!x.modeKey) x.modeKey = c.modeKey; }
      }, f.what === "modeKey" ? `${n} has been moved.` : `${n} is aimed.`);
      return true;
    };
  },
  cancelMove(t) {
    if (this.escL) { document.removeEventListener("keydown", this.escL); this.escL = null; }
    const var_ = !!this.moves; this.moves = null;
    if (this.k && this.k._pressHook) this.k._pressHook = null;
    if (t) this.notify(t);
    if (var_) { this.html = null; this.draw(); this.blink(true); }
  },

  pickUp(e) {
    const k = this.k; if (!k._cam || !this.grp || this.moves || k._entMove || k._lampMove || k._plantMove || k._zbMove || (k._networkLayer && k._networkLayer.move) || (k._networkPanelModule && k._networkPanelModule.turnedOn())) return null;
    const r = k._canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, v = new THREE.Vector3(); let bestOf = null, spacing = Infinity;
    for (const sp of this.grp.children) {
      if (!sp.isSprite || !sp.name.startsWith("kamera_")) continue;
      v.copy(sp.position); const l = v.distanceTo(k._cam.position); v.project(k._cam); if (v.z > 1 || v.z < -1) continue;
      const pxm = r.height / (2 * Math.tan(k._cam.fov * Math.PI / 360) * l) * (k._cam.zoom || 1), half = Math.max(24, sp.scale.x / 2 * pxm);
      const dx = Math.abs((v.x + 1) / 2 * r.width - x), dy = Math.abs((1 - v.y) / 2 * r.height - y);
      if (dx <= half && dy <= half && dx + dy < spacing) { spacing = dx + dy; bestOf = sp.name.slice(7); }
    }
    return bestOf;
  },
  show(id) { this.live.openUp(id); },
  stop() {
    clearInterval(this.blinkTm); clearTimeout(this.stm);
    if (this.live) this.live.close();
    if (this.k && this.k._cctvLayer === this) this.k._cctvLayer = null;
    this.stopped = true; if (!this.k) return;
    this.cancelMove(null); this.closeMow(null);
    this.takeAway3d(); this.k._ovTakeAway("cameras"); this.k._drawNow();
  },
};
