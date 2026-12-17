// NET-2: nätet som "datacenter": huset tonas ned till mörkblått, noderna glöder och små datapulser går längs länkarna mot
// koordinatorn/huvudnoden. Ingen egen slinga att städa: pulserna begär nästa bild först när slöjan ritas (grupp borttagen = stopp).
import { THREE, character } from "../oversikt.js";

let glow = null;
function glowTex() {
  if (glow) return glow;
  const c = document.createElement("canvas"); c.width = c.height = 64;
  const x = c.getContext("2d"), image = x.createImageData(64, 64);
  for (let i = 0; i < 4096; i++) {   // scenens sken: vit kärna som går över i blått och tonar ut
    const r = Math.min(1, Math.hypot((i % 64) - 31.5, Math.floor(i / 64) - 31.5) / 32), k = (1 - r) ** 2;
    image.data.set([255 * k, 110 + 145 * k, 255, 255 * k], i * 4);
  }
  x.putImageData(image, 0, 0);
  return (glow = character(c));
}
function light(p, px, order) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), transparent: true, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, toneMapped: false }));
  s.position.copy(p); s.renderOrder = order; s.userData.px = px; return s;
}
// noder: [{ p, stor }], pulser: [(t) => punkt] (t 0..1 i pulsens riktning)
export function networkScen(k, group, noder, pulses) {
  const veil = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false,
    vertexShader: "varying vec2 v; void main(){ v = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }",
    fragmentShader: "varying vec2 v; void main(){ float m = clamp(length(v * vec2(0.8, 1.0)), 0.0, 1.0); gl_FragColor = vec4(mix(vec3(0.015, 0.07, 0.17), vec3(0.0, 0.015, 0.05), m), 0.7); }" }));
  veil.frustumCulled = false; veil.renderOrder = 19.2; group.add(veil);
  for (const n of noder) group.add(light(n.p, n.large ? 90 : 44, 19.8));
  if (!pulses.length || k._withoutMotion()) return;
  const dots = pulses.map(() => light(new THREE.Vector3(), 18, 22.7));
  for (const s of dots) group.add(s);
  let waiting = false; const start = performance.now();   // pulserna stannar efter 30 s (batteri på telefon och väggpanel)
  veil.onBeforeRender = () => {
    const now = performance.now() / 2600;
    dots.forEach((s, i) => { s.position.copy(pulses[i]((now + i * 0.37) % 1)); s.updateMatrixWorld(); });
    if (waiting || performance.now() - start > 30000) return; waiting = true;
    setTimeout(() => { waiting = false; if (group.parent && k.isConnected) k._drawNow(); }, 45);
  };
}
