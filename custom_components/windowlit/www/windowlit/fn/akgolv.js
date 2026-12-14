// Åk med roboten: det städade golvet som ett ljusare stråk, lika brett som roboten städar (PLAN-3D "Åk med roboten" punkt 6).
// Visar bara körd väg: kartbildens väg (Roborock, hela omgången) och de lästa lägena efter den. Aldrig framför roboten: den visade roboten ligger några sekunder
// efter, så en ny kartbild läggs in först när roboten på skärmen har hunnit dit. Glesa läsningar binds inte ihop (där vet vi inte hur den körde).
// Stråket gör golvet under det ljusare (gånger, inte plus): det följer rummets ljus utan egna ljusberäkningar, och mattans mönster syns kvar.
// Äldre väg målas i en bild. De senaste bitarna och biten fram till roboten räknas i shadern: att ladda upp bilden kostade ca 20 ms, så det görs högst ungefär var 30:e s.
import { THREE } from "../oversikt.js";

const PXM = 32, KANT = 0.3, BRED = [[0.15, 0.5], [0.115, 1]];   // bildpunkter per meter, marginal (m), halv bredd (m) och täckning: mjuk kant, fylld mitt
const BITAR = 10;
const EFTER_MS = 10e3, GLES_MS = 9500, KORT_M = 0.6, LANGST_M = 3;

// delar vägen i bitar som går att lita på. pkt = [x, z, tid]
export function bitar(pkt) {
  const ut = []; let b = null;
  for (const p of pkt) {
    const s = b && b[b.length - 1], l = s ? Math.hypot(p[0] - s[0], p[1] - s[1]) : 0;
    if (!s || l > LANGST_M || (l > KORT_M && p[2] - s[2] > GLES_MS)) ut.push(b = [p]); else b.push(p);
  }
  return ut;
}

// golvets bild: hörn (m), storlek i bildpunkter. Delas med uppspelningen (fn/akspela.js)
export function golvmatt(kort) {
  const R = (kort._rum || []).filter((r) => r.box), x0 = Math.min(...R.map((r) => r.box[0])) - KANT, z0 = Math.min(...R.map((r) => r.box[1])) - KANT;
  return { x0, z0, pxm: PXM, w: Math.ceil((Math.max(...R.map((r) => r.box[2])) + KANT - x0) * PXM), h: Math.ceil((Math.max(...R.map((r) => r.box[3])) + KANT - z0) * PXM) };
}
export const golvmaterial = (kort, uniforms, fragmentShader) => new THREE.ShaderMaterial({
  uniforms: { ...uniforms, styrka: { value: kort._composer ? 1 : 0.35 } },   // med efterbehandling räknas ljuset linjärt, annars i skärmens värden: ser lika starkt ut
  vertexShader: "varying vec2 u; varying vec2 w; void main() { u = uv; vec4 p = modelMatrix * vec4(position, 1.0); w = p.xz; gl_Position = projectionMatrix * viewMatrix * p; }", fragmentShader,
  transparent: true, depthWrite: false, toneMapped: false, blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
});

