



import { THREE } from "../overview.js";
import { Pass, FullScreenQuad } from "../Pass.js";
import { draw } from "./surface-texture.js";
import { textureName } from "./material-names.js";
import { BakedLight } from "./baked-light.js";
import { info, fileUrl } from "./datadir.js";
import { roomBoxes } from "./lamps3d.js";
import { PhotoSurface, photoOf } from "./photo-surface.js";


const SURFACE = {
  glass: { r: 0.04, e: 1.8 }, lantern_glass: { r: 0.08, e: 1.4 }, car_cell: { r: 0.05, e: 1.6 }, water: { r: 0.03, e: 1.6 }, channelPlastic: { r: 0.25 },
  steel: { r: 0.35, m: 0.9 }, massing: { r: 0.3, m: 1 }, car_rim: { r: 0.25, m: 1 }, gate_read: { r: 0.3, m: 0.9 }, kitchen_gray: { r: 0.4, m: 0.6 },
  car: { r: 0.22, e: 1.3 }, black: { r: 0.45 }, marble: { r: 0.18 }, spa: { r: 0.35 }, spa_lock: { r: 0.6 },
  grass: { r: 0.95, s: "grass", k: 1.2, a: 0.22, b: 0.6 }, mark: { r: 0.95, s: "grass", k: 1.2, a: 0.22, b: 0.6 },
  hedge: { r: 0.95, s: "leaves", k: 1.1, a: 0.35, b: 1.4 },
  asphalt: { r: 0.88, s: "asphalt", k: 1.5, a: 0.12, b: 0.5 }, gravel: { r: 1, s: "gravel", k: 0.8, a: 0.3, b: 1 },
  concrete: { r: 0.85, s: "concrete", k: 2.5, a: 0.12, b: 0.25 }, plinth: { r: 0.85, s: "concrete", k: 2.5, a: 0.12, b: 0.25 },
  tiles: { r: 0.8, s: "tiles", k: 0.8, a: 0.15, b: 1.2 }, brick: { r: 0.85, s: "brick", k: 0.5, a: 0.25, b: 1.4 },
  firebrick: { r: 0.9, s: "brick", k: 0.5, a: 0.2, b: 1.2 },
  roof: { r: 0.6, s: "roof", k: 0.75, a: 0.18, b: 2 }, shed_roof: { r: 0.55, m: 0.3, s: "falsplat", k: 0.6, a: 0.05, b: 1 },
  roof_sheet: { r: 0.5, m: 0.3, s: "falsplat", k: 0.8, a: 0.08, b: 1.4 }, roof_sheet_x: { r: 0.5, m: 0.3, s: "falsplatX", k: 0.8, a: 0.08, b: 1.4 }, roof_felt: { r: 0.95, s: "concrete", k: 1.5, a: 0.1, b: 0.4 },
  wall: { r: 0.9, s: "puts", k: 1.5, a: 0.06, b: 0.25 }, shed: { r: 0.75, s: "panel", k: 0.6, a: 0.1, b: 1.2 },
  lap: { r: 0.75, s: "lap", k: 0.6, a: 0.1, b: 1.4 }, stone: { r: 0.9, s: "stone", k: 0.9, a: 0.3, b: 1.4 },
  door: { r: 0.55, s: "wood", k: 1.2, a: 0.04, b: 0.25 }, wood: { r: 0.7, s: "wood", k: 1.2, a: 0.22, b: 0.6 }, deck: { r: 0.7, s: "deck", k: 1.12, a: 0.34, b: 1 }, deck_z: { r: 0.7, s: "deckZ", k: 1.12, a: 0.34, b: 1 }, wood_up: { r: 0.75, s: "woodUp", k: 1.2, a: 0.14, b: 0.5 }, fence: { r: 0.8, s: "panel", k: 0.6, a: 0.15, b: 1 },
  floor: { r: 0.5 },     floor_vat: { r: 0.35, s: "tiles", k: 0.3, a: 0.06, b: 0.8 }, floor_tile: { r: 0.6, s: "puts", k: 0.6, a: 0.1, b: 0.5 }, floor_slate: { r: 0.6, s: "puts", k: 0.6, a: 0.1, b: 0.5 }, floor_slate_square: { r: 0.6, s: "puts", k: 0.6, a: 0.1, b: 0.5 }, floor_garage: { r: 0.8, s: "concrete", k: 2.5, a: 0.12, b: 0.2 },
  floor_paint: { r: 0.45, s: "puts", k: 1.5, a: 0.06, b: 0.2 }, wall_beige: { r: 0.9, s: "puts", k: 1.5, a: 0.06, b: 0.25 }, pinePanel: { r: 0.5, s: "wood", k: 1.2, a: 0.2, b: 0.3 },
  trunk: { r: 0.95, s: "bark", k: 0.6, a: 0.25, b: 1.5 }, soil: { r: 1, s: "gravel", k: 0.6, a: 0.2, b: 0.8 },
};
const STANDARD = { r: 0.75, m: 0 };
const plantLike = /^(lov_|barr_|vaxt|tuja)/;


