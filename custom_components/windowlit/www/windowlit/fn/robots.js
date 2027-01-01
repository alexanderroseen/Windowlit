import { vacuumMap } from "./device-maps.js";
import { asNew } from "./old-words.js";
import { info as areaInfo, fileUrl } from "./datadir.js";
import { icon } from "./icons.js";

import { esc, kl, release, textSign, tagSign, lightSign, THREE, ovStatus, ovIndoor } from "../overview.js";
import { modeAt, newItemGoal, band, readImageSaver, imageMatches, imageMesh } from "./robot-track.js";
import { Ak } from "./ride-along.js";
import { assign, shortDate, t as tr, zoneOf } from "./lang.js";
import { sameDay } from "./night-hours.js";
import { onDevice } from "./quick-changes.js";
import { ROBOTS as ROBOT_IDS, listsOf } from "./home-lists.js";
import { robotBase } from "./house-frame.js";
import { MOWING, keepFit, keepTurn, mowerPlace, stationPlace } from "./mower.js";
import { retrieveCleaning, Playback } from "./ride-replay.js";
import { slopes, upwards, wheelRise } from "./ground-height.js";

const ICON = '<svg class="ovi" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2"/><path d="M7 10a5 5 0 0 1 10 0" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="14" r="2"/></svg>';
const NOGO = 0xff8a5c, COLOR = 0xd4b0ff, BODY = 0xe9e6f2, ARROW = 0x5b3fa8;
const RUNNING = ["cleaning", "returning", "paused"];
const MOVABLE = ["cleaning", "returning"], READ_MS = 8000, READ_NEAR_MS = 4000, OLD_MS = 60e3, SILENT_MS = 25e3;
const IMAGE_MS = 50, IMAGE_FOLLOW_MS = 33;
const SENSOR_NAME = { current_room: ["current_room", "nuvarande_rum"], cleaned_area: ["cleaned_area", "stadad_area"], cleaning_time: ["cleaning_time", "stadtid"], battery: ["battery_level", "battery", "battery"], cleaning_history: ["cleaning_history"] };
const G = 0.04;
const norm = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
const median = (a) => { const b = [...a].sort((x, y) => x - y), m = b.length >> 1; return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2; };
const m2Text = (v) => String(Math.round(v * 10) / 10).replace(".", globalThis.sgD || ",") + " m²";
const number = (v) => { const n = parseFloat(v); return Number.isFinite(n) ? n : null; };
export const roomList = (r) => { if (!r) return []; if (typeof r === "string") { try { r = JSON.parse(r.replace(/'/g, '"').replace(/\bNone\b/g, "null").replace(/\bTrue\b/g, "true").replace(/\bFalse\b/g, "false")); } catch (e) { return []; } } return Object.values(r).filter((x) => x && Number.isFinite(x.x0)); };

export function interpretPos(v) {
  if (typeof v === "string") { const n = (v.match(/-?\d+(?:\.\d+)?/g) || []).map(Number); v = n.length >= 2 ? { x: n[0], y: n[1], a: n[2] } : null; }
  if (!v || v.x == null || v.y == null) return null;
  const x = Number(v.x), y = Number(v.y), a = v.a == null ? NaN : Number(v.a);
  return Number.isFinite(x) && Number.isFinite(y) ? { x, y, a: Number.isFinite(a) ? a : null } : null;
}
let mapP = null;
const robotMap = (h) => (mapP ||= areaInfo(h).then((i) => fetch(fileUrl(i, "robot-map.json") || new URL("./robot-map.json" + new URL(import.meta.url).search, import.meta.url))).then((r) => (r.ok ? r.json().then(asNew) : {})).catch(() => { mapP = null; return {}; }));
const iCell = (b, p, m) => p[0] >= b[0] - m && p[0] <= b[2] + m && p[1] >= b[1] - m && p[1] <= b[3] + m;
export const nameOfRoom = (r) => r.custom_name || r.name || "";
const day = (h, d) => { const now = Date.now(), z = zoneOf(h); return sameDay(d, now, z) ? tr(h, "today") : sameDay(d, now - 864e5, z) ? tr(h, "yesterday") : shortDate(h, +d); };

const ANY_ROOM = /^(rooms?|rum|rummet)$/;   // "Living room" is not every room that is called something with room
const wordsOf = (name, least) => norm(name).split(/[^a-z]+/).filter((t) => t.length >= least && !ANY_ROOM.test(t)).map((t) => t.slice(0, 5));
const sameName = (name, rooms) => rooms.filter((h) => norm(h.nameLabel).trim() === norm(name).trim());
export function houseRoomFor(nameLabel, houseRoom) {
  const tok = wordsOf(nameLabel, 3), same = sameName(nameLabel, houseRoom);
  const m = same.length ? same : tok.length ? houseRoom.filter((h) => tok.some((t) => norm(h.nameLabel).split(/[^a-z]+/).some((w) => w.startsWith(t)))) : [];
  return m.length ? [Math.min(...m.map((h) => h.box[0])), Math.min(...m.map((h) => h.box[1])), Math.max(...m.map((h) => h.box[2])), Math.max(...m.map((h) => h.box[3]))] : null;
}
export function fitIn(roomD, houseRoom) {
  const pair = [];
  for (const r of roomD) {
    const tok = wordsOf(nameOfRoom(r), 4), same = nameOfRoom(r) ? sameName(nameOfRoom(r), houseRoom) : [];
    const m = same.length ? same : tok.length ? houseRoom.filter((h) => tok.some((t) => norm(h.nameLabel).includes(t))) : [];
    if (!m.length) continue;
    pair.push({ d: [r.x0, r.y0, r.x1, r.y1].map((v) => v / 1000), h: [Math.min(...m.map((h) => h.box[0])), Math.min(...m.map((h) => h.box[1])), Math.max(...m.map((h) => h.box[2])), Math.max(...m.map((h) => h.box[3]))] });
  }
  if (pair.length < 2) return null;
  let bestOf = null;
  for (const swap of [false, true]) for (const sx of [1, -1]) for (const sz of [1, -1]) {
    const ex = [], ez = [];
    for (const p of pair) {
      const [X0, Y0, X1, Y1] = p.d, ux = swap ? [Y0, Y1] : [X0, X1], uz = swap ? [X0, X1] : [Y0, Y1];
      const mx = [sx * ux[0], sx * ux[1]].sort((a, b) => a - b), mz = [sz * uz[0], sz * uz[1]].sort((a, b) => a - b);
      ex.push(p.h[0] - mx[0], p.h[2] - mx[1]); ez.push(p.h[1] - mz[0], p.h[3] - mz[1]);
    }
    const cx = median(ex), cz = median(ez);
    const error = (ex.reduce((s, e) => s + Math.abs(e - cx), 0) + ez.reduce((s, e) => s + Math.abs(e - cz), 0)) / (ex.length + ez.length);
    if (!bestOf || error < bestOf.error) bestOf = { swap, sx, sz, cx, cz, error, n: pair.length };
  }
  return bestOf.error < 0.8 ? bestOf : null;
}

function dockFurniture(d) {
  const base = robotBase(d, "vacuum"), o = base && (d.object || []).find((x) => x.n === base); if (!o) return null;
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const { p = [] } of o.d || []) for (let i = 0; i + 2 < p.length; i += 3) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); z0 = Math.min(z0, p[i + 2]); z1 = Math.max(z1, p[i + 2]); }
  if (!(x1 > x0)) return null;
  const cz = (z0 + z1) / 200;
  return { x: x1 / 100 - 0.18 + 0.175, z: cz, cx: (x0 + x1) / 200, cz };
}
/* What somebody has placed from the catalogue: the dock of a robot, or the robot itself. This layer draws both where they really are, so each of them is only shown once. */
const DOCKS = /^(vacuumDock|dock)$/, ROBOTS = /^robotVacuum$/, MOWERS = /^robotMower$/, IN_POOL = /^poolRobot$/;
/** The thing of these types that is closest to at, or null. layer: what is placed, by id. max: how far away it can be, in metres. */
export function closestOwn(layer, types, at, { max = Infinity, taken = new Set() } = {}) {
  let id = null, best = max;
  for (const [n, f] of Object.entries(layer || {})) { if (!f || !types.test(f.type || "") || taken.has(n)) continue; const r = at ? Math.hypot(f.x - at[0], f.z - at[1]) : 0; if (r < best) { best = r; id = n; } }
  return id;
}
/** What is placed of these types and connected, as [id, entity]. A connection to something that is no longer in Home Assistant counts as none. */
export const connectedOnes = (layer, types, exists = () => true) => Object.entries(layer || {}).filter(([, f]) => f && types.test(f.type || "") && (f.ent || f.entity) && exists(f.ent || f.entity)).map(([n, f]) => [n, f.ent || f.entity]);
/** Which placed robots stand for one that the layer draws. A robot that is connected to one of them hides that one, wherever it stands. The others hide the closest that nobody is connected to: at most one each. robots: [{ id, drawn, dock, pos }]. */
export function standIns(layer, robots, exists) {
  const tied = connectedOnes(layer, ROBOTS, exists), away = new Set(), taken = new Set(tied.map(([n]) => n));
  for (const o of robots) {
    if (!o.drawn) continue;
    const mine = tied.filter(([, ent]) => ent === o.id); if (mine.length) { for (const [n] of mine) away.add(n); continue; }
    const id = closestOwn(layer, ROBOTS, o.dock || o.pos, { taken }); if (id) { taken.add(id); away.add(id); }
  }
  return away;
}
const toHouse = (k, p) => { const X = p.x / 1000, Y = p.y / 1000; return [k.cx + k.sx * (k.swap ? Y : X), k.cz + k.sz * (k.swap ? X : Y)]; };
const direction = (k, a) => { const r = (a * Math.PI) / 180, X = Math.cos(r), Y = Math.sin(r); return Math.atan2(k.sz * (k.swap ? X : Y), k.sx * (k.swap ? Y : X)); };

export function robotSort(h, id) {
  const e = h && h.entities && h.entities[id], d = e && h.devices && h.devices[e.device_id];
  const t = `${(d && d.manufacturer) || ""} ${(d && d.model) || ""}`.toLowerCase();
  return t.includes("roborock") ? "roborock" : t.includes("dreame") ? "dreame" : null;
}
const mat = (color, roughness = 0.6, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
const drawer = (b, h, d, m, x, y, z) => { const k = new THREE.Mesh(new THREE.BoxGeometry(b, h, d), m); k.position.set(x, y, z); k.castShadow = true; return k; };
function circularDrawer(b, h, d, r, m) {
  const s = new THREE.Shape(), x = b / 2 - r, z = d / 2 - r;
  s.moveTo(-x, -d / 2); s.lineTo(x, -d / 2); s.absarc(x, -z, r, -Math.PI / 2, 0); s.lineTo(b / 2, z); s.absarc(x, z, r, 0, Math.PI / 2);
  s.lineTo(-x, d / 2); s.absarc(-x, z, r, Math.PI / 2, Math.PI); s.lineTo(-b / 2, -z); s.absarc(-x, -z, r, Math.PI, Math.PI * 1.5);
  const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 6 }); g.rotateX(-Math.PI / 2);
  const k = new THREE.Mesh(g, m); k.castShadow = true; return k;
}
export function body(sort, { arrow: withArrow = true, approx = false } = {}) {
  const g = new THREE.Group(), H = sort === "roborock" ? 0.08 : 0.10;
  const k = new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.175, H, 32), sort === "dreame" ? mat(0xf2f2ef, 0.7) : sort === "roborock" ? mat(0x1b1c1f, 0.35, 0.2) : mat(BODY, 0.5));
  k.position.y = G + H / 2 + 0.005; k.castShadow = true; g.add(k);
  if (sort !== "roborock") {
    const ku = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.045, 0.03, 20), mat(sort === "dreame" ? 0xe4e4e0 : 0x30333c, 0.6));
    ku.position.set(-0.04, G + H + 0.02, 0); g.add(ku);
  }
  const s = new THREE.Shape(); s.moveTo(0.13, 0); s.lineTo(-0.05, 0.07); s.lineTo(-0.02, 0); s.lineTo(-0.05, -0.07); s.closePath();
  const arrow = new THREE.Mesh(new THREE.ShapeGeometry(s), new THREE.MeshBasicMaterial({ color: ARROW, side: THREE.DoubleSide, toneMapped: false }));
  arrow.rotation.x = -Math.PI / 2; arrow.position.y = G + H + (sort === "roborock" ? 0.01 : 0.04);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.25, 32), new THREE.MeshBasicMaterial({ color: COLOR, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false, toneMapped: false }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = G + 0.015; ring.renderOrder = 21;
  arrow.visible = withArrow; g.add(arrow, ring); g.userData.ring = ring;
  if (approx) g.traverse((m) => { if (m.material) { m.material.transparent = true; m.material.opacity = 0.45; m.castShadow = false; } });
  return g;
}

