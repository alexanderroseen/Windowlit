import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Focus and Neon in 3D (TEMA-VAL d): only the last step from light to colour is another one, and a lamp that is on keeps its colour.
globalThis.self ??= globalThis; globalThis.window ??= globalThis;
const W = new URL('../custom_components/windowlit/www/windowlit/', import.meta.url), { LOOKS, SceneLook, band, spill, wash, around, edgesOf, byHand, inkSign, gradeOf, JoinedLines, withSteps, styles, styleSurface, nameOutput, thinned } = await import(W + 'fn/scene-look.js'), { SCENE_LOOKS, THEMES } = await import(W + 'fn/themes.js'), { THREE } = await import(W + 'overview.js');

const step = (a, c, x) => { const t = Math.min(1, Math.max(0, (x - a) / (c - a))); return t * t * (3 - 2 * t); };
/** The colour of a lamp that is kept: a warm one brings no blue, one that is pink by choice does. */
const warm = ([r, g, b]) => { const hi = Math.max(r, g, b), lo = Math.min(r, g, b), w = g - 0.5 * (r - g); return [r, g, r > g ? Math.min(b, w + (b - w) * step(0.45, 0.6, (hi - lo) / Math.max(hi, 0.001))) : b]; };
/** The step as it is written for the graphics card, worked out here. The colour comes in as Graphite shows it. */
function shown(look, [r, g, b]) {
  const L = LOOKS[look], v = (s) => s.split(',').map(Number), low = v(L.low), high = v(L.high), ss = (a, c, x) => { const t = Math.min(1, Math.max(0, (x - a) / (c - a))); return t * t * (3 - 2 * t); };
  const hi = Math.max(r, g, b), lo = Math.min(r, g, b), l = 0.2126 * r + 0.7152 * g + 0.0722 * b, keep = Math.max(ss(0.55, 0.65, hi - lo), ss(0.3, 0.45, hi - lo) * (1 - ss(0.02, 0.12, lo)), ss(0.06, 0.4, hi - lo) * ss(0, 0.16, r - b + Math.max(0, g - b)));
  return warm([r, g, b]).map((o, i) => (low[i] + high[i] * 0.9 * l ** 1.1 / (l + 0.22) + 0.6 * l ** 24) * (1 - keep) + o * 0.95 * keep);
}
const DARK = SCENE_LOOKS.filter((l) => LOOKS[l].pencil == null && !LOOKS[l].keep && !LOOKS[l].body), DRAWN = SCENE_LOOKS.filter((l) => LOOKS[l].pencil != null && !LOOKS[l].body), SHARED = Object.values(LOOKS).filter((L) => L.shared);
const light = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

