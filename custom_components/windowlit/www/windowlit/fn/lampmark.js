// L-1: markeringen av en lampa följer lampans egen form i stället för en låda runt alla ljuspunkter.
// - Slingor och lister: en linje längs punkterna. Glapp (nästa vägg, nästa sträng) binds inte ihop, och runt ett hörn går linjen via hörnet.
// - Decklights, marklampor, spotar, lyktor: en liten ring per ljuspunkt.
// - Lampor med eget föremål: föremålets kontur som förut.
// Används av hovring, Hitta, snabbmenyn, Mönster och den valda lampan i Placera. Linjen är lika tjock på alla avstånd och har mörk
// kant, så att den syns mot både snö och natthimmel. Metoder på kortets klass (this = kortet).
import * as THREE from "../three.module.min.js";
import { delarAv } from "./slingform.js";
import { tecken, duk } from "../oversikt.js";

export function beroenden() {}
const LINJE = /slinga|list/;   // stilen (slinga, altanslinga, list, vagglist, vitlist) eller entitetens namn (light.ljusslinga_utekoket har stilen punkt)
const FARG = { hover: 0xffe7a8, lampvald: 0xffd27a, del: 0xffffff };

// ljuspunkterna [[x, y, z]] -> { linjer: [[p, p, …]], punkter: [p] }
export function lampStrackor(P, stil = "", ent = "") {
  if (P.length < 2 || !(LINJE.test(stil) || LINJE.test(ent))) return { linjer: [], punkter: P };
  const ut = { linjer: [], punkter: [] }; for (const l of delarAv(P)) if (l.length > 1) ut.linjer.push(l); else ut.punkter.push(...l);
  return ut;
}

let ringTex = null;
function ring() {
  if (ringTex) return ringTex;
  const c = duk(64); const x = c.getContext("2d");
  for (const [b, f] of [[14, "#1a1408"], [7, "#fff"]]) { x.beginPath(); x.arc(32, 32, 23, 0, Math.PI * 2); x.lineWidth = b; x.strokeStyle = f; x.stroke(); }
  ringTex = tecken(c); return ringTex;
}
const linjeMat = (farg) => new THREE.ShaderMaterial({
  uniforms: { farg: { value: new THREE.Color(farg) }, yta: { value: new THREE.Vector2(1, 1) }, bredd: { value: 6 } }, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide,
  vertexShader: `attribute vec3 andra; attribute vec2 hor; uniform vec2 yta; uniform float bredd; varying float vS;
    void main() {
      vec4 a = projectionMatrix * modelViewMatrix * vec4(position, 1.0), b = projectionMatrix * modelViewMatrix * vec4(andra, 1.0); vS = hor.x * hor.y;
      if (a.w < 0.05 && b.w < 0.05) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
      if (a.w < 0.05) a = mix(a, b, (0.05 - a.w) / (b.w - a.w)); else if (b.w < 0.05) b = mix(b, a, (0.05 - b.w) / (a.w - b.w));
      vec2 r = (b.xy / b.w - a.xy / a.w) * yta; float l = length(r); r = l > 0.001 ? r / l : vec2(1.0, 0.0);
      a.xy += (vec2(-r.y, r.x) * hor.x * 0.5 - r * 0.2) * bredd * 2.0 / yta * a.w; gl_Position = a;
    }`,
  fragmentShader: `uniform vec3 farg; varying float vS;
    void main() { gl_FragColor = abs(vS) > 0.55 ? vec4(0.01, 0.007, 0.002, 0.8) : vec4(farg, 1.0);
      #include <colorspace_fragment>
    }` });
const slang = (o) => o.traverse((x) => { if (x.geometry) x.geometry.dispose(); if (x.material) x.material.dispose(); });   // ringens textur delas och blir kvar

