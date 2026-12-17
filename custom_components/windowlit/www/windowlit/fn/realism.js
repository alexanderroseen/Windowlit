// Ultra-nivån (PLAN-3D fas 7a): fysikbaserade material med ytstruktur, himmelsljus, mjukare skuggor och ambient occlusion.
// Laddas bara när kvaliteten är "ultra" (dator). Kortet anropar: material() vid scenbygget, renderare() i _initGL,
// scen() efter ljusen, aoPass() i composern och himmel() när himmelsfärgerna räknats om.
// Modellen saknar UV: strukturen läggs triplanart i världskoordinater (meter) i shadern. Texturerna ritas i canvas – inga filer.
import { THREE } from "../oversikt.js";
import { Pass, FullScreenQuad } from "../Pass.js";

// råhet r, metall m, struktur s, rutans storlek k (m), färgvariation a, relief b, miljöljus e
const SURFACE = {
  glass: { r: 0.04, e: 1.8 }, lantern_glass: { r: 0.08, e: 1.4 }, car_cell: { r: 0.05, e: 1.6 }, water: { r: 0.03, e: 1.6 }, channelPlastic: { r: 0.25 },
  steel: { r: 0.35, m: 0.9 }, massing: { r: 0.3, m: 1 }, car_rim: { r: 0.25, m: 1 }, gate_read: { r: 0.3, m: 0.9 }, kitchen_gray: { r: 0.4, m: 0.6 },
  car: { r: 0.22, e: 1.3 }, black: { r: 0.45 }, marble: { r: 0.18 }, spa: { r: 0.35 }, spa_lock: { r: 0.6 },
  grass: { r: 0.95, s: "grass", k: 1.2, a: 0.22, b: 0.6 }, mark: { r: 0.95, s: "grass", k: 1.2, a: 0.22, b: 0.6 },
  asphalt: { r: 0.88, s: "asphalt", k: 1.5, a: 0.12, b: 0.5 }, gravel: { r: 1, s: "gravel", k: 0.8, a: 0.3, b: 1 },
  concrete: { r: 0.85, s: "concrete", k: 2.5, a: 0.12, b: 0.25 }, plinth: { r: 0.85, s: "concrete", k: 2.5, a: 0.12, b: 0.25 },
  tiles: { r: 0.8, s: "tiles", k: 0.8, a: 0.15, b: 1.2 }, brick: { r: 0.85, s: "brick", k: 0.5, a: 0.25, b: 1.4 },
  firebrick: { r: 0.9, s: "brick", k: 0.5, a: 0.2, b: 1.2 },
  roof: { r: 0.6, s: "roof", k: 0.75, a: 0.18, b: 2 }, shed_roof: { r: 0.55, m: 0.3, s: "falsplat", k: 0.6, a: 0.05, b: 1 },
  wall: { r: 0.9, s: "puts", k: 1.5, a: 0.06, b: 0.25 }, shed: { r: 0.75, s: "panel", k: 0.6, a: 0.1, b: 1.2 },
  door: { r: 0.55, s: "wood", k: 1.2, a: 0.04, b: 0.25 }, wood: { r: 0.7, s: "wood", k: 1.2, a: 0.22, b: 0.6 }, fence: { r: 0.8, s: "panel", k: 0.6, a: 0.15, b: 1 },
  floor: { r: 0.5 },   /* HM-52: strukturen ligger i fn/golvtextur.js */ floor_vat: { r: 0.35, s: "tiles", k: 0.3, a: 0.06, b: 0.8 }, floor_tile: { r: 0.6, s: "puts", k: 0.6, a: 0.1, b: 0.5 }, floor_garage: { r: 0.8, s: "concrete", k: 2.5, a: 0.12, b: 0.2 },
  floor_paint: { r: 0.45, s: "puts", k: 1.5, a: 0.06, b: 0.2 }, wall_beige: { r: 0.9, s: "puts", k: 1.5, a: 0.06, b: 0.25 }, pinePanel: { r: 0.5, s: "wood", k: 1.2, a: 0.2, b: 0.3 },
  trunk: { r: 0.95, s: "bark", k: 0.6, a: 0.25, b: 1.5 }, soil: { r: 1, s: "gravel", k: 0.6, a: 0.2, b: 0.8 },
};
const STANDARD = { r: 0.75, m: 0 };
const plantLike = /^(lov_|barr_|vaxt|tuja)/;