test('the themes with a look of their own are always dark, and each has its own step or a name that tells it from the other one with the same', () => {
  assert.deepEqual(Object.keys(LOOKS), SCENE_LOOKS); assert.deepEqual([DARK, DRAWN], [['focus', 'neon', 'terracotta-dark', 'birch-dark', 'glass'], ['sketch', 'sketch-dark']]); for (const id of ['focus', 'neon', 'aurora', 'gold', 'cardmodel', 'glass', 'bridge']) assert.ok(THEMES[id].dark && !THEMES[id].light, id); for (const id of ['terracotta', 'birch']) { assert.ok(THEMES[id].dark && THEMES[id].light, id); assert.equal(LOOKS[id].mode, 'light'); assert.equal(LOOKS[id + '-dark'].theme, id); } for (const id of DRAWN) assert.ok(THEMES[LOOKS[id].theme][LOOKS[id].mode], id);
  assert.equal(new Set(Object.values(LOOKS).map((L) => L.step)).size, SCENE_LOOKS.length - SHARED.length); for (const L of SHARED) assert.ok(L.surface && Object.values(LOOKS).filter((M) => M.step === L.step && !M.shared).length === 1, L.surface); for (const L of Object.values(LOOKS)) assert.equal(typeof THREE[L.step], 'number');
});
test('the steps fit in the three.js that comes with the card, and another three.js is left alone', () => {
  const chunk = THREE.ShaderChunk.tonemapping_pars_fragment, s = withSteps(chunk); assert.ok(s); for (const L of Object.values(LOOKS)) assert.equal(s.split(`vec3 ${L.step}(`).length, 2 + SHARED.filter((M) => M.step === L.step).length, 'once for each look'); for (const L of SHARED) assert.match(s, new RegExp(`#ifdef ${L.surface}\\nvec3 ${L.step}\\([^]*?\\n#else\\n(#ifdef \\w+\\n)?vec3 ${L.step}\\(`));
  assert.ok(s.indexOf('vec3 NeutralToneMapping(') < s.indexOf('vec3 CustomToneMapping(')); assert.equal((s.match(/\{/g) || []).length, (s.match(/\}/g) || []).length); assert.equal(withSteps('void main() {}'), null);
  for (const n of ['0.55, 0.65', '0.3, 0.45', '0.02, 0.12', 'o.r - o.b +', '0.06, 0.4', '0.45, 0.6', '0.0, 0.16', '0.9 * pow( max( l, 0.0 ), 1.1 ) / ( l + 0.22 )']) assert.ok(s.includes(n), 'the same numbers as in this test: ' + n);
});
test('Aurora: every surface knows its look and whether it stands under the sky, is made again only when that changes, and has nothing left afterwards', () => {
  const scen = new THREE.Scene(), of = (name) => { const m = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshLambertMaterial()); m.name = name; m.material.defines = { MINE: 1 }; return m; }, roof = of('tak_sadel_n'), chair = of('fm_chair'), draw = (o, s = scen) => styleSurface(s, o.material, o);
  assert.ok(THEMES.aurora.dark && !THEMES.aurora.light); draw(roof); assert.equal(roof.material.version, 0, 'nothing is done in another theme');
  const a = new SceneLook({ _scen: scen, _renderer: {} }, 'aurora'); for (let i = 0; i < 3; i++) { draw(roof); draw(chair); } assert.deepEqual([roof, chair].map((o) => [o.material.defines, o.material.version]), [[{ MINE: 1, LOOK_AURORA: 1, OPEN_SKY: 1 }, 1], [{ MINE: 1, LOOK_AURORA: 1 }, 1]]);
  draw(roof, new THREE.Scene()); assert.ok(!('LOOK_AURORA' in roof.material.defines), 'another scene is left alone'); draw(roof); a.off(); draw(roof); draw(chair); for (const o of [roof, chair]) assert.deepEqual(o.material.defines, { MINE: 1 });
  assert.ok(THREE.ShaderChunk.opaque_fragment.includes(styles)); assert.equal((styles.match(/^ *#if/gm) || []).length, (styles.match(/^ *#endif/gm) || []).length); assert.doesNotMatch(styles, /time/, 'it stands still');
});
test('Terracotta and Birch have daylight: the sun stands low or high beside the camera whatever the clock says, the walls and the roof know what they are, and all is given back', () => {
  const home = { own: { startView: { pos: [0, 10, 20], goal: [0, 0, 0] } } }, scen = new THREE.Scene(), of = (name) => { const m = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshLambertMaterial()); m.name = name; return m; }, wall = of('vagg_1'), roof = of('tak_sadel_n'), tree = of('trad_1'), draw = (o) => { styleSurface(scen, o.material, o); return Object.keys(o.material.defines || {}).sort(); };
  for (const [look, name] of [['terracotta', 'LOOK_TERRACOTTA'], ['birch', 'LOOK_BIRCH']]) {
    const l = new SceneLook({ _scen: scen, _renderer: {}, _data: home }, look), [height, az] = l.sky; assert.equal(height, LOOKS[look].sun.height); assert.ok(height > 2, 'it throws shadows'); const x = Math.sin(az * Math.PI / 180), z = -Math.cos(az * Math.PI / 180); assert.ok(z > 0 && Math.abs(x) > 0.5, 'the front is lit, from the side');
    assert.deepEqual([draw(wall), draw(roof), draw(tree)], [[name, 'ON_WALL', 'OPEN_SKY'], [name, 'ON_ROOF', 'OPEN_SKY'], [name, 'OPEN_SKY']]); l.off(); assert.deepEqual([wall, roof, tree].map(draw), [[], [], []]); assert.equal(scen.background, null);
  }
  for (const look of ['terracotta-dark', 'birch-dark', 'focus']) { const l = new SceneLook({ _scen: scen, _renderer: {}, _data: home }, look); assert.equal(l.sky, undefined, 'evening light'); l.off(); }
});
test('Aurora keeps the colours of the sky and of a lamp, and a grey wall is blue', () => {
  const v = (s) => s.split(',').map(Number), L = LOOKS.aurora, show = (c) => { const hi = Math.max(...c), lo = Math.min(...c), l = light(c), keep = step(0.12, 0.5, (hi - lo) / Math.max(hi, 0.001)) * step(0.004, 0.05, hi); return warm(c).map((o, i) => (v(L.low)[i] + v(L.high)[i] * 0.9 * l ** 1.1 / (l + 0.22) + 0.6 * l ** 24) * (1 - keep) + o * 0.95 * keep); };
  for (const n of ['0.12, 0.5', '0.004, 0.05']) assert.ok(L.keep.includes(n)); const lamp = show([0.8, 0.45, 0.15]), wall = show([0.2, 0.2, 0.22]), sky = show([0.05, 0.3, 0.17]); assert.ok(lamp[0] > lamp[2] * 3 && light(lamp) > 4 * light(wall)); assert.ok(wall[2] > wall[0] * 1.5); assert.ok(sky[1] > sky[0] * 3 && light(sky) < light(lamp)); assert.ok(light(show([1, 1, 1])) > 0.6);
});
test('Aurora: the light of the moon is taken back, so that the bands and the lamps are what has a colour', () => {
  assert.match(LOOKS.aurora.keep, /1\.0 - 0\.6 \* smoothstep\( 0\.0, 0\.1, min\( o\.g - o\.r, o\.b - o\.g \)/); const roof = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshLambertMaterial()), scen = new THREE.Scene(); roof.name = 'roof_k1_0';
  const a = new SceneLook({ _scen: scen, _renderer: {} }, 'aurora'); styleSurface(scen, roof.material, roof); assert.ok('OPEN_SKY' in roof.material.defines, 'a roof stands under the sky'); const lawn = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshLambertMaterial()); lawn.name = 'samlat_'; lawn.userData.ground = true; styleSurface(scen, lawn.material, lawn); assert.ok('OPEN_SKY' in lawn.material.defines && 'ON_GROUND' in lawn.material.defines, 'grass and stone in one mesh'); a.off();
});
test('Watercolour and Architect model share a step with Sketch: what is drawn and the last picture have the name of the look, and nothing is left afterwards', () => {
  for (const [look, name] of [['watercolour', 'LOOK_WATERCOLOUR'], ['cardmodel', 'LOOK_CARDMODEL']]) {
    const pass = () => ({ material: { fragmentShader: 'void main() {}', version: 0 } }), p = pass(), scen = new THREE.Scene(), k = { _scen: scen, _renderer: { toneMapping: THREE.NeutralToneMapping }, _outputPass: p }, ground = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshLambertMaterial()), glow = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial()); ground.name = 'ground_plot';
    const a = new SceneLook(k, look), draw = () => { for (const o of [ground, glow]) o.material.onBeforeRender({}, scen, null, null, o); }; draw(); assert.equal(p.material.fragmentShader, `#define ${name}\nvoid main() {}`);
    assert.ok(name in ground.material.defines && 'ON_GROUND' in ground.material.defines && !('NOT_LIT' in ground.material.defines)); assert.ok(name in glow.material.defines && 'NOT_LIT' in glow.material.defines, 'it has no light of its own to change');
    k._outputPass = pass(); a.near(); assert.ok(k._outputPass.material.fragmentShader.startsWith('#define ' + name), 'effects that are built anew'); a.off(); draw(); assert.equal(k._outputPass.material.fragmentShader, 'void main() {}'); assert.equal(k._renderer.toneMapping, THREE.NeutralToneMapping);
    for (const o of [ground, glow]) assert.equal(Object.keys(o.material.defines).length, 0);
  }
  nameOutput(null, 'LOOK_CARDMODEL'); nameOutput({ material: {} }, ''); assert.ok(styles.startsWith('#ifndef NOT_LIT'));
});
test('Watercolour: a word in ink can be read on the paper of its sign, a line too, and Architect model keeps only what has a colour', () => {
  const v = (s) => s.split(',').map(Number), L = LOOKS.watercolour, seen = (a, b) => { const [x, y] = [light(a), light(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); }; assert.ok(seen(v(L.ink), v(L.paper)) >= 4.5);
  const scen = new THREE.Scene(), of = (o) => new THREE.SpriteMaterial(o), sign = of({ depthTest: false }), glow = of({ blending: THREE.AdditiveBlending }), a = new SceneLook({ _scen: scen, _renderer: {} }, 'watercolour'), draw = (m) => m.onBeforeRender({ getRenderTarget: () => null }, scen, null, null, null); [sign, glow].forEach(draw);
  assert.ok('A_SIGN' in sign.defines && !('A_SIGN' in glow.defines)); assert.equal(sign.color.r, 1, 'its colour is not touched'); a.off(); [sign, glow].forEach(draw); assert.ok(!Object.keys(sign.defines).length && !Object.keys(glow.defines).length); assert.match(styles, /#elif defined\( LOOK_WATERCOLOUR \) && defined\( A_SIGN \)/);
  assert.ok(THEMES.watercolour.light && !THEMES.watercolour.dark && THEMES.cardmodel.dark && !THEMES.cardmodel.light); assert.match(LOOKS.cardmodel.keep, /0\.2, 0\.5/);
});
test('lines that lie close together are thinned out, and a line that stands alone is kept', () => {
  const line = (x, z = 0) => [x, 0, z, x, 0, z + 2], of = (l) => new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(l.flat(), 3)), n = (g) => g.getAttribute('position').count / 2;
  const ribs = n(thinned(of(Array.from({ length: 40 }, (_, i) => line(i * 0.025))), 0.1)); assert.ok(ribs >= 9 && ribs <= 12, `forty ribs on a metre: ${ribs}`); assert.equal(n(thinned(of([line(0), line(1), line(2), [0, 0, 0, 2, 0, 0]]), 0.1)), 4); assert.equal(byHand(of([line(0)]), 0, 1).getAttribute('position').count, 2);
});
test('Gold thread: what a lamp shines on is gold, an alarm keeps its red, and the unlit house is nearly black', () => {
  const show = ([r, g, b]) => { const hi = Math.max(r, g, b), lo = Math.min(r, g, b), l = light([r, g, b]), keep = step(0.62, 0.8, (hi - lo) / Math.max(hi, 0.001)) * (1 - step(0, 0.35, (g - b) / Math.max(hi, 0.001)) * (g <= r ? 1 : 0)) * step(0.05, 0.2, hi), gold = [hi ** 0.9, 0.6 * hi ** 0.9 + 0.3 * hi ** 4, 0.17 * hi ** 0.9 + 0.45 * hi ** 4]; return [r, g, b].map((o, i) => (0.0015 + gold[i] * step(0, 0.05, l) * 0.95) * (1 - keep) + o * 0.95 * keep); };
  for (const n of ['0.62, 0.8', '0.0, 0.35', '0.05, 0.2']) assert.ok(LOOKS.gold.keep.includes(n)); assert.ok(LOOKS.gold.tone.includes('0.0, 0.05, l'));
  const lit = show([0.8, 0.45, 0.15]), dark = show([0.02, 0.02, 0.025]), alarm = show([0.9, 0.12, 0.1]); assert.ok(lit[0] > lit[1] && lit[1] > lit[2] * 1.5, String(lit)); assert.ok(light(lit) > 30 * light(dark)); assert.ok(alarm[0] > 0.6 && alarm[1] < 0.3, String(alarm)); assert.ok(styles.includes('#ifdef LOOK_GOLD'));
  const k = { _scen: new THREE.Scene(), _renderer: {} }; assert.ok(new SceneLook(k, 'gold').rain < 0.5); assert.equal(new SceneLook(k, 'neon').rain, 1);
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
  a.near(); assert.equal(marks().length, 0, 'the whole home has none'); k._cam.position.y = 8; a.near(); assert.equal(marks().length, 4, 'the outline, the furniture and the light of the outline on the floor and up the walls');
  const [floor, edges] = marks(), [x0, x1] = wide(floor.geometry); assert.ok(x0 > 0 && x0 < 0.2 && x1 < 5 && x1 > 4.8, `inside the walls: ${x0} ${x1}`); assert.deepEqual(wide(edges.geometry), [1.5, 2.5], 'only the sofa'); assert.equal('#' + floor.material.color.getHexString(), THEMES.focus.dark.main);
  a.near(); assert.equal(marks()[0], floor, 'nothing new while the room is the same'); target.x = 8; a.near(); assert.deepEqual(wide(marks()[1].geometry), [7.5, 8.5]);
  assert.ok(k._pictureMoon, 'light on the front of the house whatever the hour');
  k._lookPause = ''; a.near(); assert.equal(marks().length, 0, 'never in the pictures of the home'); k._lookPause = null; a.near(); assert.equal(marks().length, 4); const halo = () => scen.children.filter((o) => o.name === 'look_around').length; assert.equal(halo(), 1); a.off(); assert.equal(halo(), 0); assert.equal(marks().length, 0); assert.equal(k._pictureMoon, null);
  const theirs = k._pictureMoon = {}; new SceneLook(k, 'neon').off(); assert.equal(k._pictureMoon, theirs, 'the light of a picture being drawn is left alone');
});
test('the lines are those of three.js, one for one', () => {
  const two = new THREE.BoxGeometry(1, 1, 1).toNonIndexed().getAttribute('position').array, row = (d) => Array.from(two, (v, i) => (i % 3 ? v : v + d));   // two boxes with a side in common
  const list = [new THREE.BoxGeometry(1, 2, 3), new THREE.SphereGeometry(1, 20, 10), new THREE.TorusKnotGeometry(1, 0.3, 60, 8).toNonIndexed(), new THREE.CylinderGeometry(1, 1, 2, 7, 1, true), new THREE.PlaneGeometry(3, 3, 4, 4), new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([...row(0), ...row(1)], 3)), new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([], 3))];
  for (const g of list) for (const angle of [1, 40]) assert.deepEqual([...edgesOf(g, angle).getAttribute('position').array], [...new THREE.EdgesGeometry(g, angle).getAttribute('position').array], g.type);
});
test('a weak screen: every wall and what has most to draw get lines, and a room gets its outline only', () => {
  const scen = new THREE.Scene(), add = (name, g) => { const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial()); m.name = name; scen.add(m); return m; }, wall = add('samling_v|wall', new THREE.BoxGeometry()), much = add('samling_a', new THREE.BoxGeometry(1, 1, 1, 4, 4, 4)); const roof = add('tak_sadel_n', new THREE.BoxGeometry(9, 0.2, 9)); for (let i = 0; i < 60; i++) add('samling_' + i, new THREE.BoxGeometry());
  const k = { _scen: scen, _renderer: {} }, all = new SceneLook(k, 'sketch'); assert.equal(all.lines.length, 63); all.off(); const few = new SceneLook(k, 'sketch', true); assert.equal(few.lines.length, 37); assert.equal(wall.children.length, 1); assert.equal(much.children.length, 1); assert.equal(roof.children.length, 1, 'large, but with little to draw'); few.off(); assert.equal(wall.children.length, 0);
});
test('an outline follows the corners whichever way the room was drawn', () => {
  const P = [[0, 0], [5, 0], [5, 2], [3, 2], [3, 4], [0, 4]]; for (const p of [P, [...P].reverse()]) { const v = band(p, 0).getAttribute('position').array; for (let i = 0; i < v.length; i += 3) assert.ok(v[i] >= -0.001 && v[i] <= 5.001 && v[i + 2] >= -0.001 && v[i + 2] <= 4.001); }
});
test('the light of an outline is strongest at the walls, gone in the middle and never outside the room, whatever its shape', () => {
  const L_ = [[0, 0], [6, 0], [6, 3], [3, 3], [3, 6], [0, 6]], tilted = [[0, 0], [5, 1], [4, 6], [-1, 5]], inside = (P, x, z) => { let n = false; P.forEach(([a, b], i) => { const [c, d] = P[(i + 1) % P.length]; if (b > z !== d > z && x < (c - a) * (z - b) / (d - b) + a) n = !n; }); return n; };
  for (const P of [L_, [...L_].reverse(), tilted]) {
    const g = spill(P, 0, 1), p = g.getAttribute('position'), c = g.getAttribute('color'), used = new Set(g.index.array); assert.equal(c.itemSize, 4);
    for (const i of used) assert.ok(inside(P, p.getX(i), p.getZ(i)), `${p.getX(i)} ${p.getZ(i)}`);
    const all = [...used].map((i) => c.getW(i)); assert.ok(Math.max(...all) > 0.95); assert.ok(Math.min(...all) === 0); assert.ok(all.every((v) => v >= 0 && v <= 1));
  }
  assert.ok(spill([[0, 0], [60, 0], [60, 40], [0, 40]], 0, 1).getAttribute('position').count < 5600, 'a large hall is not a large net'); assert.equal(spill([[0, 0], [1, 0]], 0, 1), null);
});
test('the light up the walls fades with the height, and the light around the house lies on the ground outside it', () => {
  const g = wash([[0, 0], [4, 0], [4, 3], [0, 3]], 1, 1.2), p = g.getAttribute('position'), c = g.getAttribute('color');
  for (let i = 0; i < p.count; i++) { assert.ok(p.getX(i) > 0 && p.getX(i) < 4 && p.getZ(i) > 0 && p.getZ(i) < 3); if (p.getY(i) < 1.01) assert.equal(c.getW(i), 1); if (p.getY(i) > 2.19) assert.equal(c.getW(i), 0); }
  const rooms = [{ box: [0, 0, 5, 4] }, { box: [5, 0, 9, 4] }, { box: [0, 0, 30, 30], y: 2.6 }], a = around(rooms, (x) => x / 10, 3), q = a.getAttribute('position'), w = a.getAttribute('color'); let near = 0;
  for (const i of new Set(a.index.array)) { const x = q.getX(i), z = q.getZ(i), d = Math.hypot(Math.max(0, -x, x - 9), Math.max(0, -z, z - 4)); assert.ok(Math.abs(w.getW(i) - Math.max(0, 1 - d / 3) ** 2) < 1e-5, `${x} ${z}`); assert.ok(Math.abs(q.getY(i) - x / 10 - 0.06) < 1e-5, 'on the ground'); if (d > 0 && d < 0.5) near++; }
  assert.ok(near > 20); assert.ok(around([{ box: [0, 0, 200, 90] }], () => 0).getAttribute('position').count < 6700); assert.equal(around([], () => 0), null); assert.equal(around([{ box: [0, 0, 5, 4], y: 2.6 }], () => 0), null);
});
test('Neon draws furniture in another colour than walls, and a weak screen gets no glow', () => {
  assert.notEqual(LOOKS.neon.things, LOOKS.neon.line); const scen = new THREE.Scene(), k = { _scen: scen, _renderer: {}, _data: { room: [{ id: 'a', box: [0, 0, 5, 4] }], object: [] }, _mobPart: {}, _room: [], _controls: { target: new THREE.Vector3(2, 0, 2) }, _cam: { position: new THREE.Vector3(2, 8, 2) } };
  const n = (weak) => { const a = new SceneLook(k, 'neon', weak); a.near(); const c = scen.children.filter((o) => o.name === 'look_room').length; a.off(); return c; }; assert.deepEqual([n(false), n(true)], [3, 1]);
});
test('the pictures of the home choose their look whatever the screen shows, with every line', () => {
  const card = readFileSync(new URL('windowlit-card.js', W), 'utf8'); assert.match(card, /_sceneLook\(want = this\._lookPause \?\? sceneLookOf\(this\)\)/); assert.match(card, /new m\.SceneLook\(this, want, low && this\._lookPause == null\)/);
  const q = readFileSync(new URL('fn/quick-render.js', W), 'utf8'); assert.ok(q.indexOf('_lookPause = ""') > 0 && q.lastIndexOf('_lookPause = null') > q.indexOf('} finally {', q.indexOf('_lookPause = ""')));
});
test('the pictures of a theme are only used by that theme, and only in a home that has them', async () => {
  const { lookStem } = await import(W + 'fn/quick-files.js'), { savedStill } = await import(W + 'fn/vilafall.js');
  assert.equal(lookStem('snabbkort-hus', ['focus', 'neon'], 'neon'), 'snabbkort-hus-neon'); for (const [looks, look] of [[undefined, 'neon'], [[], 'neon'], [['focus'], 'neon'], [['focus'], 'graphite'], [['focus'], null]]) assert.equal(lookStem('snabbkort-hus', looks, look), 'snabbkort-hus');
  const names = ['snabbkort-hus-dag-960.webp', 'snabbkort-hus-focus-kvall-pa-960.webp'], home = (looks) => async (h, key) => (key === 'sg_snabbkort_hus' ? { format: 1, modelRef: 'a', room: { looks }, filer: Object.fromEntries(names.map((n) => [n, n])) } : null), url = async (h, d, n) => n;
  assert.deepEqual([['neon', 'focus'], ['focus', 'neon'], [], ['sketch']].map((l) => lookStem('x', ['focus'], l)), ['x-focus', 'x-focus', 'x', 'x'], 'the theme of the evening, else that of the day');
  assert.equal(await savedStill({}, home(['focus']), url, 12, ['neon', 'focus']), names[1]);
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
  for (const m of [sign, glow]) inkSign(into, scen, m); assert.equal(sign.color.r, -10); assert.equal(glow.color.r, 1); inkSign(into, scen, sign); inkSign(screen, scen, sign); assert.equal(sign.color.r, 1, 'straight on the screen it is read as it is');
  inkSign(into, scen, sign); look.off(); inkSign(into, scen, sign); assert.equal(sign.color.r, 1); const other = new SceneLook(k, 'neon'); inkSign(into, scen, sign); assert.equal(sign.color.r, -4, 'in a dark theme the words are told apart too'); other.off(); inkSign(into, scen, sign); assert.equal(sign.color.r, 1); const paint = new SceneLook(k, 'cartoon'); inkSign(into, scen, sign); assert.equal(sign.color.r, 1); paint.off();
  for (const L of Object.values(LOOKS)) if (L.pencil == null && !L.body) assert.match(gradeOf(L), /vec3\( 0\.90 \), word \)/, 'and stay white');
});