// y: strax över den tjockaste mattan, annars försvinner stråket på mattorna
export class Golvstrak {
  constructor(kort, y) {
    const M = golvmatt(kort), duk = () => Object.assign(document.createElement("canvas"), { width: M.w, height: M.h }); this.x0 = M.x0; this.z0 = M.z0;
    this.ut = duk(); this.karta = null; this.kartaNr = 0; this.malat = 0; this.sig = "";
    this.tex = new THREE.CanvasTexture(this.ut); this.tex.anisotropy = 4; this.bit = Array.from({ length: BITAR }, () => new THREE.Vector4());
    const W = this.ut.width / PXM, D = this.ut.height / PXM, g = new THREE.PlaneGeometry(W, D); g.rotateX(-Math.PI / 2);
    this.mesh = new THREE.Mesh(g, golvmaterial(kort, { karta: { value: this.tex }, bit: { value: this.bit }, antal: { value: 0 } },
      `uniform sampler2D karta; uniform vec4 bit[${BITAR}]; uniform int antal; uniform float styrka; varying vec2 u; varying vec2 w;
        void main() { float a = texture2D(karta, u).a, d = 9.0;
          for (int i = 0; i < ${BITAR}; i++) { if (i >= antal) break; vec2 s = bit[i].zw - bit[i].xy, q = w - bit[i].xy; d = min(d, length(q - s * clamp(dot(q, s) / max(dot(s, s), 1e-6), 0.0, 1.0))); }
          a = max(a, 1.0 - smoothstep(0.11, 0.155, d)); if (a < 0.01) discard; gl_FragColor = vec4(vec3(a * styrka), 1.0); }`));
    this.mesh.position.set(this.x0 + W / 2, y, this.z0 + D / 2); this.mesh.renderOrder = 4; this.mesh.name = "ak_golv";
  }
  linje(x, P) {
    x.lineCap = x.lineJoin = "round"; x.strokeStyle = "#fff";
    for (const [b, a] of BRED) { x.globalAlpha = a; x.lineWidth = 2 * b * PXM; x.beginPath(); P.forEach((p, i) => x[i ? "lineTo" : "moveTo"]((p[0] - this.x0) * PXM, (p[1] - this.z0) * PXM)); if (P.length === 1) x.lineTo((P[0][0] - this.x0) * PXM + 0.01, (P[0][1] - this.z0) * PXM); x.stroke(); }
    x.globalAlpha = 1;
  }
  // kartbildens väg (fn/robotspar.js lasBildSpar) i golvets skala, breddad till det roboten städar
  lasKarta(B) {
    const { mask, w, K, box: [a, b, c, d] } = B, bw = c - a + 1, bh = d - b + 1, duk = (W, H) => Object.assign(document.createElement("canvas"), { width: W, height: H });
    const l = duk(bw, bh), x = l.getContext("2d"), im = x.createImageData(bw, bh);
    for (let j = 0; j < bh; j++) for (let i = 0; i < bw; i++) if (mask[(j + b) * w + i + a]) im.data.fill(255, (j * bw + i) * 4, (j * bw + i) * 4 + 4);
    x.putImageData(im, 0, 0);
    const s = duk(this.ut.width, this.ut.height), y = s.getContext("2d"), f = PXM / K.pxm;   // x = cx + sx*px/pxm
    y.setTransform(K.sx * f, 0, 0, K.sz * f, (K.cx + K.sx * a / K.pxm - this.x0) * PXM, (K.cz + K.sz * b / K.pxm - this.z0) * PXM); y.drawImage(l, 0, 0);
    const ut = duk(s.width, s.height), z = ut.getContext("2d");
    for (const [r, t] of BRED) { const R = r * PXM; z.globalAlpha = t; for (const q of [1, 0.6, 0.25]) for (let v = 0; v < 16; v++) z.drawImage(s, Math.cos(v * Math.PI / 8) * R * q, Math.sin(v * Math.PI / 8) * R * q); }
    l.width = s.width = 0; return ut;
  }
  // o = robotens post i fn/robotar.js (bild, bildT, bildNr), pkt = lästa lägen, p = roboten på skärmen. hopp: roboten står redan på det sista läget (reducerad rörelse). Svarar om bilden ändrats
  rita(o, pkt, p, hopp) {
    if (o.bild && o.bildNr !== this.kartaNr && (Date.now() - o.bildT > EFTER_MS)) { this.kartaNr = o.bildNr; this.kartaT = o.bildT; this.karta = this.lasKarta(o.bild); }
    const hel = hopp ? pkt : pkt.slice(0, -1), sist = hel[hel.length - 1], n = `${this.kartaNr}|${hel.length}|${sist ? sist[2] : 0}`, B = this.bit;
    if (n === this.sig && p.x === this.px && p.z === this.pz) return false;
    if (n !== this.sig) {
      this.sig = n; const egna = this.karta ? hel.filter((q) => q[2] > this.kartaT - EFTER_MS) : hel, nya = () => egna.filter((q) => q[2] >= this.malat);   // malat = tiden för det sista läget som finns i bilden
      if (this.kartaNr !== this.kartaMalad || nya().length > BITAR - 1) {
        this.kartaMalad = this.kartaNr; this.malat = sist ? sist[2] : 0;
        const x = this.ut.getContext("2d"); x.clearRect(0, 0, this.ut.width, this.ut.height); if (this.karta) x.drawImage(this.karta, 0, 0);
        for (const b of bitar(egna)) this.linje(x, b); this.tex.needsUpdate = true;
      }
      this.fasta = 0; for (const b of bitar(nya())) for (let i = b.length > 1 ? 1 : 0; i < b.length; i++) { const a = b[Math.max(0, i - 1)]; B[this.fasta++].set(a[0], a[1], b[i][0], b[i][1]); }
    }
    let antal = this.fasta; const mal = pkt[pkt.length - 1];
    if (!hopp && sist && mal && bitar([sist, mal]).length === 1) B[antal++].set(sist[0], sist[1], p.x, p.z);   // från det senast passerade läget fram till roboten
    this.mesh.material.uniforms.antal.value = antal; this.px = p.x; this.pz = p.z; return true;
  }
  bort() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.tex.dispose(); this.ut.width = 0; if (this.karta) this.karta.width = 0; }
}
