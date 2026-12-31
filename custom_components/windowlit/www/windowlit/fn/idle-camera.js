

import { signSize } from "./sign-size.js";
import { THREE, release } from "../overview.js";
import { customCameras, camera, readCameras } from "./camera-data.js";
import { aimNow } from "./camera-aim.js";
import { partOn, partEnt } from "./part-on.js";
import { t } from "./lang.js";
import { note, judge, SHOW_MS, MISSED_MS } from "./idle-camera-choice.js";
import { doorType, OPENING } from "./door-type.js";
import { ICONS } from "./icons.js";
import { groundAt } from "./ground-height.js";
import { hourIn } from "./night-hours.js";

const TYPES = ["visitor", "person", "vehicle", "animal"];
export const ICON_OF = { visitor: "notice", person: "person", vehicle: "car", animal: "paw" };
const ENTRANCE = /entr|d[oö]rr|door|porch|front/i, MARK = 0xefe4d0;


export function text(type, nameLabel, h) {
  return t(h, { visitor: "Someone is at the door: {n}", vehicle: "Vehicle: {n}", animal: "Animal: {n}" }[type] || "Person: {n}", { n: nameLabel || t(h, "the camera") });
}

import { privateView } from "./private-view.js";

export function discoveries(k, h, c, memory, now = Date.now()) {
  if (!privateView(k, h) || !partOn(c, "camera")) { memory.clear(); return []; }
  const S = (h && h.states) || {}, styr = c.camera_control;
  if (styr && !(S[styr] && S[styr].state === "on")) { memory.clear(); return []; }
  const choice = partEnt(c, "camera"), chosen = choice ? new Set([].concat(choice)) : null, out = [];
  for (const base of customCameras(h, choice ? undefined : c.camera)) {
    if (k.profileAllows?.(base.image) === false) continue;
    const cctv = aimNow(k, camera(k, base.id) || base);
    for (const type of TYPES) {
      const ent = cctv.sensors && cctv.sensors[type]; if (!ent || (chosen && !chosen.has(ent))) continue;
      const s = S[ent], turnedOn = s && s.state === "on";
      if (turnedOn) note(memory, ent, Date.parse(s.last_changed) || now);
      const t = memory.get(ent);
      if (!t || now - t.t >= (type === "visitor" ? MISSED_MS : SHOW_MS)) continue;
      const off = Date.parse((s && s.last_changed) || "") - t.t;   // unknown length (the sensor is gone) does not count as passing by
      out.push({ ent, lasted: turnedOn ? now - t.t : off >= 0 ? off : undefined, id: cctv.id, nameLabel: cctv.nameLabel, type, entrance: type === "visitor" || ENTRANCE.test(`${cctv.id} ${cctv.nameLabel}`), modeKey: cctv.fresh && !cctv.moved ? null : cctv, t: t.t });
      if (type !== "visitor" || now - t.t < SHOW_MS) break;   // one row per camera, most precise first; a missed visit does not hide a new detection
    }
  }
  out.sort((a, b) => TYPES.indexOf(a.type) - TYPES.indexOf(b.type) || b.t - a.t);
  const hour = hourIn(now);
  return judge(out, { S, memory, now, night: hour >= 22 || hour < 6, outdoor: (id, s) => OPENING.has((s.attributes || {}).device_class) && doorType(k, id, s.attributes.device_class) === "outdoor" && s.attributes.device_class !== "window" });
}