class Lampmark {
  _lampPunkter(u) {   // utelampans ljuspunkter där de står nu
    u.pts.updateWorldMatrix(true, true); const v = new THREE.Vector3();
    if (!u.pts.isPoints) return u.pts.children.map((c) => c.getWorldPosition(v).toArray());
    const a = u.pts.geometry.attributes.position, ut = [];
    for (let i = 0; i < a.count; i++) ut.push(v.fromBufferAttribute(a, i).applyMatrix4(u.pts.matrixWorld).toArray());
    return ut;
  }
  _lampForma(ent, bara) {   // { linjer, punkter } för en utelampa. "light.x#2" = bara den spoten, annars alla poster med entiteten (även de som följer ett träd). bara = bara posten som flyttas i Placera
    const L = this._lampM && this._lampM.get(ent), ut = { linjer: [], punkter: [] };
    if (L && L.spot) { ut.punkter.push(this._lampPunkter(L.ute)[L.spot.i]); return ut; }
    for (const u of this._ute || []) if (u.form && !u.form.s && LINJE.test(u.stil + ent) && u.ent.includes(ent)) { const o = u.pts.position; ut.linjer.push(...u.form.d.map((l) => l.map((p) => [p[0] + o.x, (p[1] < 0.3 ? p[1] + 0.12 : p[1]) + o.y, p[2] + o.z]))); }   // hörnen är kända
    else if (bara && L ? u === L.ute : u.ent.includes(ent)) { const f = lampStrackor(this._lampPunkter(u), u.stil, ent); ut.linjer.push(...f.linjer); ut.punkter.push(...f.punkter); }
    return ut;
  }
  _lampFormGrupp({ linjer, punkter }, typ) {
    const g = new THREE.Group(); g.name = "markering"; g.userData.slang = () => slang(g);
    if (linjer.length) {
      const pos = [], andra = [], hor = [];
      for (const l of linjer) for (let i = 1; i < l.length; i++) {
        const a = l[i - 1], b = l[i];   // hor = sida och ände: riktningen räknas från den egna änden, så sidan byter tecken vid b
        for (const [p, q, s, e] of [[a, b, 1, 1], [a, b, -1, 1], [b, a, -1, -1], [b, a, -1, -1], [a, b, -1, 1], [b, a, 1, -1]]) { pos.push(...p); andra.push(...q); hor.push(s, e); }
      }
      const geo = new THREE.BufferGeometry(), m = linjeMat(FARG[typ]), o = new THREE.Mesh(geo, m);
      geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute("andra", new THREE.Float32BufferAttribute(andra, 3)); geo.setAttribute("hor", new THREE.Float32BufferAttribute(hor, 2));
      o.frustumCulled = false; o.renderOrder = 30; o.raycast = () => {};
      o.onBeforeRender = (r) => { r.getDrawingBufferSize(m.uniforms.yta.value); m.uniforms.bredd.value = 6 * r.getPixelRatio(); m.uniformsNeedUpdate = true; };
      g.add(o);
    }
    if (punkter.length) {
      const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(punkter.flat(), 3));
      const o = new THREE.Points(geo, new THREE.PointsMaterial({ map: ring(), color: FARG[typ], size: punkter.length > 1 ? 18 : 24, sizeAttenuation: false, transparent: true, depthTest: false, depthWrite: false, toneMapped: false }));
      o.frustumCulled = false; o.renderOrder = 31; o.raycast = () => {}; g.add(o);
    }
    return g;
  }
  _markeraLampa(ent) {   // lampan under muspekaren: kontur på glödlampans nät, annars längs utelampans ljuspunkter
    this._lampInit();
    const L = this._lampM && this._lampM.get(ent);
    if (L && this._meshPerNamn[L.namn]) return this._markera("hover", L.namn);
    if (L && !L.ute) {   // lampa som kortet ritat själv
      const g = new THREE.Group(); g.name = "markering"; g.userData.slang = () => slang(g);
      for (const m of L.meshes) { m.updateWorldMatrix(true, false); const l = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry, 25), new THREE.LineBasicMaterial({ color: FARG.hover, depthTest: false, transparent: true, toneMapped: false })); l.matrixAutoUpdate = false; l.matrix.copy(m.matrixWorld); l.renderOrder = 30; g.add(l); }
      return this._markera("hover", null, g);
    }
    const f = this._lampForma(ent);
    this._markera("hover", null, f.linjer.length || f.punkter.length ? this._lampFormGrupp(f, "hover") : null);
  }

  // ---------- den valda lampan i Placera: samma form, följer med medan man drar ----------
  _lampValdSynk() {   // före varje bild
    this._slingSynk();   // fn/slinga.js
    const ent = this._lampFlytt ? this._lampVald : null, L = ent && this._lampM && this._lampM.get(ent), M = (this._mark ||= {}), E = this._slingE, f = E ? this._slingLinjer() : L && L.ute ? this._lampForma(ent, true) : null;
    const sig = f ? ent + JSON.stringify([f.linjer, f.punkter, f.vald]) : "";
    if ((M.lampvald ? M.lampvald.userData.sig : "") === sig) return;
    if (M.lampvald) { this._scen.remove(M.lampvald); M.lampvald.userData.slang(); M.lampvald = null; }
    if (f) { const g = M.lampvald = this._lampFormGrupp(f, "lampvald"); g.userData.sig = sig; if (f.vald) g.add(this._lampFormGrupp({ linjer: [f.vald], punkter: [] }, "del")); this._scen.add(g); }
  }
  // knappen (skivan) sitter på slingan, inte i mitten av den: mitten av en slinga runt ett hörn ligger inne i huset
  _lampMarkPlats(L) {
    if (!L.mo) {
      L.mo = new THREE.Vector3();
      if (L.ute && !L.enkel && L.ute.pts.isPoints) {
        const a = L.ute.pts.geometry.attributes.position, v = new THREE.Vector3(); let b = Infinity;
        for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i).sub(L.c0); if (v.length() < b) { b = v.length(); L.mo.copy(v); } }
      }
    }
    const p = L.meshes[0].position; return L.mark.position.set(L.c0.x + p.x + L.mo.x, L.c0.y + p.y + L.mo.y, L.c0.z + p.z + L.mo.z);
  }
  _lampTraff(ent, L, skarm, x, y) {   // avståndet på skärmen (px) från pekaren till en slinga eller dess punkter
    if (!L.ute || L.enkel) return Infinity;
    const f = this._lampForma(ent, true); let b = Infinity;
    for (const p of f.punkter) { const q = skarm(p); if (q) b = Math.min(b, Math.hypot(q[0] - x, q[1] - y)); }
    for (const l of f.linjer) for (let i = 1; i < l.length; i++) {
      const p = skarm(l[i - 1]), q = skarm(l[i]); if (!p || !q) continue;
      const dx = q[0] - p[0], dy = q[1] - p[1], t = Math.max(0, Math.min(1, ((x - p[0]) * dx + (y - p[1]) * dy) / (dx * dx + dy * dy || 1)));
      b = Math.min(b, Math.hypot(p[0] + dx * t - x, p[1] + dy * t - y));
    }
    return b;
  }
}
export { Lampmark as Metoder };   // kortet lägger metoderna på sin klass
