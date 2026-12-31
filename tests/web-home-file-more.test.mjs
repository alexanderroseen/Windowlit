/* What a file from the demo page did not bring along, or did not say: the picture under a small home, the furniture, what is painted, the marks of the measuring guide, a file with
   the names of before, and one from a newer Windowlit. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { web, open, homeAssistant, press, toFile, openFile, picture, HOMES, copy, asked, planForm, sq, room, load } from './web-home-file.mjs';

const browserPictures = () => Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i)).filter((k) => k.includes('_media_'));
async function cabin() { const m = await web(); await HOMES['one room'](m); return m; }

test('the picture under a small home is still there when the drawing is saved, on the page and in Home Assistant', async () => {
  const m = await cabin(); await picture(m, '1000x800', 'plan', 0, { x: 2.5, z: 2, mpp: 0.0061, rotation: 1.5 }); await press(m); assert.equal(browserPictures().length, 1);
  const ha = homeAssistant(), n = await open(ha.hass); await openFile(n, await toFile(m)); const p = await press(n); assert.equal(p.underlay.length, 1); assert.deepEqual([...ha.media.keys()], [p.underlay[0].media.split('/').pop()]);
});

test('what was saved is what the card goes on with, and saving again is not a change on another screen', async () => {
  const m = await cabin(); await press(m); assert.equal(m.k._plan.wallList.length, 4); room(m, sq(5, 0, 3, 4), 'Hall'); await press(m); assert.equal(m.other, null); assert.equal(planForm(await m.K.readOut('sg_planritning')).room.length, 2);
});

test('the marks of the measuring guide are saved, are in the file, and can be undone', async () => {
  const m = await cabin(); m.before(); (m.plan.measure ||= {})['rum:r1'] = true; assert.ok(m.changed()); const p = await press(m); assert.deepEqual(p.measure, { 'rum:r1': true });
  const n = await open(homeAssistant().hass); await openFile(n, await toFile(m)); assert.deepEqual((await press(n)).measure, { 'rum:r1': true }); m.undo(); assert.equal(m.plan.measure, null);
});

const SOFA = { type: 'sofa', nameLabel: 'Sofa', x: 10.13, z: -0.41, y: 0.04, aimDir: 90, m: [200, 90, 80], f: ['#888888', '#777777'] }, TABLE = { type: 'coffeeTable', nameLabel: 'Coffee table', x: 11.37, z: 0.22, y: 0.04, aimDir: 0, m: [110, 60, 45], f: ['#aa8866', '#aa8866'], second: { x: 9.5, z: 0.6, y: 0.04, aimDir: 0 } };
const PAINT = { v: 1, surfaces: { 'golv:r1': { type: 'bib', bib: 'oak', scale: 1, t: '' }, 'vagg:r1': { type: 'photo', media: 'media-source://media_source/local/sgytor/yta_abc123.jpg', scale: 1, t: '' } } };
async function furnished() {
  const m = await cabin(); await press(m); const { validItems, types } = await load('kit.js'), { norm } = await load('surfaces.js'); await types(); const { validSecond } = await load('two-places.js'); assert.ok(validSecond(TABLE.second)); if (validItems('fm_table001', TABLE) !== true) delete TABLE.second; assert.equal(validItems('fm_table001', TABLE), true);
  for (const bib of ['oak', 'parquet', 'wood', 'tiles', 'brick', 'concrete']) { PAINT.surfaces['golv:r1'].bib = bib; if (norm(PAINT).surfaces['golv:r1']) break; } assert.equal(Object.keys(norm(PAINT).surfaces).length, 2);
  const things = { fm_sofa0001: SOFA, fm_table001: TABLE }; await m.K.writeTo('sg_foremal', copy(things)); await m.K.writeTo('sg_ytor', copy(PAINT)); m.k._fmStorage = copy(things); return { m, things };
}

test('the furniture and the painted surfaces come along, exactly where they stood, and only once', async () => {
  const { m, things } = await furnished(), text = await toFile(m); assert.match(m.said.at(-1), /Photos on walls, floors and furniture are not in the file: 1\./);
  const ha = homeAssistant(), n = await open(ha.hass); await openFile(n, text); assert.match(n.said.at(-1), /The furniture is placed when you save \(2\)\./); assert.equal(ha.kept.sg_foremal, undefined, 'nothing before it is saved'); await press(n);
  assert.deepEqual(ha.kept.sg_foremal.value, things); assert.deepEqual(ha.kept.sg_ytor.value.surfaces, { 'golv:r1': PAINT.surfaces['golv:r1'] });
  const again = await open(ha.hass); again.k._fmStorage = copy(ha.kept.sg_foremal.value); await openFile(again, text); await press(again); assert.deepEqual(ha.kept.sg_foremal.value, things, 'opened twice it is still one sofa');
});

test('furniture that is undone, or that is not known here, is not placed, and the home keeps its own', async () => {
  const { m } = await furnished(), text = await toFile(m), ha = homeAssistant(), n = await open(ha.hass); room(n, sq(0, 0, 3, 3), 'Mine'); await openFile(n, text); n.undo(); await press(n); assert.equal(ha.kept.sg_foremal, undefined);
  const x = JSON.parse(text); x.furniture.fm_strange1 = { ...SOFA, type: 'noSuchThing', x: 1 }; const hb = homeAssistant(), o = await open(hb.hass), chair = { ...SOFA, type: 'armchair', x: 9, z: -1.5, m: [85, 85, 80] }; await o.K.writeTo('sg_foremal', { fm_sofa0001: chair }); await openFile(o, JSON.stringify(x)); await press(o);
  const all = Object.values(hb.kept.sg_foremal.value); assert.deepEqual(hb.kept.sg_foremal.value.fm_sofa0001, chair, 'a thing here with the same id stays'); assert.deepEqual(all.map((f) => f.type).sort(), ['armchair', 'coffeeTable', 'sofa']);
});

test('a file from before the names were English is the same home', async () => {
  const old = { typ: 'sg-husritning', version: 1, skapad: '2026-12-14T10:00:00Z', namn: 'The cabin', norr: 90, tak: 'sadel', taklutning: 30, nock: 'x', takhojd: 2.6, vaningar: 1, vaggar: sq(0, 0, 6, 4).map((a, i, p) => ({ id: 'v' + (i + 1), a, b: p[(i + 1) % 4], t: 0.2, van: 0 })), rum: [{ id: 'r1', namn: 'Den', area_id: 'kitchen', p: sq(0, 0, 6, 4), van: 0 }],
    oppningar: [{ id: 'o1', vagg: 'v1', typ: 'dorr', pos: 2.345, bredd: 0.8, hojd: 2.05, brost: 0, hang: 'sida', ut: -1, ent: null }], tomt: { p: sq(-5, -5, 20, 20) }, trad: [{ x: -2, z: -2, art: 'bjork' }], underlag: [{ van: 0, b: 500, h: 400, x: 3, z: 2, mpp: 0.01, vrid: 0, op: 0.5, synlig: true, data: 'data:image/jpeg;base64,' + Buffer.from('500x400 old').toString('base64') }] };
  const ha = homeAssistant(), n = await open(ha.hass); await openFile(n, JSON.stringify(old)); assert.match(n.said.at(-1), /^home\.json has been loaded\. Walls: 4, rooms: 1, doors and windows: 1, underlays: 1\./); const p = await press(n);
  assert.deepEqual([p.nameLabel, p.north, p.roof, p.roofPitch, p.ridge, p.ceilHeight, p.wallList.length, p.wallList[0].t, p.room[0].nameLabel, p.room[0].area_id, p.openings[0].type, p.openings[0].pos, p.openings[0].width, p.openings[0].out, p.plot.p.length, p.tree[0].species, p.underlay.length], ['The cabin', 90, 'gableRoof', 30, 'x', 2.6, 4, 0.2, 'Den', 'kitchen', 'door', 2.345, 0.8, -1, 4, 'birch', 1]); assert.equal(ha.media.size, 1); assert.equal(p.kept, undefined);
});

test('a file from a newer Windowlit says so before it takes the place of the drawing, and afterwards', async () => {
  const x = { ...JSON.parse(await toFile(await cabin())), version: 2 }, n = await open(homeAssistant().hass); room(n, sq(0, 0, 3, 3), 'Mine'); asked.length = 0; await openFile(n, JSON.stringify(x)); assert.match(asked[0], /from a newer Windowlit/); assert.match(n.said.at(-1), /from a newer Windowlit/); n.undo(); assert.equal(n.plan.room[0].nameLabel, 'Mine');
  const same = await open(homeAssistant().hass); await openFile(same, await toFile(await cabin())); assert.doesNotMatch(same.said.at(-1), /newer/);
});

const SITE = new URL('../../demo-site/site.js', import.meta.url);   // only where the page is: it is not in the public source
test('the button on the page gives the same file as the drawing tool, for every home and with the furniture', { skip: !existsSync(SITE) }, async () => {
  const doc = globalThis.document; delete globalThis.document; let site; try { site = await import(SITE.href); } finally { globalThis.document = doc; } const { packed } = await load('plan-furniture.js');
  const mine = async (m) => { const plan = await m.K.readOut('sg_planritning'), f = site.fileOf(globalThis, { home: 'own', plan }, planForm, packed), theirs = JSON.parse(await toFile(await withThings(m))), own = JSON.parse(f.text); for (const k of Object.keys(theirs)) if (k !== 'created' && !(own[k] === undefined && (theirs[k] === null || theirs[k].length === 0))) assert.deepEqual(own[k], theirs[k], k); return own; };
  const withThings = async (m) => { const t = await open(m.k._hass); t.k._fmStorage = (await t.K.readOut('sg_foremal')) || {}; return t; };
  for (const draw of Object.values(HOMES)) { const m = await web(); await draw(m); await press(m); await mine(m); }
  const { m } = await furnished(), own = await mine(m); assert.deepEqual(Object.keys(own.furniture), ['fm_sofa0001', 'fm_table001']); assert.equal(Object.keys(own.surfaces).length, 1);
});
