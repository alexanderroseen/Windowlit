import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

globalThis.self = globalThis;
const base = new URL('../custom_components/windowlit/www/windowlit/fn/', import.meta.url);
const file = async (name) => JSON.parse(await readFile(new URL(name, base), 'utf8'));
globalThis.fetch = async () => ({ ok: true, json: () => file('lamp-catalog.json') });
const { FAMILIES, loadCatalog, feelAgain, formSource } = await import(new URL('lamp-models.js', base));
const { LM_TYPES, lampParts, standardMeasure, standardHeight } = await import(new URL('lamp-build.js', base));
const rows = await loadCatalog();

const measure = (nr) => { const [fam, , , len, , count] = rows[nr], type = 'lm_' + fam; return { type, nr, ...standardMeasure(type, { nr, len: len || undefined, seg: FAMILIES[fam].seg && count || undefined }) }; };
const parts = (nr) => lampParts(measure(nr).type, measure(nr));
const size = (l) => [0, 1, 2].map((k) => { const v = l.filter((_, i) => i % 3 === k); return Math.max(...v) - Math.min(...v); });
const first = {};
for (const [nr, [fam, , , , body]] of Object.entries(rows)) if (body) first[fam + ':' + body] ||= nr;

/* These words only say which kind it is: the basic shape of the family already looks like that. */
const PLAIN = new Set(['lightBulb:a19', 'spot:gu10', 'list:list', 'list:cob', 'cornerLamp:stav', 'lightBar:close', 'shell:shell']);

test('every lamp shape in the catalogue is drawn as itself, not as the basic shape of the family', () => {
  assert.ok(Object.keys(first).length > 35);
  for (const [shape, nr] of Object.entries(first)) {
    const type = 'lm_' + rows[nr][0], f = measure(nr), own = lampParts(type, f), basic = lampParts(type, { ...f, nr: undefined });
    for (const l of [own.a, own.b]) assert.ok(l.length % 9 === 0 && l.every(Number.isFinite), shape);
    assert.ok(own.a.length, shape + ' has a part that shines');
    if (!PLAIN.has(shape) && shape !== 'lightString:pear' && shape !== 'outdoorSpot:spot' && shape !== 'groundLamps:mark') assert.notDeepEqual(own, basic, shape + ' has its own shape');
  }
});

test('strings and strips follow their real line', () => {
  const curtain = size(parts('H70B1').a), icicles = first['lightString:istapp'], tree = size(parts('H6800').a), tv = size(parts('H6098').a);
  assert.ok(curtain[0] > 1 && curtain[1] > 1, 'a curtain is wide and hangs down');
  assert.ok(size(parts(icicles).a)[1] > 0.3, 'icicles hang down');
  assert.ok(tree[1] > tree[0] && tree[2] > 0.5, 'tree lights form a cone');
  assert.ok(tv[0] > 0.8 && tv[1] > 0.4, 'a TV light goes round the TV');
});

test('sizes and heights fit the shape', () => {
  const panel = first['panel:hexa'], down = first['spot:infalld'], pendant = first['panel:pendant'], type = (nr) => 'lm_' + rows[nr][0];
  assert.ok(Math.abs(standardHeight(type(panel), measure(panel).m, false, 2.5, panel) + measure(panel).m[2] / 2 - 150) < 2, 'wall panels sit at eye level');
  assert.ok(standardHeight(type(down), measure(down).m, false, 2.5, down) >= 246, 'a downlight sits in the ceiling');
  assert.ok(measure(pendant).m[2] >= 60, 'a pendant hangs on its cord');
  assert.ok(Math.abs(standardHeight(type(pendant), measure(pendant).m, false, 2.5, pendant) + measure(pendant).m[2] - 250) < 2, 'the cord reaches the ceiling');
});

