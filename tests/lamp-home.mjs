/* A home with its lamps, without a browser: the card's own methods on the meshes that carry light. For lamp-place.test.mjs and indoor-strips.test.mjs. */
import { readFileSync } from 'node:fs';
const elements = {}, W = '../custom_components/windowlit/www/windowlit/';
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.location ??= new URL('http://localhost/');
globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get: (n) => elements[n], define: (n, t) => { elements[n] = t; } };
const ctx = new Proxy({}, { get: (_, k) => (k === 'createImageData' ? (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }) : () => ({ addColorStop() {} })), set: () => true });
globalThis.document ??= { createElement: () => ({ getContext: () => ctx, style: {} }) };
await import(W + 'windowlit-card.js');
export const THREE = await import(W + 'three.module.min.js');
const kit = await import(W + 'fn/kit.js');
export const { TYPES } = kit;
const read = async (path) => JSON.parse(readFileSync(new URL(W + 'fn/' + path.replace('./', ''), import.meta.url), 'utf8'));
await kit.types(read);
const { buildHouseEverything } = await import(W + 'fn/planbuild.js'), { fillRoomLights } = await import(W + 'fn/room-lights.js');
const Card = elements['windowlit-card'].prototype;
const FIXTURE = /^(takarm_|kronan_|armatur_|mobel_(bordslampa|vagglampa|golvlampa)|forrad_vagglampa|lekstuga_vagglampa)/;
const familyOf = (n) => n.replace(/_(arm|hylsa|sladd|ror|kupa|band|ring|mitt|knopp|lob|skena|pinne|spot|fot|kropp|skarv|glas|lock|kant|pelare|skarm|faste|stang|tak|spira)(_.*)?$/, '');

/** The model of a drawing. */
export const drawn = async (plan) => { const d = await buildHouseEverything(structuredClone(plan)); fillRoomLights(d); return d; };

// Only opt in for repeated plain drawing data. A fresh copy keeps changes
// to one room, gate, road or piece of furniture local to a single case.
export function cachedDrawing(build = drawn) {
  const drawings = new Map();
  return async input => {
    const key = JSON.stringify(input);
    if (!drawings.has(key)) drawings.set(key, build(input));
    return structuredClone(await drawings.get(key));
  };
}

/** The card on that model. states: { 'light.x': 'on' }, all lamps of the model are on when nothing is said. positions: what is saved for the lamps from Home Assistant, items: what is saved as furnished. */
export async function lampHome(data, { states, entities = {}, positions = {}, outdoor = {}, items = null, night = 1, design = '2' } = {}) {
  if (items) { await kit.templates(items); data = kit.layerOn(data, items).d; }
  const k = Object.create(Card), scene = new THREE.Scene(), nothing = () => {};
  const on = states || Object.fromEntries([...Object.values(data.hooks.lampObject), ...data.outdoorLamps.flatMap((u) => u.ent), ...Object.keys(entities)].filter((e) => e.startsWith('light.')).map((e) => [e, 'on']));
  Object.assign(k, { _data: data, _hass: { entities, devices: {}, states: Object.fromEntries(Object.entries(on).map(([e, state]) => [e, { state, attributes: { brightness: 255, friendly_name: (entities[e] || {}).name || e } }])) },
    _scen: scene, _room: data.room.map((r) => ({ ...r, light: [...(r.light || [])] })), _allMat: [], _textures: [], _lamps: [], _outdoor: [], _meshPerName: {}, _armMesh: [], _pickGoal: [], _fmStorage: items && kit.normLayer(items),
    _point: Array.from({ length: 6 }, () => new THREE.PointLight(0xffffff, 0)), _spot: Array.from({ length: 2 }, () => new THREE.SpotLight(0xffffff, 0)), _hemi: { intensity: 1 }, _night: night, _lightOwn: {}, _level: { point: 6 },
    getAttribute: (n) => (n === 'data-design' ? design : null), _isHidden: () => false, _stat: (e) => k._hass.states[e], _readOut: async (key) => (key === 'sg_lampor_pos' ? positions : key === 'sg_utelampor_pos' ? outdoor : {}),
    _updateChips: nothing, _drawNow: nothing, _entOnCat: () => false, _message: nothing, isAdmin: () => false, _lightMap: nothing, _wallSheenUpd: nothing, _displayMode: 1 });
  const lampOf = data.hooks.lampObject, fixtures = {};
  const mesh = (name, part) => {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(part.p.map((v) => v / 100), 3)); g.setIndex([...part.i]); g.computeBoundingBox(); g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ side: THREE.DoubleSide })); m.name = name; m.material.userData.nameLabel = part.m; scene.add(m); k._pickGoal.push(m); (k._meshPerName[name] ||= []).push(m); return m;
  };
  for (const o of data.object) {
    if (!(o.n in lampOf) && !o.fm && FIXTURE.test(o.n)) { const n = familyOf(o.n); for (const part of o.d) { const all = (fixtures[n + '|' + part.m] ||= { n, m: part.m, p: [], i: [] }), from = all.p.length / 3; for (const v of part.p) all.p.push(v); for (const v of part.i) all.i.push(v + from); } continue; }
    if (o.n in lampOf || o.fm || /^(golv_|mark)/.test(o.n)) for (const part of o.d) { const m = mesh(o.n, part); if (o.n in lampOf && !part.dark) k._lamps.push({ m: m.material, ent: lampOf[o.n] }); }
  }
  for (const { n, ...part } of Object.values(fixtures)) k._armMesh.push(mesh(n, part));
  k._buildOutdoor(data);
  k._apply = () => { for (const r of k._room) { r.strength = k._lightStrength(r.light); r.colour = 0xffffff; } k._hemi.intensity = 1; const seen = new Set(); k._lampLight(k._hass.states, k._room.filter((r) => r.strength > 0 && !seen.has(r.light.join()) && seen.add(r.light.join()))); for (const u of k._outdoor) { u.pts.visible = k._on(u.ent[0]) && !(u.fixture && u.style === 'sheen'); if (u.pole) u.pole.visible = u.pts.visible; } };
  k._lampLight = function (st, unique) { const f = Card._lampLight; k.sources = null; this._lightMap = (s, known) => { k.sources = known; }; f.call(this, st, unique); };
  scene.updateMatrixWorld(true); k._apply();
  if (Object.keys(entities).length) { await k._newerLamps(); await k._lampRead(); k._apply(); }
  return k;
}
const r2 = (v) => Math.round(v * 100) / 100 + 0;
/** Every place light comes from: { ent, at, kind }. A lamp that shines up and down has two. */
export const sources = (k) => (k.sources || []).map((s) => ({ ent: s.ent || 'room', at: (s.upDown ? s.spotPos : s.pos).toArray().map(r2), kind: s.room ? 'room' : s.upDown ? (s.spotAimDir.y > 0 ? 'up' : 'down') : s.outdoor ? 'outdoor' : s.roof ? 'ceiling' : s.small ? 'small' : 'lamp', floor: s.floor }));
/** What the light costs: lit lights in three.js, and meshes that are drawn only for the glow. */
export const cost = (k) => { let glow = 0; k._scen.traverseVisible((o) => { if (o.isSprite || o.isPoints || o.isInstancedMesh || (o.isMesh && o.material.blending === THREE.AdditiveBlending) || (o.isMesh && k._outdoor.some((u) => u.pts === o.parent))) glow++; }); return { sources: k.sources.length, lit: [...k._point, ...k._spot].filter((l) => l.intensity > 0).length, pool: k._point.length + k._spot.length, glow }; };
