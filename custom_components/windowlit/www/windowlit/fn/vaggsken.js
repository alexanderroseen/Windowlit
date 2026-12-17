// N9 L4 (LJN-6/19/20): väggsken och däckljus för tända lampor som inte har ett riktigt ljus just nu.
// Låg/Medel har inga punktljus och Hög/Ultra har en budget (fn/ljusbudget.js): de lampor som blir utan riktigt ljus fick bara
// glorian och golvkartan, så väggen bakom en vägglykta var mörk på Låg men upplyst på Hög. Här får varje sådan lampa ett mjukt
// sken på närmaste vägg (hittas med en stråle, en gång per lampa och läge) och, om den står över en upphöjd yta (altandäck, trappa,
// spadäck) som golvkartan på marknivå inte når (LJN-20), en ljuspöl där. Styrkan följer lumen (ljusFaktor) som de riktiga ljusen,
// så att summan blir ungefär densamma på alla nivåer (scripts/ljusprov.py --design). Bara med designflaggan.
// Laddas statiskt av fn/lampor3d.js; publicera_3dkort.py sätter ?v= på importen.
import * as THREE from "../three.module.min.js";
import { glowTex } from "../oversikt.js";

const KW = 0.55, KG = 0.45;   // väggens och däckets styrka vid faktor 1 (vägglykta 400 lm på 100 %), kalibrerat mot Hög i ljusprovet
const WHEN = 0.9;              // längsta avstånd till väggen (m)
const EXCLUDE = /armatur|lamp|lykta|glas|spot|list|slinga|kagel|halo|sken|ljuskarta|fonster|glod/i;

function sheenTexture() {   // mjuk, ingen hård kärna: väggen lyses, lampan själv har glorian
  return glowTex([[0, "rgba(255,255,255,1)"], [0.3, "rgba(255,255,255,0.62)"], [0.65, "rgba(255,255,255,0.18)"], [1, "rgba(255,255,255,0)"]]);
}

const within = (w, r, p, x, z) => r ? 2 * Math.max(0, Math.min(w / 2, x ? Math.min(p.x - r[0], r[2] - p.x) : w, z ? Math.min(p.z - r[1], r[3] - p.z) : w)) : w;   // LJN-26: inte ut genom väggen

export class WallSheen {
  constructor(card) { this.k = card; this.mesh = new Map(); this.place = new Map(); this.scen = null; this.surfaces = null; this.ray = new THREE.Raycaster(); }

  _surfaces() {   // väggar och golv som kan träffas: ogenomskinliga nät, inte lampornas egna delar eller ljusbilder
    if (this.surfaces && this.scen === this.k._scen) return this.surfaces;
    this.scen = this.k._scen; this.surfaces = []; this.place.clear();
    for (const m of this.mesh.values()) this._away(m);
    this.mesh.clear();
    this.scen.updateMatrixWorld(true);
    this.scen.traverse((o) => {
      if (!o.isMesh || o.isInstancedMesh || !o.geometry || !o.geometry.attributes.position) return;
      const ma = Array.isArray(o.material) ? o.material[0] : o.material;
      if (!ma || ma.transparent || ma.blending === THREE.AdditiveBlending || EXCLUDE.test(o.name || "") || EXCLUDE.test((o.parent && o.parent.name) || "")) return;
      this.surfaces.push({ o, box: new THREE.Box3().setFromObject(o) });
    });
    return this.surfaces;
  }

  // var lampan har sin vägg och sin yta under sig (sparas per lampa och läge; flyttas lampan räknas det om)
  _find(keyNew, p) {
    const k = this.place.get(keyNew); if (k) return k;
    const near = new THREE.Box3(new THREE.Vector3(p.x - WHEN, p.y - 4, p.z - WHEN), new THREE.Vector3(p.x + WHEN, p.y + 0.5, p.z + WHEN));
    const surfaces = this._surfaces().filter((y) => y.box.intersectsBox(near)).map((y) => y.o);
    const r = this.ray, n = new THREE.Vector3(), d = new THREE.Vector3();
    let wall = null;
    for (let i = 0; i < 8 && surfaces.length; i++) {
      d.set(Math.cos(i * Math.PI / 4), 0, Math.sin(i * Math.PI / 4));
      r.set(p, d); r.near = 0.02; r.far = WHEN;
      const h = r.intersectObjects(surfaces, false).find((h) => h.face);
      if (!h || wall && h.distance >= wall.dist) continue;
      n.copy(h.face.normal).transformDirection(h.object.matrixWorld);
      if (Math.abs(n.y) > 0.4) continue;
      const b = this.surfaces.find((y) => y.o === h.object).box, sx = b.max.x - b.min.x, sz = b.max.z - b.min.z;
      if (b.max.y - b.min.y < 0.6 || (Math.abs(n.x) > Math.abs(n.z) ? sz : sx) < 0.6) continue;   // en stolpe eller ett räcke är ingen vägg: skenet skulle sväva i luften
      if (n.dot(d) > 0) n.negate();
      wall = { dist: h.distance, point: h.point.clone(), n: n.clone().setY(0).normalize() };
    }
    let floorY = null;
    if (surfaces.length) {
      r.set(p, d.set(0, -1, 0)); r.near = 0.05; r.far = 4;
      const h = r.intersectObjects(surfaces, false).find((h) => h.face && Math.abs(n.copy(h.face.normal).transformDirection(h.object.matrixWorld).y) > 0.6);
      const b = h && this.surfaces.find((y) => y.o === h.object).box;
      if (h && b.max.x - b.min.x >= 1.2 && b.max.z - b.min.z >= 1.2) floorY = h.point.y;   // ett trappsteg eller en tröskel är inget däck
    }
    const out = { wall, floorY };
    this.place.set(keyNew, out);
    return out;
  }

  _network(keyNew) {
    let m = this.mesh.get(keyNew);
    if (!m) {
      this.tex ||= sheenTexture();
      m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, side: THREE.DoubleSide }));
      m.name = "vaggsken"; m.renderOrder = 4; m.visible = false;
      this.k._scen.add(m); this.mesh.set(keyNew, m);
    }
    return m;
  }

  // lampor: [{ ent, pos (Vector3), farg (Color), f (ljusFaktor), ute, golv, utanKarta, rect }], natt 0–1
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
        m.scale.set(w, w0 * 1.35, 1);
        m.material.color.copy(L.colour).multiplyScalar(Math.min(0.9, KW * L.f * time * Math.min(1.4, 0.35 / spacing + 0.6)));   // närmare väggen = starkare, men aldrig mättat
        m.visible = true;
      }
      const floor = L.outdoor ? this.k._data.mark?.level : L.floor;
      if (pl.floorY != null && Number.isFinite(floor) && (L.withoutMap || pl.floorY - floor > 0.15) && L.pos.y - pl.floorY < 3.5) {   // upphöjd yta, eller en ytterlampa under tak inom ett rums ruta: kartan når inte dit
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
  moved() { this.place.clear(); }   // en lampa eller väggarna har flyttats: leta om
  close() { for (const m of this.mesh.values()) this._away(m); this.mesh.clear(); if (this.tex) this.tex.dispose(); }
}
