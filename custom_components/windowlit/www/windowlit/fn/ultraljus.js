// N9 L6 (REGISTER LJN-16): Ultra extra – bara Ultra med designflaggan (data-design="2"). Laddas först när kortet byggs på Ultra.
// 1) En skuggande spot för valt rums huvudlampa: rummets starkaste taklampa lyser nedåt med riktig skugga från möbler och väggar.
//    Lampan tas ur den vanliga ljusbudgeten och räknas som "har riktigt ljus" (ljuskartan och väggskenet tonar då ned den), så att summan blir densamma.
//    Skuggkartan (1024²) ritas bara om när något ändras (shadow.autoUpdate = false), så kostnaden per bildruta är bara själva spoten.
// 2) Ljuskäglor i luften från strålkastare när det snöar eller är dimma och mörkt ute: en öppen kon med additivt sken som tonar mot kanten och längs strålen.
// RectAreaLight för lister (LJN-16 del 1) väntar: three.js behöver LTC-tabellerna (RectAreaLightUniformsLib) som inte är vendrade (REGISTER LJN-33).
import * as THREE from "../three.module.min.js";

const DENSITY = { fog: 1, snowy: 0.7, "snowy-rainy": 0.6, hail: 0.4 };   // hur mycket luften sprider ljuset
const MAX_CONES = 3, TONE_MS = 300;
const reduced = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

const VS = `varying vec2 vUv; varying vec3 vN; varying vec3 vP;
void main() { vUv = uv; vN = normalize(normalMatrix * normal); vec4 p = modelViewMatrix * vec4(position, 1.0); vP = p.xyz; gl_Position = projectionMatrix * p; }`;
const FS = `uniform vec3 uFarg; uniform float uStyrka; varying vec2 vUv; varying vec3 vN; varying vec3 vP;
void main() {
  float langs = pow(vUv.y, 1.6);                                   // starkast vid lampan, tonar ut längs strålen
  float kant = pow(abs(dot(normalize(vN), normalize(-vP))), 1.1);  // mjuk kant: konens sidor syns knappt
  gl_FragColor = vec4(uFarg * uStyrka * langs * kant, 1.0);
}`;

export class Ultrasound {
  constructor(card, scen) {
    this.k = card; this.scen = scen;
    const s = new THREE.SpotLight(0xffc070, 0, 7.5, 1.0, 0.8, 2);
    s.castShadow = true; s.shadow.mapSize.set(1024, 1024); s.shadow.bias = -0.0004; s.shadow.normalBias = 0.03;
    s.shadow.camera.near = 0.1; s.shadow.camera.far = 8; s.shadow.radius = 3; s.shadow.autoUpdate = false; s.name = "ultra_skuggspot";
    scen.add(s, s.target);
    this.spot = s; this.p = { key: null, now: 0, goal: 0, wait: null };
    this.cones = []; this.geo = null; this.selected = undefined; this.main = null;
  }

  /** Valt rums huvudlampa: den starkaste tända taklampan (eller rummets mittljus) inne i rummets boxar. */
  chooseMain(known) {
    const k = this.k; this.selected = k._selected || null;
    const g = this.selected && k._groupData ? k._groupData(this.selected) : null;
    if (!g || !Array.isArray(g.room)) return (this.main = null);
    const boxes = (k._room || []).filter((r) => g.room.includes(r.id) && Array.isArray(r.box)).map((r) => r.box);
    const indoor = (p) => boxes.some((b) => p.x >= b[0] && p.x <= b[2] && p.z >= b[1] && p.z <= b[3]);
    let bestOf = null;
    for (const q of known) if (!q.outdoor && q.roof && !q.small && indoor(q.pos) && (!bestOf || q.w > bestOf.w)) bestOf = q;
    return (this.main = bestOf);
  }

