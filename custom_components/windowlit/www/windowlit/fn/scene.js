

import { THREE } from "../overview.js";
import { WallFocus } from "./wall-focus.js";
import { along, aroundPlot, drape, groundRise, slopes } from "./ground-height.js";

const FAR_R = 200, SOFT = 0.8, FOG_NEAR = 60, FOG_FAR = 190, HOME_R = 30;
/** Where the distance fog begins and ends for a camera this far from what it looks at: behind the home, also when a narrow screen needs a camera far away. */
export const fogRange = (dist) => { const near = Math.max(FOG_NEAR, (dist || 0) + HOME_R); return [near, near + FOG_FAR - FOG_NEAR]; };
const GRAPHITE_UP = new THREE.Color(0x0c0b0a), GRAPHITE_DOWNWARD = new THREE.Color(0x2b2520);
const HEMI_NIGHT = new THREE.Color(0x6a655d), HEMI_GROUND_NIGHT = new THREE.Color(0x211c17);
const GRAY = new THREE.Color(0x3a3631), LEG = new THREE.Color(0xd9c9ad), MOON = new THREE.Color(0xd2d4d6);
const CALC_UP = new THREE.Color(0xc3d2dc), CALC_DOWNWARD = new THREE.Color(0xf1ece3);
const DAY_ELEV = 24, DAY_AZ = 215;
const DEPTH = 1.6;
const SHADOW = 0.42;
const KV_R = 50, KV_N = 32, KV_FAR = 0.75;
const KV_GRP = ["surroundings", "grannskapet", "trad_former"];

const SNOW_LAYER = [[0, "#eef3fa"], [0.05, "#dbe4f0"], [0.08, "#3b2d20"]];
const LAYER = [[0, "#3d3a24"], [0.06, "#3b2d20"], [0.42, "#4a3a2a"], [0.5, "#6b6257"], [0.62, "#5d564d"], [0.66, "#45403a"], [1, "#2c2925"]];

export const designOn = (k) => k.getAttribute("data-design") === "2";

export class Scen {
  constructor(k) { this.k = k; this.parts = []; this.walls = new WallFocus(k); }

  static outline(d) {
    if (d.drawn && Array.isArray(d.plotBoundary) && d.plotBoundary.length > 2) return d.plotBoundary;   // the ground of a drawn plot ends here
    if (slopes(d) && Array.isArray(d.mark.outline) && d.mark.outline.length > 2) return d.mark.outline;   // the corners of a slope are not at one height
    const o = (d.object || []).find((x) => x.n === "ground_plot"), p = o && o.d && o.d[0] && o.d[0].p;
    if (p && p.length >= 9) {
      const y0 = p[1], out = [];
      for (let i = 0; i < p.length; i += 3) {
        if (p[i + 1] !== y0) break;
        out.push([p[i] / 100, p[i + 2] / 100]);
      }
      if (out.length >= 3) return out;
    }
    const t = d.mark && d.mark.plot;
    return t ? [[t[0], t[1]], [t[2], t[1]], [t[2], t[3]], [t[0], t[3]]] : null;
  }

