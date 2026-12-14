// N9 L6 (REGISTER LJN-16): Ultra extra – bara Ultra med designflaggan (data-design="2"). Laddas först när kortet byggs på Ultra.
// 1) En skuggande spot för valt rums huvudlampa: rummets starkaste taklampa lyser nedåt med riktig skugga från möbler och väggar.
//    Lampan tas ur den vanliga ljusbudgeten och räknas som "har riktigt ljus" (ljuskartan och väggskenet tonar då ned den), så att summan blir densamma.
//    Skuggkartan (1024²) ritas bara om när något ändras (shadow.autoUpdate = false), så kostnaden per bildruta är bara själva spoten.
// 2) Ljuskäglor i luften från strålkastare när det snöar eller är dimma och mörkt ute: en öppen kon med additivt sken som tonar mot kanten och längs strålen.
// RectAreaLight för lister (LJN-16 del 1) väntar: three.js behöver LTC-tabellerna (RectAreaLightUniformsLib) som inte är vendrade (REGISTER LJN-33).
import * as THREE from "../three.module.min.js";

const TATHET = { fog: 1, snowy: 0.7, "snowy-rainy": 0.6, hail: 0.4 };   // hur mycket luften sprider ljuset
const MAX_KONER = 3, TON_MS = 300;
const minskad = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

const VS = `varying vec2 vUv; varying vec3 vN; varying vec3 vP;
void main() { vUv = uv; vN = normalize(normalMatrix * normal); vec4 p = modelViewMatrix * vec4(position, 1.0); vP = p.xyz; gl_Position = projectionMatrix * p; }`;
const FS = `uniform vec3 uFarg; uniform float uStyrka; varying vec2 vUv; varying vec3 vN; varying vec3 vP;
void main() {
  float langs = pow(vUv.y, 1.6);                                   // starkast vid lampan, tonar ut längs strålen
  float kant = pow(abs(dot(normalize(vN), normalize(-vP))), 1.1);  // mjuk kant: konens sidor syns knappt
  gl_FragColor = vec4(uFarg * uStyrka * langs * kant, 1.0);
}`;

export class Ultraljus {
  constructor(kort, scen) {
    this.k = kort; this.scen = scen;
    const s = new THREE.SpotLight(0xffc070, 0, 7.5, 1.0, 0.8, 2);
    s.castShadow = true; s.shadow.mapSize.set(1024, 1024); s.shadow.bias = -0.0004; s.shadow.normalBias = 0.03;
    s.shadow.camera.near = 0.1; s.shadow.camera.far = 8; s.shadow.radius = 3; s.shadow.autoUpdate = false; s.name = "ultra_skuggspot";
    scen.add(s, s.target);
    this.spot = s; this.p = { key: null, nu: 0, mal: 0, vant: null };
    this.koner = []; this.geo = null; this.vald = undefined; this.huvud = null;
  }

  /** Valt rums huvudlampa: den starkaste tända taklampan (eller rummets mittljus) inne i rummets boxar. */
  valjHuvud(kand) {
    const k = this.k; this.vald = k._vald || null;
    const g = this.vald && k._gruppData ? k._gruppData(this.vald) : null;
    if (!g || !Array.isArray(g.rum)) return (this.huvud = null);
    const boxar = (k._rum || []).filter((r) => g.rum.includes(r.id) && Array.isArray(r.box)).map((r) => r.box);
    const inne = (p) => boxar.some((b) => p.x >= b[0] && p.x <= b[2] && p.z >= b[1] && p.z <= b[3]);
    let bast = null;
    for (const q of kand) if (!q.ute && q.tak && !q.liten && inne(q.pos) && (!bast || q.w > bast.w)) bast = q;
    return (this.huvud = bast);
  }

  /** m = { I, dist, vinkel } från kortets mal(); null släcker. */
  satt(q, m) {
    const s = this.spot, p = this.p, direkt = this.k._utanRorelse ? this.k._utanRorelse() : minskad();
    const key = q ? (q.ent || "rum") + "|" + q.pos.x.toFixed(1) + "," + q.pos.z.toFixed(1) : null;
    const flytta = () => {
      s.position.copy(q.pos); s.color.copy(q.farg); s.distance = Math.max(6, m.dist || 7.5);
      const v = m.vinkel && m.vinkel < 300 ? m.vinkel : 140;   // runtstrålande taklampa: bred kägla nedåt
      s.angle = Math.min(1.25, Math.max(0.5, (v * Math.PI) / 360)); s.penumbra = 0.8;
      s.target.position.copy(q.pos).add(new THREE.Vector3(0, -1, 0)); s.target.updateMatrixWorld();
      s.shadow.needsUpdate = true;
    };
    if (!q) { p.mal = 0; p.vant = null; if (direkt) { p.nu = 0; s.intensity = 0; p.key = null; } return; }
    if (direkt || p.key === key || p.nu <= 0.001) { flytta(); p.key = key; p.vant = null; p.mal = m.I; if (direkt) { p.nu = m.I; s.intensity = m.I; } }
    else { p.vant = { key, flytta, I: m.I }; p.mal = 0; }
    s.shadow.needsUpdate = true;   // tillståndet ändrades (lampor, rum): rita skuggan en gång
  }

  /** Ljuskäglor från tända strålkastare i snö/dimma när det är mörkt. */
  kaglor(kand, natt) {
    const villkor = this.k._vaderVillkor, tat = TATHET[villkor] || 0, styrka = tat * Math.max(0, Math.min(1, (natt - 0.2) / 0.6));
    const lista = styrka > 0 ? kand.filter((q) => q.kraft && q.spotRikt).slice(0, MAX_KONER) : [];
    while (this.koner.length < lista.length) this.koner.push(this._kon());
    this.koner.forEach((m, i) => {
      const q = lista[i]; m.visible = !!q; if (!q) return;
      const v = q.ljus && q.ljus.vinkel ? q.ljus.vinkel : 60, halv = Math.min(0.7, Math.max(0.26, (v * Math.PI) / 360)), L = 7;
      m.position.copy(q.spotPos || q.pos);
      m.quaternion.setFromUnitVectors(NED, q.spotRikt.clone().normalize());
      m.scale.set(L * Math.tan(halv), L, L * Math.tan(halv));
      m.material.uniforms.uFarg.value.copy(q.farg);
      m.material.uniforms.uStyrka.value = 0.42 * styrka * (q.br || 1);
    });
  }

  _kon() {
    if (!this.geo) { this.geo = new THREE.CylinderGeometry(0.02, 1, 1, 24, 1, true); this.geo.translate(0, -0.5, 0); }   // spetsen i origo, pekar nedåt
    const mat = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms: { uFarg: { value: new THREE.Color() }, uStyrka: { value: 0 } },
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
    const m = new THREE.Mesh(this.geo, mat); m.name = "ultra_ljuskagla"; m.renderOrder = 8; m.frustumCulled = false; m.raycast = () => {}; m.visible = false;
    this.scen.add(m); return m;
  }

  /** Per bildruta: true så länge spoten tonas. */
  steg(dt) {
    const p = this.p, s = this.spot;
    if (p.nu !== p.mal) {
      const fart = Math.max(p.mal, p.nu, 0.001) * dt / (TON_MS / 2);
      p.nu = p.mal > p.nu ? Math.min(p.mal, p.nu + fart) : Math.max(p.mal, p.nu - fart);
      s.intensity = p.nu; return true;
    }
    if (p.vant) { p.vant.flytta(); p.key = p.vant.key; p.mal = p.vant.I; p.vant = null; return true; }
    return false;
  }
}
const NED = new THREE.Vector3(0, -1, 0);
