

import { THREE, data, release, glowTex } from "../overview.js";
import { mergeStill } from "./merge-still.js";
import { showStreets, hideStreets, snowOnStreets, upright } from "./streets.js";
import { streetLevel } from "./street-level.js";
import { blockWindows } from "./block-windows.js";
import { under } from "./studio.js";

const WALL_H = 2.9, OUTBUILDING_H = 2.4, LOW_H = 2.6;
const SLOPE = Math.tan(27 * Math.PI / 180), OUTBUILDING_TILT = Math.tan(18 * Math.PI / 180);
const TILT = 0.14;   // radians, a roof that falls to one side
const FACADE = ["#8c2a1f", "#e9e4d6", "#d9c27a", "#9aa3a6", "#6f7f6a", "#c9cfd2", "#7d5a45", "#b5452f"];
const PLASTER = ["#cfc6b4", "#b9b2a6", "#c7b39a", "#a9aeb0", "#b98f78"];   // blocks of flats
const ROOF_F = ["#2f3237", "#4a3b36", "#3b4046", "#5a2e28"];
const HEDGE = { h: 1.8, b: 1.0 };
const LANTERN = { spacing: 32, h: 5.2 };
const ON = 0.45;
const hash = (s) => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
const noneHit = () => {};

function distance(x, z, p) {
  let b = Infinity;
  for (let i = 1; i < p.length; i++) {
    const [ax, az] = p[i - 1], [cx, cz] = p[i], dx = cx - ax, dz = cz - az, l2 = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2));
    b = Math.min(b, Math.hypot(x - ax - t * dx, z - az - t * dz));
  }
  return b;
}

export function glow() {
  return glowTex([[0, "rgba(255,214,150,1)"], [0.35, "rgba(255,190,110,0.45)"], [1, "rgba(255,170,80,0)"]]);
}

/** The wall goes up into a flat or sloping roof all the way round. With a level top the high side of the roof hangs in the air. The roof is 0.18 thick with its middle 0.1 over the wall. */
function meetRoof(g, high, tilt, across) {
  const p = g.attributes.position, t = Math.tan(tilt);
  for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) p.setY(i, high / 2 + 0.1 - 0.05 / Math.cos(tilt) + (across ? -p.getZ(i) : p.getX(i)) * t);
  g.computeVertexNormals();
}

