// Surface textures (render, roof tiles, wood …) drawn in canvas, shared by Ultra (realism.js) and the light variant for Medium and High (SLP-7).
// The light variant keeps the Lambert material: one texture read per pixel, no relief, no extra draw calls. Loaded only when the level has `structure`.
import { THREE } from "../overview.js";

function noise(seed, N) {
  let s = seed || 1; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const g = Array.from({ length: 256 }, () => Array.from({ length: 256 }, r));
  return (x, y, f, fy = f) => {
    const X = (x * f) / N, Y = (y * fy) / N, x0 = Math.floor(X), y0 = Math.floor(Y), tx = X - x0, ty = Y - y0;
    const v = (a, b) => g[((b % fy) + fy) % fy][((a % f) + f) % f];
    const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
    return (v(x0, y0) * (1 - sx) + v(x0 + 1, y0) * sx) * (1 - sy) + (v(x0, y0 + 1) * (1 - sx) + v(x0 + 1, y0 + 1) * sx) * sy;
  };
}
export function draw(type, N = 256) {
  const b = noise(type.length * 7919 + 13, N), h = new Float32Array(N * N);
  const fbm = (x, y, f, fy = f) => 0.5 * b(x, y, f, fy) + 0.3 * b(x, y, Math.min(256, f * 2), Math.min(256, fy * 2)) + 0.2 * b(x, y, Math.min(256, f * 4), Math.min(256, fy * 4));
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N, v = y / N, i = y * N + x;
    let z = 0.5;
    if (type === "brick") {
      const rad = Math.floor(v * 4), uu = (u * 2 + (rad % 2) * 0.5) % 1, fv = (v * 4) % 1;
      const fog = Math.min(uu, 1 - uu) * 2 * 0.5 < 0.02 || fv < 0.08;
      z = fog ? 0.1 : 0.6 + 0.25 * b((Math.floor(u * 2 + (rad % 2) * 0.5) * 37 + rad * 11) * 4, 0, 256) + 0.15 * fbm(x, y, 16);
    } else if (type === "roof") {
      const fv = (v * 4) % 1, road = 0.5 + 0.5 * Math.cos(u * Math.PI * 2 * 3);
      z = (fv < 0.12 ? 0.05 : 0.35 + 0.45 * road * (0.4 + 0.6 * fv)) + 0.1 * fbm(x, y, 32);
    } else if (type === "falsplat") { const fu = (u * 2) % 1; z = fu < 0.04 ? 1 : 0.4 + 0.05 * fbm(x, y, 8); }
    else if (type === "falsplatX") { const fv = (v * 2) % 1; z = fv < 0.04 ? 1 : 0.4 + 0.05 * fbm(x, y, 8); }   // the seams go the other way
    else if (type === "panel") { const fu = (u * 4) % 1; z = fu < 0.05 ? 0.05 : 0.55 + 0.25 * fbm(x, y, 24, 2) + 0.1 * (fu > 0.95 ? -1 : 0); }
    else if (type === "lap") { const fv = (v * 4) % 1; z = fv < 0.09 ? 0.05 : 0.45 + 0.2 * fv + 0.2 * fbm(x, y, 2, 24); }   // each board stands out over the one below, and shades it
    else if (type === "stone") {
      const wob = 0.05 * (b(x, y, 8) - 0.5), rad = Math.floor(v * 4 + wob) & 3, fv = (v * 4 + wob + 4) % 1, along = u * (rad % 2 ? 2 : 3) + [0, 0.37, 0.61, 0.13][rad] + wob, n = Math.floor(along) % (rad % 2 ? 2 : 3), fu = ((along % 1) + 1) % 1;
      z = Math.min(fu, 1 - fu) < 0.035 || Math.min(fv, 1 - fv) < 0.05 ? 0.05 : 0.3 + 0.12 * ((n * 5 + rad * 3) % 5) + 0.25 * fbm(x, y, 16);
    }
    else if (type === "wood") z = 0.5 + 0.35 * (fbm(x, y, 1, 20) - 0.5) * 2 + 0.1 * Math.sin((u * 40 + 6 * b(x, y, 4)));
    else if (type === "deck" || type === "deckZ") {   // eight boards side by side with a gap between them, along x or along z
      const [p, q, along] = type === "deck" ? [v, y, x] : [u, x, y], n = Math.floor(p * 8);
      z = (p * 8) % 1 < 0.06 ? 0 : 0.5 + 0.03 * ((n * 5) % 8 - 3.5) + 0.3 * (fbm(along, q, 2, 32) - 0.5);
    }
    else if (type === "woodUp") z = 0.5 + 0.35 * (fbm(x, y, 20, 1) - 0.5) * 2 + 0.1 * Math.sin((v * 40 + 6 * b(x, y, 4)));   // boards that stand up
    else if (type === "tiles") { const fu = (u * 2) % 1, fv = (v * 2) % 1; z = Math.min(fu, 1 - fu, fv, 1 - fv) < 0.02 ? 0.1 : 0.6 + 0.2 * fbm(x, y, 8); }
    else if (type === "grass") z = 0.3 + 0.7 * Math.pow(fbm(x, y, 64), 1.5) + 0.25 * (b(x, y, 32) - 0.5);
    else if (type === "leaves") z = 0.15 + 0.55 * Math.pow(fbm(x, y, 9), 1.2) + 0.4 * b(x, y, 40);   // a clipped hedge: tufts with leaves on them
    else if (type === "gravel") z = Math.pow(b(x, y, 48), 2.2) * 0.8 + 0.2 * b(x, y, 16);
    else if (type === "asphalt") z = 0.5 + 0.35 * (b(x, y, 64) - 0.5) + 0.15 * (b(x, y, 8) - 0.5);
    else if (type === "concrete") z = 0.5 + 0.3 * (fbm(x, y, 4) - 0.5) + 0.12 * (b(x, y, 64) - 0.5);
    else if (type === "puts") z = 0.5 + 0.4 * (b(x, y, 64) - 0.5) + 0.2 * (fbm(x, y, 8) - 0.5);
    else if (type === "bark") z = 0.5 + 0.45 * (fbm(x, y, 16, 2) - 0.5) * 2;
    h[i] = Math.min(1, Math.max(0, z));
  }
  const c = document.createElement("canvas"); c.width = c.height = N;
  const x = c.getContext("2d"), img = x.createImageData(N, N);
  for (let i = 0; i < N * N; i++) { const v = Math.round(h[i] * 255); img.data.set([v, v, v, 255], i * 4); }
  x.putImageData(img, 0, 0);
  return c;
}

