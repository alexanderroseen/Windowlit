

import { THREE } from "../overview.js";
import { RoomFill } from "./room-fill.js";
import { ASIDE } from "./room-flow.js";
import { WallFocus } from "./wall-focus.js";
import { along, aroundPlot, drape, groundRise, slopes } from "./ground-height.js";
import { isCut, paintTurf, plotCut } from "./plot-cut.js";
import { refit } from "./plot-fit.js";
import { inStudio, studioColours, under } from "./studio.js";

const FAR_R = 200, SOFT = 0.8, WHOLE = 0.4, UNDER = 0.05, FOG_NEAR = 60, FOG_FAR = 140, HOME_R = 30;
/** Where the distance fog begins and ends for a camera this far from what it looks at: behind the home, also when a narrow screen needs a camera far away. */
const CLOUDS = { up: [new THREE.Color(0x11141a), new THREE.Color(0xa3aeb8)], down: [new THREE.Color(0x1c2027), new THREE.Color(0xc6cdd2)] };
/** Clouds take the blue out of the sky, from a little more than half clouded. The pictures of the home and the themes with a look of their own keep theirs. */
export function greySky(k, up, down, day) {
  const g = k._pictureMoon || k._lookIs || k._dygnGrad ? 0 : Math.min(1, Math.max(0, ((k._cloud || 0) - 0.5) / 0.4)) * 0.85; if (!g) return;
  up.lerp(CLOUDS.up[0].clone().lerp(CLOUDS.up[1], day), g); down.lerp(CLOUDS.down[0].clone().lerp(CLOUDS.down[1], day), g);
}
/** Fog in the weather: the home can be seen through it, the street behind it hardly. d = from the eye to what it looks at, in metres. */
export const mistRange = (d) => [d * 0.45, d * 2.1 + 6];
export const fogRange = (dist) => { const near = Math.max(FOG_NEAR, (dist || 0) + HOME_R); return [near, near + FOG_FAR - FOG_NEAR]; };
const GRAPHITE_UP = new THREE.Color(0x0c0b0a), GRAPHITE_DOWNWARD = new THREE.Color(0x2b2520);
const HEMI_NIGHT = new THREE.Color(0x6a655d), HEMI_GROUND_NIGHT = new THREE.Color(0x211c17);
const LEG = new THREE.Color(0xd9c9ad), MOON = new THREE.Color(0xd2d4d6);
const CALC_UP = new THREE.Color(0xc3d2dc), CALC_DOWNWARD = new THREE.Color(0xf1ece3);
const DAY_ELEV = 24, DAY_AZ = 215;
const SHADOW = 0.42;
export const designOn = (k) => k.getAttribute("data-design") === "2";