test("the dark Sketch glazes what a lamp only just reaches, and no other look does", async () => {
  const { LOOKS: L, gradeOf: g } = await import("../custom_components/windowlit/www/windowlit/fn/scene-look.js");
  for (const [n, l] of Object.entries(L)) assert.equal(/float dim =/.test(g(l)), n === "sketch-dark", n);
  const t = g(L["sketch-dark"]); assert.ok(t.indexOf("float s =") < t.indexOf("float dim =") && t.indexOf("float dim =") < t.indexOf("return mix( mix( tone"), "after the tone it changes and before it is used");
});

test("a nearly black surface shows the warm light it gets in the dark Sketch only, and is itself again afterwards", async () => {
  const { GLAZED, warmOnDark, glazeSurface } = await import("../custom_components/windowlit/www/windowlit/fn/scene-look.js");
  const scen = new THREE.Scene(), k = { _scen: scen, _renderer: {} }, m = new THREE.MeshLambertMaterial(), pale = new THREE.MeshStandardMaterial(), has = (x) => !!x.defines && GLAZED in x.defines;
  const light = new SceneLook(k, "sketch"); glazeSurface(scen, m); assert.equal(has(m), false); assert.ok(!light.glazes); light.off();
  const look = new SceneLook(k, "sketch-dark"); assert.equal(look.glazes, true); assert.ok(THREE.ShaderChunk.opaque_fragment.startsWith(warmOnDark)); assert.equal(THREE.ShaderChunk.opaque_fragment.split(warmOnDark).length, 2, "put in once");
  for (const x of [m, pale]) x.onBeforeRender(null, scen); assert.ok(has(m) && has(pale)); assert.equal(pale.defines.STANDARD, "", "what it had is kept"); const v = m.version; m.onBeforeRender(null, scen); assert.equal(m.version, v, "made again only when the look is changed");
  m.onBeforeRender(null, new THREE.Scene()); assert.equal(has(m), false, "another house"); m.onBeforeRender(null, scen); look.off(); for (const x of [m, pale]) x.onBeforeRender(null, scen); assert.ok(!has(m) && !has(pale));
});