// texture, tile size (m), strength. Only the large outdoor surfaces: small things do not repay the cost.
const LIGHT = {
  roof: ["roof", 0.75, 0.42], shed_roof: ["falsplat", 0.6, 0.16], roof_sheet: ["falsplat", 0.8, 0.34], roof_sheet_x: ["falsplatX", 0.8, 0.34], roof_felt: ["concrete", 1.5, 0.12], wall: ["puts", 1.5, 0.14], shed: ["panel", 0.6, 0.3],
  lap: ["lap", 0.6, 0.34], stone: ["stone", 0.9, 0.36],
  grass: ["grass", 2.4, 0.26], mark: ["grass", 2.4, 0.26], hedge: ["leaves", 1.1, 0.5], asphalt: ["asphalt", 1.5, 0.2], gravel: ["gravel", 0.9, 0.34], tiles: ["tiles", 0.8, 0.26],
  deck: ["deck", 1.12, 0.42], deck_z: ["deckZ", 1.12, 0.42],
  wood: ["wood", 1.2, 0.3], wood_up: ["woodUp", 1.2, 0.2], fence: ["panel", 0.6, 0.3], brick: ["brick", 0.5, 0.4], pinePanel: ["wood", 1.2, 0.2],
};
const M = 128;   // half of Ultra: a quarter of the memory and of the time at start

function canvasTexture(type) {   // height plus light from above, around mid grey so that the colour is the same from far away
  const src = draw(type, M), x = src.getContext("2d"), img = x.getImageData(0, 0, M, M), d = img.data, v = new Float32Array(M * M);
  let sum = 0;
  for (let y = 0; y < M; y++) for (let i = 0; i < M; i++) {
    const h = d[(y * M + i) * 4], up = d[(((y + M - 1) % M) * M + i) * 4];
    sum += v[y * M + i] = h + 0.6 * (h - up);
  }
  const mean = sum / v.length;
  for (let i = 0; i < v.length; i++) d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = Math.max(0, Math.min(255, Math.round(127.5 + (v[i] - mean) * 0.8)));
  x.putImageData(img, 0, 0);
  return src;
}

const PICTURES = {};   // drawn once: the house is built again each time a thing is saved

const VERT = `mat4 stMat = modelMatrix;
#ifdef USE_INSTANCING
stMat = modelMatrix * instanceMatrix;
#endif
vec3 stNor = abs(mat3(stMat) * objectNormal), stPos = (stMat * vec4(transformed, 1.0)).xyz * uSgScale;
vSgUv = stNor.y > max(stNor.x, stNor.z) ? stPos.xz : (stNor.x > stNor.z ? stPos.zy : stPos.xy);
`;
const FRAG = `diffuseColor.rgb *= 1.0 + uSgAmp * (texture2D(uSgTex, vSgUv).r - 0.5) * 2.0;
`;

export function create(card) {
  const tex = {}, aniso = Math.min(4, card._renderer.capabilities.getMaxAnisotropy());
  const texture = (type) => {
    if (tex[type]) return tex[type];
    const t = tex[type] = new THREE.CanvasTexture(PICTURES[type] ||= canvasTexture(type));
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; t.colorSpace = THREE.NoColorSpace;
    card._textures.push(t);
    return t;
  };
  return {
    apply(nameLabel, m) {
      const s = LIGHT[nameLabel]; if (!s) return m;
      const u = { uSgTex: { value: texture(s[0]) }, uSgScale: { value: 1 / s[1] }, uSgAmp: { value: s[2] } };
      m.onBeforeCompile = (sh) => {
        Object.assign(sh.uniforms, u);
        sh.vertexShader = "varying vec2 vSgUv;\nuniform float uSgScale;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n" + VERT);
        sh.fragmentShader = "varying vec2 vSgUv;\nuniform sampler2D uSgTex;\nuniform float uSgAmp;\n" + sh.fragmentShader.replace("#include <color_fragment>", "#include <color_fragment>\n" + FRAG);
      };
      m.customProgramCacheKey = () => "sg-light-surface";
      m.surfacePattern = u;   // light-map.js draws the boards of a deck in the light on it too
      m.surfaceHook = [m.onBeforeCompile, m.customProgramCacheKey];   // for the parts that are drawn as one (merged-meshes.js)
      return m;
    },
  };
}
