

import * as THREE from "../three.module.min.js";
import { partsOf } from "./string-shape.js";
import { character, cloth } from "../overview.js";

export function dependencies() {}
const LINE = /slinga|list|string|strip/i;
const COLOR = { hover: 0xa59c8f, lampSelected: 0xefe4d0, part: 0xffffff };

export function lampStretches(P, style = "", ent = "") {
  if (P.length < 2 || !(LINE.test(style) || LINE.test(ent))) return { lines: [], points: P };
  const out = { lines: [], points: [] }; for (const l of partsOf(P)) if (l.length > 1) out.lines.push(l); else out.points.push(...l);
  return out;
}

let ringTex = null;
function ring() {
  if (ringTex) return ringTex;
  const c = cloth(64); const x = c.getContext("2d");
  for (const [b, f] of [[14, "#1a1408"], [7, "#fff"]]) { x.beginPath(); x.arc(32, 32, 23, 0, Math.PI * 2); x.lineWidth = b; x.strokeStyle = f; x.stroke(); }
  ringTex = character(c); return ringTex;
}
const lineMat = (colour) => new THREE.ShaderMaterial({
  uniforms: { colour: { value: new THREE.Color(colour) }, surface: { value: new THREE.Vector2(1, 1) }, width: { value: 6 } }, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide,
  vertexShader: `attribute vec3 andra; attribute vec2 hor; uniform vec2 surface; uniform float width; varying float vS;
    void main() {
      vec4 a = projectionMatrix * modelViewMatrix * vec4(position, 1.0), b = projectionMatrix * modelViewMatrix * vec4(andra, 1.0); vS = hor.x * hor.y;
      if (a.w < 0.05 && b.w < 0.05) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
      if (a.w < 0.05) a = mix(a, b, (0.05 - a.w) / (b.w - a.w)); else if (b.w < 0.05) b = mix(b, a, (0.05 - b.w) / (a.w - b.w));
      vec2 r = (b.xy / b.w - a.xy / a.w) * surface; float l = length(r); r = l > 0.001 ? r / l : vec2(1.0, 0.0);
      a.xy += (vec2(-r.y, r.x) * hor.x * 0.5 - r * 0.2) * width * 2.0 / surface * a.w; gl_Position = a;
    }`,
  fragmentShader: `uniform vec3 colour; varying float vS;
    void main() { gl_FragColor = abs(vS) > 0.55 ? vec4(0.01, 0.007, 0.002, 0.8) : vec4(colour, 1.0);
      #include <colorspace_fragment>
    }` });
const hose = (o) => o.traverse((x) => { if (x.geometry) x.geometry.dispose(); if (x.material) x.material.dispose(); });

