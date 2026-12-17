// Åk med roboten: det städade golvet som ett ljusare stråk, lika brett som roboten städar (PLAN-3D "Åk med roboten" punkt 6).
// Visar bara körd väg: kartbildens väg (Roborock, hela omgången) och de lästa lägena efter den. Aldrig framför roboten: den visade roboten ligger några sekunder
// efter, så en ny kartbild läggs in först när roboten på skärmen har hunnit dit. Glesa läsningar binds inte ihop (där vet vi inte hur den körde).
// Stråket gör golvet under det ljusare (gånger, inte plus): det följer rummets ljus utan egna ljusberäkningar, och mattans mönster syns kvar.
// Äldre väg målas i en bild. De senaste bitarna och biten fram till roboten räknas i shadern: att ladda upp bilden kostade ca 20 ms, så det görs högst ungefär var 30:e s.
import { THREE } from "../oversikt.js";

const PXM = 32, EDGE = 0.3, WIDE = [[0.15, 0.5], [0.115, 1]];   // bildpunkter per meter, marginal (m), halv bredd (m) och täckning: mjuk kant, fylld mitt
const PIECES = 10;
const AFTER_MS = 10e3, SPARSE_MS = 9500, CARD_M = 0.6, LONGEST_M = 3;

// delar vägen i bitar som går att lita på. pkt = [x, z, tid]
export function pieces(pkt) {
  const out = []; let b = null;
  for (const p of pkt) {
    const s = b && b[b.length - 1], l = s ? Math.hypot(p[0] - s[0], p[1] - s[1]) : 0;
    if (!s || l > LONGEST_M || (l > CARD_M && p[2] - s[2] > SPARSE_MS)) out.push(b = [p]); else b.push(p);
  }
  return out;
}

// golvets bild: hörn (m), storlek i bildpunkter. Delas med uppspelningen (fn/akspela.js)
export function floorMeasure(card) {
  const R = (card._room || []).filter((r) => r.box), x0 = Math.min(...R.map((r) => r.box[0])) - EDGE, z0 = Math.min(...R.map((r) => r.box[1])) - EDGE;
  return { x0, z0, pxm: PXM, w: Math.ceil((Math.max(...R.map((r) => r.box[2])) + EDGE - x0) * PXM), h: Math.ceil((Math.max(...R.map((r) => r.box[3])) + EDGE - z0) * PXM) };
}
export const floorMaterial = (card, uniforms, fragmentShader) => new THREE.ShaderMaterial({
  uniforms: { ...uniforms, strength: { value: card._composer ? 1 : 0.35 } },   // med efterbehandling räknas ljuset linjärt, annars i skärmens värden: ser lika starkt ut
  vertexShader: "varying vec2 u; varying vec2 w; void main() { u = uv; vec4 p = modelMatrix * vec4(position, 1.0); w = p.xz; gl_Position = projectionMatrix * viewMatrix * p; }", fragmentShader,
  transparent: true, depthWrite: false, toneMapped: false, blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
});