export class Scen {
  constructor(k) { this.k = k; this.parts = []; this.walls = new WallFocus(k); this.fill = new RoomFill(k); }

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
    if (d.type === "apartment" && (this.foot = this.contactShadow(d, under(d)))) { this.parts.push(this.foot); scen.add(this.foot); this.foot.visible = inStudio(k); }
    if (d.type === "apartment" || d.mark?.visible === false) return;
    const groundY = (d.mark && d.mark.level) || 0, ring = Scen.outline(d);
    this.far = this.farGround(groundY);
    this.parts.push(this.far);
    if (ring) {
      this.soft = this.softEdge(ring, groundY);
      if (this.soft) this.parts.push(this.soft);
    }
    const s = this.contactShadow(d, groundY); if (s) this.parts.push(s);
    this.side = plotCut(d, groundY); if (this.side) this.parts.push(this.side);
    const [fx, fz] = ring ? ring.reduce((a, [x, z]) => [a[0] + x / ring.length, a[1] + z / ring.length], [0, 0]) : [0, 0];
    this.far.position.set(fx, this.far.position.y, fz);
    const round = aroundPlot(THREE, d, Array.from({ length: 48 }, (_, i) => [fx + FAR_R * Math.cos(i * Math.PI / 24), fz + FAR_R * Math.sin(i * Math.PI / 24)]), this.far.position.y, { x: fx, z: fz });
    if (round) { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(round.pos, 3)); g.setIndex(round.idx); g.computeVertexNormals(); this.far.geometry.dispose(); this.far.geometry = g; }
    for (const m of this.parts) { scen.add(m); k._allMat && k._allMat.push(m.material); }
  }

  // the snow on the ground has got its colour for this hour: the edge and the far ground follow, or they glow as a white line round the plot
  groundSync() {
    if (this.far) this.far.material.color.copy(this.groundColour(true));
    if (this.soft) this.soft.material.color.copy(this.groundColour(false));
    if (this.side?.visible) paintTurf(this.side, this.groundColour(false));
  }

  snowSync() {
    const on = !!this.k._snow_on;
    if (this._snowPaint === on || !this.far) return;
    this._snowPaint = on;
    if (this.far) this.far.material.color.copy(this.groundColour(true));
    if (this.soft) this.soft.material.color.copy(this.groundColour(false));
  }

  contactShadow(d, y) {
    const b = (d.room || []).map((r) => r.box);
    if (!b.length) return null;
    const x1 = Math.min(...b.map((r) => r[0])), z1 = Math.min(...b.map((r) => r[1])), x2 = Math.max(...b.map((r) => r[2])), z2 = Math.max(...b.map((r) => r[3]));
    const edge = 1.6, w = x2 - x1 + 2 * edge, h = z2 - z1 + 2 * edge;
    const c = document.createElement("canvas"); c.width = 256; c.height = Math.max(32, Math.round(256 * h / w));
    const g = c.getContext("2d"), px = c.width / w;
    g.fillStyle = "#000"; g.fillRect(0, 0, c.width, c.height);   // the mask reads how light a point is, not how see-through
    g.filter = `blur(${Math.round(edge * px * 0.45)}px)`;
    g.fillStyle = "#fff"; for (const r of b) g.fillRect((r[0] - x1 + edge * 0.75) * px, (r[1] - z1 + edge * 0.75) * px, (r[2] - r[0] + edge * 0.5) * px, (r[3] - r[1] + edge * 0.5) * px);   // room by room: a house with a corner cut out has no shadow in the corner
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
    let isVisible = !!about, top = about; for (let o = about; isVisible && o; o = o.parent) { top = o; if (!o.visible) isVisible = false; }
    if (isVisible && top !== this.k._scen) isVisible = false;   // the streets were taken away
    const cut = !!this.side && isCut(this.k, isVisible); this.far.visible = !isVisible && !cut; if (this.soft) this.soft.visible = !cut;
    if (!this.side) return; this.side.visible = cut; if (cut) paintTurf(this.side, this.groundColour(false));
    for (const o of this.wood?.children || []) if (/^skog_/.test(o.name)) o.layers.set(cut ? 31 : 0);   // the forest stands outside the plot. No camera sees layer 31, and the snow on it keeps its own on and off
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
    const mesh = new THREE.Mesh(g, m); mesh.position.y = y - 0.08;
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
      const wx = x + (ox - x) * WHOLE, wz = z + (oz - z) * WHOLE;   // whole for the first part, so that the step down to the ground outside is not seen through it as a line round the plot. It begins a little inside the edge, or the edge itself is a hair line
      pos.push(x + nx * UNDER * k, y + 0.012 + h, z + nz * UNDER * k, wx, y + 0.012 + groundRise(d, wx, wz), wz, ox, y + 0.012 + groundRise(d, ox, oz), oz);
      col.push(1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0); nor.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
      const a = i * 3, b = ((i + 1) % n) * 3; for (const o of [0, 1]) idx.push(a + o, a + o + 1, b + o, b + o, a + o + 1, b + o + 1);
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
    const sc = this.k._scen; if (!sc || (!this.far && !sc.children.some((o) => o.name === "surroundings"))) return;   // a flat has a haze only where it has a street
    if (!sc.fog) { sc.fog = new THREE.Fog(0xffffff, FOG_NEAR, FOG_FAR); this.baseFog = sc.fog; }
    if (this.fogOn !== sc) {   // before each picture, after what others do there (surfaces.js, idle-card.js)
      const before = sc.onBeforeRender; this.fogOn = sc;
      sc.onBeforeRender = (...a) => { before?.apply(sc, a); const f = this.baseFog, to = this.k._controls?.target; if (f && sc.fog === f && to) { const d = a[2].position.distanceTo(to); [f.near, f.far] = this.k._weatherCriterion === "fog" && !this.k._pictureMoon && !this.k._lookIs ? mistRange(d) : fogRange(d); } };
    }
    if (sc.fog === this.baseFog) sc.fog.color.copy(down);
    if (this.far) this.far.material.color.copy(this.groundColour(true));
    if (this.soft) this.soft.material.color.copy(this.groundColour(false));
  }

  /** Before every picture. The neighbourhood is always whole: it is never cut to an island round the plot, whatever the camera looks at. Only without a neighbourhood the plot is a piece of its own (plot-cut.js). */
  block() {
    const k = this.k, studio = inStudio(k); if (this.foot) this.foot.visible = studio && !k._plan2d && !k._view2d;   // the plan is the same as in the quick card
    if (k._scen && studio !== !!this._studio) { this._studio = studio; queueMicrotask(() => k._scen && k._apply?.()); }   // a walk began or ended: the sky takes over, or gives way
    if (!this.far || !k._scen) return;
    if (k._renderer) k._renderer.localClippingEnabled = true;
    const about = k._scen.getObjectByName("surroundings") || null, n = about ? about.children.length : 0;
    const wood = this.side && k._scen.children.find((o) => o.name === "trad_former") || null, trees = wood ? wood.children.length : 0, free = !!this.side && isCut(k, false);
    if (about !== this._near || n !== this._nearN || wood !== this.wood || trees !== this._trees || free !== this._free) { this._near = about; this._nearN = n; this.wood = wood; this._trees = trees; this._free = free; this.edge(); refit(k); }   // the streets have come or gone: the ground of the card steps aside or takes over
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
    greySky(this.k, up, downward, day); if ((this._studio = inStudio(this.k))) studioColours(up, downward, day, dusk);
    this.fog(downward);
  }
  hemi(h, day) {
    h.color.lerp(HEMI_NIGHT, 0.7 * (1 - day)); h.groundColor.lerp(HEMI_GROUND_NIGHT, (this.k._snow_on ? 0.2 : 0.7) * (1 - day));
    if (this.k._moon) this.k._moon.color.setHex(0xbfcfff).lerp(MOON, 0.6);
  }

  focus(g, selectedHas, selected, hov, c, i, dim, turnOn) {
    if (this.k._lookIs?.pick) { this.focusGrad(selectedHas); return [c, i, dim]; }
    if (selected && !turnOn) return [LEG, Math.max(i, 0.45), dim];
    const f = this.focusGrad(selectedHas);
    if (f <= 0 || selected || hov || !g.group) return [c, i, dim];
    return [new THREE.Color(c).lerp(ASIDE.gray, ASIDE.tint * f), i * (1 - ASIDE.light * f), dim * (1 - ASIDE.dim * f)];
  }

  /* Focus and Focus green show the chosen room in the surfaces themselves (room-pick.js) */
  focusWalls() { const f = this.k._lookIs?.pick ? 0 : this.focusGrad(!!this.k._selected); this.walls.update(f); this.fill.update(f); }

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
    this.baseFog = this.far = this.soft = this.side = this.wood = this.foot = null;
    for (const m of this.parts) { m.parent && m.parent.remove(m); m.geometry.dispose(); m.material.map && m.material.map.dispose(); m.material.alphaMap && m.material.alphaMap.dispose(); m.material.dispose(); }
    this.parts = []; this._near = this._snowPaint = this._free = undefined;
  }
}
