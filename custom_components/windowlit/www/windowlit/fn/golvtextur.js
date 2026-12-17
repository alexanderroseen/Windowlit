// HM-52: ekparketten (3-stav, blandade stavar) och klinkern (30×60 i halvförband, ljusa fogar) ritas som textur i stället för fogboxar.
// Texturerna ritas i canvas och läggs i världskoordinater (meter), så att golvfärgen i tända rum (U2) fortsätter att gälla.
import { THREE } from "../oversikt.js";

const CELL = { floor: [2.4, 2.4], floor_tile: [0.6, 0.6] };   // texturens storlek i meter (x, z)
// Lat-laddad. Modellens fogboxar (golv_*_fog) hoppas över i kortet.
export function connect(card) {
  for (const m of card._allMat || []) if (m.userData.nameLabel in CELL && !m.userData.gt) { textureOf(card, m, m.userData.nameLabel); m.userData.gt = 1; m.needsUpdate = true; }
  import("./samlanat.js" + new URL(import.meta.url).search).then((m) => m.collect(card), (e) => console.error("samlanat", e));   // P3 (PREST-1)
  card._drawNow();
}

function ek(x, N) {
  let s = 4711; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const rows = 36, h = N / rows;                             // 36 stavrader à 6,7 cm = 12 brädor à 3 stavar
  for (let i = 0; i < rows; i++) {
    const y = i * h, start = r() * N;
    for (let a = 0; a < N;) {
      let l = N * (0.12 + 0.14 * r()); if (N - a - l < N * 0.1) l = N - a;   // stavar 0,3–0,6 m
      const t = 0.86 + 0.28 * r(), yellow = (r() - 0.5) * 0.06;
      const rod = (p) => {
        x.fillStyle = `rgb(${128 * t * (1 + yellow)},${128 * t},${128 * t * (1 - yellow)})`; x.fillRect(p, y, l, h);
        x.fillStyle = "rgba(60,40,25,0.55)"; x.fillRect(p, y, 1.5, h);                // ändskarv
      };
      const p = (start + a) % N; rod(p); if (p + l > N) rod(p - N);
      for (let k = 0; k < 7; k++) {                             // ådring
        x.fillStyle = `rgba(${r() < 0.5 ? "50,30,15" : "235,215,190"},0.10)`;
        const gx = (p + r() * l * 0.5) % N; x.fillRect(gx, y + 2 + r() * (h - 4), Math.min(l * (0.3 + 0.5 * r()), N - gx), 1.2);
      }
      a += l;
    }
    x.fillStyle = `rgba(60,40,25,${i % 3 ? 0.18 : 0.5})`; x.fillRect(0, y, N, i % 3 ? 1 : 1.8);   // var tredje: brädans skarv
  }
}
function tile(x, N) {   // röd = fog, grön = plattans ton (0,5 = oförändrad)
  let s = 97; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const fg = N / 60;                                            // 1 cm
  x.fillStyle = "rgb(0,128,0)"; x.fillRect(0, 0, N, N);
  for (let i = 0; i < N * 6; i++) { x.fillStyle = `rgba(0,${r() < 0.5 ? 90 : 175},0,0.25)`; x.fillRect(r() * N, r() * N, 2 + r() * 4, 2 + r() * 3); }
  x.fillStyle = "rgb(255,128,0)";
  for (const y of [0, N / 2, N]) x.fillRect(0, y - fg / 2, N, fg);
  x.fillRect(0, 0, fg / 2, N / 2); x.fillRect(N - fg / 2, 0, fg / 2, N / 2); x.fillRect(N / 2 - fg / 2, N / 2, fg, N / 2);
}

function textureOf(card, m, nameLabel) {
  const cache = card._floorTex || (card._floorTex = new Map());
  let t = cache.get(nameLabel);
  if (!t || !card._textures.includes(t)) {
    const c = document.createElement("canvas"), N = nameLabel === "floor" ? 1024 : 512; c.width = c.height = N;
    (nameLabel === "floor" ? ek : tile)(c.getContext("2d"), N);
    t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.NoColorSpace;
    const k = card._renderer && card._renderer.capabilities; t.anisotropy = Math.min(8, (k && k.getMaxAnisotropy && k.getMaxAnisotropy()) || 1);
    card._textures.push(t); cache.set(nameLabel, t);
  }
  const before = m.onBeforeCompile, keyName = m.customProgramCacheKey.bind(m)(), [bx, bz] = CELL[nameLabel];
  m.onBeforeCompile = (sh, r) => {
    if (before) before.call(m, sh, r);
    sh.uniforms.uGtTex = { value: t };
    sh.vertexShader = "varying vec2 vGtUv;\n" + sh.vertexShader.replace("#include <begin_vertex>",
      `#include <begin_vertex>\nvGtUv = (modelMatrix * vec4(transformed, 1.0)).xz / vec2(${bx.toFixed(3)}, ${bz.toFixed(3)});`);
    sh.fragmentShader = "varying vec2 vGtUv;\nuniform sampler2D uGtTex;\n" + sh.fragmentShader.replace("#include <color_fragment>",
      "#include <color_fragment>\nvec4 sgGt = texture2D(uGtTex, vGtUv);\n" + (nameLabel === "floor"
        ? "diffuseColor.rgb *= sgGt.rgb * 2.0;" : "diffuseColor.rgb *= mix(sgGt.g * 2.0, 6.0, sgGt.r);"));   // 6 = fogens ljushet mot plattan
  };
  m.customProgramCacheKey = () => "sg-golv-" + nameLabel + keyName;
}