  /** m = { I, dist, vinkel } från kortets mal(); null släcker. */
  assign(q, m) {
    const s = this.spot, p = this.p, direct = this.k._withoutMotion ? this.k._withoutMotion() : reduced();
    const key = q ? (q.ent || "room") + "|" + q.pos.x.toFixed(1) + "," + q.pos.z.toFixed(1) : null;
    const relocate = () => {
      s.position.copy(q.pos); s.color.copy(q.colour); s.distance = Math.max(6, m.dist || 7.5);
      const v = m.angle && m.angle < 300 ? m.angle : 140;   // runtstrålande taklampa: bred kägla nedåt
      s.angle = Math.min(1.25, Math.max(0.5, (v * Math.PI) / 360)); s.penumbra = 0.8;
      s.target.position.copy(q.pos).add(new THREE.Vector3(0, -1, 0)); s.target.updateMatrixWorld();
      s.shadow.needsUpdate = true;
    };
    if (!q) { p.goal = 0; p.wait = null; if (direct) { p.now = 0; s.intensity = 0; p.key = null; } return; }
    if (direct || p.key === key || p.now <= 0.001) { relocate(); p.key = key; p.wait = null; p.goal = m.I; if (direct) { p.now = m.I; s.intensity = m.I; } }
    else { p.wait = { key, relocate, I: m.I }; p.goal = 0; }
    s.shadow.needsUpdate = true;   // tillståndet ändrades (lampor, rum): rita skuggan en gång
  }

  /** Ljuskäglor från tända strålkastare i snö/dimma när det är mörkt. */
  pylons(known, night) {
    const criterion = this.k._weatherCriterion, dense = DENSITY[criterion] || 0, strength = dense * Math.max(0, Math.min(1, (night - 0.2) / 0.6));
    const itemList = strength > 0 ? known.filter((q) => q.force && q.spotAimDir).slice(0, MAX_CONES) : [];
    while (this.cones.length < itemList.length) this.cones.push(this._cone());
    this.cones.forEach((m, i) => {
      const q = itemList[i]; m.visible = !!q; if (!q) return;
      const v = q.light && q.light.angle ? q.light.angle : 60, half = Math.min(0.7, Math.max(0.26, (v * Math.PI) / 360)), L = 7;
      m.position.copy(q.spotPos || q.pos);
      m.quaternion.setFromUnitVectors(DOWN, q.spotAimDir.clone().normalize());
      m.scale.set(L * Math.tan(half), L, L * Math.tan(half));
      m.material.uniforms.uColor.value.copy(q.colour);
      m.material.uniforms.uStrength.value = 0.42 * strength * (q.br || 1);
    });
  }

  _cone() {
    if (!this.geo) { this.geo = new THREE.CylinderGeometry(0.02, 1, 1, 24, 1, true); this.geo.translate(0, -0.5, 0); }   // spetsen i origo, pekar nedåt
    const mat = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms: { uColor: { value: new THREE.Color() }, uStrength: { value: 0 } },
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
    const m = new THREE.Mesh(this.geo, mat); m.name = "ultra_ljuskagla"; m.renderOrder = 8; m.frustumCulled = false; m.raycast = () => {}; m.visible = false;
    this.scen.add(m); return m;
  }

  // LJN-34: rörliga saker (robotar, Åk med, dörrar) nära spoten ger ny skugga – läget jämförs var 10:e bild
  moved() {
    const s = this.spot; this.frames = (this.frames || 0) + 1;
    if (this.frames % 10 || !(s.intensity > 0)) return;
    const list = [], v = new THREE.Vector3(), reach = (s.distance || 8) + 1;
    this.scen.traverse((o) => { if (/^ak_robot/.test(o.name) && o.visible) list.push(o); });
    const sig = moverSig(list.map((o) => o.getWorldPosition(v).toArray()), s.position.toArray(), reach, [...(this.k._opening || []), ...(this.k._gates || [])].map((o) => o.k));
    if (this.sig !== undefined && sig !== this.sig) s.shadow.needsUpdate = true;
    this.sig = sig;
  }

  /** Per bildruta: true så länge spoten tonas. */
  step(dt) {
    const p = this.p, s = this.spot;
    this.moved();
    if (p.now !== p.goal) {
      const speed = Math.max(p.goal, p.now, 0.001) * dt / (TONE_MS / 2);
      p.now = p.goal > p.now ? Math.min(p.goal, p.now + speed) : Math.max(p.goal, p.now - speed);
      s.intensity = p.now; return true;
    }
    if (p.wait) { p.wait.relocate(); p.key = p.wait.key; p.goal = p.wait.I; p.wait = null; return true; }
    return false;
  }
}
const DOWN = new THREE.Vector3(0, -1, 0);
// LJN-34: signatur av det som rör sig: lägen (2 cm steg) för robotar inom räckvidd + dörrarnas/portarnas öppning
export const moverSig = (pos, from, reach, open) => pos.filter((p) => Math.hypot(p[0] - from[0], p[2] - from[2]) <= reach).map((p) => p.map((n) => Math.round(n * 50)).join(",")).join(";") + "|" + open.map((n) => Math.round((n || 0) * 20)).join(",");