// ---- a nearly black floor on paper (SKISS-MORKT-GOLV) ----
/** NeutralToneMapping of three.js, the first half of the step. */
const neutral = (c, exposure = 1.43) => { c = c.map((v) => v * exposure); const x = Math.min(...c), o = x < 0.08 ? x - 6.25 * x * x : 0.04; c = c.map((v) => v - o); const p = Math.max(...c); if (p < 0.76) return c; const n = 1 - 0.0576 / (p - 0.52), g = 1 - 1 / (0.15 * (p - n) + 1); return c.map((v) => v * n / p * (1 - g) + n * g); };
const LAMP = { warm: 0xffb46b, red: 0xff2010, blue: 0x3060ff, white: 0xfff4e6 };
/** A home with one floor as the card has it at night: the glow of the room is already less on a dark floor. */
async function lit(colour, { lamp = LAMP.warm, s = 1, more = {}, look = 'sketch' } = {}) {
  const { glowShare } = await import(W + 'fn/floor-share.js'), m = new THREE.MeshLambertMaterial({ color: colour }); m.userData.baseColor = new THREE.Color(colour);
  const k = { _scen: new THREE.Scene(), _renderer: {}, _floor: [{ m, room: { strength: s, floorColor: lamp }, group: { id: 'g' } }], drawn: 0, _floorColor() { k.drawn++; const sh = glowShare('#' + m.userData.baseColor.getHexString(), 1, true); m.emissive.setRGB(...(s > 0 ? sh.map((v, i) => v * ((lamp >> (16 - 8 * i)) & 255) / 255) : [0, 0, 0]), THREE.SRGBColorSpace); m.emissiveIntensity = s > 0 ? 0.12 + 0.1 * s : 0; }, ...more };
  k._floorColor(); const glow = () => m.emissive.toArray().map((v) => v * m.emissiveIntensity), shows = () => drawn(look, neutral(glow().map((v, i) => v + m.color.toArray()[i] * 0.13))), before = [glow(), LOOKS[look].pencil == null ? null : shows()];
  const on = new SceneLook(k, look), draw = () => m.onBeforeRender(null, k._scen); draw(); return { k, m, on, draw, glow, shows, before };
}
const spread = (c) => Math.max(...c) - Math.min(...c);
test('on paper a nearly black floor has the colour of the lamps that are on, also a weak one', async () => {
  for (const colour of ['#2e2b2a', '#101010', '#3a3d42']) for (const s of [0.4, 1]) {
    const { before, shows } = await lit(colour, { s }), was = before[1], now = shows(); assert.ok(was[0] / was[2] < 1.45, `${colour}: grey before, ${was}`); assert.ok(now[0] > 1.8 * now[2] && spread(now) > 0.35, `${colour} at ${s}: ${was} is now ${now}`);
  }
  const pale = (await lit('#dcbd90')).shows(), dark = (await lit('#2e2b2a')).shows(); for (const i of [0, 1, 2]) assert.ok(Math.abs(pale[i] - dark[i]) < 0.2, `as a pale floor in the same light: ${pale} and ${dark}`);
  const red = (await lit('#2e2b2a', { lamp: LAMP.red })).shows(), blue = (await lit('#2e2b2a', { lamp: LAMP.blue })).shows(), white = (await lit('#2e2b2a', { lamp: LAMP.white })).shows(); assert.ok(red[0] > 1.8 * red[2] && red[1] < pale[1]); assert.ok(blue[2] > 1.5 * blue[0], `${blue}`); assert.ok(light(white) > 0.75, 'a white lamp leaves the paper bare');
});
test('pale floors, unlit rooms, the heat map and every other look are exactly as they were', async () => {
  const same = async (colour, o, why) => { const r = await lit(colour, o); assert.deepEqual(r.glow(), r.before[0], why); };
  for (const c of ['#dcbd90', '#cfb595', '#a3b0bd', '#b9b9b4', '#8a8a86']) for (const s of [0.4, 1]) await same(c, { s }, c);
  await same('#2e2b2a', { s: 0 }, 'an unlit room'); await same('#2e2b2a', { more: { _floorExtra: { g: { over: true } } } }, 'a map on the floor'); for (const look of ['sketch-dark', 'focus', 'neon']) await same('#2e2b2a', { look }, look);
  const { k, m, draw, glow, on, before } = await lit('#2e2b2a'), first = glow(), v = m.version; draw(); draw(); assert.deepEqual(glow(), first, 'not more for every picture'); assert.equal(m.version, v, 'nothing is compiled again');
  const other = new THREE.MeshLambertMaterial({ color: '#111111' }); other.onBeforeRender(null, k._scen); assert.equal(other.emissive.getHex(), 0, 'what is no floor');
  on.off(); assert.deepEqual(glow(), before[0], 'its own again when the theme is left'); draw(); assert.deepEqual(glow(), before[0]);
});
test('a dark floor that is chosen or pointed at is still marked, and steps aside for another room that is', async () => {
  const plain = (await lit('#2e2b2a')).glow(), chosen = (await lit('#2e2b2a', { more: { _selected: 'g' } })).glow(), near = (await lit('#2e2b2a', { more: { _hover: 'g' } })).glow(), aside = (await lit('#2e2b2a', { more: { _selected: 'x', _scen5: { focusGrad: (on) => (on ? 1 : 0) } } })).glow();
  assert.ok(chosen[2] > near[2] && near[2] > plain[2]); assert.ok(aside[0] < 0.5 * plain[0]);
});
test('lines of what stands still are one set: a moved thing gets its own back, a hidden one is left out, and all go away', () => {
  const scen = new THREE.Scene(), add = (name, x) => { const m = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshLambertMaterial()); m.name = name; m.position.x = x; scen.add(m); return m; }, [a, b, c] = [add('samling_a', 0), add('samling_b', 5), add('samling_c', 9)];
  const k = { _scen: scen, _renderer: {} }, look = new SceneLook(k, 'sketch'), sets = () => scen.children.filter((o) => o.name === 'look_edges'), n = (o) => o.children[0].geometry.getAttribute('position').count, right = () => { const g = sets()[0].geometry; g.computeBoundingBox(); return g.boundingBox.max.x; }, own = () => [a, b, c].map((o) => o.children[0].visible);
  look.near(); assert.equal(sets().length, 1); assert.deepEqual(own(), [false, false, false]); assert.equal(sets()[0].geometry.getAttribute('position').count, n(a) + n(b) + n(c)); assert.ok(right() > 9.4 && right() < 9.7, 'where the things stand'); const first = sets()[0]; look.near(); assert.equal(sets()[0], first, 'nothing is made anew when nothing happens');
  c.visible = false; look.near(); assert.ok(right() < 5.7); c.visible = true; look.near(); assert.ok(right() > 9.4);
  c.position.x = 20; look.near(); assert.deepEqual(own(), [false, false, true]); assert.ok(right() < 5.7); scen.remove(b); look.near(); assert.equal(sets()[0].geometry.getAttribute('position').count, n(a)); scen.add(b);
  k._pSam = { off: true }; look.near(); assert.equal(sets().length, 0); assert.deepEqual(own(), [true, true, true], 'the floors are apart'); k._pSam = null; look.near(); assert.equal(sets().length, 1);
  look.off(); assert.equal(sets().length, 0); assert.equal(a.children.length, 0);
});
test('lines that are cut in different ways are not put in the same set', () => {
  const scen = new THREE.Scene(), cut = [new THREE.Plane()], line = (planes) => { const o = new THREE.Mesh(), l = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0], 3)), new THREE.LineBasicMaterial({ clippingPlanes: planes })); o.add(l); scen.add(o); return l; };
  const j = new JoinedLines([line(null), line(null), line(cut), line(cut), line([])]); assert.deepEqual(j.sets.map((q) => q.it.length), [2, 2]); j.off();
});

