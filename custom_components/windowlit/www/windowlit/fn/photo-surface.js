/* Cloth, wood and plaster in Ultra from photographed materials (ULTRA-BAKAT-c, bildlyft/ytor.py): the picture gives grain and relief, the thing keeps its own colour.
   Each file is a tile with the colour to the left and the relief to the right. Laid from three sides in the space of the home, so no part needs coordinates of its own. */
import * as THREE from "../three.module.min.js";

// file, size of the tile in m, how much of its colour, how much relief
const LINEN = ["linen", 0.7, 1, 2.5], CURTAIN = ["linen", 0.4, 0.8, 1.5], WEAVE = ["weave", 0.22, 0, 1.2], WALNUT = ["walnut", 1, 1, 1], OAK = ["oak", 1.83, 1, 1], PLASTER = ["plaster", 1.6, 0.25, 0.8];
const OF = { linen: LINEN, weave: WEAVE, walnut: WALNUT, oak: OAK, soffa: LINEN, soffa_sand: LINEN, soffa_dyna: LINEN, divan_dyna: LINEN, divan_tyg: LINEN, stol_tyg: LINEN, repdyna: LINEN, akacia: WALNUT, valnot: WALNUT, ek_ljus: OAK, floor: ["oak", 1.83, 0.6, 0.6], wall: PLASTER, wall_beige: PLASTER };
const FAMILY = [[/^gardin_/, CURTAIN], [/^matta_/, WEAVE]];
/** What a surface is drawn with, by the name textureName() gives. null = nothing here. */
export const photoOf = (name) => (Object.hasOwn(OF, name) ? OF[name] : (FAMILY.find(([re]) => re.test(name)) || [])[1]) || null;

const VERT = `mat4 phMat = modelMatrix;
#ifdef USE_INSTANCING
phMat = modelMatrix * instanceMatrix;
#endif
vPhPos = (phMat * vec4(transformed, 1.0)).xyz; vPhNor = mat3(phMat) * objectNormal;
`;
const PARS = `varying vec3 vPhPos, vPhNor; uniform sampler2D uPhCol, uPhNor; uniform vec3 uPhSet;
vec3 phWeight() { vec3 w = pow(abs(normalize(vPhNor)), vec3(6.0)); return w / (w.x + w.y + w.z); }
vec3 phColour() { vec3 w = phWeight(), p = vPhPos * uPhSet.x, c = texture2D(uPhCol, p.zy).rgb * w.x + texture2D(uPhCol, p.xz).rgb * w.y + texture2D(uPhCol, p.xy).rgb * w.z; return mix(vec3(1.0), 2.0 * c * c, uPhSet.y); }
vec3 phRelief() { vec3 w = phWeight(), p = vPhPos * uPhSet.x; vec2 a = texture2D(uPhNor, p.zy).rg * 2.0 - 1.0, b = texture2D(uPhNor, p.xz).rg * 2.0 - 1.0, c = texture2D(uPhNor, p.xy).rg * 2.0 - 1.0; return uPhSet.z * (w.x * vec3(0.0, a.y, a.x) + w.y * vec3(b.x, 0.0, b.y) + w.z * vec3(c, 0.0)); }
`;

export class PhotoSurface {
  constructor(card, anisotropy) { this.k = card; this.anisotropy = anisotropy; this.files = {}; }

  /** Flat grey until the file is here: the thing looks as it did without it, also when the file cannot be fetched. */
  _file(name) {
    if (this.files[name]) return this.files[name];
    const flat = (r, g, b) => { const t = new THREE.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1); t.needsUpdate = true; this.k._textures.push(t); return { value: t }; }, f = this.files[name] = { col: flat(180, 180, 180), nor: flat(128, 128, 255) };
    this._picture(new URL(`../surface/${name}.jpg`, import.meta.url).href).then((im) => {
      if (!this.k._textures || this.stopped) return;
      const n = im.height; for (const [u, x] of [[f.col, 0], [f.nor, n]]) {
        const c = document.createElement("canvas"); c.width = c.height = n; c.getContext("2d").drawImage(im, x, 0, n, n, 0, 0, n, n);
        const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = this.anisotropy; t.colorSpace = THREE.NoColorSpace; this.k._textures.push(t); u.value = t;
      }
      if (this.k._drawNow) this.k._drawNow();
    }).catch((e) => console.warn("windowlit: surface " + name, e));
    return f;
  }

  _picture(url) { return new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => no(new Error("not fetched")); im.src = url; }); }

  hook(m, [name, size, colour, relief]) {
    const f = this._file(name), set = { value: new THREE.Vector3(1 / size, colour, relief) };
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, { uPhCol: f.col, uPhNor: f.nor, uPhSet: set });
      sh.vertexShader = "varying vec3 vPhPos, vPhNor;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n" + VERT);
      sh.fragmentShader = PARS + sh.fragmentShader.replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.rgb *= phColour();")
        .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\nnormal = normalize(normal + mat3(viewMatrix) * phRelief());");
    };
    m.customProgramCacheKey = () => "photo-surface"; m.surfaceHook = [m.onBeforeCompile, m.customProgramCacheKey];
    return m;
  }

  stop() { this.stopped = true; }
}
