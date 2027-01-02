






import * as THREE from "../three.module.min.js";
import { glowTex } from "../overview.js";
import { groundAt } from "./ground-height.js";
import { rayHits } from "./ray-hits.js";
import { roofAbove } from "./roof-light.js";

const KW = 0.55, KG = 0.45;
const WHEN = 0.9;
const EXCLUDE = /armatur|lamp|lykta|glas|spot|list|slinga|kagel|halo|sken|ljuskarta|fonster|glod/i;

function sheenTexture() {
  return glowTex([[0, "rgba(255,255,255,1)"], [0.3, "rgba(255,255,255,0.62)"], [0.65, "rgba(255,255,255,0.18)"], [1, "rgba(255,255,255,0)"]]);
}

const within = (w, r, p, x, z) => r ? 2 * Math.max(0, Math.min(w / 2, x ? Math.min(p.x - r[0], r[2] - p.x) : w, z ? Math.min(p.z - r[1], r[3] - p.z) : w)) : w;

export class WallSheen {
  constructor(card) { this.k = card; this.mesh = new Map(); this.place = new Map(); this.scen = null; this.surfaces = null; this.ray = new THREE.Raycaster(); }

  _surfaces() {
    if (this.surfaces && this.scen === this.k._scen) return this.surfaces;
    this.scen = this.k._scen; this.surfaces = []; this.place.clear();
    for (const m of this.mesh.values()) this._away(m);
    this.mesh.clear();
    this.scen.updateMatrixWorld(true);
    // a lamp from the catalogue is called fm_…: its own bulb and shade are not the wall its light lands on
    const lamps = new Set(Object.entries(this.k._data?.hooks?.lampObject || {}).filter(([, e]) => /^(light|switch)\./.test(e)).map(([n]) => n));
    this.scen.traverse((o) => {
      if (!o.isMesh || lamps.has(o.name) || o.isInstancedMesh || !o.geometry || !o.geometry.attributes.position) return;
      const ma = Array.isArray(o.material) ? o.material[0] : o.material;
      if (!ma || ma.transparent || ma.blending === THREE.AdditiveBlending || EXCLUDE.test(o.name || "") || EXCLUDE.test((o.parent && o.parent.name) || "")) return;
      this.surfaces.push({ o, box: new THREE.Box3().setFromObject(o) });
    });
    return this.surfaces;
  }

  surfaceFor(ent,p) {
    this._surfaces();
    return this._find((ent || "?")+"|"+[p.x,p.y,p.z].map(v=>v.toFixed(2)).join(","),p);
  }

  useMap(light) {
    if (!light.outdoor || light.force || light.upDown || !light.ent || light.b==null) return false;
    return this.surfaceFor(light.ent,light.pos).wall?.dist < .25;
  }


  _find(keyNew, p) {
    const k = this.place.get(keyNew); if (k) return k;
    const near = new THREE.Box3(new THREE.Vector3(p.x - WHEN, p.y - 4, p.z - WHEN), new THREE.Vector3(p.x + WHEN, p.y + 0.5, p.z + WHEN));
    const about = this._surfaces().filter((y) => y.box.intersectsBox(near)), surfaces = about.map((y) => y.o);
    const walls = about.filter(({ box: b }) => b.min.y <= p.y - 0.3 || Math.max(b.max.x - b.min.x, b.max.z - b.min.z) < 0.6).map((y) => y.o);   // the edge of a roof beside the lamp is no wall: its light stood up through the roof
    const r = this.ray, n = new THREE.Vector3(), d = new THREE.Vector3();
    let wall = null;
    for (let i = 0; i < 8 && walls.length; i++) {
      d.set(Math.cos(i * Math.PI / 4), 0, Math.sin(i * Math.PI / 4));
      r.set(p, d); r.near = 0.02; r.far = WHEN;
      const h = rayHits(r, walls).find((h) => h.face);
      if (!h || wall && h.distance >= wall.dist) continue;
      n.copy(h.face.normal).transformDirection(h.object.matrixWorld);
      if (Math.abs(n.y) > 0.4) continue;
      const b = this.surfaces.find((y) => y.o === h.object).box, sx = b.max.x - b.min.x, sz = b.max.z - b.min.z;
      if (b.max.y - b.min.y < 0.6 || (Math.abs(n.x) > Math.abs(n.z) ? sz : sx) < 0.6) continue;
      if (n.dot(d) > 0) n.negate();
      wall = { dist: h.distance, point: h.point.clone(), n: n.clone().setY(0).normalize() };
    }
    let floorY = null;
    if (surfaces.length) {
      r.set(p, d.set(0, -1, 0)); r.near = 0.05; r.far = 4;
      const h = rayHits(r, surfaces).find((h) => h.face && Math.abs(n.copy(h.face.normal).transformDirection(h.object.matrixWorld).y) > 0.6);
      const b = h && this.surfaces.find((y) => y.o === h.object).box;
      if (h && b.max.x - b.min.x >= 1.2 && b.max.z - b.min.z >= 1.2) floorY = h.point.y;
    }
    const out = { wall, floorY };
    this.place.set(keyNew, out);
    return out;
  }

