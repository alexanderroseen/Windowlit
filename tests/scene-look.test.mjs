import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Focus and Neon in 3D (TEMA-VAL d): only the last step from light to colour is another one, and a lamp that is on keeps its colour.
globalThis.self ??= globalThis; globalThis.window ??= globalThis;
const W = new URL('../custom_components/windowlit/www/windowlit/', import.meta.url), { LOOKS, SceneLook, band, byHand, inkSign, withSteps } = await import(W + 'fn/scene-look.js'), { SCENE_LOOKS, THEMES } = await import(W + 'fn/themes.js'), { THREE } = await import(W + 'overview.js');

const step = (a, c, x) => { const t = Math.min(1, Math.max(0, (x - a) / (c - a))); return t * t * (3 - 2 * t); };
/** The colour of a lamp that is kept: a warm one brings no blue, one that is pink by choice does. */
const warm = ([r, g, b]) => { const hi = Math.max(r, g, b), lo = Math.min(r, g, b), w = g - 0.5 * (r - g); return [r, g, r > g ? Math.min(b, w + (b - w) * step(0.45, 0.6, (hi - lo) / Math.max(hi, 0.001))) : b]; };
/** The step as it is written for the graphics card, worked out here. The colour comes in as Graphite shows it. */
function shown(look, [r, g, b]) {
  const L = LOOKS[look], v = (s) => s.split(',').map(Number), low = v(L.low), high = v(L.high), ss = (a, c, x) => { const t = Math.min(1, Math.max(0, (x - a) / (c - a))); return t * t * (3 - 2 * t); };
  const hi = Math.max(r, g, b), lo = Math.min(r, g, b), l = 0.2126 * r + 0.7152 * g + 0.0722 * b, keep = Math.max(ss(0.55, 0.65, hi - lo), ss(0.3, 0.45, hi - lo) * (1 - ss(0.02, 0.12, lo)), ss(0.06, 0.4, hi - lo) * ss(0, 0.16, r - b + Math.max(0, g - b)));
  return warm([r, g, b]).map((o, i) => (low[i] + high[i] * 0.9 * l ** 1.1 / (l + 0.22) + 0.6 * l ** 24) * (1 - keep) + o * 0.95 * keep);
}
const DARK = SCENE_LOOKS.filter((l) => LOOKS[l].pencil == null), DRAWN = SCENE_LOOKS.filter((l) => LOOKS[l].pencil != null);
const light = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