test('a model with a source says so, a model without one stays unknown', () => {
  for (const nr of ['H608C', 'H608D', 'H6167', 'H614A', 'H614B', 'H7065', 'H7066', 'H8069', 'H8076', 'H807C', 'H70B8', 'H61D6', 'H601D', 'H8630']) {
    const m = feelAgain({ model: nr }, 'light.test'), source = formSource(nr);
    assert.equal(m.level, 'known', nr); assert.match(source.url, /^https:/, nr); assert.equal(source.date, '2026-12-23', nr);
  }
  assert.equal(feelAgain({ model: 'H608D' }, '').fam, 'lightString');
  assert.equal(feelAgain({ model: 'H601D' }, '').fam, 'spot');
  for (const nr of ['H7004', 'H7005', 'H7006', 'H7007', 'H7008', 'H7017', 'H7095', 'H6165', 'H6166', 'H6192']) assert.equal(feelAgain({ model: nr }, 'light.test').level, 'guess', nr);
});

/* One line per model that was guessed, unknown or drawn as the wrong kind until 2026-12-23: family and shape as the source says. */
const SOURCED = { H1B6A: 'list:list', H605B: 'list:tvbak', H605D: 'list:tvbak', H6085: 'lightBulb', H6091: 'shell:projektor', H6101: 'list:tvbak', H6105: 'list:tvbak', H6107: 'list:list', H6129: 'list:list',
  H612C: 'list:list', H612D: 'list:list', H613G: 'list:list', H614C: 'list:list', H614D: 'list:list', H6168: 'list:tvbak', H6198: 'list:tvbak', H7023: 'lightString', H7024: 'lightString', H70CB: 'lightString:dot',
  H801A: 'spot:infalld', H801B: 'lightString:permanent', H801C: 'spot:infalld', H801D: 'spot:infalld', H806A: 'lightString:permanent', H806C: 'lightString:permanent', H8098: 'list:tvbak',
  H707A: 'lightString:permanent', H8057: 'outdoorSpot:spotlight', H80C4: 'lightString:dot', H80D1: 'lightString:istapp', H8840: 'lightString:spruce', H8841: 'lightString:spruce', H7308: 'lightString:dot',
  H7309: 'lightString:dot', H7310: 'lightString:dot', H7311: 'lightString:dot', H7312: 'lightString:dot', H7313: 'lightString:dot', H7315: 'lightString:curtain', H7317: 'lightString:dot', H7318: 'lightString:dot',
  H7050: 'groundLamps', H7055: 'groundLamps', H705A: 'lightString:permanent', H705B: 'lightString:permanent', H705C: 'lightString:permanent', H6053: 'lightBar:close', H6062: 'wallLamp:line', H610A: 'wallLamp:line',
  H610B: 'wallLamp:line', H70C4: 'lightString:dot', H70C5: 'lightString:dot', H70C7: 'lightString:dot', H70C9: 'lightString:dot', H6069: 'panel:miniSquare', H8069: 'panel:miniSquare',
  H608A: 'lightString:downlight', H608B: 'lightString:downlight', H608C: 'lightString:downlight', H608D: 'lightString:downlight', H808A: 'lightString:downlight' };
test('models that got a source are drawn as that source shows', () => {
  for (const [nr, shape] of Object.entries(SOURCED)) {
    const [fam, , , , body] = rows[nr]; assert.equal(fam + (body ? ':' + body : ''), shape, nr);
    const m = feelAgain({ model: nr }, 'light.test'), source = formSource(nr); assert.equal(m.fam, fam, nr); assert.equal(m.level, 'known', nr);
    assert.match(source.url, /^https:/, nr); assert.equal(source.date, '2026-12-23', nr);
    const p = parts(nr); assert.ok(p.a.length && [...p.a, ...p.b].every(Number.isFinite), nr);
  }
  for (const nr of ['H6007', 'H6075', 'H6083', 'H611B', 'H611C', 'H611Z', 'H6135', 'H6137', 'H615F']) assert.equal(feelAgain({ model: nr }, 'light.test').level, 'series', nr);
});

test('mini panels are ten small squares on the wall, not one square ceiling light', () => {
  for (const nr of ['H6069', 'H8069']) {
    const f = measure(nr), p = parts(nr), s = size([...p.a, ...p.b]);
    assert.deepEqual(f.m, [38.1, 3, 32.4]); assert.ok(Math.abs(s[2] - 0.03) < 1e-6, 'as thick as a real panel');
    const fronts = new Set(); for (let i = 0; i < p.a.length; i += 3) if (Math.abs(p.a[i + 2] - 0.015) < 1e-6) fronts.add([p.a[i], p.a[i + 1]].map((v) => v.toFixed(3)).join());
    assert.equal(fronts.size, 10, 'one front per panel'); assert.ok((p.a.length + p.b.length) / 9 <= 1500);
    assert.ok(Math.abs(standardHeight('lm_panel', f.m, false, 2.5, nr) + f.m[2] / 2 - 150) < 2, 'they sit at eye level');
  }
});