// on the ground a bit out in the direction the camera looks
const SIGN = 1.9, SIGN_PX = 72, VIEW = new THREE.Vector2();   // metres from afar, and the most it may take of the screen when the picture goes close: it is read across the room
function ringSpot(k, cctv) {
  const [x, z] = cctv.modeKey, [mx, mz] = cctv.goal || cctv.modeKey, l = Math.hypot(mx - x, mz - z) || 1, d = Math.min((cctv.range || 8) / 2, l, 4);
  const rx = x + ((mx - x) / l) * d, rz = z + ((mz - z) / l) * d; return [rx, groundAt(k._data, rx, rz) + 0.2, rz];
}
function cursor(k, cctv, type) {
  const g0 = (k._data.mark && k._data.mark.level) || 0, grp = new THREE.Group(); grp.name = "vilo_kamera";
  const mat = (o) => new THREE.MeshBasicMaterial({ color: MARK, toneMapped: false, transparent: true, depthWrite: false, ...o });
  const add = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.name = "vilo_kamera"; o.raycast = () => {}; o.renderOrder = 30; grp.add(o); return o; };
  const [x, z] = cctv.modeKey, ring = add(new THREE.RingGeometry(1.1, 1.5, 40), mat({ opacity: 0.9, side: THREE.DoubleSide }), ...ringSpot(k, cctv)); ring.rotation.x = -Math.PI / 2;
  grp.userData.ring = ring;
  const peak = (cctv.height || 2.5) + 1.6;
  add(new THREE.CylinderGeometry(0.06, 0.06, peak - (cctv.height || 2.5), 8), mat({ opacity: 0.9, depthTest: false }), x, ((cctv.height || 2.5) + peak) / 2 + g0, z);

  const cv = document.createElement("canvas"); cv.width = cv.height = 128;
  const c = cv.getContext("2d"), tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  c.fillStyle = "#efe4d0"; c.beginPath(); c.arc(64, 64, 62, 0, Math.PI * 2); c.fill();
  const img = new Image();
  img.onload = () => { c.drawImage(img, 20, 20, 88, 88); tex.needsUpdate = true; k._drawNow && k._drawNow(); };
  img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="88" height="88" color="#14161a" fill="none" stroke="#14161a" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${ICONS[ICON_OF[type]] || ""}</svg>`);
  const sign = add(new THREE.PlaneGeometry(SIGN, SIGN), mat({ color: 0xffffff, map: tex, depthTest: false }), x, g0 + peak + 0.95, z);
  sign.onBeforeRender = (r, s, camera3d) => { sign.quaternion.copy(camera3d.quaternion); sign.scale.setScalar(signSize(camera3d, r.getSize(VIEW).y, sign.position, SIGN, SIGN_PX) / SIGN); sign.updateMatrixWorld(); };
  return grp;
}
export function cursors(k, tv, itemList) {
  const scen = k._scen; if (!scen) return;
  const shown = tv ? itemList.filter((x) => x.modeKey && !x.calm && !x.missed) : [], want = shown.map((x) => `${x.id}:${x.type}`).join();
  if (want === (k._restCctvId || "") && (!k._restCctv || k._restCctv.parent === scen)) {
    let moved = false;   // the camera turned: its ring follows
    shown.forEach((x, i) => { const ring = k._restCctv && k._restCctv.children[i]?.userData.ring, p = ring && ringSpot(k, x.modeKey); if (p && Math.hypot(p[0] - ring.position.x, p[2] - ring.position.z) > 0.05) { ring.position.set(...p); moved = true; } });
    if (moved && k._drawNow) k._drawNow();
    return;
  }
  cursorsOf(k);
  if (!want) return;
  const grp = (k._restCctv = new THREE.Group()); grp.name = "vilo_kamera"; k._restCctvId = want;
  for (const x of shown) grp.add(cursor(k, x.modeKey, x.type));
  scen.add(grp); k._drawNow();
}
export function cursorsOf(k) {
  if (!k._restCctv) return;
  release(k._restCctv); k._restCctv = null; k._restCctvId = ""; k._drawNow && k._drawNow();
}

export function cameraNow(rest) {
  const k = rest.k, c = k._config || {}, h = k._hassLive || k._hass;
  if (privateView(k, h) && partOn(c, "camera") && !k._cctvMode && !rest.cctvRetrieving) rest.cctvRetrieving = readCameras(k).catch(() => { k._cctvMode = { cameras: {} }; });
  const itemList = discoveries(k, h, c, (rest.cctvMemory ||= new Map()));
  cursors(k, rest.tv, itemList);
  return itemList;
}
