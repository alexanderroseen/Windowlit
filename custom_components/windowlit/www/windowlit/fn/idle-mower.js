// The robot mower in the picture of the screensaver, for whoever has turned it on: the mowed lawn, what the mower drives around and, when the mower tells
// it, where it is. Only while it is out or needs help, as the vacuum on the row. fn/mower.js does the arithmetic; a home without a mower never loads this file.
import { THREE, release } from "../overview.js";
import { t } from "./lang.js";
import { mowerWinter } from "./home-state.js";
import { idleMower, keepFit, keepTurn, savedLawn, stationPlace } from "./mower.js";
import { along, drape, groundAt } from "./ground-height.js";
import { only, validMowAway } from "./saved-parts.js";
import { showMarker, hideMarker } from "./bin-markers.js";

const OUT = { mowing: "Mowing", returning: "Returning", paused: "Paused" }, KEY = "mower", OWNER = "vila";
const FILL = 0x9cf09c, EDGE = 0xd8ffd0, AROUND = 0xffb37a, WIDE = 0.14, SHORT = 20, AGAIN_MS = 3600e3;
let saved = null, asked = 0;   // the map kept for the home: asked for once, and again after an hour when it could not be fetched

/** What the picture shows now, or null: docked, unknown, or an error during the winter rest. */
export function mowerNow(hass, config, d, more) {
  const m = idleMower(hass, config, d, more);
  return !m || !(OUT[m.status] || (m.error && !mowerWinter(config, hass))) ? null : m;
}
/** The words on the tag at the mower: what it does and how much is mown. */
export const tagText = (h, m) => (m.error ? t(h, "{a} needs help", { a: String(m.name).slice(0, SHORT) }) : [t(h, OUT[m.status]), m.share == null ? "" : `${Math.round(m.share)} %`].filter(Boolean).join(" "));
/** What the row adds after "is mowing". */
export const rowText = (h, m) => [m.share == null ? "" : `${Math.round(m.share)} %`, m.position && !m.position.exact ? t(h, "approximate position") : ""].filter(Boolean);

const ribbon = (d, rings) => {
  const pos = [], idx = [];
  for (const ring of rings) {
    const P = along(d, ring, { closed: true });
    P.forEach(([x0, z0, h0], i) => {
      const [x1, z1, h1] = P[(i + 1) % P.length], l = Math.hypot(x1 - x0, z1 - z0); if (l < 0.01) return;
      const ux = (x1 - x0) / l * WIDE / 2, uz = (z1 - z0) / l * WIDE / 2, n = pos.length / 3;
      pos.push(x0 - ux - uz, h0, z0 - uz + ux, x0 - ux + uz, h0, z0 - uz - ux, x1 + ux - uz, h1, z1 + uz + ux, x1 + ux + uz, h1, z1 + uz - ux);
      idx.push(n, n + 1, n + 2, n + 1, n + 3, n + 2);
    });
  }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); return g;
};
const path = (Kind, P) => new Kind(P.map(([x, z]) => new THREE.Vector2(x, -z)));

/** The map as at most three flat things: the lawn, its edge and what the mower drives around. */
export function mapGroup(d, map) {
  const grp = new THREE.Group(), y = (d?.mark?.level || 0) + 0.1; grp.name = "vilo_mower";
  const add = (geo, color, opacity, order, up) => {
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }));
    m.position.y = y + up; m.renderOrder = order; m.name = "vilo_mower"; m.raycast = () => {}; grp.add(m);
  };
  const shapes = map.zones.map((z) => { const s = path(THREE.Shape, z); for (const h of map.hole) s.holes.push(path(THREE.Path, h)); return s; });
  add(drape(THREE, new THREE.ShapeGeometry(shapes).rotateX(-Math.PI / 2), d), FILL, 0.24, 3, 0);
  add(ribbon(d, map.zones.concat(map.hole)), EDGE, 0.8, 4, 0.02);
  const around = map.obstacle.map((o) => o.outline).filter((P) => Array.isArray(P) && P.length > 2); if (around.length) add(ribbon(d, around), AROUND, 0.75, 5, 0.03);
  return grp;
}