test('the themes with a look of their own are always dark, and each has its own step', () => {
  assert.deepEqual(Object.keys(LOOKS), SCENE_LOOKS); assert.deepEqual([DARK, DRAWN], [['focus', 'neon'], ['sketch', 'sketch-dark']]); for (const id of DARK) assert.ok(THEMES[id].dark && !THEMES[id].light, id); for (const id of DRAWN) assert.ok(THEMES[LOOKS[id].theme][LOOKS[id].mode], id);
  assert.equal(new Set(Object.values(LOOKS).map((L) => L.step)).size, SCENE_LOOKS.length); for (const L of Object.values(LOOKS)) assert.equal(typeof THREE[L.step], 'number');
});
test('the steps fit in the three.js that comes with the card, and another three.js is left alone', () => {
  const chunk = THREE.ShaderChunk.tonemapping_pars_fragment, s = withSteps(chunk); assert.ok(s); for (const L of Object.values(LOOKS)) assert.equal(s.split(`vec3 ${L.step}(`).length, 2, 'once');
  assert.ok(s.indexOf('vec3 NeutralToneMapping(') < s.indexOf('vec3 CustomToneMapping(')); assert.equal((s.match(/\{/g) || []).length, (s.match(/\}/g) || []).length); assert.equal(withSteps('void main() {}'), null);
  for (const n of ['0.55, 0.65', '0.3, 0.45', '0.02, 0.12', 'o.r - o.b +', '0.06, 0.4', '0.45, 0.6', '0.0, 0.16', '0.9 * pow( max( l, 0.0 ), 1.1 ) / ( l + 0.22 )']) assert.ok(s.includes(n), 'the same numbers as in this test: ' + n);
});
test('a lit floor stays warm and is much lighter than snow, walls and sky', () => {
  for (const look of DARK) {
    const lit = shown(look, [0.8, 0.45, 0.15]); assert.ok(lit[0] > 0.7 && lit[0] > lit[2] * 3, look);
    for (const [n, c] of Object.entries({ snow: [0.5, 0.52, 0.6], wall: [0.2, 0.2, 0.22], sky: [0.1, 0.2, 0.45] })) assert.ok(light(lit) > 2 * light(shown(look, c)), `${look}: ${n}`);
    const flag = shown(look, [0, 0.35, 0.68]); assert.ok(flag[2] > 0.5 && flag[2] > flag[0] * 4, 'a flag keeps its blue'); const ring = shown(look, [0.86, 0.78, 0.9]); assert.ok(light(ring) < 0.35, 'where the glow of a lamp fades out on a moonlit wall there is no pale ring'); assert.ok(light(shown(look, [1, 1, 1])) > 0.6, 'what is written in white can still be read');
  }
});
test('a warm lamp on a wall in the moonlight is warm, not pink, and has no edge; a lamp that is pink by choice stays pink', () => {
  for (const look of DARK) {   // the wall and the lamp as they were measured in the show home
    const wall = [0.29, 0.34, 0.51], lamp = [0.77, 0.52, 0.56], near = shown(look, lamp), pink = shown(look, [0.95, 0.35, 0.75]); assert.ok(near[0] > near[1] && near[1] > near[2], `${look}: ${near}`); assert.ok(pink[2] > 0.6 && pink[2] > pink[1] * 1.5, `${look}: ${pink}`);
    let was = light(shown(look, wall)), most = 0; for (let i = 1; i <= 20; i++) { const l = light(shown(look, wall.map((v, j) => v + (lamp[j] - v) * i / 20))); most = Math.max(most, Math.abs(l - was)); was = l; } assert.ok(most < 0.07, `${look}: no edge, ${most}`);
  }
});
test('light laid over a wall goes past the step: it has no edge, and a warm lamp on a blue wall is not pink', () => {
  const s = withSteps(THREE.ShaderChunk.tonemapping_pars_fragment) || THREE.ShaderChunk.tonemapping_pars_fragment;
  for (const L of Object.values(LOOKS)) { const f = s.slice(s.indexOf(`vec3 ${L.step}(`)), at = f.indexOf('#ifdef LIGHT_LAYER'), first = f.indexOf('float keep'); assert.ok(at > 0 && at < first && f.indexOf('#endif') < first, `${L.step}: before what makes the edge`); assert.match(f.slice(at - 1, first), /\n#ifdef LIGHT_LAYER\n {2}return [^\n]+;\n#endif\n/, 'a line of its own each'); }
  for (const file of ['wall-glow.js', 'light-map.js']) assert.match(readFileSync(new URL(W + 'fn/' + file), 'utf8'), /material\.defines = \{ LIGHT_LAYER: 1 \}/, file);
});
test('going back is exact: the step, the sky and the walls', () => {
  const sky = {}, wall = new THREE.Mesh(new THREE.BoxGeometry(4, 2.4, 0.2), new THREE.MeshLambertMaterial()), sofa = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial()), scen = new THREE.Scene(); wall.name = 'samling_v|wall'; sofa.name = 'sofa'; scen.add(wall, sofa); scen.background = sky;
  const k = { _scen: scen, _renderer: { toneMapping: THREE.NeutralToneMapping } }, a = new SceneLook(k, 'neon');
  assert.equal(k._renderer.toneMapping, THREE.CineonToneMapping); assert.equal('#' + scen.background.getHexString(), THEMES.neon.dark.bg); assert.equal(wall.children.length, 1); assert.equal(sofa.children.length, 0, 'furniture has no edges in the view of the whole house');
  a.off(); a.off(); assert.equal(k._renderer.toneMapping, THREE.NeutralToneMapping); assert.equal(scen.background, sky); assert.equal(wall.children.length, 0);
});
test('the room somebody goes close to gets an outline inside its walls and its own furniture gets edges, and both go away again', () => {
  const scen = new THREE.Scene(), box = (x, z) => new THREE.BoxGeometry(1, 0.8, 1).toNonIndexed().translate(x, 0.4, z).getAttribute('position').array, two = [...box(2, 2), ...box(8, 2)], m = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(two, 3)), new THREE.MeshLambertMaterial()); scen.add(m);
  const room = [{ id: 'a', box: [0, 0, 5, 4] }, { id: 'b', box: [5, 0, 10, 4] }], half = two.length / 2, target = new THREE.Vector3(2, 0, 2), k = { _scen: scen, _renderer: {}, _data: { room, object: [] }, _mobPart: { sofa: [{ mesh: m, s: 0, len: half }], bed: [{ mesh: m, s: half, len: half }] }, _controls: { target }, _cam: { position: new THREE.Vector3(2, 30, 2) } };
  const a = new SceneLook(k, 'focus'), marks = () => scen.children.filter((o) => o.name === 'look_room'), wide = (g) => { g.computeBoundingBox(); return [g.boundingBox.min.x, g.boundingBox.max.x]; };
  a.near(); assert.equal(marks().length, 0, 'the whole home has none'); k._cam.position.y = 8; a.near(); assert.equal(marks().length, 2);
  const [floor, edges] = marks(), [x0, x1] = wide(floor.geometry); assert.ok(x0 > 0 && x0 < 0.2 && x1 < 5 && x1 > 4.8, `inside the walls: ${x0} ${x1}`); assert.deepEqual(wide(edges.geometry), [1.5, 2.5], 'only the sofa'); assert.equal('#' + floor.material.color.getHexString(), THEMES.focus.dark.main);
  a.near(); assert.equal(marks()[0], floor, 'nothing new while the room is the same'); target.x = 8; a.near(); assert.deepEqual(wide(marks()[1].geometry), [7.5, 8.5]);
  assert.ok(k._pictureMoon, 'light on the front of the house whatever the hour');
  k._lookPause = ''; a.near(); assert.equal(marks().length, 0, 'never in the pictures of the home'); k._lookPause = null; a.near(); assert.equal(marks().length, 2); a.off(); assert.equal(marks().length, 0); assert.equal(k._pictureMoon, null);
  const theirs = k._pictureMoon = {}; new SceneLook(k, 'neon').off(); assert.equal(k._pictureMoon, theirs, 'the light of a picture being drawn is left alone');
});
test('an outline follows the corners whichever way the room was drawn', () => {
  const P = [[0, 0], [5, 0], [5, 2], [3, 2], [3, 4], [0, 4]]; for (const p of [P, [...P].reverse()]) { const v = band(p, 0).getAttribute('position').array; for (let i = 0; i < v.length; i += 3) assert.ok(v[i] >= -0.001 && v[i] <= 5.001 && v[i + 2] >= -0.001 && v[i + 2] <= 4.001); }
});
test('Low keeps the ordinary look, and the pictures of the home choose theirs whatever the screen shows', () => {
  const card = readFileSync(new URL('windowlit-card.js', W), 'utf8'); assert.match(card, /_sceneLook\(want = this\._lookPause \?\? \(this\._q === "low" \? ""/);
  const q = readFileSync(new URL('fn/quick-render.js', W), 'utf8'); assert.ok(q.indexOf('_lookPause = ""') > 0 && q.lastIndexOf('_lookPause = null') > q.indexOf('} finally {', q.indexOf('_lookPause = ""')));
});
test('the pictures of a theme are only used by that theme, and only in a home that has them', async () => {
  const { lookStem } = await import(W + 'fn/quick-files.js'), { savedStill } = await import(W + 'fn/vilafall.js');
  assert.equal(lookStem('snabbkort-hus', ['focus', 'neon'], 'neon'), 'snabbkort-hus-neon'); for (const [looks, look] of [[undefined, 'neon'], [[], 'neon'], [['focus'], 'neon'], [['focus'], 'graphite'], [['focus'], null]]) assert.equal(lookStem('snabbkort-hus', looks, look), 'snabbkort-hus');
  const names = ['snabbkort-hus-dag-960.webp', 'snabbkort-hus-focus-kvall-pa-960.webp'], home = (looks) => async (h, key) => (key === 'sg_snabbkort_hus' ? { format: 1, modelRef: 'a', room: { looks }, filer: Object.fromEntries(names.map((n) => [n, n])) } : null), url = async (h, d, n) => n;
  assert.equal(await savedStill({}, home(['focus']), url, 12, 'focus'), names[1]); assert.equal(await savedStill({}, home(['focus']), url, 12, 'graphite'), names[0]); assert.equal(await savedStill({}, home(undefined), url, 12, 'focus'), names[0]);
});

// ---- Sketch (TEMA-SKISS) ----
/** The step of a drawing, away from the strokes in the shade. */
function drawn(look, c) {
  const L = LOOKS[look], v = (x) => x.split(',').map(Number), low = v(L.low), high = v(L.high), ink = Math.min(1, Math.max(0, Math.max(...c) / -4)), [r, g, b] = c.map((x) => Math.max(0, x)), ss = (a, z, x) => { const t = Math.min(1, Math.max(0, (x - a) / (z - a))); return t * t * (3 - 2 * t); };
  const hi = Math.max(r, g, b), lo = Math.min(r, g, b), l = light([r, g, b]), s = Math.min(1, 1.12 * l / (l + (L.mode === 'light' ? 0.028 : 0.045))), keep = Math.max(ss(0.55, 0.65, hi - lo), ss(0.3, 0.45, hi - lo) * (1 - ss(0.02, 0.12, lo)), ss(0.06, 0.4, hi - lo) * ss(0, 0.16, r - b + Math.max(0, g - b)));
  return [r, g, b].map((o, i) => { const tone = low[i] + (high[i] - low[i]) * s, lit = L.mode === 'light' ? high[i] * (0.2 + 0.8 * (o / Math.max(hi, 0.001)) ** [1, 0.6, 1.6][i]) : warm([r, g, b])[i] * 0.95; return (tone + (lit - tone) * keep) * (1 - ink) + v(L.ink)[i] * ink; });
}
const seen = (a, b) => { const [x, y] = [light(a), light(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
test('a drawing: lines and words are read on the brightest and the darkest of it, and what is lit is coloured in', () => {
  const s = withSteps(THREE.ShaderChunk.tonemapping_pars_fragment) || THREE.ShaderChunk.tonemapping_pars_fragment; for (const n of ['0.028', '1.12 * l', 'vec3( 1.0, 0.6, 1.6 )', '/ -4.0', ') * 0.95']) assert.ok(s.includes(n), n);
  for (const look of DRAWN) {
    const ink = drawn(look, [-4, -4, -4]), plate = drawn(look, [0, 0, 0]).map((v) => v * (1 - LOOKS[look].pencil)), paper = drawn(look, [0.7, 0.7, 0.7]); assert.ok(seen(ink, plate) >= 4.5, `${look}: a word on its plate ${seen(ink, plate)}`); assert.ok(seen(ink, paper) >= 3, `${look}: a line on the paper`);
    const lit = drawn(look, [0.8, 0.45, 0.15]); assert.ok(lit[0] > 2 * lit[2] && paper[0] < 1.5 * paper[2], `${look}: only what is lit is yellow`);
  }
});
test('lines by hand: the same every time, past the corner when they are long, and nothing smaller than what can be seen', () => {
  const g = (l) => new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, l, 0, 0], 3)), at = (l, least) => [...byHand(g(l), least).getAttribute('position').array];
  assert.deepEqual(at(4), at(4)); assert.equal(at(4).length, 12, 'drawn twice'); assert.ok(at(4)[0] < 0 && at(4)[3] > 4); for (const v of at(4)) assert.ok(v > -0.1 && v < 4.1); assert.deepEqual(at(0.25), [0, 0, 0, 0.25, 0, 0]); assert.equal(at(0.1, 0.15).length, 0);
});
test('a sign in a drawing is written in ink, the glow of a lamp is left alone, and leaving the theme gives the sign its own colour back', () => {
  const scen = new THREE.Scene(), k = { _scen: scen, _renderer: {} }, look = new SceneLook(k, 'sketch'), sign = new THREE.SpriteMaterial({ depthTest: false, toneMapped: false }), glow = new THREE.SpriteMaterial({ depthTest: false, blending: THREE.AdditiveBlending }), into = { getRenderTarget: () => ({}) }, screen = { getRenderTarget: () => null };
  for (const m of [sign, glow]) inkSign(into, scen, m); assert.equal(sign.color.r, -4); assert.equal(glow.color.r, 1); inkSign(into, scen, sign); inkSign(screen, scen, sign); assert.equal(sign.color.r, 1, 'straight on the screen it is read as it is');
  inkSign(into, scen, sign); look.off(); inkSign(into, scen, sign); assert.equal(sign.color.r, 1); const other = new SceneLook(k, 'neon'); inkSign(into, scen, sign); assert.equal(sign.color.r, 1); other.off();
});
