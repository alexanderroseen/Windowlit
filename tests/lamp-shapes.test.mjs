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
  for (const nr of ['H7004', 'H7005', 'H7006', 'H7007', 'H7008', 'H7017', 'H7095', 'H6165', 'H6166', 'H6192', 'H1141', 'H7096', 'H7097', 'R16D0', 'R3352']) assert.equal(feelAgain({ model: nr }, 'light.test').level, 'guess', nr);
});

/* One line per model that was guessed, unknown or drawn as the wrong kind until 2026-12-23: family and shape as the source says. */
const SOURCED = { H1B6A: 'list:list', H605B: 'list:tvbak', H605D: 'list:tvbak', H6085: 'lightBulb', H6091: 'shell:projektor', H6101: 'list:tvbak', H6105: 'list:tvbak', H6107: 'list:list', H6129: 'list:list',
  H612C: 'list:list', H612D: 'list:list', H613G: 'list:list', H614C: 'list:list', H614D: 'list:list', H6168: 'list:tvbak', H6198: 'list:tvbak', H7023: 'lightString', H7024: 'lightString', H70CB: 'lightString:dot',
  H801A: 'spot:infalld', H801B: 'lightString:permanent', H801C: 'spot:infalld', H801D: 'spot:infalld', H806A: 'lightString:permanent', H806C: 'lightString:permanent', H8098: 'list:tvbak',
  H707A: 'lightString:permanent', H8057: 'outdoorSpot:spotlight', H80C4: 'lightString:dot', H80D1: 'lightString:istapp', H8840: 'lightString:spruce', H8841: 'lightString:spruce', H7308: 'lightString:dot',
  H7309: 'lightString:dot', H7310: 'lightString:dot', H7311: 'lightString:dot', H7312: 'lightString:dot', H7313: 'lightString:dot', H7315: 'lightString:curtain', H7317: 'lightString:dot', H7318: 'lightString:dot',
  H7050: 'groundLamps', H7055: 'groundLamps', H705A: 'lightString:permanent', H705B: 'lightString:permanent', H705C: 'lightString:permanent', H6053: 'lightBar:close', H6062: 'wallLamp:line', H610A: 'wallLamp:line',
  H610B: 'wallLamp:line', H70C4: 'lightString:dot', H70C5: 'lightString:dot', H70C7: 'lightString:dot', H70C9: 'lightString:dot', H6069: 'panel:miniSquare', H8069: 'panel:miniSquare',
  H608A: 'lightString:downlight', H608B: 'lightString:downlight', H608C: 'lightString:downlight', H608D: 'lightString:downlight', H808A: 'lightString:downlight',
  H1310: 'panel:ceilingFan', H14B1: 'lightBulb', H1880: 'shell:projektor', H3010: 'lightString:glob', H3011: 'lightString:glob', H3012: 'lightString:glob', H3013: 'lightString:glob', H3210: 'outdoorSpot',
  H3270: 'outdoorSpot', H3520: 'groundLamps', H3700: 'outdoorLamp', H3810: 'outdoorSpot:projektor', H6011A: 'lightBulb', H6076A: 'cornerLamp:stav', H607D: 'cornerLamp:stav', H609A: 'lightString:downlight',
  H61C4: 'list:neon', H61D4: 'list:neon', H61D7: 'list:neon', H6250: 'lightString:dot', H6350: 'lightString:sphereNet', H6351: 'lightString:sphereNet', H6812: 'lightString:network', H6820: 'lightString:istapp',
  H6821: 'lightString:istapp', H6843: 'lightString:spruce', R6842: 'lightString:spruce', H6860: 'lightString:taper', H6861: 'lightString:taper', R6860: 'lightString:taper', R6861: 'lightString:taper', H6870: 'lightString:dot',
  H6871: 'lightString:dot', R6871: 'lightString:dot', H7030: 'lightString', H7034: 'lightString', H70C6: 'lightString:dot', H70C8: 'lightString:dot', H80C1: 'panel:pendant',
  H6065: 'panel:yShape', H6089: 'wallLamp:kub', H1630: 'floorLamp',
  H1311: 'panel:ceilingFan', H1370: 'panel:ringFan', R1310: 'panel:ceilingFan', R1311: 'panel:ceilingFan', R1250: 'panel:rund', R1401: 'lightBulb:a19', R14A1: 'lightBulb:par38', R14B1: 'lightBulb', R14C0: 'lightBulb:st19',
  R14C1: 'lightBulb:g25', R14C2: 'lightBulb:st19', R1501: 'spot:infalld', R1630: 'floorLamp', R1741: 'tableLamp', R1810: 'shell:projektor', R2A80: 'list:tvbak', R2A81: 'list:tvbak', R3A51: 'lightString:permanent',
  R60B3: 'floorLamp:uplighter', R617G: 'list:list', R618D: 'list:list', R7015: 'lightString', R707A: 'lightString:permanent', R707B: 'lightString:permanent', R707C: 'lightString:permanent' };