// ---------- canvastexturer: gråskala = höjd (ljust = högt) ----------
const N = 256;
function noise(seed) {   // enkelt värdebrus 0–1, går runt kanten (sömlöst)
  let s = seed || 1; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const g = Array.from({ length: 256 }, () => Array.from({ length: 256 }, r));
  return (x, y, f, fy = f) => {   // f, fy = antal perioder över rutan (heltal ≤ 256)
    const X = (x * f) / N, Y = (y * fy) / N, x0 = Math.floor(X), y0 = Math.floor(Y), tx = X - x0, ty = Y - y0;
    const v = (a, b) => g[((b % fy) + fy) % fy][((a % f) + f) % f];
    const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
    return (v(x0, y0) * (1 - sx) + v(x0 + 1, y0) * sx) * (1 - sy) + (v(x0, y0 + 1) * (1 - sx) + v(x0 + 1, y0 + 1) * sx) * sy;
  };
}
function draw(type) {
  const b = noise(type.length * 7919 + 13), h = new Float32Array(N * N);
  const fbm = (x, y, f, fy = f) => 0.5 * b(x, y, f, fy) + 0.3 * b(x, y, Math.min(256, f * 2), Math.min(256, fy * 2)) + 0.2 * b(x, y, Math.min(256, f * 4), Math.min(256, fy * 4));
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N, v = y / N, i = y * N + x;
    let z = 0.5;
    if (type === "brick") {   // 4 skift, förskjutna halva stenar, ljus fog nedsänkt
      const rad = Math.floor(v * 4), uu = (u * 2 + (rad % 2) * 0.5) % 1, fv = (v * 4) % 1;
      const fog = Math.min(uu, 1 - uu) * 2 * 0.5 < 0.02 || fv < 0.08;
      z = fog ? 0.1 : 0.6 + 0.25 * b((Math.floor(u * 2 + (rad % 2) * 0.5) * 37 + rad * 11) * 4, 0, 256) + 0.15 * fbm(x, y, 16);
    } else if (type === "roof") {   // betongpannor: 4 rader med vågprofil, skugglinje under varje rad
      const fv = (v * 4) % 1, road = 0.5 + 0.5 * Math.cos(u * Math.PI * 2 * 3);
      z = (fv < 0.12 ? 0.05 : 0.35 + 0.45 * road * (0.4 + 0.6 * fv)) + 0.1 * fbm(x, y, 32);
    } else if (type === "falsplat") { const fu = (u * 2) % 1; z = fu < 0.04 ? 1 : 0.4 + 0.05 * fbm(x, y, 8); }
    else if (type === "panel") { const fu = (u * 4) % 1; z = fu < 0.05 ? 0.05 : 0.55 + 0.25 * fbm(x, y, 24, 2) + 0.1 * (fu > 0.95 ? -1 : 0); }
    else if (type === "wood") z = 0.5 + 0.35 * (fbm(x, y, 1, 20) - 0.5) * 2 + 0.1 * Math.sin((u * 40 + 6 * b(x, y, 4)));
    else if (type === "tiles") { const fu = (u * 2) % 1, fv = (v * 2) % 1; z = Math.min(fu, 1 - fu, fv, 1 - fv) < 0.02 ? 0.1 : 0.6 + 0.2 * fbm(x, y, 8); }
    else if (type === "grass") z = 0.3 + 0.7 * Math.pow(fbm(x, y, 64), 1.5) + 0.25 * (b(x, y, 32) - 0.5);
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

const INJ_VERT_PARS = "varying vec3 vSgPos;\nvarying vec3 vSgNor;\n";
// instanser (stammarna i fn/trad.js) räknas med sin egen matris, annars får alla samma mönster och det sträcks av skalningen
const INJ_VERT = `mat4 sgM = modelMatrix;
#ifdef USE_INSTANCING
sgM = modelMatrix * instanceMatrix;
#endif
vec4 sgW = sgM * vec4(transformed, 1.0); vSgPos = sgW.xyz; vSgNor = normalize(mat3(sgM) * objectNormal);
`;
const INJ_FRAG_PARS = `varying vec3 vSgPos;
varying vec3 vSgNor;
uniform sampler2D uSgTex;
uniform float uSgSkala, uSgAmp, uSgBump;
float sgHojd() {   // triplanar: väggar mot x läser (z,y), mot z (x,y), golv/tak (x,z)
  vec3 w = pow(abs(normalize(vSgNor)), vec3(4.0)); w /= (w.x + w.y + w.z);
  vec3 p = vSgPos * uSgSkala;
  return texture2D(uSgTex, p.zy).r * w.x + texture2D(uSgTex, p.xz).r * w.y + texture2D(uSgTex, p.xy).r * w.z;
}
vec3 sgRelief(vec3 surf_pos, vec3 surf_norm, vec2 dHdxy, float faceDirection) {   // som three:s perturbNormalArb
  vec3 vSigmaX = normalize(dFdx(surf_pos.xyz)); vec3 vSigmaY = normalize(dFdy(surf_pos.xyz)); vec3 vN = surf_norm;
  vec3 R1 = cross(vSigmaY, vN); vec3 R2 = cross(vN, vSigmaX);
  float fDet = dot(vSigmaX, R1) * faceDirection;
  vec3 vGrad = sign(fDet) * (dHdxy.x * R1 + dHdxy.y * R2);
  return normalize(abs(fDet) * surf_norm - vGrad);
}
`;

export function create(card) {
  const r = card._renderer, aniso = Math.min(8, r.capabilities.getMaxAnisotropy ? r.capabilities.getMaxAnisotropy() : 1);
  const tex = {};
  const texture = (type) => {
    if (tex[type]) return tex[type];
    const t = new THREE.CanvasTexture(draw(type));
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; t.colorSpace = THREE.NoColorSpace;
    card._textures.push(t);
    return (tex[type] = t);
  };
  const R = {
    // MeshStandardMaterial med samma grundegenskaper som Lambert-materialet hade
    material(nameLabel, o) {
      const y = SURFACE[nameLabel] || (plantLike.test(nameLabel) ? { r: 0.9 } : STANDARD);
      const m = new THREE.MeshStandardMaterial(Object.assign(o, { roughness: y.r, metalness: y.m || 0, envMapIntensity: y.e || 1 }));
      if (y.s) {
        const u = { uSgTex: { value: texture(y.s) }, uSgScale: { value: 1 / y.k }, uSgAmp: { value: y.a || 0.1 }, uSgBump: { value: (y.b || 0.5) * 0.02 } };
        m.onBeforeCompile = (sh) => {
          Object.assign(sh.uniforms, u);
          sh.vertexShader = INJ_VERT_PARS + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n" + INJ_VERT);
          sh.fragmentShader = INJ_FRAG_PARS + sh.fragmentShader
            .replace("#include <color_fragment>", "#include <color_fragment>\nfloat sgH = sgHojd(); diffuseColor.rgb *= 1.0 + uSgAmp * (sgH - 0.5) * 2.0;")
            .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + (0.5 - sgH) * 0.2, 0.04, 1.0);")
            .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\nnormal = sgRelief(-vViewPosition, normal, vec2(dFdx(sgH), dFdy(sgH)) * uSgBump * 40.0, faceDirection);");
        };
        m.customProgramCacheKey = () => "sg-real";
      }
      return m;
    },
    renderEngine() {
      r.shadowMap.type = THREE.VSMShadowMap;   // mjuka kanter som blir mjukare med avståndet till det som skuggar
      r.toneMappingExposure = 1.0;
      // WebGL kastar inte när en shader inte kompilerar: fånga det här och låt kortet bygga om i Hög
      r.debug.checkShaderErrors = true;
      r.debug.onShaderError = (gl, prog, vs, fs) => {
        const log = [gl.getProgramInfoLog(prog), gl.getShaderInfoLog(vs), gl.getShaderInfoLog(fs)].filter(Boolean).join("\n");
        console.error("sg-hus-3d: shaderfel i Ultra\n" + log.slice(0, 2000));
        R.shaderError = (R.shaderError || 0) + 1;
        if (R.shaderError === 1) setTimeout(() => { if (card._real === R) card._ultraError(); }, 0);
      };
    },
    scen() {
      const s = card._sun.shadow, k = 30;
      s.mapSize.set(Math.min(4096, card._maxTex), Math.min(4096, card._maxTex));
      s.camera.left = -k; s.camera.right = k; s.camera.top = k; s.camera.bottom = -k; s.camera.updateProjectionMatrix();
      s.radius = 5; s.blurSamples = 16; s.bias = -0.0004; s.normalBias = 0.04;
      R.pmrem = new THREE.PMREMGenerator(r);
      R.envCanvas = document.createElement("canvas"); R.envCanvas.width = 64; R.envCanvas.height = 32;
      R.envTex = new THREE.CanvasTexture(R.envCanvas); R.envTex.mapping = THREE.EquirectangularReflectionMapping; R.envTex.colorSpace = THREE.SRGBColorSpace;
      card._textures.push(R.envTex);
    },
    // himmelsljuset: övre halvan himlen (zenit → horisont), nedre halvan marken. Görs om bara när färgerna ändras.
    skyDome(up, downward, mark) {
      if (!R.pmrem) return;
      card._hemi.intensity *= 0.45;   // miljöljuset tar över en del av det jämna ljuset
      const keyName = up.getHex() + "|" + downward.getHex() + "|" + mark.getHex();
      if (keyName === R.keyName) return;
      R.keyName = keyName;
      const x = R.envCanvas.getContext("2d"), g = x.createLinearGradient(0, 0, 0, 32), hx = (c) => "#" + c.getHexString(THREE.SRGBColorSpace);
      g.addColorStop(0, hx(up)); g.addColorStop(0.48, hx(downward)); g.addColorStop(0.52, hx(mark)); g.addColorStop(1, hx(mark.clone().multiplyScalar(0.6)));
      x.fillStyle = g; x.fillRect(0, 0, 64, 32);
      R.envTex.needsUpdate = true;
      R.envRT = R.pmrem.fromEquirectangular(R.envTex, R.envRT || null);   // samma mål återanvänds (Tidsresan ändrar färgen ofta)
      card._scen.environment = R.envRT.texture;
    },
    aoPass() { return (R.ao = new AoPass(card)); },
    stop() { if (R.envRT) R.envRT.dispose(); if (R.pmrem) R.pmrem.dispose(); if (R.ao) R.ao.dispose(); },
  };
  return R;
}