  _network(keyNew) {
    let m = this.mesh.get(keyNew);
    if (!m) {
      this.tex ||= sheenTexture();
      m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -4, side: THREE.DoubleSide }));   // no factor: it grows with the slope, and a sheen seen from its edge was drawn through the roof above it
      m.name = "vaggsken"; m.material.defines = { LIGHT_LAYER: 1 }; m.renderOrder = 4; m.visible = false;
      this.k._scen.add(m); this.mesh.set(keyNew, m);
    }
    return m;
  }


  update(lamps, night) {
    if (!this.k._scen) return;
    this._surfaces();
    const usr = new Set();
    for (const L of lamps) {
      const keyNew = (L.ent || "?") + "|" + L.pos.x.toFixed(2) + "," + L.pos.y.toFixed(2) + "," + L.pos.z.toFixed(2);
      const pl = this._find(keyNew, L.pos), time = L.outdoor ? 0.3 + 0.7 * night : 1, s = Math.sqrt(Math.max(0.05, L.f));
      if (pl.wall) {
        const m = this._network(keyNew + "|v"); usr.add(keyNew + "|v");
        const alongZ = Math.abs(pl.wall.n.x) > Math.abs(pl.wall.n.z);
        const w0 = Math.min(3, Math.max(0.8, 1.7 * s)), w = within(w0, L.rect, pl.wall.point, !alongZ, alongZ), spacing = Math.max(0.15, pl.wall.dist);
        m.position.copy(pl.wall.point).addScaledVector(pl.wall.n, 0.012);
        m.lookAt(m.position.x + pl.wall.n.x, m.position.y, m.position.z + pl.wall.n.z);
        let high = w0 * 1.35;
        if (L.outdoor) {   // it ends under the roof: what stood higher was seen on top of it
          const roof = (pl.roof ??= roofAbove(this.k._data || {}, m.position.x + pl.wall.n.x * 0.1, L.pos.y, m.position.z + pl.wall.n.z * 0.1));
          if (roof < Infinity) { high = Math.min(high, Math.max(high / 2, 2 * (roof - m.position.y))); m.position.y = Math.min(m.position.y, roof - high / 2); }
        }
        m.scale.set(w, high, 1); this.k._snitt?.also(m.material);
        m.material.color.copy(L.colour).multiplyScalar(Math.min(0.9, KW * L.f * time * Math.min(1.4, 0.35 / spacing + 0.6)));
        m.visible = true;
      }
      const floor = L.outdoor ? this.k._data.mark && groundAt(this.k._data, L.pos.x, L.pos.z) : L.floor;
      if (pl.floorY != null && Number.isFinite(floor) && (L.withoutMap || pl.floorY - floor > 0.15) && L.pos.y - pl.floorY < 3.5) {
        const m = this._network(keyNew + "|g"); usr.add(keyNew + "|g");
        const h = Math.max(0.3, L.pos.y - pl.floorY), w = within(Math.min(5, 2.4 * s * Math.sqrt(h + 0.6)), L.rect, L.pos, true, true);
        m.position.set(L.pos.x, pl.floorY + 0.02, L.pos.z); m.rotation.set(-Math.PI / 2, 0, 0);
        m.scale.set(w, w, 1);
        m.material.color.copy(L.colour).multiplyScalar(Math.min(0.8, KG * L.f * time / Math.max(0.6, h * 0.6)));
        m.visible = true;
      }
    }
    for (const [keyNew, m] of this.mesh) if (!usr.has(keyNew)) m.visible = false;
  }

  _away(m) { m.removeFromParent(); m.geometry.dispose(); m.material.dispose(); }
  hide() { for (const m of this.mesh.values()) m.visible = false; }
  moved() { this.place.clear(); }
  close() { for (const m of this.mesh.values()) this._away(m); this.mesh.clear(); if (this.tex) this.tex.dispose(); }
}
