// When the things in the house have changed, the house is built again on a graphics card that is already warm: what it has learned to draw stays,
// and so does the last picture, until the new one is there. What belonged to the old house is given back, because nothing else does it when the context lives on.
import { disposeComposer } from "./composer-cleanup.js";

const MOST = 160;   // programs. A home that has collected more of them than this starts from the beginning once
const HELD = new WeakSet(), HEARD = new WeakMap(), OWN = /^webglcontext/;

/** The listeners of a canvas are written down, so that a house built on the same canvas does not answer twice. Those of the graphics card itself stay. */
export function listening(canvas) {
  const add = canvas.addEventListener, list = []; HEARD.set(canvas, list);
  canvas.addEventListener = function (type, f, o) { if (!OWN.test(type)) list.push([type, f, o]); return add.call(this, type, f, o); };
  return canvas;
}
const silence = (canvas) => { const l = HEARD.get(canvas); if (l) for (const [type, f, o] of l.splice(0)) canvas.removeEventListener(type, f, o); };

/** true = the card can go on with its graphics card. Ultra changes the settings of it, and a lost one is of no use. */
export function canKeep(k) {
  const r = k._renderer; if (!r?.info?.programs || !HEARD.has(k._canvas) || k._real || k._level?.pbr || k._glIsLost || r.getContext().isContextLost()) return false;
  return r.info.programs.length <= MOST;
}
/** Before the old house is taken down: one more user of every program, so that none is thrown away with the last surface that used it. */
export function hold(r) { for (const p of r.info.programs) if (!HELD.has(p)) { HELD.add(p); p.usedTimes++; } }

/** What the old house had on the graphics card, apart from the shapes: surfaces, pictures, shadows and rows of copies. */
export function giveBack(scen) {
  const seen = new Set(), away = (x) => { if (x && !seen.has(x)) { seen.add(x); x.dispose?.(); } };
  scen.traverse((o) => {
    if (o.isLight || o.isInstancedMesh || o.isBatchedMesh || o.isSkinnedMesh) away(o);
    for (const m of [o.material, o.customDepthMaterial, o.customDistanceMaterial].flat()) if (m && !seen.has(m)) {
      for (const v of [...Object.values(m), ...Object.values(m.uniforms || {}).map((u) => u?.value)]) if (v?.isTexture) away(v);
      away(m);
    }
  });
  for (const t of [scen.background, scen.environment]) if (t?.isTexture) away(t);
}

/** The glow around lamps belongs to the graphics card too, and is the same for every house. Not when the photo mode has put something of its own in it. */
export function keptEffects(k) {
  const c = k._composer; if (!c || c.passes.length !== 3 || c.passes[1] !== k._bloom || c.passes[2] !== k._outputPass) return null;
  c.passes[0].scene = c.passes[0].camera = null; return { _composer: c, _bloom: k._bloom, _outputPass: k._outputPass };
}

/** After the old house: { r, q, effects } to go on with. */
export function kept(k, effects) { silence(k._canvas); return { r: k._renderer, q: k._q, effects }; }

/** As it was when it was new, apart from what it has learned. null = make a new one. */
export function takeUp({ r, q }, quality) {
  if (q !== quality || r.getContext().isContextLost()) return null;
  r.setRenderTarget(null); r.localClippingEnabled = false; r.clippingPlanes = []; r.autoClear = true; r.shadowMap.autoUpdate = r.shadowMap.needsUpdate = true; r.info.autoReset = true;
  return r;
}
export function drop({ r, effects: e }) { if (e) disposeComposer(e._composer, e._bloom, e._outputPass); r.dispose(); r.forceContextLoss(); }