export default {
  start(ctx) {
    this.k = ctx.card; this.k._neighbourVision(true); this.k._pSam?.again();
    const d = data(this.k);
    if (!d.neighbours && !d.roads) return;
    this.build(d);
    this.instant();
  },
  mat(nameLabel, colour) {
    const eg = { color: colour, side: THREE.DoubleSide };
    return this.k._real ? this.k._real.material(nameLabel, eg) : new THREE.MeshLambertMaterial(eg);
  },
  build(d) {
    const k = this.k, g0 = streetLevel(k._data), shadow = !!k._level.shadows;
    const grp = new THREE.Group(); grp.name = "grannskapet"; this.grp = grp;
    this.roof = [];

    const kinds = new Map();   // one material for each surface and colour, so that the houses of a street can be drawn together
    const same = (nameLabel, colour) => { const id = nameLabel + "|" + colour; if (!kinds.has(id)) kinds.set(id, this.mat(nameLabel, colour)); return kinds.get(id); };
    for (const h of d.neighbours || []) {
      const r = hash(h.id), hg = new THREE.Group(); hg.name = "granne_" + h.id; hg.userData.nameLabel = h.nameLabel;
      const facade = same(h.mat || "shed", h.colour || (h.ring ? PLASTER[r % PLASTER.length] : h.dwelling ? FACADE[r % FACADE.length] : FACADE[(r >> 3) % 3 ? 0 : 1]));
      const gable = h.gable && h.gable !== h.colour ? same("shed", h.gable) : facade;
      const roofM = same("roof", h.roof || ROOF_F[(r >> 5) % ROOF_F.length]); if (!this.roof.includes(roofM)) { roofM.userData.baseColor = roofM.color.clone(); this.roof.push(roofM); }
      if (h.ring) {   // a block of flats has the outline of the map and a flat roof
        const block = new THREE.Mesh(upright(h.ring, h.high), [roofM, facade]); block.position.y = g0; hg.add(block);
      } else for (const [cx, cz, L, W, a] of h.parts) {
        const narrow = Math.min(L, W) < 3, flat = narrow || h.roofType === "monoPitch", vh = narrow ? LOW_H : h.dwelling ? WALL_H : OUTBUILDING_H;
        const wall = new THREE.Mesh(new THREE.BoxGeometry(L, vh, W), facade); if (flat) meetRoof(wall.geometry, vh, narrow ? 0 : TILT, L >= W);
        wall.position.set(cx, g0 + vh / 2, cz); wall.rotation.y = -a; hg.add(wall);
        let roof;
        if (flat) {

          roof = new THREE.Mesh(new THREE.BoxGeometry(L + 0.4, 0.18, W + 0.4), roofM);
          if (!narrow) { if (L >= W) roof.geometry.rotateX(TILT); else roof.geometry.rotateZ(TILT); }
        } else {

          const lang = L >= W, len = (lang ? L : W) + 0.8, br = (lang ? W : L) / 2 + 0.4, th = br * (h.dwelling ? SLOPE : OUTBUILDING_TILT);
          const sk = new THREE.Shape(); sk.moveTo(-br, 0); sk.lineTo(br, 0); sk.lineTo(0, th); sk.closePath();
          const geo = new THREE.ExtrudeGeometry(sk, { depth: len, bevelEnabled: false }); geo.translate(0, 0, -len / 2);
          if (lang) geo.rotateY(Math.PI / 2);
          roof = new THREE.Mesh(geo, [gable, roofM]);
        }
        roof.position.set(cx, g0 + vh + (flat ? 0.1 : -0.05), cz); roof.rotation.y = -a; hg.add(roof);
      }
      hg.traverse((o) => { if (o.isMesh) { o.name = "house_next_door"; o.castShadow = shadow; o.receiveShadow = shadow; o.raycast = noneHit; } });
      grp.add(hg);
    }
    const roads = (d.roads || []).filter((v) => v.p && v.p.length > 1);

    const hedgeParts = (h) => { const p = h.hedge || []; return Array.isArray(p[0] && p[0][0]) ? p : [p]; };
    const hedges = (d.neighbours || []).flatMap(hedgeParts).filter((p) => p.length > 1);
    const iOther = (x, z, v, margin) => roads.some((w) => w !== v && distance(x, z, w.p) < w.width / 2 + margin);

    this.hedgeM = this.mat("vaxt_hack", "#3e6a30"); this.hedgeM.userData.baseColor = this.hedgeM.color.clone();
    for (const p of hedges) {
      for (let i = 1; i < p.length; i++) {
        const [ax, az] = p[i - 1], [cx, cz] = p[i], l = Math.hypot(cx - ax, cz - az);
        if (l < 0.05) continue;
        const m = new THREE.Mesh(new THREE.BoxGeometry(l + 0.3, HEDGE.h, HEDGE.b), this.hedgeM);
        m.position.set((ax + cx) / 2, g0 + HEDGE.h / 2, (az + cz) / 2); m.rotation.y = -Math.atan2(cz - az, cx - ax);
        m.name = "hedge"; m.castShadow = shadow; m.receiveShadow = shadow; m.raycast = noneHit; grp.add(m);
      }
    }

    this.glowTex = glow();
    const postM = this.mat("steel", "#6d737a");
    this.mainM = new THREE.MeshBasicMaterial({ color: 0x3a3d42 });
    this.sheenM = new THREE.SpriteMaterial({ map: this.glowTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 });
    this.poleM = new THREE.MeshBasicMaterial({ map: this.glowTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 });
    for (const m of [this.sheenM, this.poleM]) m.defines = { LIGHT_LAYER: 1 };   // scene-look.js
    const postGeo = new THREE.CylinderGeometry(0.06, 0.09, LANTERN.h, 8), armGeo = new THREE.CylinderGeometry(0.035, 0.035, 1.1, 6).rotateZ(Math.PI / 2);
    const hoodGeo = new THREE.BoxGeometry(0.55, 0.14, 0.26), poleGeo = new THREE.PlaneGeometry(9, 9).rotateX(-Math.PI / 2);
    this.lanterns = 0;

    const lantern = (px, pz, mx, mz) => {
      const lg = new THREE.Group(); lg.name = "gatlykta"; lg.position.set(px, g0, pz); lg.rotation.y = Math.atan2(-mz, mx);
      const st = new THREE.Mesh(postGeo, postM); st.position.y = LANTERN.h / 2; st.castShadow = shadow; lg.add(st);
      const arm = new THREE.Mesh(armGeo, postM); arm.position.set(0.5, LANTERN.h - 0.05, 0); lg.add(arm);
      const hood = new THREE.Mesh(hoodGeo, this.mainM); hood.position.set(1.0, LANTERN.h - 0.12, 0); lg.add(hood);
      const sheen = new THREE.Sprite(this.sheenM); sheen.position.set(1.0, LANTERN.h - 0.3, 0); sheen.scale.set(2.2, 2.2, 1); lg.add(sheen);
      const pole = new THREE.Mesh(poleGeo, this.poleM); pole.position.set(1.0, -0.08, 0); pole.renderOrder = 2; pole.name = "street_light_pool"; lg.add(pole);
      lg.traverse((o) => { o.raycast = noneHit; });
      grp.add(lg); this.lanterns++;
    };
    if (d.lanterns && d.lanterns.length) {

      for (const l of d.lanterns) lantern(l.x, l.z, l.against[0], l.against[1]);
    } else {

      for (const v of roads) {
        let rest = LANTERN.spacing / 2;
        for (let i = 1; i < v.p.length; i++) {
          const [ax, az] = v.p[i - 1], [cx, cz] = v.p[i], dx = cx - ax, dz = cz - az, l = Math.hypot(dx, dz);
          if (l < 0.05) continue;
          let s = rest;
          for (; s < l; s += LANTERN.spacing) {
            const t = s / l, ux = dx / l, uz = dz / l, out = v.width / 2 + 0.9;
            const px = ax + dx * t - uz * out, pz = az + dz * t + ux * out;
            if (iOther(px, pz, v, 1.5) || hedges.some((p) => distance(px, pz, p) < 1.5)) continue;
            lantern(px, pz, uz, -ux);
          }
          rest = s - l;
        }
      }
    }
    mergeStill(grp);
    const rings = (l) => (Array.isArray(l[0][0]) ? l : [l]), own = d.own && under(k._data) - g0 > 3 ? rings(d.own).map((ring) => ({ ring, from: g0, to: under(k._data) })) : [];
    this.panes = blockWindows([...own, ...(d.neighbours || []).filter((h) => h.ring).flatMap((h) => rings(h.ring).map((ring) => ({ ring, from: g0, to: g0 + h.high })))]);
    if (this.panes) grp.add(this.panes);
    k._scen.add(grp); showStreets(k, "surroundings", roads);
    this.litS = -1; this.snowS = null;
    k._drawNow();
  },

  instant() {
    const k = this.k; if (!this.grp || !k) return;
    const goal = (k._night || 0) > ON ? 1 : 0;
    let modified = snowOnStreets(k);
    if (goal !== this.litS) {
      this.litS = goal; this.panes?.userData.light(goal);
      this.mainM.color.set(goal ? 0xffe2b0 : 0x3a3d42);
      this.sheenM.opacity = goal ? 0.9 : 0; this.poleM.opacity = goal ? 0.55 : 0;
      modified = true;
    }
    const snow = !!k._snow_on;
    if (snow !== this.snowS) {
      this.snowS = snow;
      for (const m of this.roof) m.color.copy(m.userData.baseColor).lerp(new THREE.Color(0xf4f7fb), snow ? 0.85 : 0);
      this.hedgeM.color.copy(this.hedgeM.userData.baseColor).lerp(new THREE.Color(0x6f655b), snow ? 0.8 : 0);
      modified = true;
    }
    if (modified) k._drawNow();
  },
  stop() {
    if (this.k) this.k._neighbourVision(false);
    if (this.grp) { release(this.grp); this.grp = null; hideStreets(this.k, "surroundings"); }
    if (this.glowTex) { this.glowTex.dispose(); this.glowTex = null; }
    this.roof = []; this.panes = null;
  },
};