// ---- the strongest light ----
/** How much of its own colour a light keeps in a look: the line of the step, worked out. */
async function kept(look, color, exposure = 1.43) {
  const { gradeOf } = await import(W + 'fn/scene-look.js'), o = neutral(color, exposure), line = /float keep = ([^;]+);/.exec(gradeOf(LOOKS[look]))[1], v = ([r, g, b]) => ({ r, g, b });
  const smoothstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  return new Function('o', 'color', 'hi', 'lo', 'toneMappingExposure', 'smoothstep', 'step', 'max', 'min', `return ${line};`)(v(o), v(color), Math.max(...o), Math.min(...o), exposure, smoothstep, (e, x) => (x < e ? 0 : 1), Math.max, Math.min);
}
test('right under a lamp, where the light is bleached to white, it is still light in every dark theme', async () => {
  for (const look of ['focus', 'neon', 'sketch-dark', 'aurora', 'terracotta-dark', 'birch-dark']) {
    let last = 0; for (const n of [1, 2, 4, 8, 16, 32, 64]) { const k = await kept(look, [n, 0.75 * n, 0.55 * n]); assert.ok(k > last - 0.25, `${look}: ${n} times the light keeps ${k}, less than ${last}`); last = Math.max(last, k); }
    assert.ok(last > 0.95 && await kept(look, [30, 22, 16]) > 0.95, look);
    for (const grey of [0.05, 0.3, 1, 1.6]) assert.ok(await kept(look, [grey, grey, grey]) < 0.1, `${look}: a grey wall and snow take the colours of the theme (${grey})`);
  }
  for (const look of ['gold', 'terracotta', 'birch']) assert.ok(await kept(look, [30, 30, 30]) < 0.05, `${look} is light there already`);
});