// ---------- ambient occlusion i skärmrymden: hörn, fogar och kontaktytor blir mörkare ----------
const KERNEL = Array.from({ length: 16 }, (_, i) => {
  const a = i * 2.39996, z = 0.15 + 0.85 * ((i * 7) % 16) / 16, rr = Math.sqrt(1 - z * z), s = 0.15 + 0.85 * Math.pow((i + 1) / 16, 2);
  return new THREE.Vector3(Math.cos(a) * rr * s, Math.sin(a) * rr * s, z * s);
});
const VERT = "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }";
const AO_FRAG = `uniform sampler2D tDjup; uniform mat4 uProj, uProjInv; uniform vec3 uKarna[16]; uniform float uStyrka;
varying vec2 vUv;
vec3 vyPos(vec2 uv) { float d = texture2D(tDjup, uv).x; vec4 p = uProjInv * vec4(uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0); return p.xyz / p.w; }
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  float d = texture2D(tDjup, vUv).x;
  if (d >= 0.99999) { gl_FragColor = vec4(1.0); return; }
  vec3 P = vyPos(vUv);
  vec3 Nn = normalize(cross(dFdx(P), dFdy(P))); if (Nn.z < 0.0) Nn = -Nn;
  float a = hash(gl_FragCoord.xy) * 6.2831853;
  vec3 rv = vec3(cos(a), sin(a), 0.0), T = normalize(rv - Nn * dot(rv, Nn)), B = cross(Nn, T);
  float rad = clamp(0.35 - P.z * 0.012, 0.35, 1.2), occ = 0.0;
  for (int i = 0; i < 16; i++) {
    vec3 k = uKarna[i], Q = P + (T * k.x + B * k.y + Nn * k.z) * rad;
    vec4 c = uProj * vec4(Q, 1.0); vec2 suv = c.xy / c.w * 0.5 + 0.5;
    if (suv.x < 0.0 || suv.x > 1.0 || suv.y < 0.0 || suv.y > 1.0) continue;
    float sz = vyPos(suv).z;
    occ += step(Q.z + 0.02 * rad, sz) * smoothstep(0.0, 1.0, rad / max(abs(P.z - sz), 1e-4));
  }
  gl_FragColor = vec4(vec3(clamp(1.0 - occ / 16.0 * uStyrka, 0.0, 1.0)), 1.0);
}`;
const MIX_FRAG = `uniform sampler2D tDiffuse, tAo, tDjup; uniform vec2 uPx; uniform mat4 uProjInv; uniform float uPa;
varying vec2 vUv;
float vz(vec2 uv) { float d = texture2D(tDjup, uv).x; vec4 p = uProjInv * vec4(uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0); return p.z / p.w; }
void main() {   // 5×5 oskärpa som inte blöder över kanter (vikt efter djupskillnad)
  vec4 c = texture2D(tDiffuse, vUv);
  if (uPa < 0.5) { gl_FragColor = c; return; }
  float z0 = vz(vUv), s = 0.0, w = 0.0;
  for (int x = -2; x <= 2; x++) for (int y = -2; y <= 2; y++) {
    vec2 o = vec2(float(x), float(y)) * uPx;
    float k = exp(-abs(vz(vUv + o) - z0) * 8.0 / max(0.5, -z0 * 0.05));
    s += texture2D(tAo, vUv + o).r * k; w += k;
  }
  gl_FragColor = vec4(c.rgb * (s / max(w, 1e-4)), c.a);
}`;