test('models that got a source are drawn as that source shows', () => {
  for (const [nr, shape] of Object.entries(SOURCED)) {
    const [fam, , , , body] = rows[nr]; assert.equal(fam + (body ? ':' + body : ''), shape, nr);
    const m = feelAgain({ model: nr }, 'light.test'), source = formSource(nr); assert.equal(m.fam, fam, nr); assert.equal(m.level, 'known', nr);
    assert.match(source.url, /^https:/, nr); assert.equal(source.date, '2026-12-23', nr);
    const p = parts(nr); assert.ok(p.a.length && [...p.a, ...p.b].every(Number.isFinite), nr);
  }
  for (const nr of ['H6007', 'H6075', 'H6083', 'H611B', 'H611C', 'H611Z', 'H6135', 'H6137', 'H615F', 'H16A0']) assert.equal(feelAgain({ model: nr }, 'light.test').level, 'series', nr);
});

test('a number on R is drawn as the same number on H when Govee gives both the same name', () => {
  for (const nr of ['1250', '1310', '1311', '1401', '14A1', '14B1', '14C1', '14C2', '3A51', '60B3', '617G', '707A', '707B', '707C']) {
    const [r, h] = ['R', 'H'].map((l) => { const { fam, body, measure: m } = feelAgain({ model: l + nr }, 'light.test'); return { fam, body, m }; }); assert.deepEqual(r, h, nr);
  }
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

test('lengths and counts are the ones on the product page', () => {
  for (const [nr, len, count] of [['H61D4', 4], ['H6250', 30.2, 300], ['H6350', 0.9, 160], ['H6351', 1.5, 320], ['H6821', 10], ['H6843', 3.7], ['H6860', 14.9, 50], ['H6861', 29.9, 100], ['H6870', 20.1, 250], ['H6871', 30.2, 375], ['H7034', 15.2, 15]]) {
    const m = feelAgain({ model: nr }, 'light.test').measure; assert.equal(rows[nr][3], len, nr); if (count) assert.equal(m.seg, count, nr);
  }
  for (const nr of ['H3010', 'H61C4', 'H61D7', 'H6812', 'H6820', 'H7030', 'H70C6', 'H70C8', 'H609A', 'R2A80', 'R618D', 'R7015']) assert.equal(rows[nr][3], null, nr + ' has no length in any source');
  for (const nr of ['H1167', 'H5161', 'R5044', 'R5112']) assert.equal(rows[nr], undefined, nr + ' is not a lamp');
});

test('Y panels are seven joined pieces on the wall', () => {
  const f = measure('H6065'), p = parts('H6065'), s = size([...p.a, ...p.b]); assert.ok(Math.abs(s[2] - 0.019) < 1e-6, 'as thick as a real panel'); assert.equal(p.a.length / 9, 7 * 3 * 12, 'three lit arms per panel');
  assert.ok(Math.abs(standardHeight('lm_panel', f.m, false, 2.5, 'H6065') + f.m[2] / 2 - 150) < 2, 'they sit at eye level'); assert.ok((p.a.length + p.b.length) / 9 <= 1500);
  const one = p.b.slice(0, 3 * 12 * 9), w = size(one); assert.ok(Math.abs(w[0] - 0.22) < 0.004 && Math.abs(w[1] - 0.19) < 0.004, 'one panel is 220 x 190 mm');
});

test('a net for a round bush is a ball on the ground, a flat net is not', () => {
  for (const [nr, d, count] of [['H6350', 0.9, 160], ['H6351', 1.5, 320]]) {
    const f = measure(nr), p = parts(nr), s = size([...p.a, ...p.b]); assert.ok(Math.abs(s[0] - d) < 0.02 && Math.abs(s[2] - d) < 0.05 && s[1] > 0.7 * d, nr); assert.equal(p.a.length / 9, count * 4, 'every light is there');
    assert.ok(standardHeight('lm_lightString', f.m, true, 2.5, nr) <= 5, 'it stands on the ground'); assert.ok((p.a.length + p.b.length) / 9 < 1550, nr);
  }
  assert.ok(size(parts('H6812').a)[2] < 0.05, 'the flat net stays flat');
});

test('a ceiling fan hangs from the ceiling with its light below the blades', () => {
  const f = measure('H1310'), p = parts('H1310'), low = (l) => Math.min(...l.filter((_, i) => i % 3 === 1)); assert.ok(size(p.b)[0] > 1.2 && size(p.b)[0] < 1.33, '52 inches across'); assert.ok(low(p.a) < low(p.b));
  assert.ok(Math.abs(standardHeight('lm_panel', f.m, false, 2.5, 'H1310') + f.m[2] - 250) < 2, 'it reaches the ceiling');
});

test('the small ceiling fan is a ring of light round five blades', () => {
  const f = measure('H1370'), p = parts('H1370'), s = size(p.a), r = (l) => { const out = []; for (let i = 0; i < l.length; i += 3) out.push(Math.hypot(l[i], l[i + 2])); return out; };
  assert.ok(Math.abs(s[0] - 0.508) < 0.003 && Math.abs(s[2] - 0.508) < 0.003, '20 inches across'); assert.ok(Math.min(...r(p.a)) > 0.19, 'the light is a ring, open in the middle');
  assert.ok((p.a.length + p.b.length) / 9 <= 1500); assert.ok(Math.abs(standardHeight('lm_panel', f.m, false, 2.5, 'H1370') + f.m[2] - 250) < 2, 'it reaches the ceiling');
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

/* Lamps from makers outside Govee and Zigbee (scripts/lampkatalog/marken.tsv): family and shape as the name in a register or a product page says. */
const MAKERS_SAY = {
  'WIZ A.E27': 'lightBulb:a19', 'WIZ CANDLE': 'lightBulb:crown', 'WIZ GU10': 'spot:gu10', 'WIZ G95 E27': 'lightBulb:g25', 'WIZ LED STRIP': 'list:list', 929004143501: 'panel:fyrkant', 929004732616: 'lightBar:close', 929003294016: 'list:neon', 929004101322: 'lightString:dot',
  'LIFX A19': 'lightBulb:a19', 'LIFX BR30': 'lightBulb:br30', 'LIFX Z': 'list:list', 'LIFX BEAM': 'wallLamp:line', 'LIFX PERMANENT OUTDOOR': 'lightString:permanent', 'LIFX CANDLE COLOR': 'lightBulb:crown',
  COLOR4: 'lightBulb:a19', STRIP6: 'list:list', CEILING1: 'panel', CEILING10: 'panel:pendant', BSLAMP2: 'tableLamp', LAMP15: 'lightBar', COLORC: 'spot:gu10', FANCL2: 'panel:ceilingFan',
  L530E: 'lightBulb:a19', L610: 'spot:gu10', L430C: 'lightBulb:crown', 'L930-5': 'list:list', L730: 'spot:infalld', KL130: 'lightBulb:a19', KL60: 'lightBulb:st19', KL430: 'list:list',
  MSL120D: 'lightBulb:a19', MSL320CP: 'list:list', MSL420: 'tableLamp:cylinder', MSL610: 'floorLamp',
  TWS250STP: 'lightString:dot', TWI190STP: 'lightString:istapp', TWW210SPP: 'lightString:curtain', TWF020STP: 'lightString:glob', TWFL200STW: 'list:neon',
  WIFILC10WTE27: 'lightBulb:a19', WIFILC10CRGU10: 'spot:gu10', WIFILS50CRGBW: 'list:list', WIFILX01W100: 'lightString:dot', 51748: 'lightBulb:a19', 51715: 'list:list', LB300: 'spot:gu10',
  'DWN-01': 'spot:infalld', 'OUT-01': 'outdoorLamp:wall', 'LST-01-4M': 'list:list', 'CCL-01': 'panel:rund', NL42: 'panel:hexa', NL47: 'panel:triangle', NL45: 'lightBulb:a19', NL69: 'list:tvbak', 'SHCB-1': 'lightBulb:a19', 'SHVIN-1': 'lightBulb',
};
const NO_SHAPE = ['LIFX COLOR', 'LIFX WHITE TO WARM', 'LIFX LUNA', 'WIZ MOBILE', 'NL64', 'NL72', 'TWP300SPP', 'TWT250STP', 'MSL210', 'LAMP3', 'LN100'];

test('lamps from WiZ, LIFX, Yeelight, TP-Link, Meross, Twinkly, Nedis, Cleverio, Plejd, Nanoleaf and Shelly are found by their number', async () => {
  const { searchModelRef, findModelRef } = await import(new URL('lamp-search.js', base));
  assert.ok(Object.keys(MAKERS_SAY).length >= 40);
  for (const [nr, shape] of Object.entries(MAKERS_SAY)) {
    const [fam, body] = shape.split(':'), m = feelAgain({ model: nr }, 'light.test'), source = formSource(nr);
    assert.equal(m.fam, fam, nr); assert.equal(m.body, body, nr); assert.equal(m.level, 'known', nr); assert.match(source.url, /^https:/, nr); assert.equal(source.date, '2026-12-24', nr);
    assert.equal(findModelRef(nr)?.nr, nr); assert.ok(searchModelRef(nr).slice(0, 24).some((p) => p.nr === nr || p.multi), nr + ' is among the first hits');
  }
  for (const [text, least] of [['wiz', 40], ['lifx', 20], ['yeelight', 30], ['tapo', 20], ['kasa', 10], ['tp-link', 30], ['meross', 10], ['twinkly', 20], ['nedis', 15], ['cleverio', 10], ['plejd', 8], ['nanoleaf', 15], ['shelly', 4]]) assert.ok(searchModelRef(text).length >= least, `${text}: ${searchModelRef(text).length}`);
});

test('a lamp whose shape no source shows says so, and a plug, a dimmer or a relay is no lamp', () => {
  for (const nr of NO_SHAPE) { assert.equal(feelAgain({ model: nr }, 'light.test').level, 'guess', nr); assert.equal(formSource(nr).code, 'g?', nr); assert.equal(rows[nr][3] ?? rows[nr][4] ?? rows[nr][5] ?? null, null, nr); }
  for (const nr of ['HS100', 'HS110', 'KP115', 'P100', 'P110', 'S500D', 'KS230', 'MSS310', 'MSS110', 'WIFIP110FWT', 'DIM-01', 'DIM-02', 'REL-01', 'CTR-01', 'SHSW-1', 'SHDM-2', 'SHPLG-S', 'LIFX SWITCH', 'WIZ SMART PLUG', '316GLEDRF']) assert.equal(rows[nr], undefined, nr);
});

test('a short product number from LIFX or Matter does not hide the name of the model', () => {
  for (const [model_id, model, fam, body] of [['19', 'LIFX White 900 (BR30)', 'lightBulb', 'br30'], ['27', 'LIFX (A19)', 'lightBulb', 'a19'], ['30', 'LIFX+ (BR30)', 'lightBulb', 'br30'], ['32', 'LIFX Z', 'list', 'list']]) {
    const m = feelAgain({ manufacturer: 'LIFX', model, model_id }, 'light.test'); assert.equal(m.fam, fam, model); assert.equal(m.body, body, model); assert.equal(m.nr, model.toUpperCase());
  }
  assert.equal(feelAgain({ manufacturer: 'Aurora Lighting', model: 'A lamp', model_id: '30' }, 'light.test').fam, 'spot', 'the number still answers when nothing knows the name');
});