const INJ_VERT_PARS = "varying vec3 vSgPos;\nvarying vec3 vSgNor;\n";

const INJ_VERT = `mat4 stMat = modelMatrix;
#ifdef USE_INSTANCING
stMat = modelMatrix * instanceMatrix;
#endif
vec4 stPos = stMat * vec4(transformed, 1.0); vSgPos = stPos.xyz; vSgNor = normalize(mat3(stMat) * objectNormal);
`;
const INJ_FRAG_PARS = `varying vec3 vSgPos;
varying vec3 vSgNor;
uniform sampler2D uSgTex;
uniform float uSgScale, uSgAmp, uSgBump;
float sgHojd() {   // Triplanar wall and floor projections
  vec3 w = pow(abs(normalize(vSgNor)), vec3(4.0)); w /= (w.x + w.y + w.z);
  vec3 p = vSgPos * uSgScale;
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

/* The worked-out light of the rooms (baked-light.js) lies in the data area of the home, one file per room: bild/baked-<room>.json. A home without them has point lights.
   To try files out: localStorage sg_bakat = "all" or the ids of some rooms with commas, read from beside the card; "off" = neither that light nor the photographed materials. */
const BAKED = /^bild\/baked-[\w-]+\.json$/;
const trial = () => { try { return (localStorage.getItem("sg_bakat") || "").split(",").map((r) => r.replace(/[^\w-]/g, "")).filter(Boolean); } catch (e) { return []; } };
const beside = (name) => new URL(`../baked-${name}.json`, import.meta.url).href;
const read = (url) => fetch(url).then((q) => (q.ok ? q.json() : null)).catch(() => null);   // one room that cannot be fetched does not take the light from the others
/** Where the light of the rooms is: the addresses of the files, known before the first material is made. */
export async function prepare(card) {
  const own = trial(); let i = null;
  if (own[0] === "off") return (card._bakedUrls = []);
  if (own.length) return (card._bakedUrls = (own[0] === "all" ? (await read(beside("all"))) || [] : own).map(beside));
  try { i = await info(card._hassLive || card._hass); } catch (e) { /* point lights */ }
  return (card._bakedUrls = Object.keys((i && i.files) || {}).filter((n) => BAKED.test(n)).map((n) => fileUrl(i, n)));
}

export function create(card) {
  const urls = card._bakedUrls || [];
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
    baked: urls.length ? new BakedLight(card) : null, photo: trial()[0] === "off" ? null : new PhotoSurface(card, aniso),
    material(nameLabel, o) {
      const y = SURFACE[textureName(nameLabel)] || (plantLike.test(nameLabel) ? { r: 0.9 } : STANDARD);
      const m = new THREE.MeshStandardMaterial(Object.assign(o, { roughness: y.r, metalness: y.m || 0, envMapIntensity: y.e || 1 }));
      const photo = R.photo && photoOf(textureName(nameLabel));
      if (photo) R.photo.hook(m, photo);
      else if (y.s) {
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
        m.surfaceHook = [m.onBeforeCompile, m.customProgramCacheKey];   // for the parts that are drawn as one (merged-meshes.js)
      }
      return R.baked ? R.baked.hook(m) : m;
    },
    renderEngine() {
      r.shadowMap.type = THREE.VSMShadowMap;
      r.toneMappingExposure = 1.0;

      r.debug.checkShaderErrors = true;
      r.debug.onShaderError = (gl, prog, vs, fs) => {
        const log = [gl.getProgramInfoLog(prog), gl.getShaderInfoLog(vs), gl.getShaderInfoLog(fs)].filter(Boolean).join("\n");
        console.error("sg-hus-3d: shaderfel i Ultra\n" + log.slice(0, 2000));
        R.shaderError = (R.shaderError || 0) + 1;
        if (R.shaderError === 1) setTimeout(() => { if (card._real === R) card._ultraError(); }, 0);
      };
    },
    scen() {
      if (R.baked) Promise.all(urls.map(read)).then((files) => { if (card._real === R && R.baked.load(files, roomBoxes(card)) && card._apply) card._apply(); }).catch((e) => console.error("windowlit: baked light", e));
      const s = card._sun.shadow, k = 30;
      s.mapSize.set(Math.min(4096, card._maxTex), Math.min(4096, card._maxTex));
      s.camera.left = -k; s.camera.right = k; s.camera.top = k; s.camera.bottom = -k; s.camera.updateProjectionMatrix();
      s.radius = 5; s.blurSamples = 16; s.bias = -0.0004; s.normalBias = 0.04;
      R.pmrem = new THREE.PMREMGenerator(r);
      R.envCanvas = document.createElement("canvas"); R.envCanvas.width = 64; R.envCanvas.height = 32;
      R.envTex = new THREE.CanvasTexture(R.envCanvas); R.envTex.mapping = THREE.EquirectangularReflectionMapping; R.envTex.colorSpace = THREE.SRGBColorSpace;
      card._textures.push(R.envTex);
    },

    skyDome(up, downward, mark) {
      if (!R.pmrem) return;
      card._hemi.intensity *= 0.45;
      const keyName = up.getHex() + "|" + downward.getHex() + "|" + mark.getHex();
      if (keyName === R.keyName) return;
      R.keyName = keyName;
      const x = R.envCanvas.getContext("2d"), g = x.createLinearGradient(0, 0, 0, 32), hx = (c) => "#" + c.getHexString(THREE.SRGBColorSpace);
      g.addColorStop(0, hx(up)); g.addColorStop(0.48, hx(downward)); g.addColorStop(0.52, hx(mark)); g.addColorStop(1, hx(mark.clone().multiplyScalar(0.6)));
      x.fillStyle = g; x.fillRect(0, 0, 64, 32);
      R.envTex.needsUpdate = true;
      R.envRT = R.pmrem.fromEquirectangular(R.envTex, R.envRT || null);
      card._scen.environment = R.envRT.texture;
    },
    aoPass() { return (R.ao = new AoPass(card)); },
    stop() { if (R.baked) R.baked.away(); if (R.photo) R.photo.stop(); if (R.envRT) R.envRT.dispose(); if (R.pmrem) R.pmrem.dispose(); if (R.ao) R.ao.dispose(); },
  };
  return R;
}


const KERNEL = Array.from({ length: 16 }, (_, i) => {
  const a = i * 2.39996, z = 0.15 + 0.85 * ((i * 7) % 16) / 16, rr = Math.sqrt(1 - z * z), s = 0.15 + 0.85 * Math.pow((i + 1) / 16, 2);
  return new THREE.Vector3(Math.cos(a) * rr * s, Math.sin(a) * rr * s, z * s);
});
const VERT = "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }";
const AO_FRAG = `uniform sampler2D tDepth; uniform mat4 uProj, uProjInv; uniform vec3 uKernel[16]; uniform float uStrength;
varying vec2 vUv;
vec3 vyPos(vec2 uv) { float d = texture2D(tDepth, uv).x; vec4 p = uProjInv * vec4(uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0); return p.xyz / p.w; }
vec3 aoSide(vec3 P, vec2 uv, vec2 o) { vec3 a = vyPos(uv + o) - P, b = P - vyPos(uv - o); return abs(a.z) < abs(b.z) ? a : b; }   // the neighbour on the same surface, not the one behind an edge
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  vec2 size = vec2(textureSize(tDepth, 0)), uv = (floor(vUv * size) + 0.5) / size;   // the middle of a point of the depth: beside it, a wall seen at a low angle would lie in front of itself
  float d = texture2D(tDepth, uv).x;
  if (d >= 0.99999) { gl_FragColor = vec4(1.0); return; }
  vec3 P = vyPos(uv), X = aoSide(P, uv, vec2(1.0 / size.x, 0.0)), Y = aoSide(P, uv, vec2(0.0, 1.0 / size.y));
  vec3 Nn = normalize(cross(X, Y)); if (Nn.z < 0.0) Nn = -Nn;
  float a = hash(gl_FragCoord.xy) * 6.2831853;
  vec3 rv = vec3(cos(a), sin(a), 0.0), T = normalize(rv - Nn * dot(rv, Nn)), B = cross(Nn, T);
  float rad = clamp(0.35 - P.z * 0.012, 0.35, 1.2), occ = 0.0, near = 0.02 * rad + abs(X.z) + abs(Y.z);   // one point of the depth covers this much of the surface
  for (int i = 0; i < 16; i++) {
    vec3 k = uKernel[i], Q = P + (T * k.x + B * k.y + Nn * k.z) * rad;
    vec4 c = uProj * vec4(Q, 1.0); vec2 suv = c.xy / c.w * 0.5 + 0.5;
    if (suv.x < 0.0 || suv.x > 1.0 || suv.y < 0.0 || suv.y > 1.0) continue;
    float sz = vyPos(suv).z;
    occ += step(Q.z + near, sz) * smoothstep(0.0, 1.0, rad / max(abs(P.z - sz), 1e-4));
  }
  gl_FragColor = vec4(vec3(clamp(1.0 - occ / 16.0 * uStrength, 0.0, 1.0)), 1.0);
}`;
const MIX_FRAG = `uniform sampler2D tDiffuse, tAo, tDepth; uniform vec2 uPx; uniform mat4 uProjInv; uniform float uOn;
varying vec2 vUv;
float vz(vec2 uv) { float d = texture2D(tDepth, uv).x; vec4 p = uProjInv * vec4(uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0); return p.z / p.w; }
void main() {   // 5×5 blur that does not bleed over edges (weighted by depth difference)
  vec4 c = texture2D(tDiffuse, vUv);
  if (uOn < 0.5) { gl_FragColor = c; return; }
  float z0 = vz(vUv), s = 0.0, w = 0.0;
  vec2 a = vec2(vz(vUv + vec2(uPx.x, 0.0)), vz(vUv + vec2(0.0, uPx.y))) - z0, b = z0 - vec2(vz(vUv - vec2(uPx.x, 0.0)), vz(vUv - vec2(0.0, uPx.y))), g = mix(b, a, step(abs(a), abs(b)));   // how the surface leans: along it is no edge
  for (int x = -2; x <= 2; x++) for (int y = -2; y <= 2; y++) {
    vec2 o = vec2(float(x), float(y)) * uPx;
    float k = exp(-abs(vz(vUv + o) - z0 - g.x * float(x) - g.y * float(y)) * 8.0 / max(0.5, -z0 * 0.05));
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
  setSize(w, h) {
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