test('string downlights are small housings 20 cm apart that shine down from the ceiling', () => {
  for (const [nr, len, count] of [['H608A', 5, 25], ['H608B', 3, 15], ['H608C', 2, 10], ['H608D', 10, 50], ['H808A', 5, 25]]) {
    const f = measure(nr), p = parts(nr), centres = []; assert.equal(f.seg, count, nr); assert.equal(f.m[0], len * 100, nr);
    for (let i = 0; i < p.a.length; i += 9) { const y = [1, 4, 7].map((k) => p.a[i + k]); assert.ok(Math.max(...y) < 0.013, 'the lens is on the underside'); const x = (p.a[i] + p.a[i + 3] + p.a[i + 6]) / 3; if (!centres.some((c) => Math.abs(c - x) < 0.05)) centres.push(x); }
    assert.equal(centres.length, count, nr); centres.sort((a, b) => a - b);
    for (let i = 1; i < count; i++) assert.ok(Math.abs(centres[i] - centres[i - 1] - 0.2) < 0.035, nr);
    assert.ok(Math.abs(standardHeight('lm_lightString', f.m, false, 2.5, nr) + f.m[2] - 248) < 2, 'just under the ceiling'); assert.ok((p.a.length + p.b.length) / 9 < 1550, nr);
  }
  const f = measure('H608A'), bend = lampParts(f.type, { ...f, corner: [[-2, 0, -1], [2, 0, -1], [2, 0, 0]] }), s = size(bend.a);
  assert.ok(s[0] > 3.8 && s[2] > 0.9, 'the row follows a corner'); assert.equal(bend.a.length, parts('H608A').a.length, 'no lamp is lost at the corner');
});

test('a lamp that was saved with the earlier shape is not squeezed into the new one', () => {
  const pear = { ...standardMeasure('lm_lightString', { len: 20.1, seg: 60 }) }, plain = lampParts('lm_lightString', { ...pear });
  for (const nr of ['H70C4', 'H608A']) assert.deepEqual(lampParts('lm_lightString', { ...pear, nr }), plain, nr);
  const square = lampParts('lm_panel', { nr: 'H6069', m: [40, 6, 40] }), flat = lampParts('lm_panel', { nr: 'H6069', m: [40, 40, 6] });
  assert.ok(flat.a.length < 1000, 'the saved square ceiling light is still one square'); assert.ok(square.a.length > 3000, 'another size is ten panels');
});

/* The lamps in a real home, by the model number Home Assistant reports. */
const home = { H600D: 'spot', H6022: 'tableLamp', H60A1: 'panel', H61BC: 'list', H61BE: 'list', H6172: 'list', H70A1: 'list', H7020: 'lightString', H7038: 'lightString', H70C2: 'lightString',
  H7051: 'groundLamps', H7052: 'groundLamps', H7094: 'outdoorSpot', LED1537R6: 'spot', LED1623G12: 'lightBulb', LED1934G3: 'lightBulb', T2035: 'panel', '14158704L': 'cornerLamp', HG06104A: 'list',
  HG07834A: 'spot', HG07834B: 'lightBulb', HG08010: 'outdoorSpot', '7146060PH': 'shell', '7299760PH': 'shell', '915005106701': 'list', '9290011370': 'lightBulb', '9290024406': 'lightBulb', P3Z: 'lightBulb' };
test('common lamps get the same kind in the house, in a drawing and in the list', () => {
  for (const [nr, fam] of Object.entries(home)) {
    const m = feelAgain({ model: nr }, 'light.test'); assert.equal(m.fam, fam, nr); assert.equal(m.level, 'known', nr);
    const type = 'lm_' + fam, drawn = lampParts(type, { type, nr, ...standardMeasure(type, { nr }) }); assert.ok(drawn.a.length && drawn.a.every(Number.isFinite), nr);
  }
});