class LampGround {
  _lampPoints(u) {
    u.pts.updateWorldMatrix(true, true); const v = new THREE.Vector3();
    if (!u.pts.isPoints) return u.pts.children.map((c) => c.getWorldPosition(v).toArray());
    const a = u.pts.geometry.attributes.position, out = [];
    for (let i = 0; i < a.count; i++) out.push(v.fromBufferAttribute(a, i).applyMatrix4(u.pts.matrixWorld).toArray());
    return out;
  }
  _lampShape(ent, only) {
    const L = this._lampM && this._lampM.get(ent), out = { lines: [], points: [] };
    if (L && L.spot) { out.points.push(this._lampPoints(L.outdoor)[L.spot.i]); return out; }
    for (const u of this._outdoor || []) if (u.form && !u.form.s && LINE.test(u.style + ent) && u.ent.includes(ent)) { const o = u.pts.position; out.lines.push(...u.form.d.map((l) => l.map((p) => [p[0] + o.x, (p[1] < 0.3 ? p[1] + 0.12 : p[1]) + o.y, p[2] + o.z]))); }
    else if (only && L ? u === L.outdoor : u.ent.includes(ent)) { const f = lampStretches(this._lampPoints(u), u.style, ent); out.lines.push(...f.lines); out.points.push(...f.points); }
    return out;
  }
  _lampFormGroup({ lines, points }, type) {
    const g = new THREE.Group(); g.name = "markering"; g.userData.hose = () => hose(g);
    if (lines.length) {
      const pos = [], others = [], hor = [];
      for (const l of lines) for (let i = 1; i < l.length; i++) {
        const a = l[i - 1], b = l[i];
        for (const [p, q, s, e] of [[a, b, 1, 1], [a, b, -1, 1], [b, a, -1, -1], [b, a, -1, -1], [a, b, -1, 1], [b, a, 1, -1]]) { pos.push(...p); others.push(...q); hor.push(s, e); }
      }
      const geo = new THREE.BufferGeometry(), m = lineMat(COLOR[type]), o = new THREE.Mesh(geo, m);
      geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute("andra", new THREE.Float32BufferAttribute(others, 3)); geo.setAttribute("hor", new THREE.Float32BufferAttribute(hor, 2));
      o.frustumCulled = false; o.renderOrder = 30; o.raycast = () => {};
      o.onBeforeRender = (r) => { r.getDrawingBufferSize(m.uniforms.surface.value); m.uniforms.width.value = 6 * r.getPixelRatio(); m.uniformsNeedUpdate = true; };
      g.add(o);
    }
    if (points.length) {
      const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(points.flat(), 3));
      const o = new THREE.Points(geo, new THREE.PointsMaterial({ map: ring(), color: COLOR[type], size: points.length > 1 ? 18 : 24, sizeAttenuation: false, transparent: true, depthTest: false, depthWrite: false, toneMapped: false }));
      o.frustumCulled = false; o.renderOrder = 31; o.raycast = () => {}; g.add(o);
    }
    return g;
  }
  _highlightLampItem(ent) {
    this._lampInit();
    const L = this._lampM && this._lampM.get(ent);
    if (L && this._meshPerName[L.nameLabel]) return this._highlight("hover", L.nameLabel);
    if (L && !L.outdoor) {
      const g = new THREE.Group(); g.name = "markering"; g.userData.hose = () => hose(g);
      for (const m of L.meshes) { m.updateWorldMatrix(true, false); const l = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry, 25), new THREE.LineBasicMaterial({ color: COLOR.hover, depthTest: false, transparent: true, toneMapped: false })); l.matrixAutoUpdate = false; l.matrix.copy(m.matrixWorld); l.renderOrder = 30; g.add(l); }
      return this._highlight("hover", null, g);
    }
    const f = this._lampShape(ent);
    this._highlight("hover", null, f.lines.length || f.points.length ? this._lampFormGroup(f, "hover") : null);
  }

  _lampSelectedSync() {
    this._slingSync();
    const ent = this._lampMove ? this._lampSelected : null, L = ent && this._lampM && this._lampM.get(ent), M = (this._ground ||= {}), E = this._slingE, f = E ? this._slingLines() : L && L.outdoor ? this._lampShape(ent, true) : null;
    const sig = f ? ent + JSON.stringify([f.lines, f.points, f.selected]) : "";
    if ((M.lampSelected ? M.lampSelected.userData.sig : "") === sig) return;
    if (M.lampSelected) { this._scen.remove(M.lampSelected); M.lampSelected.userData.hose(); M.lampSelected = null; }
    if (f) { const g = M.lampSelected = this._lampFormGroup(f, "lampSelected"); g.userData.sig = sig; if (f.selected) g.add(this._lampFormGroup({ lines: [f.selected], points: [] }, "part")); this._scen.add(g); }
  }

  _lampGroundPlace(L) {
    if (!L.mo) {
      L.mo = new THREE.Vector3();
      if (L.outdoor && !L.simple && L.outdoor.pts.isPoints) {
        const a = L.outdoor.pts.geometry.attributes.position, v = new THREE.Vector3(); let b = Infinity;
        for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i).sub(L.c0); if (v.length() < b) { b = v.length(); L.mo.copy(v); } }
      }
    }
    const p = L.meshes[0].position; return L.mark.position.set(L.c0.x + p.x + L.mo.x, L.c0.y + p.y + L.mo.y, L.c0.z + p.z + L.mo.z);
  }
  _lampHit(ent, L, display, x, y) {
    if (!L.outdoor || L.simple) return Infinity;
    const f = this._lampShape(ent, true); let b = Infinity;
    for (const p of f.points) { const q = display(p); if (q) b = Math.min(b, Math.hypot(q[0] - x, q[1] - y)); }
    for (const l of f.lines) for (let i = 1; i < l.length; i++) {
      const p = display(l[i - 1]), q = display(l[i]); if (!p || !q) continue;
      const dx = q[0] - p[0], dy = q[1] - p[1], t = Math.max(0, Math.min(1, ((x - p[0]) * dx + (y - p[1]) * dy) / (dx * dx + dy * dy || 1)));
      b = Math.min(b, Math.hypot(p[0] + dx * t - x, p[1] + dy * t - y));
    }
    return b;
  }
}
export { LampGround as Methods };