export class IdleMower {
  constructor(k) { this.k = k; this.away = {}; this.now = null; }

  /** Draws what has changed and keeps it for the row (this.now). again: called when the saved map or the mower's shape has been read. */
  show(h, again) {
    const k = this.k, d = k._data, c = k._config || {}; if (this.scene !== k._scen) this.clear();
    const layer = { ...d?.planItems, ...k._fmStorage }, station = stationPlace(d, layer), id = idleMower(h, c, d, { layer })?.id;
    const m = (this.now = id && k._scen ? mowerNow(h, c, d, { layer, saved, away: this.away, fit: keepFit(h, id, d, station), turn: keepTurn(h, id, station, () => { if (this.scene) this.show(k._hassLive || k._hass, true); }) }) : null);
    if (!m) return this.clear();
    this.scene = k._scen; this.read(h, m, again);
    const night = (k._night || 0) > 0.5, map = m.map && JSON.stringify([m.map.zones, m.map.hole, m.map.obstacle.map((o) => o.outline)]), p = m.position, at = p && [p.x, p.z, p.exact, tagText(h, m)].join("|");
    let modified = false;
    if (map !== this.map) { release(this.grp); this.grp = m.map ? mapGroup(d, m.map) : null; if (this.grp) k._scen.add(this.grp); this.map = map; this.dark = false; modified = true; }
    if (this.grp && night !== this.dark) { for (const x of this.grp.children) x.material.opacity *= night ? 0.5 : 2; this.dark = night; modified = true; }   // the colours do not follow the light of the scene
    if (at !== this.at || (p && !this.body && this.shape)) { this.place(h, m); this.at = at; modified = true; }
    if (modified) k._drawNow();
  }

  place(h, m) {
    const k = this.k, p = m.position; hideMarker(k, KEY, OWNER); release(this.body); this.body = null; if (!p) return;
    const y = groundAt(k._data, p.x, p.z);
    if (this.shape) { const b = (this.body = this.shape(null, { arrow: false, approx: !p.exact })); b.userData.ring.visible = false; b.position.set(p.x, y - 0.04, p.z); b.name = "vilo_mower"; b.traverse((o) => { o.name = "vilo_mower"; o.raycast = () => {}; }); k._scen.add(b); }
    showMarker(k, KEY, OWNER, new THREE.Box3(new THREE.Vector3(p.x - 0.3, y, p.z - 0.3), new THREE.Vector3(p.x + 0.3, y + 0.3, p.z + 0.3)), { title: tagText(h, m) });
  }

  // the map kept for the home, the exceptions taken away and the shape of the mower: each fetched when it is needed for the first time
  read(h, m, again) {
    if (again) return;
    const draw = () => { if (this.scene) this.show(this.k._hassLive || this.k._hass, true); };
    if (m.position && !this.shape && !this.shapeP) this.shapeP = import("./robots.js").then((r) => { this.shape = r.body; draw(); }, () => { this.shapeP = null; });
    if (m.map?.live || saved || Date.now() - asked < AGAIN_MS) { if (m.map && !m.map.live) this.readAway(draw); return; }
    asked = Date.now(); savedLawn(h).then((r) => { saved = r; draw(); }, () => {});   // most homes have none
  }
  readAway(draw) { this.awayP ||= Promise.resolve().then(() => this.k._readOut("sg_klipp_bort")).then((r) => { if (r && typeof r === "object") { this.away = only(r, validMowAway); draw(); } }, () => {}); }

  clear() {
    const had = this.grp || this.body || this.at; hideMarker(this.k, KEY, OWNER); release(this.grp); release(this.body);
    this.grp = this.body = this.map = this.at = this.scene = this.now = null; if (had) this.k._drawNow();
  }
}
