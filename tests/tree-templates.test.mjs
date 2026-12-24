import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

globalThis.self = globalThis;
const base = new URL('../custom_components/windowlit/www/windowlit/fn/', import.meta.url);
const { types, buildObject, GROUPS, validOnesMeasure, templates } = await import(new URL('kit.js', base));
const { OUTDOOR_TYPES, outdoorPlant, seasonOf, thujaGeo } = await import(new URL('plant-templates.js', base));
const THREE = await import(new URL('../three.module.min.js', base));
const { plantModelRef } = await import(new URL('../plant3d.js', base));
const registry = await types(async (path) => JSON.parse(await readFile(new URL(path, base), 'utf8')));

const EVERGREEN = ['thujaSmaragd', 'spruce', 'scotsPine', 'conifer', 'boxwood', 'yew', 'rhododendron', 'lavender', 'juniper'], BED = ['peony', 'tulip', 'daffodil', 'tomato', 'squash', 'daylily'], LOW = ['hosta', 'rhubarb', 'strawberry', 'chives', ...BED], NO_SNOW = ['hosta', 'rhubarb', 'strawberry', 'chives', 'featherReedGrass'];   // under the snow, or too thin to hold it
const metres = (type) => registry[type].m.map((v) => v / 100);
const draw = (type, season, m = metres(type)) => outdoorPlant(type, ...m, season);
const count = (parts) => parts.reduce((n, part) => n + part.i.length / 3, 0);
const of = (parts, ...colours) => parts.filter((part) => colours.includes(part.c)).flatMap((part) => part.p);
const plant = (parts) => parts.filter((part) => part.c !== 'snow').flatMap((part) => part.p);
const span = (p, k) => { let lo = Infinity, hi = -Infinity; for (let i = k; i < p.length; i += 3) { lo = Math.min(lo, p[i]); hi = Math.max(hi, p[i]); } return [lo, hi]; };
const near = (have, want, what) => assert.ok(Math.abs(have - want) <= Math.max(0.01, want * 0.02), `${what}: ${have} should be ${want}`);
const colourOf = (type, c) => (c === 'a' ? registry[type].f[0] : c === 'b' ? registry[type].f[1] : registry[type].pal[c]);