function dock(sort) {
  const g = new THREE.Group();
  if (sort === "dreame") {
    const white = mat(0xf3f3f0, 0.85), k = circularDrawer(0.34, 0.40, 0.18, 0.06, white); k.position.y = G; g.add(k);
    g.add(drawer(0.345, 0.004, 0.185, mat(0xb9bab6, 0.8), 0, G + 0.20, 0));
    g.add(drawer(0.12, 0.02, 0.03, white, 0, G + 0.41, 0), drawer(0.24, 0.025, 0.004, mat(0x111214, 0.5), 0, G + 0.04, 0.091));
  } else if (sort === "roborock") {
    const sv = mat(0x17181b, 0.4), k = circularDrawer(0.38, 0.47, 0.30, 0.04, sv); k.position.set(0, G, -0.09); g.add(k);
    g.add(drawer(0.36, 0.40, 0.004, mat(0x0b0b0d, 0.05, 0.6), 0, G + 0.25, 0.062), drawer(0.36, 0.004, 0.006, mat(0x55585e, 0.4), 0, G + 0.30, 0.065));
    for (const x of [-0.09, 0.09]) g.add(drawer(0.16, 0.012, 0.24, mat(0x26272b, 0.5), x, G + 0.476, -0.09));
    g.add(drawer(0.36, 0.02, 0.18, sv, 0, G + 0.01, 0.15));
    for (let i = 0; i < 6; i++) g.add(drawer(0.34, 0.006, 0.008, mat(0x2c2d31, 0.6), 0, G + 0.023, 0.08 + i * 0.026));
  } else {
    g.add(drawer(0.32, 0.12, 0.14, mat(0x2a2d38, 0.6), 0, G + 0.06, 0));
  }
  return g;
}
function wall(a, b) {
  const g = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(a[0], G + 0.04, a[1]), new THREE.Vector3(b[0], G + 0.04, b[1])]);
  const l = new THREE.Line(g, new THREE.LineDashedMaterial({ color: NOGO, dashSize: 0.12, gapSize: 0.08, toneMapped: false }));
  l.computeLineDistances(); l.renderOrder = 22; return l;
}
function roomCell(x0, z0, x1, z1, colour = COLOR) {
  const g = new THREE.Group(), w = x1 - x0, d = z1 - z0;
  const surface = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ color: colour, transparent: true, opacity: 0.12, depthWrite: false, toneMapped: false }));
  surface.rotation.x = -Math.PI / 2; surface.position.set(x0 + w / 2, G + 0.01, z0 + d / 2); surface.renderOrder = 19;
  const kg = new THREE.BufferGeometry().setFromPoints([[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(([x, z]) => new THREE.Vector3(x, G + 0.03, z)));
  const edge = new THREE.LineLoop(kg, new THREE.LineDashedMaterial({ color: colour, dashSize: 0.25, gapSize: 0.15, toneMapped: false }));
  edge.computeLineDistances(); edge.renderOrder = 21;
  g.add(surface, edge); return g;
}

export default {
  say(s, v) { return tr(this.k._hass, s, v); },
  // what the robot is doing, in the reader's own language: the words are joined with others below
  condition(st) { const c = this.k._robotCondition(st), w = (s) => s && this.say(s); return { ...c, desc: w(c.desc), detail: w(c.detail) }; },
  async start(ctx) {
    this.k = ctx.card; this.rad = this.k._ovRow("robots");
    this.indoor = ovIndoor();
    this.statusEl = ovStatus();
    this.rad.append(this.indoor, this.statusEl);
    this.open = false; this.robot = new Map(); this.saver = new Map(); this.savedChoice = new Map(); this.insp = new Map(); this.selected = this.follow = null;
    this.rad.addEventListener("click", (e) => { const b = e.target.closest("button[data-act='fly']"); if (!b) return; const id = b.dataset.id; if (id.startsWith("vacuum.") && !this.k._childMode()) this.show(id, true); this.fly(id); });
    this.rad.addEventListener("toggle", (e) => { if (e.target.tagName === "DETAILS") this.open = e.target.open; }, true);
    this.grp = new THREE.Group(); this.grp.name = "robots";
    if (this.k._scen) this.k._scen.add(this.grp);
    this.ak = new Ak(this); this.rkarta = {};
    robotMap(this.k._hassLive || this.k._hass).then((d) => { this.rkarta = d || {}; if (!this.stopped) this.update(); });
    this.update(this.k._hass);
    this.k._robotLayer = this;
    this.timer = setInterval(() => this.tick(), 1000);
  },
  tick() {
    if (this.stopped || !this.k || this.k._visible === false) return;
    if (this.selected && !this.panelOpen()) this.closed();
    this.readModes(); this.retrieveImages(); this.ak.text();
    const e = this.selected && this.k._panel.querySelector(".robotalder"); assign(e, this.age(this.selected));
  },

  houseCell(id, nameLabel) {
    const R = (this.k._data && this.k._data.room) || [], ids = ((this.rkarta[id] || {}).room || {})[nameLabel], m = ids ? R.filter((r) => ids.includes(r.id)) : [];
    return m.length ? [Math.min(...m.map((r) => r.box[0])), Math.min(...m.map((r) => r.box[1])), Math.max(...m.map((r) => r.box[2])), Math.max(...m.map((r) => r.box[3]))] : houseRoomFor(nameLabel, R);
  },

  sensorMode(id) {
    const K = this.rkarta[id] || {}, s = K.calib && K.historyLog && this.k._hass.states[K.historyLog.modeKey]; if (!s) return null;
    const x = parseFloat(s.state), y = parseFloat(s.attributes.y), t = Date.parse(s.last_updated);
    return Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(t) ? { x, y, t } : null;
  },
  readSensor(id, o) {
    if (this.time) return; const p = this.sensorMode(id), st = this.k._hass.states[id]; if (!p || !st || p.t === o.sensT) return;
    const first = o.sensT == null, now = Date.now(); o.sensT = p.t;
    if (first && MOVABLE.includes(st.state) && now - p.t > OLD_MS) return;
    o.lastSt = st.state; o.lastT = first ? Math.min(now, p.t) : now; o.countError = 0; this.newItemMode(id, o, p, o.lastT);
  },

  readModes() {
    const h = this.k && this.k._hass; if (this.stopped || !h || !h.callWS || this.k._visible === false || this.k._timeT != null) return;
    const now = Date.now();
    for (const [id, o] of this.robot) {
      const e = h.entities && h.entities[id], st = h.states[id];
      if (!e || e.platform !== "roborock" || !(this.rkarta[id] || {}).calib || !st || ["unavailable", "unknown"].includes(st.state)) continue;
      if (o.laser || now < (o.wait || 0)) continue;
      if (this.sensorMode(id)) { if (!MOVABLE.includes(st.state) || now - Math.max(o.lastT || 0, Date.parse(st.last_changed) || 0) < SILENT_MS) continue; }
      else if (o.lastSt === st.state && !(MOVABLE.includes(st.state) && now - o.lastT >= (id === this.selected || id === this.follow || (id === this.ak.id && !this.ak.insp) ? READ_NEAR_MS : READ_MS) - 200)) continue;
      const condition = st.state, start = now; o.laser = true;
      h.callWS({ type: "call_service", domain: "roborock", service: "get_vacuum_current_position", target: { entity_id: id }, return_response: true })
        .then((r) => {
          const p = interpretPos(r && r.response && r.response[id]); if (!p) throw new Error("no position");
          o.lastSt = condition; o.lastT = start; o.countError = 0; this.newItemMode(id, o, p);
        })
        .catch(() => { o.countError = (o.countError || 0) + 1; o.wait = Date.now() + Math.min(5e3 * 2 ** (o.countError - 1), 120e3); })
        .finally(() => { o.laser = false; if (!this.stopped) this.update(); });
    }
  },

  newItemMode(id, o, p, t = Date.now()) {
    const q = toHouse(this.rkarta[id].calib, p), R = (this.k._data && this.k._data.room) || [];
    const st = this.k._hass.states[id], s = this.sensor(id.split(".")[1], "current_room", this.k._hass), b = s && MOVABLE.includes(st.state) && this.houseCell(id, s.state);
    if (b) { const i = iCell(b, q, 0.7); o.miss = i ? 0 : (o.miss || 0) + 1; if (i) o.hit = true; }
    if (!R.some((r) => iCell(r.box, q, 0.5)) || o.miss >= (o.hit ? 5 : 1)) { o.modeKey = null; o.errorMap = true; return; }
    o.errorMap = false;
    if (o.modeKey && Math.hypot(q[0] - o.modeKey[0], q[1] - o.modeKey[1]) > 0.1) o.modeAngle = Math.atan2(q[1] - o.modeKey[1], q[0] - o.modeKey[0]);
    o.modeKey = q; o.modeT = t;
  },

  find(h) {
    const S = (h && h.states) || {}, E = (h && h.entities) || {}, out = [], wet = new Set(connectedOnes({ ...this.k?._data?.planItems, ...this.k?._fmStorage }, IN_POOL).map(([, ent]) => ent));   // the robot of the pool stays in the pool
    for (const id of [...listsOf(h).of(ROBOT_IDS)].sort()) {
      const dom = id.split(".")[0]; if (dom !== "vacuum" && dom !== "lawn_mower") continue;
      const preferred = this.k?._config?.[dom === "vacuum" ? "robot" : "mower"];
      if ((preferred && id !== preferred) || wet.has(id)) continue;
      if (E[id] && (E[id].hidden || E[id].entity_category)) continue;
      const o = id.split(".")[1], st = S[id];
      let mapData = S[`camera.${o}_map`];
      if (!mapData && E[id] && E[id].device_id) { const c = onDevice(h, E[id].device_id).map((e) => E[e]).find((e) => e.entity_id.startsWith("camera.") && S[e.entity_id] && S[e.entity_id].attributes.vacuum_position); mapData = c && S[c.entity_id]; }
      out.push({ id, dom, st, o, mapData: vacuumMap(st, mapData), nameLabel: st.attributes.friendly_name || o });
    }
    return out.sort((a, b) => (a.dom === "vacuum" ? 0 : 1) - (b.dom === "vacuum" ? 0 : 1));
  },

  sensor(o, end, h = this.h) {
    for (const n of SENSOR_NAME[end] || [end]) { const s = h && h.states[`sensor.${o}_${n}`]; if (s && !["unknown", "unavailable", ""].includes(s.state)) return s; }
    return null;
  },
  update(h) {
    if (this.stopped || !this.k) return;
    this.h = h || this.k._hass; if (!this.h) return;
    this.time = this.k._timeT != null;
    const live = this.time ? this.k._hass : this.h;
    this.itemList = this.find(this.h);
    const listLive = this.time ? this.find(live) : this.itemList, drew = [];
    for (const r of this.itemList) {
      if (r.dom === "lawn_mower") { this.placeMower(r, live); drew.push(r.id); continue; }
      const mapNow = listLive.find((x) => x.id === r.id), mapData = mapNow && mapNow.mapData;
      let o = this.robot.get(r.id);
      if (!o) { o = { calibKey: null, calib: null }; this.robot.set(r.id, o); }
      if (mapData) {
        const room = roomList(mapData.attributes.rooms), keyName = room.map((x) => [nameOfRoom(x), x.x0, x.y0, x.x1, x.y1].join()).join("|");
        if (keyName !== o.calibKey) { o.calibKey = keyName; o.room = room; o.calib = fitIn(room, (this.k._data && this.k._data.room) || []); }
        const A = mapData.attributes, ok = (x) => x && [x.x0, x.y0, x.x1, x.y1].every(Number.isFinite);
        o.obstacle = [].concat((A.virtual_walls || []).filter(ok).map((x) => ({ ...x, wall: true })), (A.no_go_areas || []).filter(ok), (A.no_mopping_areas || []).filter(ok));
        const vp = interpretPos(A.vacuum_position), cp = interpretPos(A.charger_position);
        o.pos = o.calib && vp ? toHouse(o.calib, vp) : null;
        o.angle = o.calib && vp && vp.a != null ? direction(o.calib, vp.a) : null;
        o.dock = o.calib && cp ? toHouse(o.calib, cp) : null;
        o.dockAngle = o.calib && cp && cp.a != null ? direction(o.calib, cp.a) : null;
      } else { o.pos = o.dock = o.angle = null; o.calib = null; o.room = []; }
      if (!mapData) this.readSensor(r.id, o);
      const stLive = live.states[r.id], running = stLive && RUNNING.includes(stLive.state);
      if (!mapData && o.modeKey && stLive && !["unavailable", "unknown"].includes(stLive.state) && !(MOVABLE.includes(stLive.state) && Date.now() - o.modeT > OLD_MS)) { o.pos = o.modeKey; o.angle = o.modeAngle ?? null; }
      const dm = dockFurniture(this.k._data), nearDm = (q) => !!(dm && q && Math.hypot(q[0] - dm.cx, q[1] - dm.cz) < 0.8);
      o.dockFurniture = nearDm(o.dock) || !!(o.dock && closestOwn(this.ownLayer(), DOCKS, o.dock, { max: 0.8 }));
      if (stLive && stLive.state === "docked" && (nearDm(o.pos) || (!o.pos && nearDm(o.dock)))) { o.pos = [dm.x, dm.z]; o.angle = 0; }
      const cell = !o.pos && this.roomNow(r.id) && this.houseCell(r.id, this.roomNow(r.id));
      o.ca = cell ? [(cell[0] + cell[2]) / 2, (cell[1] + cell[3]) / 2] : null;
      o.posT = mapData ? Date.parse(mapData.last_updated || mapData.state) : o.modeT;
      const p = !this.time && (o.pos || o.ca);
      o.v = p ? newItemGoal(o.v, p, o.pos ? o.angle : null, !!o.pos, this.k._withoutMotion(), performance.now()) : null;
      this.followSaver(r, o, stLive, running);
      drew.push(r.id);
    }
    for (const id of [...this.robot.keys()]) if (!drew.includes(id)) this.robot.delete(id);
    this.ownRobots(); this.draw3d(); this.draw(); this.readModes(); this.retrieveImages();
    if (this.selected) { if (this.panelOpen()) this.drawPanel(); else this.closed(); }
    if (this.ak && this.ak.id) { this.ak.text(); this.k._drawNow(); }
  },

  // a mower that tells its place is shown there, fitted at its charging station; docked or without a place it stays at the station
  placeMower(r, live) {
    let o = this.robot.get(r.id); if (!o) { o = { mower: true, room: [], calib: null }; this.robot.set(r.id, o); }
    const d = this.k._data, st = live.states[r.id], station = stationPlace(d, this.ownLayer()), docked = !!st && st.state === "docked";
    const at = this.time || !st || (docked && station) ? { why: docked ? "docked" : "none" } : mowerPlace(live, r.id, d, { fit: keepFit(live, r.id, d, station), turn: keepTurn(live, r.id, station, () => { if (!this.stopped) this.update(); }) });
    if (docked && !this.time) keepFit(live, r.id, d, station);
    o.why = at.why || null; o.pos = at.why ? null : [at.x, at.z]; o.exactMower = !!at.exact; o.posT = at.t || null; o.y = ((d && d.mark && d.mark.level) || 0) - G;
    if (o.pos && o.seen && Math.hypot(o.pos[0] - o.seen[0], o.pos[1] - o.seen[1]) > 0.3) o.angle = Math.atan2(o.pos[1] - o.seen[1], o.pos[0] - o.seen[0]);
    if (!o.pos) o.angle = o.seen = null; else if (!o.seen || Math.hypot(o.pos[0] - o.seen[0], o.pos[1] - o.seen[1]) > 0.3) o.seen = o.pos;
    o.v = o.pos ? newItemGoal(o.v, o.pos, o.angle ?? null, o.exactMower, this.k._withoutMotion(), performance.now()) : null;
    this.standIn(!!o.pos && !!station && Math.hypot(o.pos[0] - station.x, o.pos[1] - station.z) > 1, station, r.id);
  },
  ownLayer() { return { ...this.k._data?.planItems, ...this.k._fmStorage }; },
  /* The entities that a robot can be connected to and that are in Home Assistant now. */
  exists(id) { return !!((this.k._hassLive || this.k._hass)?.states || {})[id]; },
  // a robot from the catalogue is put away while the real one is drawn, and comes back when the layer is shut
  ownRobots(off) {
    const layer = this.ownLayer(), is = (id) => this.exists(id), drawn = (o) => !!o?.v && !this.time;
    const away = off ? new Set() : standIns(layer, [...this.robot].filter(([id]) => id.startsWith("vacuum.")).map(([id, o]) => ({ id, drawn: drawn(o), dock: o.dock, pos: o.pos || o.ca })), is);
    if (!off) for (const [n, ent] of connectedOnes(layer, MOWERS, is)) if (drawn(this.robot.get(ent))) away.add(n);   // a mower that nobody is connected to: standIn
    for (const [n, f] of Object.entries(layer)) if (ROBOTS.test(f?.type || "") || MOWERS.test(f?.type || "")) for (const m of this.k._meshPerName?.[n] || []) {
      if (away.has(n) && m.visible) { m.visible = false; m.userData.robotOut = true; this.k._drawNow(); } else if (!away.has(n) && m.userData.robotOut) { m.visible = true; delete m.userData.robotOut; this.k._drawNow(); }
    }
  },
  // the mower that belongs to the model of the station is not left standing there while the real one is out
  standIn(away, station, id) {
    const tied = station ? connectedOnes(this.ownLayer(), MOWERS, (e) => this.exists(e)) : [], taken = new Set(tied.map(([n]) => n)), mine = tied.some(([, ent]) => ent === id);   // the connected ones: ownRobots
    const base = robotBase(this.k._data, "lawn_mower"), pre = base && base.replace(/_(station|dock|docka)$/, ""), own = station && !mine && closestOwn(this.ownLayer(), MOWERS, [station.x, station.z], { max: 1.5, taken });   // or the one placed from the catalogue at the station
    for (const n of (pre ? [pre + "_klippare", pre + "_mower"] : []).concat(own || [])) for (const m of (this.k._meshPerName && this.k._meshPerName[n]) || []) {
      if (away && m.visible) { m.visible = false; m.userData.mowerOut = true; this.k._drawNow(); } else if (!away && m.userData.mowerOut) { m.visible = true; delete m.userData.mowerOut; this.k._drawNow(); }
    }
  },

  followSaver(r, o, st, running) {
    let s = this.saver.get(r.id);
    const start = running && st.last_changed ? Date.parse(st.last_changed) : null;
    if (running && (!s || !s.running)) { s = { running: true, start: s && s.running ? s.start : start, pkt: [] }; this.saver.set(r.id, s); }
    if (!s) return;
    if (!running && st && st.state !== "returning") s.running = false;
    if (running && o.pos) { const last = s.pkt[s.pkt.length - 1]; if (!last || Math.hypot(last[0] - o.pos[0], last[1] - o.pos[1]) > 0.05) { s.pkt.push([o.pos[0], o.pos[1], Date.now()]); if (s.pkt.length > 5000) s.pkt.splice(0, s.pkt.length - 5000); s.changed = true; } }
  },

  saverOn(id) { const st = this.h && this.h.states[id]; return this.savedChoice.get(id) ?? !!(st && RUNNING.includes(st.state)); },

  retrieveImages() {
    const h = this.k && this.k._hass; if (this.stopped || !h || this.k._visible === false || this.k._timeT != null) return;
    for (const [id, o] of this.robot) {
      const K = (this.rkarta[id] || {}).image, b = K && h.states[K.entity], url = b && b.attributes.entity_picture;
      if (!url || ["unavailable", "unknown"].includes(b.state) || o.imageLoading || b.state === o.imageSt || Date.now() < (o.imageWait || 0) || !(this.saverOn(id) || (id === this.ak.id && !this.ak.insp))) continue;
      const st = b.state; o.imageLoading = true;
      readImageSaver(h.hassUrl ? h.hassUrl(url) : url, K).then((B) => {
        if (this.stopped) return;
        const t = Date.parse(st), s = this.saver.get(id);
        o.imageSt = st; o.imageT = t; o.imageNr = (o.imageNr || 0) + 1;
        o.image = B.mask && imageMatches(B, s ? s.pkt.filter((p) => p[2] < t - 5000) : []) ? B : null;
      }).catch(() => { o.imageWait = Date.now() + 60e3; })
        .finally(() => { o.imageLoading = false; if (!this.stopped) this.update(); });
    }
  },
  drawSaver() {
    const k = this.k, P = [...this.robot].filter(([id]) => !this.time && this.saverOn(id)).map(([id, o]) => {
      let pkt = ((this.saver.get(id) || {}).pkt || []); if (MOVABLE.includes((this.h.states[id] || {}).state)) pkt = pkt.slice(0, -1);
      if (o.image) pkt = pkt.filter((p) => p[2] > o.imageT - 10e3);
      return { id, o, pkt };
    });
    const sig = P.map((x) => [x.id, x.o.image ? x.o.imageNr : 0, x.pkt.length, x.pkt.length ? x.pkt[x.pkt.length - 1][2] : 0].join()).join("|");
    if (sig === this.sigSaver && this.saverGrp) return;
    this.sigSaver = sig;
    if (this.saverGrp) release(this.saverGrp);
    this.saverGrp = new THREE.Group(); this.saverGrp.name = "robotspar"; k._scen.add(this.saverGrp);
    for (const x of P) { if (x.o.image) this.saverGrp.add(imageMesh(x.o.image, G + 0.02)); if (x.pkt.length > 1) this.saverGrp.add(band(x.pkt, G + 0.021)); }
    k._drawNow();
  },
  saverText(id) {
    const o = this.robot.get(id) || {}, s = this.saver.get(id), st = this.h.states[id];
    if (o.image) return this.say(st && RUNNING.includes(st.state) ? "the whole run, map from {k}" : "the whole latest run, map from {k}", { k: kl(new Date(o.imageT)) });
    if (s && s.pkt.length > 1) return this.say("from {k}, what has been collected while the card has been open", { k: kl(new Date(s.pkt[0][2])) });
    return o.imageLoading ? "fetching …" : "no trail collected yet";
  },

  modeKey(id) { const o = this.robot.get(id); if (!o || !o.v) return null; const q = modeAt(o.v, performance.now()); return { x: q.x, z: q.z, angle: q.angle, exact: o.v.exact, t: o.posT || null }; },
  putAt(now) {
    if (this.saverGrp) this.saverGrp.visible = !this.k._symbHiddenOnes && !(this.ak && this.ak.id);
    const k = this.k; let touch = false;
    for (const [id, o] of this.robot) {
      const part = k._entMesh && k._entMesh.get(id), q = o.v && modeAt(o.v, now);
      if (part) {
        if (!part.userData.robot0) part.userData.robot0 = [part.position.x, part.position.z];
        const p = q ? [q.x, q.z] : [...part.userData.robot0];
        if (this.ak && this.ak.id === id) p[0] = -999;
        if (part.position.x !== p[0] || part.position.z !== p[1]) { part.position.x = p[0]; part.position.z = p[1]; touch = true; }
      }
      if (!q || !o.body) continue;
      const v = q.angle == null ? 0 : -q.angle, hill = o.mower && slopes(k._data), y = (o.y || 0) + (hill ? wheelRise(k._data, q.x, q.z) : 0);
      if (!q.done || o.body.position.x !== q.x || o.body.position.z !== q.z || (o.turned ?? 0) !== v) touch = true;
      o.body.position.set(q.x, y, q.z); o.body.rotation.set(0, v, 0); o.turned = v; o.sign.position.set(q.x, 1.3 + y, q.z);
      if (hill) o.body.quaternion.premultiply(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...upwards(k._data, q.x, q.z))));   // all wheels on the ground
      o.body.visible = !(this.ak && this.ak.id === id); if (!o.body.visible) lightSign(o.sign, false);
      if (id === this.follow) this.followCamera(q);
    }
    return touch;
  },

  followCamera(q) {
    const k = this.k, f = this.followP; if (k._cctv) return;
    if (k._gaOn) { this.stopFollow(); return; }
    this.followP = [q.x, q.z]; if (!f) { this.followD = [k._controls.target.x - q.x, k._controls.target.z - q.z]; return; }
    const dx = q.x - f[0], dz = q.z - f[1];
    k._controls.target.x += dx; k._controls.target.z += dz; k._cam.position.x += dx; k._cam.position.z += dz;
    if (Math.hypot(k._controls.target.x - q.x - this.followD[0], k._controls.target.z - q.z - this.followD[1]) > 2) this.stopFollow();
  },

  canAka(id) { const o = this.robot.get(id), st = this.h && this.h.states[id]; return !this.time && !this.k._paused && !!(o && o.v && o.v.exact && st && MOVABLE.includes(st.state)); },
  akInfo(id) {
    const o = this.robot.get(id) || {}, st = this.h.states[id], b = st && (number(st.attributes.battery) ?? number((this.sensor(id.split(".")[1], "battery") || {}).state));
    const m2 = st && RUNNING.includes(st.state) ? number((this.sensor(id.split(".")[1], "cleaned_area") || {}).state) : null;
    return { st: st ? st.state : "unavailable", surface: m2 != null ? m2Text(m2) : "", touch: !!st && MOVABLE.includes(st.state), desc: st ? this.condition(st).desc : "not responding", exact: !!(o.v && o.v.exact), t: o.posT || null, kl: o.posT ? kl(new Date(o.posT)) : "", boat: b == null ? null : Math.round(b) };
  },

  seekRecording(id) {
    const K = (this.rkarta[id] || {}).historyLog, calib = (this.rkarta[id] || {}).calib, h = this.k._hass, st = h && h.states[id]; if (!K || !calib || !st || !h.callWS || this.time || ["unavailable", "unknown"].includes(st.state)) return;
    const keyName = `${RUNNING.includes(st.state)}|${(h.states[K.ongoing] || {}).state}`; let i = this.insp.get(id); if (i && i.keyName === keyName) return;
    if (i) clearTimeout(i.timer); const newItem = i || Date.now() - Date.parse(st.last_changed) < 12e3; i = { keyName, reply: i && i.reply }; this.insp.set(id, i);
    const finished = (reply) => { if (this.stopped || this.insp.get(id) !== i) return; i.reply = reply; if (this.panelOpen() && !this.ak.id) this.drawPanel(); };
    i.timer = setTimeout(() => retrieveCleaning(this.k._hass, id, K, (this.k._data && this.k._data.room) || [], (p) => toHouse(calib, p)).then(finished, (e) => { console.warn("sg-hus-3d: the cleaning history", e); finished({ st: "error" }); }), newItem ? 12e3 : 0);
  },
  inspText(id) {
    if (!id.startsWith("vacuum.")) return ""; const K = (this.rkarta[id] || {}).historyLog, i = this.insp.get(id), s = i && i.reply;
    if (!K) return "Cleaning runs can't be replayed afterwards: the robot's path isn't saved in HA.";
    if (!i) return ""; if (!s) return "Looking for the latest cleaning run …";
    if (s.st === "error") return "The latest cleaning run could not be fetched from HA.";
    if (s.st === "mapData") return this.say("The cleaning {k} cannot be played: the robot's map no longer matches the house.", { k: this.when(s.latest) });
    if (s.st === "none") return [this.say("There is no cleaning to play yet."), s.latest ? this.say("The path was not saved at the latest ({k}).", { k: this.when(s.latest) }) : "", this.say("When the next cleaning is done it can be played here.")].filter(Boolean).join(" ");
    return this.k._paused ? "The latest cleaning run is replayed in 3D. Tap Show 3D first." : "";
  },
  when(t) { return `${day(this.k._hass, new Date(t))} ${kl(new Date(t))}`; },
  canPlay(id) { const i = this.insp.get(id); return !this.time && !this.k._paused && !!(i && i.reply && i.reply.st === "ok"); },
  afterAk(id, silent, insp) {
    const o = this.robot.get(id); if (o && o.body) o.body.visible = true;
    this.displayMode(); this.putAt(performance.now()); if (silent) return; if (!this.panelOpen()) { this.k._canvas.focus({ preventScroll: true }); return; }
    this.drawPanel(); (this.k._panel.querySelector(`[data-key="robot-${insp ? "play" : "ak"}"]`) || this.k._panel.querySelector(".x")).focus({ preventScroll: true });
  },
  stopFollow() { if (!this.follow) return; this.follow = this.followP = null; if (this.panelOpen()) this.drawPanel(); },

  pickUp(e) {
    const k = this.k; if (!k._cam || this.time || k._entMove || k._lampMove || k._plantMove || k._zbMove || (k._networkLayer && k._networkLayer.move)) return null;
    const r = k._canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, v = new THREE.Vector3(); let bestOf = null, spacing = Infinity;
    for (const [id, o] of this.robot) {
      if (!o.body || o.sign.userData.off || o.mower) continue;   // the mower opens the ordinary panel of its device
      for (const [m, h, bx, by] of [[o.body, 0.1, 0.25, 0.25], [o.sign, 1.3, o.sign.scale.x / 2, o.sign.scale.y / 2]]) {
        const aside = m === o.sign ? m.center : null; if (aside && !m.visible) continue;   // the sign may have made room for another one (sign-room.js)
        v.set(m.position.x, h, m.position.z); const l = v.distanceTo(k._cam.position); v.project(k._cam); if (v.z > 1 || v.z < -1) continue;
        const pxm = r.height / (2 * Math.tan(k._cam.fov * Math.PI / 360) * l) * (k._cam.zoom || 1);
        const dx = Math.abs((v.x + 1) / 2 * r.width + (aside ? (0.5 - aside.x) * 2 * bx * pxm : 0) - x), dy = Math.abs((1 - v.y) / 2 * r.height - (aside ? (0.5 - aside.y) * 2 * by * pxm : 0) - y);
        if (dx <= Math.max(24, bx * pxm) && dy <= Math.max(24, by * pxm) && dx + dy < spacing) { spacing = dx + dy; bestOf = id; }
      }
    }
    return bestOf || this.pickUpConnected(e);
  },
  /* A vacuum from the catalogue stands there when nobody knows where the real one is. A tap on it, or on its symbol, opens the same panel as the robot itself. What is in front of it goes first, as in _pressOn. */
  pickUpConnected(e) {
    const k = this.k, ids = new Set(connectedOnes(this.ownLayer(), ROBOTS).map(([, ent]) => ent).filter((id) => this.robot.has(id))); if (!ids.size || !k._pickUpEntity) return null;
    if (k._cctvLayer && k._cctvLayer.pickUp(e)) return null;
    const ent = k._pickUpEnt(e) || (k._pickUpAlways(e) ? null : k._pickUpEntity(e)); return ids.has(ent) ? ent : null;
  },

  freeMiddle() {
    const r = this.k._canvas.getBoundingClientRect(), out = { dx: 0, dy: 0, h: r.height }; if (!this.panelOpen()) return out;
    const p = this.k._panel.getBoundingClientRect();
    if (p.width > r.width * 0.6) { const t = this.k._card.matches(".sgmedark") ? r.height : p.top - r.top, peak = parseFloat(getComputedStyle(this.k._panel).getPropertyValue("--topph")) || 54; out.dy = r.height / 2 - (t - peak > 50 ? (t + peak) / 2 : t - 30); }
    else out.dx = (p.right - r.left) / 2;
    return out;
  },
  isObscured(id) {
    const q = this.modeKey(id), k = this.k; if (!q) return false;
    const r = k._canvas.getBoundingClientRect(), p = k._panel.getBoundingClientRect(), v = new THREE.Vector3(q.x, 0.1, q.z).project(k._cam), x = r.left + (v.x + 1) / 2 * r.width, y = r.top + (1 - v.y) / 2 * r.height;
    return x > p.left - 20 && x < p.right + 20 && y > p.top - 20 && y < p.bottom + 20;
  },
  panelOpen() { const p = this.k._panel; return !!this.selected && !p.hidden && !!p.querySelector(".ph[data-robot]"); },
  show(id, flying) {
    const k = this.k; if (k._childMode()) return k._interlockMedd();
    if (k._networkLayer) k._networkLayer.closed();
    k._selected = null; k._plantSelected = null; k._zbSelected = null; k._lampSelected = null; k._entSelected = null; k._networkPanel = false; k._entChoosing = null;
    k._highlight("selected", null); k._floorColor(); k._updateChips();
    if (this.selected !== id) this.follow = this.followP = null;
    this.selected = id; this.panelHtml = null; this.drawPanel();
    k._panel.hidden = false; k._panel.querySelector(".x").focus({ preventScroll: true });
    if (!flying && this.isObscured(id)) this.fly(id);
    this.readModes(); k._drawNow();
  },
  age(id) {
    const o = this.robot.get(id) || {}; if (this.time) return "shown for now only"; if (!o.v) return o.errorMap ? "the robot's map no longer matches the house" : "not known right now";
    if (!o.v.exact) return "approximate – only the room is known";
    const s = Math.max(0, Math.round((Date.now() - o.posT) / 1000)); if (!Number.isFinite(s)) return "unknown time";
    return s < 90 ? this.say("read {n} s ago", { n: s }) : this.say("read {k}", { k: kl(new Date(o.posT)) });
  },
  drawPanel() {
    const id = this.selected, r = this.itemList.find((x) => x.id === id), k = this.k, P = k._panel; if (!r) { k._closePanel(false); return; }
    this.seekRecording(id); const insp = this.time ? "" : this.inspText(id), iS = this.canPlay(id) && this.insp.get(id).reply, gone = iS && Math.round(iS.missing / 60e3);
    const st = this.h.states[id], t = this.condition(st), o = this.robot.get(id) || {}, rn = this.roomNow(id), dd = (a, b) => (b ? `<dt>${a}</dt><dd>${esc(b)}</dd>` : "");
    const boat = number(st.attributes.battery) ?? number((this.sensor(r.o, "battery") || {}).state), m2 = number((this.sensor(r.o, "cleaned_area") || {}).state), min = number((this.sensor(r.o, "cleaning_time") || {}).state);
    const room = rn || (o.v && o.v.exact ? k._starI(o.v.tx, o.v.tz, null) : ""), turnedOn = this.saverOn(id), button = (n, txt, extra = "") => `<button type="button" class="alla" data-act="robot" data-n="${n}" data-key="robot-${n}"${extra}>${esc(txt)}</button>`;
    const html = `<div class="ph" data-robot="${esc(id)}"><h2>${esc(r.nameLabel)}</h2><button type="button" class="x" data-act="close" data-key="x" aria-label="Close">${icon("x")}</button></div>
      <div class="vx"><dl>${dd("State", t.desc)}${dd("Rooms", room)}${dd("Battery", boat != null ? Math.round(boat) + " %" : "")}${RUNNING.includes(st.state) ? dd("The run", this.areaTime(m2, min)) : ""}<dt>Position</dt><dd class="robotalder">@@</dd>${turnedOn && !this.time ? dd("The cleaning trail", this.saverText(id)) : ""}${iS ? dd("Recording", `${this.when(iS.from)}–${kl(new Date(iS.to))}${gone ? ", " + this.say("the state is missing {n} min", { n: gone }) : ""}`) : ""}</dl></div>
      ${t.detail ? `<p class="varn">${esc(t.detail)}</p>` : ""}
      ${this.time || this.canAka(id) ? "" : `<p>${esc(MOVABLE.includes(st.state) && k._paused ? "Ride along is shown in 3D. Tap Show 3D first." : MOVABLE.includes(st.state) ? "Ride along isn't available right now: the robot's exact position isn't known." : this.say("Ride-along can be started when {a} is cleaning.", { a: r.nameLabel }))}</p>`}${insp ? `<p>${esc(insp)}</p>` : ""}
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(8.5rem,100%),1fr));gap:0 8px">${this.time ? "" : (this.canAka(id) ? button("ak", "Ride along") : "") + (iS ? button("play", iS.newest ? "Replay the latest cleaning run" : "Replay the last saved cleaning run", ' style="grid-column:1/-1"') : insp && ((this.insp.get(id) || {}).reply || {}).st === "error" ? button("seek", "Try again") : "") + (o.v ? button("follow", this.follow === id ? "Stop following" : "Follow") : "") + button("saver", turnedOn ? "Hide the cleaning trail" : "Show the cleaning trail")}${k.profileAllows(id) ? button("info", "More info") : ""}</div>`;
    if (html === this.panelHtml) return;
    const current = k.shadowRoot.activeElement, key = current && P.contains(current) ? current.dataset.key : null;
    P.setAttribute("aria-label", r.nameLabel); P.innerHTML = html.replace("@@", () => esc(this.age(id))); this.panelHtml = html;
    if (key) (P.querySelector(`[data-key="${key}"]`) || P.querySelector(".x")).focus({ preventScroll: true });
  },
  panelClick(b) {
    const id = this.selected, n = b.dataset.n; if (!id) return;
    if (n === "info") return this.k._moreInfo(id);
    if (n === "saver") { this.savedChoice.set(id, !this.saverOn(id)); this.retrieveImages(); this.drawSaver(); }
    if (n === "ak") { const r = this.itemList.find((x) => x.id === id); this.follow = this.followP = null; if (this.canAka(id)) this.ak.start(id, robotSort(this.h, id), r ? r.nameLabel : this.say("the robot")); return; }
    if (n === "play") { const r = this.itemList.find((x) => x.id === id), s = this.insp.get(id); this.follow = this.followP = null; if (this.canPlay(id)) this.ak.start(id, robotSort(this.h, id), r ? r.nameLabel : this.say("the robot"), new Playback(s.reply, day(this.k._hass, new Date(s.reply.from)))); return; }
    if (n === "seek") this.insp.delete(id);
    if (n === "follow") { if (this.follow) this.follow = this.followP = null; else { this.fly(id); this.follow = id; this.followP = null; } this.readModes(); }
    this.drawPanel(); this.k._drawNow();
  },
  closed() { this.selected = this.follow = this.followP = null; this.panelHtml = null; },
  draw3d() {
    const k = this.k; if (!k._scen || !this.grp) return;
    const sig = [...this.robot].map(([id, o]) => [id, !!o.v, !!o.v && o.v.exact, !!o.v && o.v.take != null, this.signRows(id, o).join("/"), o.dock, !!o.dockFurniture, o.obstacle && o.obstacle.length, this.time, this.roomNow(id)].join()).join("|");
    this.drawSaver();
    if (sig === this.sig3d) { if (this.putAt(performance.now())) k._drawNow(); return; }
    this.sig3d = sig;
    release(this.grp); this.grp = new THREE.Group(); this.grp.name = "robots"; k._scen.add(this.grp);
    for (const [id, o] of this.robot) {
      o.body = o.sign = null;
      if (o.dock && !o.dockFurniture) { const d = dock(robotSort(this.h, id)); d.position.set(o.dock[0], 0, o.dock[1]); if (o.dockAngle != null) d.rotation.y = -o.dockAngle + Math.PI / 2; d.name = "robotdocka_" + id; this.grp.add(d); }
      if (this.time) continue;
      const rn = this.roomNow(id), r = rn && o.room && o.calib && o.room.find((x) => norm(nameOfRoom(x)) === norm(rn));
      if (r) { const a = toHouse(o.calib, { x: r.x0, y: r.y0 }), b = toHouse(o.calib, { x: r.x1, y: r.y1 }); this.grp.add(roomCell(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1]))); }
      else if (rn) { const b = this.houseCell(id, rn); if (b) this.grp.add(roomCell(...b)); }

      if (o.calib && o.obstacle) for (const h of o.obstacle) {
        const a = toHouse(o.calib, { x: h.x0, y: h.y0 }), b = toHouse(o.calib, { x: h.x1, y: h.y1 });
        this.grp.add(h.wall ? wall(a, b) : roomCell(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1]), NOGO));
      }
      if (!o.v) continue;
      o.body = body(robotSort(this.h, id), { arrow: o.v.exact && o.v.take != null, approx: !o.v.exact }); o.body.name = "robot_" + id; this.grp.add(o.body);

      o.sign = tagSign(textSign(this.signRows(id, o), { width: 600, height: 150, scale: 1.9, frame: "#d4b0ff", dense: true }), "robots", id); o.sign.name = "robotskylt_" + id; this.grp.add(o.sign);
    }
    this.displayMode(); this.putAt(performance.now());
    k._drawNow();
  },
  signRows(id, o) {
    const st = this.h.states[id], rn = this.roomNow(id), b = st ? this.condition(st).desc : "";
    return [String((st && st.attributes.friendly_name) || id.split(".")[1]).slice(0, 20), !o.pos && rn ? this.say("somewhere in {a}", { a: rn }) : !rn ? b : st.state === "cleaning" ? `${b} ${rn}` : this.say("{what} in {a}", { what: b, a: rn })];
  },

  displayMode() {
    if (!this.grp) return;
    for (const c of this.grp.children) if (c.name.startsWith("robotskylt_")) { const st = this.h.states[c.name.slice(11)]; lightSign(c, this.k._displayMode === 1 || !!st && RUNNING.concat("error", MOWING).includes(st.state)); }
  },
  roomNow(id) {
    const st = this.h && this.h.states[id]; if (!st || !RUNNING.concat("error").includes(st.state) || this.time) return null;
    const s = this.sensor(id.split(".")[1], "current_room"); return s ? s.attributes.room_name || s.state : null;
  },
  areaTime(m2, min) { const a = m2 != null ? m2Text(m2) : "", n = min != null ? Math.round(min) : null; return a && n != null ? this.say("{a} on {n} min", { a, n }) : a || (n != null ? this.say("{n} min", { n }) : ""); },
  text(r) {
    const st = this.h.states[r.id], t = this.condition(st), a = st ? st.attributes : {}, o = this.robot.get(r.id) || {};
    const boat = number(a.battery) ?? number((this.sensor(r.o, "battery") || {}).state);
    const parts = [t.desc];
    const rn = this.roomNow(r.id);
    if (rn) parts[0] = st.state === "error" ? this.say("{what} in {a}", { what: parts[0], a: rn }) : `${parts[0]} ${rn}`;
    if (r.dom === "vacuum" && st && RUNNING.includes(st.state)) {
      const surface = number((this.sensor(r.o, "cleaned_area") || {}).state), min = number((this.sensor(r.o, "cleaning_time") || {}).state);
      if (surface != null || min != null) parts.push(this.areaTime(surface, min));
    }
    if (boat != null && !t.idle) parts.push(this.say("battery {n} %", { n: Math.round(boat) }));
    if (r.dom === "vacuum" && st && !RUNNING.includes(st.state) && !this.time) {
      const hs = this.sensor(r.o, "cleaning_history"), tt = hs && Date.parse(hs.state);
      if (Number.isFinite(tt)) {
        const d = new Date(tt), rad = Object.values(hs.attributes || {}).find((x) => x && typeof x === "object" && Math.abs(x.timestamp * 1000 - tt) < 120e3);
        parts.push(`${this.say("last cleaned {k}", { k: `${day(this.k._hass, d)} ${kl(d)}` })}${rad && rad.cleaned_area ? ` (${rad.cleaned_area})` : ""}`);
      }
    }
    if (t.detail) parts.push(t.detail);
    let place = "";
    if (r.dom === "lawn_mower") place = this.time ? (st && st.state === "docked" ? "" : "the position is shown only now") : o.pos ? (o.exactMower ? "shown where it is" : "approximate position") : st && st.state === "docked" ? ""
      : o.why === "old" ? "the latest position is too old – shown at the charging station" : o.why === "outside" ? "its position is not on the plot – shown at the charging station" : "the mower gives no position – shown at the charging station";
    else if (this.time) place = st && st.state === "docked" ? "" : "the position is shown only now";
    else if (!r.mapData && o.pos) { const i = this.k._starI(o.pos[0], o.pos[1], null); if (i && !rn) place = this.say("is at {a}", { a: i }); }
    else if (!r.mapData) place = o.ca ? "approximate position – only the room is known" : o.errorMap ? "the robot's map no longer matches the house" : "the position isn't known right now";
    else if (!o.calib) place = "the map could not be fitted to the house";
    else if (o.pos) { const i = this.k._starI(o.pos[0], o.pos[1], null); if (i && !rn) place = this.say("is at {a}", { a: i }); }
    const alone = this.itemList.filter((x) => x.dom === r.dom).length === 1, cardName = alone ? this.say(r.dom === "vacuum" ? "The vacuum" : "The mower") : r.nameLabel;
    const cleans = st && st.state === "cleaning" && r.dom === "vacuum";
    return { card: cleans ? (rn ? this.say("{a} is cleaning {b}", { a: cardName, b: rn }) : this.say("{a} is cleaning", { a: cardName })) : `${cardName} ${parts[0]}`, lang: parts.concat(place ? [tr(this.k._hass, place)] : []).join(" · "), error: t.error && !t.idle, active: t.active };
  },
  draw() {
    if (!this.itemList) return;
    if (!this.itemList.length) { this.indoor.innerHTML = ICON + `<span class="ovt">${this.k.dataset.design === "2" ? "<b>No robots in Home Assistant</b>" : "Robots <b>none in HA</b>"}</span>`; this.html = null; return; }
    const tx = this.itemList.map((r) => ({ r, ...this.text(r) }));
    const error = tx.filter((x) => x.error), activeOnes = tx.filter((x) => x.active), keyItems = error.length ? error : activeOnes;
    const d2 = this.k.dataset.design === "2", sam = (keyItems.length ? keyItems.map((x) => x.card).join(" · ") : this.say(d2 ? (tx.length > 1 ? "The robots are resting" : "The robot is resting") : "all resting")) + (this.time ? " " + this.say("(then)") : "");
    const rows = tx.map((x) => `<li><button type="button" class="ovpost" data-act="fly" data-id="${esc(x.r.id)}">${esc(x.r.nameLabel)}<span class="kat">${esc(x.lang)}</span></button></li>`).join("");
    const html = ICON + `<span class="ovt">${d2 ? "" : esc(this.say("Robots")) + " "}<b>${esc(sam)}</b></span>` +
      `<details class="ovlista"${this.open ? " open" : ""}><summary>${esc(this.say("Robots ({n})", { n: tx.length }))}</summary><ul>${rows}</ul>` +
      `<p class="ovs">Tap a robot, here or in 3D, to see more and follow it. The vacuum is shown where it is, with an arrow in the direction it is driving. A transparent robot means only the room is known, not the position in the room. When it is cleaning, the room gets a dashed edge and the path is drawn on the floor. Orange lines are the robot's virtual walls and no-go areas. The position is fitted to the house's rooms and can be off by a few decimetres.</p></details>`;
    this.rad.classList.toggle("varn", error.length > 0);
    if (html === this.html) return;
    const current = this.k.shadowRoot.activeElement, focus = current && this.indoor.contains(current) ? current.dataset.id : null;
    this.indoor.innerHTML = html; this.html = html;
    if (focus) { const b = this.indoor.querySelector(`button[data-id="${CSS.escape(focus)}"]`); if (b) b.focus(); }
  },
  fly(id) {
    const o = this.robot.get(id), k = this.k;
    let p = o && !this.time && (this.modeKey(id) ? [this.modeKey(id).x, this.modeKey(id).z] : o.dock);
    if (!p && o && o.dock) p = o.dock;
    if (!p && id.startsWith("lawn_mower.")) { const m = (k._meshPerName && k._meshPerName[robotBase(k._data, "lawn_mower")] || [])[0]; if (m) { const b = new THREE.Box3().setFromObject(m).getCenter(new THREE.Vector3()); p = [b.x, b.z]; } }
    if (!p && o && !this.time) p = o.ca;
    if (!p) { const part = k._entMesh && k._entMesh.get(id); if (part) p = [part.position.x, part.position.z]; }
    if (!p) { this.statusEl.textContent = "The robot's position is not known."; return; }
    this.statusEl.textContent = "";
    if (!id.startsWith("vacuum.")) { k._flyTo(p[0], p[1], 6); return; }

    if (k._displayMode !== 1) k.show("inomhus");
    const goal = new THREE.Vector3(p[0], 0.4, p[1]), d = k._cam.position.clone().sub(k._controls.target).setY(0), L = 6;
    if (d.lengthSq() < 0.01) d.set(0, 0, 1);
    d.normalize(); const up = d.clone().setY(2.6).normalize(), f = this.freeMiddle(), pxm = f.h / (2 * Math.tan(k._cam.fov * Math.PI / 360) * L);
    goal.addScaledVector(d, f.dy / pxm / up.y).addScaledVector(new THREE.Vector3(d.z, 0, -d.x), -f.dx / pxm);
    k._fly(goal, goal.clone().addScaledVector(up, L));
  },

  instant(now) {
    if (this.stopped || !this.h) return;
    if (this.ak.id) { this.ak.step(now); if (this.putAt(now)) this.k._drawNow(); return; }
    if (!this.putAt(now) || this.imageTimer) return;
    this.imageTimer = setTimeout(() => { this.imageTimer = 0; if (!this.stopped) this.k._drawNow(); }, this.follow ? IMAGE_FOLLOW_MS : IMAGE_MS);
  },
  stop() {
    this.stopped = true; clearInterval(this.timer); clearTimeout(this.imageTimer); if (!this.k) return;
    for (const i of this.insp.values()) clearTimeout(i.timer);
    if (this.ak) this.ak.end(true);
    if (this.panelOpen()) this.k._closePanel(false);
    if (this.k._robotLayer === this) this.k._robotLayer = null;
    if (this.saverGrp) { release(this.saverGrp); this.saverGrp = null; }
    this.standIn(false); this.ownRobots(true);
    for (const [id] of this.robot) { const part = this.k._entMesh && this.k._entMesh.get(id); if (part && part.userData.robot0) { part.position.x = part.userData.robot0[0]; part.position.z = part.userData.robot0[1]; delete part.userData.robot0; } }
    if (this.grp) { release(this.grp); this.grp = null; }
    this.rad.classList.remove("varn"); this.k._ovTakeAway("robots"); this.k._drawNow();
  },
};