class AoPass extends Pass {
  constructor(card) {
    super();
    this.card = card;
    this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType });
    this.aoM = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: AO_FRAG, depthTest: false, depthWrite: false,
      uniforms: { tDepth: { value: null }, uProj: { value: new THREE.Matrix4() }, uProjInv: { value: new THREE.Matrix4() }, uKernel: { value: KERNEL }, uStrength: { value: 1.1 } } });
    this.mixM = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: MIX_FRAG, depthTest: false, depthWrite: false,
      uniforms: { tDiffuse: { value: null }, tAo: { value: this.rt.texture }, tDepth: { value: null }, uPx: { value: new THREE.Vector2() }, uProjInv: { value: new THREE.Matrix4() }, uOn: { value: 1 } } });
    this.qAo = new FullScreenQuad(this.aoM); this.qMix = new FullScreenQuad(this.mixM);
  }
  setSize(w, h) {   // AO i halv upplösning (16 sampel per pixel); den djupviktade oskärpan döljer skillnaden
    const aw = Math.max(1, Math.ceil(w / 2)), ah = Math.max(1, Math.ceil(h / 2));
    this.rt.setSize(aw, ah); this.mixM.uniforms.uPx.value.set(1 / aw, 1 / ah);
  }
  render(renderer, writeBuffer, readBuffer) {
    const cam = this.card._cam, depth = readBuffer.depthTexture;
    if (depth) {
      this.aoM.uniforms.tDepth.value = depth;
      this.aoM.uniforms.uProj.value.copy(cam.projectionMatrix); this.aoM.uniforms.uProjInv.value.copy(cam.projectionMatrixInverse);
      renderer.setRenderTarget(this.rt); this.qAo.render(renderer);
    }
    this.mixM.uniforms.tDiffuse.value = readBuffer.texture; this.mixM.uniforms.tDepth.value = depth; this.mixM.uniforms.uOn.value = depth && this.enabledAo !== false ? 1 : 0;
    this.mixM.uniforms.uProjInv.value.copy(cam.projectionMatrixInverse);
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer); this.qMix.render(renderer);
  }
  dispose() { this.rt.dispose(); this.aoM.dispose(); this.mixM.dispose(); this.qAo.dispose(); this.qMix.dispose(); }
}