  build(d) {
    const k = this.k, scen = k._scen;
    if (!scen) return;
    this.tidy();
    if (d.type === "apartment" || d.mark?.visible === false) return;
    const groundY = (d.mark && d.mark.level) || 0, ring = Scen.outline(d);
    this.far = this.farGround(groundY);
    this.parts.push(this.far);
    if (ring) {
      this.soft = this.softEdge(ring, groundY);
      if (this.soft) this.parts.push(this.soft);
    }
    const s = this.contactShadow(d, groundY); if (s) this.parts.push(s);
    this.kvBuild(ring, groundY);
    this.far.position.set(this.kvC[0], this.far.position.y, this.kvC[1]);
    const [fx, fz] = this.kvC, round = aroundPlot(THREE, d, Array.from({ length: 48 }, (_, i) => [fx + FAR_R * Math.cos(i * Math.PI / 24), fz + FAR_R * Math.sin(i * Math.PI / 24)]), this.far.position.y, { x: fx, z: fz });
    if (round) { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(round.pos, 3)); g.setIndex(round.idx); g.computeVertexNormals(); this.far.geometry.dispose(); this.far.geometry = g; }
    for (const m of this.parts) { scen.add(m); k._allMat && k._allMat.push(m.material); }
  }

  paint(c, snow) {
    const g = c.getContext("2d"), gr = g.createLinearGradient(0, 0, 0, 128);
    for (const [t, f] of snow ? SNOW_LAYER.concat(LAYER.slice(2)) : LAYER) gr.addColorStop(t, f);
    g.fillStyle = gr; g.fillRect(0, 0, 2, 128);
  }

  // the snow on the ground has got its colour for this hour: the edge and the far ground follow, or they glow as a white line round the plot
  groundSync() {
    if (this.far) this.far.material.color.copy(this.groundColour(true));
    if (this.soft) this.soft.material.color.copy(this.groundColour(false));
  }

  snowSync() {
    const on = !!this.k._snow_on;
    if (this._snowPaint === on || !this.secs) return;
    this._snowPaint = on;
    if (this.far) this.far.material.color.copy(this.groundColour(true));
    if (this.soft) this.soft.material.color.copy(this.groundColour(false));
    for (const { c, tex } of this.secs) { this.paint(c, on); tex.needsUpdate = true; }
  }

  section(ring, y) {
    const c = document.createElement("canvas"); c.width = 2; c.height = 128;
    this.paint(c, !!this.k._snow_on);
    const tex = new THREE.CanvasTexture(c);
    (this.secs ||= []).push({ c, tex }); tex.colorSpace = THREE.SRGBColorSpace;
    this.k._textures && this.k._textures.push(tex);
    const pos = [], uv = [], idx = [];
    const yt = y - 0.005, yb = y - DEPTH;
    ring.forEach(([x1, z1], i) => {
      const [x2, z2] = ring[(i + 1) % ring.length], n = pos.length / 3;
      pos.push(x1, yt, z1, x2, yt, z2, x2, yb, z2, x1, yb, z1);
      uv.push(0, 1, 1, 1, 1, 0, 0, 0);
      idx.push(n, n + 2, n + 1, n, n + 3, n + 2);
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx); geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex, roughness: 1, metalness: 0, side: THREE.DoubleSide }));
    m.name = "scen_snitt"; m.receiveShadow = false; m.castShadow = false;
    return m;
  }

  contactShadow(d, y) {
    const b = (d.room || []).map((r) => r.box);
    if (!b.length) return null;
    const x1 = Math.min(...b.map((r) => r[0])), z1 = Math.min(...b.map((r) => r[1])), x2 = Math.max(...b.map((r) => r[2])), z2 = Math.max(...b.map((r) => r[3]));
    const edge = 1.6, w = x2 - x1 + 2 * edge, h = z2 - z1 + 2 * edge;
    const c = document.createElement("canvas"); c.width = 256; c.height = Math.max(32, Math.round(256 * h / w));
    const g = c.getContext("2d"), px = c.width / w;
    g.filter = `blur(${Math.round(edge * px * 0.45)}px)`;
    g.fillStyle = "#000"; g.fillRect(edge * px * 0.75, edge * px * 0.75, c.width - edge * px * 1.5, c.height - edge * px * 1.5);
    const tex = new THREE.CanvasTexture(c);
    this.k._textures && this.k._textures.push(tex);
    const geo = drape(THREE, new THREE.PlaneGeometry(w, h).rotateX(-Math.PI / 2), d, { x: (x1 + x2) / 2, z: (z1 + z2) / 2 });
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0x000000, alphaMap: tex, transparent: true, opacity: SHADOW, depthWrite: false, toneMapped: false }));
    m.position.set((x1 + x2) / 2, y + 0.012, (z1 + z2) / 2);
    m.name = "scen_kontaktskugga"; m.renderOrder = 1;
    return m;
  }

  edge() {
    if (!this.far) return;
    let about = this._about;
    if (!about || !about.parent) about = this._about = this.k._scen && this.k._scen.getObjectByName("omgivning_mark") || null;
    let isVisible = !!about; for (let o = about; isVisible && o; o = o.parent) if (!o.visible) isVisible = false;
    this.far.visible = !isVisible;
    const kv = this.parts.find((m) => m.name === "scen_kvarter"); if (kv) kv.visible = isVisible && !this._kvFar;
  }

  groundColour(far) {
    if (this.k._snow_on) {
      const g = (this.k._snow || []).find((x) => x.m.userData.nameLabel === "mark"), c = g ? g.m.color.clone() : new THREE.Color(0xe6eefa);   // the snow as it is lit now: dimmed at night
      return far ? c.multiplyScalar(0.96) : c;
    }
    const m = (this.k._allMat || []).find((x) => x.userData && x.userData.nameLabel === "mark"), c = m && m.color ? m.color.clone() : new THREE.Color(0x6b7a45);
    return far ? c.multiplyScalar(0.92).lerp(new THREE.Color(0x7d7a62), 0.15) : c;
  }
  farGround(y) {
    const g = new THREE.CircleGeometry(FAR_R, 48); g.rotateX(-Math.PI / 2);
    const m = new THREE.MeshLambertMaterial({ color: this.groundColour(true) });
    const mesh = new THREE.Mesh(g, m); mesh.position.set(this.kvC ? this.kvC[0] : 0, y - 0.08, this.kvC ? this.kvC[1] : 0);
    mesh.name = "scen_fjarrmark"; mesh.receiveShadow = !!this.k._level?.shadows; mesh.castShadow = false; mesh.raycast = () => {};
    return mesh;
  }

  softEdge(outline, y) {
    const d = this.k._data, ring = along(d, outline, { closed: true });
    const n = ring.length, area = ring.reduce((a, [x, z], i) => a + (x * ring[(i + 1) % n][1] - ring[(i + 1) % n][0] * z), 0), sg = area >= 0 ? 1 : -1;
    const pos = [], col = [], nor = [], idx = [];
    for (let i = 0; i < n; i++) {
      const [px, pz] = ring[(i + n - 1) % n], [x, z, h] = ring[i], [qx, qz] = ring[(i + 1) % n];
      const n1 = [-(z - pz), x - px], n2 = [-(qz - z), qx - x], l1 = Math.hypot(...n1) || 1, l2 = Math.hypot(...n2) || 1;
      let nx = n1[0] / l1 + n2[0] / l2, nz = n1[1] / l1 + n2[1] / l2; const l = Math.hypot(nx, nz) || 1; nx = (nx / l) * sg; nz = (nz / l) * sg;
      const k = Math.min(3, 1 / Math.max(0.35, (nx * n1[0] / l1 + nz * n1[1] / l1) * sg));
      const ox = x - nx * SOFT * k, oz = z - nz * SOFT * k;
      pos.push(x, y + 0.012 + h, z, ox, y + 0.012 + groundRise(d, ox, oz), oz);
      col.push(1, 1, 1, 0.9, 1, 1, 1, 0); nor.push(0, 1, 0, 0, 1, 0);
      const a = i * 2, b = ((i + 1) % n) * 2; idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
    // the top must be the front face: otherwise it is lit from below and turns dark
    const [i0, i1, i2] = idx, up = (pos[i2 * 3] - pos[i0 * 3]) * (pos[i1 * 3 + 2] - pos[i0 * 3 + 2]) - (pos[i1 * 3] - pos[i0 * 3]) * (pos[i2 * 3 + 2] - pos[i0 * 3 + 2]);
    if (up < 0) for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]];
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 4)); geo.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); geo.setIndex(idx);
    // lit like the grass: an unlit colour glowed as a white band around the plot at dusk and at night
    const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: this.groundColour(false), vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    m.name = "scen_mjukkant"; m.receiveShadow = !!(this.k._level && this.k._level.shadows); m.raycast = () => {}; m.renderOrder = 1; return m;
  }

  fog(down) {
    const sc = this.k._scen; if (!sc || !this.far) return;
    if (!sc.fog) { sc.fog = new THREE.Fog(0xffffff, FOG_NEAR, FOG_FAR); this.baseFog = sc.fog; }
    if (this.fogOn !== sc) {   // before each picture, after what others do there (surfaces.js, idle-card.js)
      const before = sc.onBeforeRender; this.fogOn = sc;
      sc.onBeforeRender = (...a) => { before?.apply(sc, a); const f = this.baseFog, to = this.k._controls?.target; if (f && sc.fog === f && to) [f.near, f.far] = fogRange(a[2].position.distanceTo(to)); };
    }
    if (sc.fog === this.baseFog) sc.fog.color.copy(down);
    if (this.far) this.far.material.color.copy(this.groundColour(true));
    if (this.soft) this.soft.material.color.copy(this.groundColour(false));
  }

  kvBuild(ring, y) {
    const c = ring ? ring.reduce((a, [x, z]) => [a[0] + x / ring.length, a[1] + z / ring.length], [0, 0]) : [0, 0], st = 2 * Math.PI / KV_N, kr = [];
    this.kvC = c; this.kvPlan = []; this.kvK = []; this._kvFar = undefined;
    for (let i = 0; i < KV_N; i++) {
      const a = i * st, x = Math.cos(a), z = Math.sin(a), b = a + st / 2, r = KV_R / Math.cos(st / 2);
      this.kvK.push(KV_R + x * c[0] + z * c[1]); this.kvPlan.push(new THREE.Plane(new THREE.Vector3(-x, 0, -z), this.kvK[i]));
      kr.push([c[0] + Math.cos(b) * r, c[1] + Math.sin(b) * r]);
    }
    const m = this.section(kr, y - 0.16); m.name = "scen_kvarter"; m.visible = false; this.parts.push(m);
  }

  block() {
    const k = this.k, t = k._controls && k._controls.target; if (!t || !this.kvPlan || !k._scen) return;
    if (k._renderer) k._renderer.localClippingEnabled = true;
    let fresh = false;
    for (const g of k._scen.children) {
      if (!KV_GRP.includes(g.name) || g.userData.kv === g.children.length) continue;
      g.userData.kv = g.children.length; fresh = true;
      g.traverse((o) => { for (const m of [].concat(o.material || [])) if (!(o.isSprite && m.depthTest === false) && m.clippingPlanes !== this.kvPlan) {
         m.clippingPlanes = this.kvPlan; m.clipShadows = true; m.needsUpdate = true; } });
    }
    const far = Math.hypot(t.x - this.kvC[0], t.z - this.kvC[1]) > KV_FAR * KV_R;
    if (far !== this._kvFar) { this._kvFar = far; this.kvPlan.forEach((p, i) => { p.constant = this.kvK[i] + (far ? 1e6 : 0); }); fresh = true; }
    if (fresh) this.edge();
  }

  bright() { return this.k.getAttribute("data-tema") === "bright"; }
  daylight(elev, az) {
    if (!this.bright() || elev >= DAY_ELEV) return [elev, az];
    return [DAY_ELEV, elev > 5 ? az : DAY_AZ];
  }

  skyDome(up, downward, day, dusk) {
    this.edge();
    const n = (1 - day) * (1 - 0.5 * dusk);
    up.lerp(GRAPHITE_UP, 0.92 * n); downward.lerp(GRAPHITE_DOWNWARD, 0.85 * n);
    if (this.bright()) { up.lerp(CALC_UP, 0.5); downward.lerp(CALC_DOWNWARD, 0.6); }
    this.fog(downward);
  }
  hemi(h, day) {
    h.color.lerp(HEMI_NIGHT, 0.7 * (1 - day)); h.groundColor.lerp(HEMI_GROUND_NIGHT, (this.k._snow_on ? 0.2 : 0.7) * (1 - day));
    if (this.k._moon) this.k._moon.color.setHex(0xbfcfff).lerp(MOON, 0.6);
  }

  focus(g, selectedHas, selected, hov, c, i, dim, turnOn) {
    if (selected && !turnOn) return [LEG, Math.max(i, 0.45), dim];
    const f = this.focusGrad(selectedHas);
    if (f <= 0 || selected || hov || !g.group) return [c, i, dim];
    return [new THREE.Color(c).lerp(GRAY, 0.6 * f), i * (1 - 0.7 * f), dim * (1 - 0.45 * f)];
  }

  focusWalls() { this.walls.update(this.focusGrad(!!this.k._selected)); }

  focusGrad(selectedHas) {
    const now = performance.now();
    if (this._fv === undefined) this._fv = selectedHas;
    if (selectedHas !== this._fv) {
      this._fv = selectedHas;
      const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
      this._ft0 = reduced ? -1e9 : now;
      if (!reduced) {
        const k = this.k, drawing = () => k.isConnected && (k._floorColor(), k._drawNow()), step = () => { drawing(); performance.now() - this._ft0 < 250 && requestAnimationFrame(step); };
        requestAnimationFrame(step); setTimeout(drawing, 280);
      }
    }
    const p = Math.min(1, Math.max(0, (now - (this._ft0 || -1e9)) / 250)), e = 1 - Math.pow(1 - p, 3);
    return selectedHas ? e : 1 - e;
  }

  tidy() {
    this.walls.away();
    if (this.baseFog && this.k._scen?.fog === this.baseFog) this.k._scen.fog = null;
    this.baseFog = this.far = this.soft = null;
    for (const m of this.parts) { m.parent && m.parent.remove(m); m.geometry.dispose(); m.material.map && m.material.map.dispose(); m.material.alphaMap && m.material.alphaMap.dispose(); m.material.dispose(); }
    this.parts = []; this.secs = []; this._snowPaint = undefined;
  }
}
