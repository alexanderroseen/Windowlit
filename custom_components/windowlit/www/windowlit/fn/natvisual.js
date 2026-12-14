// NET-2: nätet som "datacenter": huset tonas ned till mörkblått, noderna glöder och små datapulser går längs länkarna mot
// koordinatorn/huvudnoden. Ingen egen slinga att städa: pulserna begär nästa bild först när slöjan ritas (grupp borttagen = stopp).
import { THREE, tecken } from "../oversikt.js";

let glod = null;
function glodTex() {
  if (glod) return glod;
  const c = document.createElement("canvas"); c.width = c.height = 64;
  const x = c.getContext("2d"), bild = x.createImageData(64, 64);
  for (let i = 0; i < 4096; i++) {   // scenens sken: vit kärna som går över i blått och tonar ut
    const r = Math.min(1, Math.hypot((i % 64) - 31.5, Math.floor(i / 64) - 31.5) / 32), k = (1 - r) ** 2;
    bild.data.set([255 * k, 110 + 145 * k, 255, 255 * k], i * 4);
  }
  x.putImageData(bild, 0, 0);
  return (glod = tecken(c));
}
function ljus(p, px, ordning) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glodTex(), transparent: true, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, toneMapped: false }));
  s.position.copy(p); s.renderOrder = ordning; s.userData.px = px; return s;
}
// noder: [{ p, stor }], pulser: [(t) => punkt] (t 0..1 i pulsens riktning)
export function natScen(k, grupp, noder, pulser) {
  const sloja = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false,
    vertexShader: "varying vec2 v; void main(){ v = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }",
    fragmentShader: "varying vec2 v; void main(){ float m = clamp(length(v * vec2(0.8, 1.0)), 0.0, 1.0); gl_FragColor = vec4(mix(vec3(0.015, 0.07, 0.17), vec3(0.0, 0.015, 0.05), m), 0.7); }" }));
  sloja.frustumCulled = false; sloja.renderOrder = 19.2; grupp.add(sloja);
  for (const n of noder) grupp.add(ljus(n.p, n.stor ? 90 : 44, 19.8));
  if (!pulser.length || k._utanRorelse()) return;
  const prickar = pulser.map(() => ljus(new THREE.Vector3(), 18, 22.7));
  for (const s of prickar) grupp.add(s);
  let vantar = false; const start = performance.now();   // pulserna stannar efter 30 s (batteri på telefon och väggpanel)
  sloja.onBeforeRender = () => {
    const nu = performance.now() / 2600;
    prickar.forEach((s, i) => { s.position.copy(pulser[i]((nu + i * 0.37) % 1)); s.updateMatrixWorld(); });
    if (vantar || performance.now() - start > 30000) return; vantar = true;
    setTimeout(() => { vantar = false; if (grupp.parent && k.isConnected) k._ritaNu(); }, 45);
  };
}