// y: strax över den tjockaste mattan, annars försvinner stråket på mattorna
export class FloorPath {
  constructor(card, y) {
    const M = floorMeasure(card), cloth = () => Object.assign(document.createElement("canvas"), { width: M.w, height: M.h }); this.x0 = M.x0; this.z0 = M.z0;
    this.out = cloth(); this.mapData = null; this.mapNr = 0; this.paint = 0; this.sig = "";
    this.tex = new THREE.CanvasTexture(this.out); this.tex.anisotropy = 4; this.bit = Array.from({ length: PIECES }, () => new THREE.Vector4());
    const W = this.out.width / PXM, D = this.out.height / PXM, g = new THREE.PlaneGeometry(W, D); g.rotateX(-Math.PI / 2);
    this.mesh = new THREE.Mesh(g, floorMaterial(card, { mapData: { value: this.tex }, bit: { value: this.bit }, count: { value: 0 } },
      `uniform sampler2D karta; uniform vec4 bit[${PIECES}]; uniform int antal; uniform float styrka; varying vec2 u; varying vec2 w;
        void main() { float a = texture2D(karta, u).a, d = 9.0;
          for (int i = 0; i < ${PIECES}; i++) { if (i >= antal) break; vec2 s = bit[i].zw - bit[i].xy, q = w - bit[i].xy; d = min(d, length(q - s * clamp(dot(q, s) / max(dot(s, s), 1e-6), 0.0, 1.0))); }
          a = max(a, 1.0 - smoothstep(0.11, 0.155, d)); if (a < 0.01) discard; gl_FragColor = vec4(vec3(a * styrka), 1.0); }`));
    this.mesh.position.set(this.x0 + W / 2, y, this.z0 + D / 2); this.mesh.renderOrder = 4; this.mesh.name = "ak_golv";
  }
  line(x, P) {
    x.lineCap = x.lineJoin = "round"; x.strokeStyle = "#fff";
    for (const [b, a] of WIDE) { x.globalAlpha = a; x.lineWidth = 2 * b * PXM; x.beginPath(); P.forEach((p, i) => x[i ? "lineTo" : "moveTo"]((p[0] - this.x0) * PXM, (p[1] - this.z0) * PXM)); if (P.length === 1) x.lineTo((P[0][0] - this.x0) * PXM + 0.01, (P[0][1] - this.z0) * PXM); x.stroke(); }
    x.globalAlpha = 1;
  }
  // kartbildens väg (fn/robotspar.js lasBildSpar) i golvets skala, breddad till det roboten städar
  readMap(B) {
    const { mask, w, K, box: [a, b, c, d] } = B, bw = c - a + 1, bh = d - b + 1, cloth = (W, H) => Object.assign(document.createElement("canvas"), { width: W, height: H });
    const l = cloth(bw, bh), x = l.getContext("2d"), im = x.createImageData(bw, bh);
    for (let j = 0; j < bh; j++) for (let i = 0; i < bw; i++) if (mask[(j + b) * w + i + a]) im.data.fill(255, (j * bw + i) * 4, (j * bw + i) * 4 + 4);
    x.putImageData(im, 0, 0);
    const s = cloth(this.out.width, this.out.height), y = s.getContext("2d"), f = PXM / K.pxm;   // x = cx + sx*px/pxm
    y.setTransform(K.sx * f, 0, 0, K.sz * f, (K.cx + K.sx * a / K.pxm - this.x0) * PXM, (K.cz + K.sz * b / K.pxm - this.z0) * PXM); y.drawImage(l, 0, 0);
    const out = cloth(s.width, s.height), z = out.getContext("2d");
    for (const [r, t] of WIDE) { const R = r * PXM; z.globalAlpha = t; for (const q of [1, 0.6, 0.25]) for (let v = 0; v < 16; v++) z.drawImage(s, Math.cos(v * Math.PI / 8) * R * q, Math.sin(v * Math.PI / 8) * R * q); }
    l.width = s.width = 0; return out;
  }
  // o = robotens post i fn/robotar.js (bild, bildT, bildNr), pkt = lästa lägen, p = roboten på skärmen. hopp: roboten står redan på det sista läget (reducerad rörelse). Svarar om bilden ändrats
  draw(o, pkt, p, jump) {
    if (o.image && o.imageNr !== this.mapNr && (Date.now() - o.imageT > AFTER_MS)) { this.mapNr = o.imageNr; this.mapT = o.imageT; this.mapData = this.readMap(o.image); }
    const whole = jump ? pkt : pkt.slice(0, -1), last = whole[whole.length - 1], n = `${this.mapNr}|${whole.length}|${last ? last[2] : 0}`, B = this.bit;
    if (n === this.sig && p.x === this.px && p.z === this.pz) return false;
    if (n !== this.sig) {
      this.sig = n; const custom = this.mapData ? whole.filter((q) => q[2] > this.mapT - AFTER_MS) : whole, freshOnes = () => custom.filter((q) => q[2] >= this.paint);   // malat = tiden för det sista läget som finns i bilden
      if (this.mapNr !== this.mapPainted || freshOnes().length > PIECES - 1) {
        this.mapPainted = this.mapNr; this.paint = last ? last[2] : 0;
        const x = this.out.getContext("2d"); x.clearRect(0, 0, this.out.width, this.out.height); if (this.mapData) x.drawImage(this.mapData, 0, 0);
        for (const b of pieces(custom)) this.line(x, b); this.tex.needsUpdate = true;
      }
      this.fixedOnes = 0; for (const b of pieces(freshOnes())) for (let i = b.length > 1 ? 1 : 0; i < b.length; i++) { const a = b[Math.max(0, i - 1)]; B[this.fixedOnes++].set(a[0], a[1], b[i][0], b[i][1]); }
    }
    let count = this.fixedOnes; const goal = pkt[pkt.length - 1];
    if (!jump && last && goal && pieces([last, goal]).length === 1) B[count++].set(last[0], last[1], p.x, p.z);   // från det senast passerade läget fram till roboten
    this.mesh.material.uniforms.count.value = count; this.px = p.x; this.pz = p.z; return true;
  }
  away() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.tex.dispose(); this.out.width = 0; if (this.mapData) this.mapData.width = 0; }
}