test('the garden has one model per species', () => {
  const garden = ['appleTree', 'pearTree', 'plumTree', 'crabApple', 'spruce', 'scotsPine', 'rowan', 'maple', 'birch', 'thujaSmaragd', 'blueberry', 'honeyberry', 'currant', 'gooseberry', 'raspberry', 'blackberry', 'bushCherry',
    'wingedSpindle', 'europeanSpindle', 'mockOrange', 'snowballBush', 'lilacBush', 'smoothHydrangea', 'bigleafHydrangea', 'panicleHydrangea', 'hopVine', 'featherReedGrass', 'hosta', 'rhubarb', 'strawberry',
    'peony', 'lavender', 'tulip', 'chives', 'spirea', 'rose', 'rhododendron', 'daffodil', 'boxwood', 'yew', 'beechHedge', 'clematis', 'tomato', 'squash', 'oak', 'linden', 'ash', 'elm', 'beech', 'birdCherry', 'cherryTree', 'juniper', 'daylily', 'coneflower', 'blackEyedSusan'];
  for (const type of garden) assert.ok(OUTDOOR_TYPES.includes(type), type);
  for (const type of OUTDOOR_TYPES) {
    const row = registry[type];
    assert.equal(row.group, 'Outdoor'); assert.ok(GROUPS.includes(row.group)); assert.equal(row.template, type); assert.equal(row.seasons, true);
    assert.ok(validOnesMeasure(row.m, row)); assert.match(row.nameLabel, /^[A-Z][\w ,'-]+$/); assert.ok(row.search.length, type);
  }
  assert.equal(new Set(OUTDOOR_TYPES.map((type) => registry[type].nameLabel)).size, OUTDOOR_TYPES.length);
});

for (const type of OUTDOOR_TYPES) test('outdoor model: ' + type, () => {
  const [b, d, h] = metres(type);
  for (const season of ['summer', 'winter']) {
    const parts = draw(type, season);
    assert.ok(count(parts) > 0 && count(parts) <= 1500, `${season}: ${count(parts)} triangles`);
    for (const part of parts) assert.ok(part.p.length % 3 === 0 && part.p.every(Number.isFinite) && part.i.every((i) => i < part.p.length / 3));
    const solid = BED.includes(type) ? parts.flatMap((part) => part.p) : plant(parts);   // in winter their bed is covered with snow
    assert.ok(Math.abs(span(solid, 1)[0]) <= 0.03, season + ' stands on the ground');
    assert.deepEqual(draw(type, season), parts, 'the same plant every time');
  }
  for (const [x, z, y] of [[b, d, h], [b * 0.7, d * 0.7, h * 1.3], [b * 1.4, d, h * 0.8]]) {   // height and width are the owner's measures
    const p = plant(draw(type, 'summer', [x, z, y]));
    [[0, x], [1, y], [2, z]].forEach(([k, want]) => { const [lo, hi] = span(p, k); near(hi - (k === 1 ? 0 : lo), want, 'xyz'[k]); });
  }
  const top = span(BED.includes(type) ? draw(type, 'winter').flatMap((part) => part.p) : plant(draw(type, 'winter')), 1)[1];
  if (type === 'lavender') assert.ok(top > h * 0.4 && top < h * 0.8, 'the cushion is left when the spikes are trimmed');
  else if (LOW.includes(type)) assert.ok(top < h * 0.6, 'withers to the ground'); else assert.ok(top > h * 0.85 && top < h * 1.1, `winter height ${top} of ${h}`);
});

test('summer is green, winter is bare, and evergreens keep their needles', () => {
  for (const type of OUTDOOR_TYPES) {
    const summer = draw(type, 'summer'), winter = draw(type, 'winter');
    assert.ok(of(summer, 'a').length > 0, type + ' has foliage in summer'); assert.equal(of(summer, 'snow').length, 0, type + ' has no snow in summer');
    assert.notDeepEqual(summer, winter);
    if (EVERGREEN.includes(type)) assert.deepEqual(of(winter, 'a'), of(summer, 'a'), type + ' is the same tree in winter');
    else assert.equal(of(winter, 'a').length, 0, type + ' has no summer leaves in winter');
    assert.equal(of(winter, 'snow').length > 0, !NO_SNOW.includes(type), type + ' and snow');
    assert.equal(of(draw(type, { month: 1, snow: false }), 'snow').length, 0, type + ' in a winter without snow');
  }
});

test('leaves turn in October and flowers and fruit come in their months', () => {
  const colours = (type, month) => new Set(draw(type, { month }).map((part) => part.c));
  for (const type of OUTDOOR_TYPES.filter((type) => !EVERGREEN.includes(type) && !['featherReedGrass', 'strawberry'].includes(type))) assert.ok(!colours(type, 10).has('a'), type + ' in October');
  for (const [type, yes, no] of [['appleTree', 9, 6], ['currant', 8, 6], ['mockOrange', 6, 8], ['lilacBush', 6, 9], ['panicleHydrangea', 8, 5], ['strawberry', 7, 9]]) { assert.ok(colours(type, yes).has('b'), type + yes); assert.ok(!colours(type, no).has('b'), type + no); }
  assert.ok(colours('rowan', 6).has('cream')); assert.ok(colours('rowan', 12).has('fall_orange'), 'berries stay on the bare rowan'); assert.ok(!colours('rowan', 1).has('fall_orange'));
});

/* What every new species shows in January, May, July and October: colours that must be there, colours that must not, and the height as a share of the full height. */
const YEAR = {
  peony: { 1: [['soil', 'cane'], ['a', 'b'], 0, 0.15], 5: [['a', 'b', 'peony_red'], [], 0.5, 0.85], 7: [['a', 'b'], ['peony_red'], 0.9, 1.05], 10: [['leaf_autumn', 'peony_red'], ['a', 'b'], 0.7, 1] },
  lavender: { 1: [['a'], ['b'], 0.4, 0.8], 5: [['a'], ['b'], 0.4, 0.8], 7: [['a', 'b'], [], 0.98, 1.02], 10: [['a'], ['b'], 0.4, 0.8] },
  tulip: { 1: [['soil'], ['a', 'b'], 0, 0.1], 5: [['a', 'b'], ['soil'], 0.98, 1.02], 7: [['straw'], ['a', 'b'], 0, 0.1], 10: [['soil'], ['a', 'b'], 0, 0.1] },
  daffodil: { 1: [['soil'], ['a', 'b'], 0, 0.1], 5: [['a', 'b', 'trumpet'], ['soil'], 0.98, 1.02], 7: [['straw'], ['a', 'b'], 0, 0.1], 10: [['soil'], ['a', 'b'], 0, 0.1] },
  chives: { 1: [['straw'], ['a', 'b'], 0, 0.3], 5: [['a', 'b'], ['straw'], 0.7, 1], 7: [['a', 'b'], ['straw'], 0.98, 1.02], 10: [['leaf_autumn', 'straw'], ['a', 'b'], 0.6, 1] },
  spirea: { 1: [['bark'], ['a', 'b'], 0.85, 1.05], 5: [['a', 'b'], [], 0.98, 1.02], 7: [['a'], ['b'], 0.85, 1.05], 10: [['leaf_autumn', 'fall_orange'], ['a', 'b'], 0.85, 1.05] },
  rose: { 1: [['cane'], ['a', 'b'], 0.85, 1.05], 5: [['a', 'leaf_rod'], ['b'], 0.85, 1.05], 7: [['a', 'b', 'rose_deep'], [], 0.98, 1.02], 10: [['leaf_autumn'], ['a', 'b'], 0.85, 1.05] },
  rhododendron: { 1: [['a', 'leaf_light'], ['b'], 0.85, 1.02], 5: [['a', 'leaf_light'], ['b'], 0.85, 1.02], 7: [['a'], ['b', 'leaf_light'], 0.85, 1.02], 10: [['a', 'leaf_light'], ['b'], 0.85, 1.02] },
  boxwood: { 1: [['a', 'b'], ['leaf_light'], 0.98, 1.02], 5: [['a', 'leaf_light'], [], 0.98, 1.02], 7: [['a'], ['leaf_light'], 0.98, 1.02], 10: [['a'], ['leaf_light'], 0.98, 1.02] },
  yew: { 1: [['a', 'b'], ['leaf_light'], 0.98, 1.02], 5: [['a', 'leaf_light'], [], 0.98, 1.02], 7: [['a'], ['leaf_light'], 0.98, 1.02], 10: [['a'], ['leaf_light'], 0.98, 1.02] },
  beechHedge: { 1: [['beech_brown', 'beech_dark'], ['a'], 0.95, 1.05], 5: [['a', 'leaf_light'], ['beech_brown'], 0.95, 1.05], 7: [['a', 'leaf_dark'], ['beech_brown'], 0.98, 1.02], 10: [['beech_gold', 'beech_brown'], ['a'], 0.95, 1.05] },
  clematis: { 1: [['cane'], ['a', 'b'], 0.85, 1.05], 5: [['a'], ['b'], 0.2, 0.5], 7: [['a', 'b'], [], 0.98, 1.02], 10: [['leaf_autumn'], ['a', 'b'], 0.85, 1.05] },
  tomato: { 1: [['soil'], ['a', 'b', 'pale'], 0, 0.1], 5: [['soil'], ['a', 'b'], 0, 0.1], 7: [['a', 'yellow', 'leaf_light', 'pale'], ['b'], 0.95, 1.02], 10: [['straw', 'dead_leaf'], ['a', 'b'], 0.95, 1.02] },
  squash: { 1: [['soil'], ['a', 'b'], 0, 0.1], 5: [['soil'], ['a', 'b'], 0, 0.1], 7: [['a', 'b', 'yellow'], [], 0.6, 1], 10: [['straw', 'dead_leaf'], ['a', 'b', 'yellow'], 0.1, 0.6] },
  oak: { 1: [['b'], ['a'], 0.85, 1.1], 5: [['b', 'leaf_light', 'leaf_autumn'], ['a'], 0.9, 1.1], 7: [['a', 'b', 'leaf_dark'], [], 0.98, 1.02], 10: [['oak_gold', 'beech_brown'], ['a'], 0.95, 1.05] },
  linden: { 1: [['b'], ['a', 'linden_flower'], 0.85, 1.1], 5: [['a', 'leaf_light'], ['linden_flower'], 0.95, 1.05], 7: [['a', 'b', 'linden_flower'], [], 0.98, 1.02], 10: [['leaf_yellow'], ['a', 'linden_flower'], 0.95, 1.05] },
  ash: { 1: [['b', 'cane'], ['a', 'leaf_light'], 0.85, 1.1], 5: [['b', 'leaf_light'], ['a', 'cane'], 0.9, 1.1], 7: [['a', 'b'], ['cane'], 0.98, 1.02], 10: [['leaf_autumn', 'cane'], ['a'], 0.9, 1.1] },
  elm: { 1: [['b'], ['a', 'elm_flower'], 0.85, 1.1], 5: [['a', 'leaf_light'], ['elm_flower'], 0.95, 1.05], 7: [['a', 'b'], ['elm_flower'], 0.98, 1.02], 10: [['leaf_yellow'], ['a'], 0.95, 1.05] },
  beech: { 1: [['b'], ['a', 'beech_brown'], 0.85, 1.1], 5: [['a', 'leaf_light'], ['beech_gold'], 0.95, 1.05], 7: [['a', 'b'], ['beech_gold'], 0.98, 1.02], 10: [['beech_gold', 'beech_brown'], ['a'], 0.95, 1.05] },
  birdCherry: { 1: [['b'], ['a', 'white', 'black'], 0.85, 1.1], 5: [['a', 'white'], ['black'], 0.95, 1.05], 7: [['a', 'b'], ['white', 'black', 'fall_red'], 0.98, 1.02], 10: [['fall_red', 'leaf_yellow'], ['a', 'white', 'black'], 0.95, 1.05] },
  cherryTree: { 1: [['cherry_bark'], ['a', 'b', 'white'], 0.85, 1.1], 5: [['white', 'leaf_light'], ['a', 'b'], 0.9, 1.1], 7: [['a', 'b', 'cherry_bark'], ['white'], 0.98, 1.02], 10: [['fall_orange', 'fall_red'], ['a', 'b', 'white'], 0.95, 1.05] },
  juniper: { 1: [['a', 'b'], ['sage_light'], 0.98, 1.02], 5: [['a', 'b', 'sage_light'], [], 0.98, 1.02], 7: [['a', 'b'], ['sage_light'], 0.98, 1.02], 10: [['a', 'b'], ['sage_light'], 0.98, 1.02] },
  daylily: { 1: [['soil', 'straw'], ['a', 'b'], 0, 0.1], 5: [['a'], ['b', 'soil'], 0.3, 0.6], 7: [['a', 'b', 'yellow'], ['soil'], 0.98, 1.02], 10: [['leaf_autumn', 'straw'], ['a', 'b'], 0.4, 0.75] },
  coneflower: { 1: [['seed_dark', 'straw'], ['a', 'b'], 0.85, 1.05], 5: [['a'], ['b', 'cone_orange', 'seed_dark'], 0.15, 0.4], 7: [['a', 'b', 'cone_orange'], ['seed_dark'], 0.98, 1.02], 10: [['seed_dark', 'leaf_autumn'], ['a', 'b'], 0.85, 1.05] },
  blackEyedSusan: { 1: [['seed_dark', 'straw'], ['a', 'b'], 0.85, 1.05], 5: [['a'], ['b', 'seed_dark'], 0.15, 0.4], 7: [['a'], ['b', 'seed_dark'], 0.85, 1.05], 10: [['b', 'seed_dark', 'leaf_autumn'], ['a'], 0.95, 1.05] },
};
test('the common garden species look right in January, May, July and October', () => {
  assert.equal(Object.keys(YEAR).length, 25);
  for (const [type, year] of Object.entries(YEAR)) for (const month of [1, 5, 7, 10]) {
    const [yes, no, from, to] = year[month], parts = draw(type, { month }), have = new Set(parts.map((part) => part.c)), top = span(plant(parts), 1)[1] / metres(type)[2], what = `${type} in month ${month}`;
    for (const c of yes) assert.ok(have.has(c), `${what} should have ${c}: ${[...have]}`); for (const c of no) assert.ok(!have.has(c), `${what} should not have ${c}`);
    assert.ok(top >= from && top <= to, `${what} is ${top.toFixed(2)} of its height`);
  }
});

test('ripe tomatoes come in August, a clematis is cut down in April, and a bed without plants is white when it has snowed', () => {
  assert.ok(of(draw('tomato', { month: 8 }), 'b').length > 0); assert.ok(of(draw('tomato', { month: 9 }), 'b').length > of(draw('tomato', { month: 8 }), 'b').length);
  assert.ok(span(plant(draw('clematis', { month: 4 })), 1)[1] < metres('clematis')[2] * 0.2);
  for (const type of BED) { assert.ok(!draw(type, 'winter').some((part) => part.c === 'soil'), type); assert.ok(draw(type, { month: 1, snow: false }).some((part) => part.c === 'soil'), type); }
});

test('a beech hedge keeps its leaves at any length: the leaves get bigger, not stretched, and it stays light', () => {
  for (const m of [[1, 0.5, 1.2], [2, 0.6, 1.8], [8, 0.6, 1.5], [0.6, 6, 1.5]]) for (const season of ['summer', 'winter']) {
    const parts = draw('beechHedge', season, m), p = plant(parts); assert.ok(count(parts) <= 1500 && count(parts) > 900, `${m}: ${count(parts)}`);
    if (season === 'summer') [m[0], m[2], m[1]].forEach((want, k) => { const [lo, hi] = span(p, k); near(k === 1 ? hi : hi - lo, want, 'xyz'[k]); });
    const leaf = of(parts, season === 'summer' ? 'a' : 'beech_brown'), long = []; for (let k = 0; k < leaf.length; k += 9) long.push(Math.hypot(leaf[k] - leaf[k + 6], leaf[k + 1] - leaf[k + 7], leaf[k + 2] - leaf[k + 8]));
    assert.ok(Math.max(...long) < 3 * Math.min(...long), 'the leaves are about as big as each other');
  }
});

test('thuja is narrow, pointed and dense, and the snow lies on it', () => {
  const [b, , h] = metres('thujaSmaragd'), summer = draw('thujaSmaragd', 'summer'), winter = draw('thujaSmaragd', 'winter'), p = plant(summer);
  assert.ok(h / b >= 3, 'narrow');
  const wide = (from, to) => { let r = 0; for (let k = 0; k < p.length; k += 3) if (p[k + 1] >= h * from && p[k + 1] <= h * to) r = Math.max(r, Math.hypot(p[k], p[k + 2])); return r * 2; };
  assert.ok(wide(0.2, 0.45) > b * 0.85); assert.ok(wide(0.75, 0.85) < b * 0.85); assert.ok(wide(0.95, 1) < b * 0.45, 'pointed'); assert.ok(wide(0, 0.1) > b * 0.6, 'green down to the ground');
  // dense: from any side no hole shows through the middle of the tree
  for (const turn of [0, 0.7, 1.4]) for (let u = 0.08; u < 0.92; u += 0.04) for (const side of [-0.5, 0, 0.5]) {
    const x = side * wide(u - 0.03, u + 0.03) / 2, y = u * h, c = Math.cos(turn), s = Math.sin(turn); let hit = false;
    for (let k = 0; k < p.length && !hit; k += 9) {
      const q = [0, 3, 6].map((j) => [p[k + j] * c - p[k + j + 2] * s - x, p[k + j + 1] - y]), e = [0, 1, 2].map((j) => q[j][0] * q[(j + 1) % 3][1] - q[j][1] * q[(j + 1) % 3][0]);
      hit = e.every((v) => v >= 0) || e.every((v) => v <= 0);
    }
    assert.ok(hit, `a hole at ${side}, ${u}, turned ${turn}`);
  }
  const snow = of(winter, 'snow'), high = snow.filter((_, k) => k % 3 === 1);
  assert.ok(span(snow, 1)[1] > h * 0.95, 'snow on the top'); assert.ok(high.filter((y) => y > h / 2).length > high.length * 0.4, 'most of it where the sprays face up');
  for (let k = 0; k < snow.length; k += 3) assert.ok(Math.hypot(snow[k], snow[k + 2]) < b * 0.62 && snow[k + 1] > 0 && snow[k + 1] < h * 1.03, 'the snow is on the tree');
});

test('the card\'s own trees can use the same thuja', () => {
  const { trunk, lov, snow, twig } = thujaGeo(0.6, 2.2), size = lov.boundingBox;
  near(size.max.y, 2.2, 'height'); near(size.max.x - size.min.x, 0.6, 'width'); assert.equal(twig, null);
  for (const g of [trunk, lov, snow]) assert.ok(g.attributes.position.count > 0 && g.attributes.color.count === g.attributes.position.count && g.attributes.normal.count === g.attributes.position.count);
  assert.equal(lov.attributes.position.count / 3, count(draw('thujaSmaragd', 'summer').filter((part) => part.c !== 'b')));
});

test('every month has colours in the catalogue, the same as the garden map, and both own colours are used', () => {
  const map = { appleTree: 'Äpple', currant: 'Vinbär', blueberry: 'Blåbär', raspberry: 'Hallon', mockOrange: 'Schersmin', snowballBush: 'Snöbollsbuske', hosta: 'Funkia', featherReedGrass: 'Tuvrör', panicleHydrangea: 'Syrénhortensia' };
  for (const type of OUTDOOR_TYPES) {
    for (let month = 1; month <= 12; month++) { const parts = draw(type, { month, snow: month < 4 }); assert.ok(count(parts) <= 1500, type + month); for (const part of parts) assert.match(String(colourOf(type, part.c)), /^#[0-9a-f]{6}$/, `${type} ${month} ${part.c}`); }
    const own = buildObject('fm_test', { type, m: registry[type].m, f: ['#123456', '#654321'], x: 0, y: 0, z: 0 }).o.d.map((part) => part.m);
    for (const hex of ['fm_123456', 'fm_654321']) assert.ok(own.includes(hex), type + ' uses ' + hex);
  }
  for (const [type, name] of Object.entries(map)) for (const month of [7, 10, 1]) {
    const g = plantModelRef(THREE, { id: 'P', type: name, nameLabel: '' }, { month, snow: month === 1 }), seen = new Set(g.children.filter((o) => o.material.opacity).map((o) => '#' + o.material.color.getHexString()));
    for (const part of draw(type, { month, snow: month === 1 })) assert.ok(part.c === 'snow' ? colourOf(type, 'snow') === '#eef3fb' : seen.has(colourOf(type, part.c)), `${type} ${month}: ${part.c} is not on the map (${[...seen]})`);
  }
});

test('the season is a view, not something saved: unknown values fall back to summer', () => {
  assert.deepEqual(seasonOf('thujaSmaragd'), { month: 7, snow: false }); assert.deepEqual(seasonOf('rowan', 'winter'), { month: 1, snow: true });
  for (const odd of [null, {}, { month: 13 }, { month: 'x' }, 'later']) assert.deepEqual(seasonOf('spruce', odd), { month: 7, snow: false });
  assert.deepEqual(seasonOf('spruce', { month: 12 }), { month: 12, snow: false });
});

test('a home with a placed tree loads its shape by itself', async () => {
  await templates({ fm_tree1: { type: 'rowan' } });
  assert.ok(buildObject('fm_tree1', { type: 'rowan', m: [300, 300, 500], x: 1, y: 0, z: 2 }).o.d.length >= 3);
});

/* The outline of a tree in quarters of its height, as shares of the greatest width: how one tells an elm from an oak from far away. */
const outline = (type) => { const p = plant(draw(type, { month: 7 })), h = metres(type)[2], r = [0, 0, 0, 0]; for (let k = 0; k < p.length; k += 3) { const q = Math.min(3, Math.floor(p[k + 1] / h * 4)); r[q] = Math.max(r[q], Math.hypot(p[k], p[k + 2])); } const wide = Math.max(...r); return r.map((v) => v / wide); };
test('every tree has an outline of its own, the same branches all year and snow on the branches', () => {
  const trees = ['oak', 'linden', 'ash', 'elm', 'beech', 'birdCherry', 'cherryTree'], shape = Object.fromEntries(trees.map((type) => [type, outline(type)]));
  assert.ok(shape.oak[0] < 0.8 && shape.beech[0] > 0.9 && shape.birdCherry[0] > 0.9, 'the leaves of a beech and a bird cherry reach further down than those of an oak');
  assert.ok(shape.elm[0] < 0.6 && shape.elm[3] > 0.95 && shape.linden[3] < 0.85 && shape.beech[3] < 0.85, 'an elm is widest high up, a linden and a beech low down');
  for (const type of trees) {
    const bark = type === 'cherryTree' ? 'cherry_bark' : 'b', limbs = (month) => of(draw(type, { month }), bark).slice(0, 900), now = limbs(7);
    assert.deepEqual(limbs(10), now, type); assert.ok(now.length === 900 && limbs(1).every((v, k) => Math.abs(v - now[k]) < 1e-9), type + ' has the same branches in January');
    const winter = draw(type, 'winter'), snow = of(winter, 'snow'), [b, , h] = metres(type); assert.ok(snow.length > 900, type);
    for (let k = 0; k < snow.length; k += 3) assert.ok(snow[k + 1] > h * 0.1 && Math.hypot(snow[k], snow[k + 2]) < b * 0.75, type + ': the snow is on the tree');
  }
});
test('flowers come before the leaves where they do in the garden, and seed heads stand through the winter', () => {
  const have = (type, month) => new Set(draw(type, { month }).map((part) => part.c));
  assert.ok(have('elm', 4).has('elm_flower') && !have('elm', 4).has('a')); assert.ok(of(draw('cherryTree', { month: 5 }), 'white').length > 5 * of(draw('cherryTree', { month: 5 }), 'leaf_light').length);
  assert.ok(have('birdCherry', 8).has('black') && have('ash', 12).has('cane') && !have('ash', 4).has('cane'));
  for (const type of ['coneflower', 'blackEyedSusan']) { const caps = of(draw(type, 'winter'), 'snow'); assert.ok(span(caps, 1)[1] > metres(type)[2] * 0.9, type + ' has snow on its seed heads'); assert.ok(span(plant(draw(type, { month: 4 })), 1)[1] < metres(type)[2] * 0.2, type + ' is cut down in April'); }
});
