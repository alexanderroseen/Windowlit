/* A lamp, a tree and a plant get the same shape whether their name is Swedish or English, and what somebody has chosen or saved goes before the name. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { drawn, lampHome } from './lamp-home.mjs';
const W = '../custom_components/windowlit/www/windowlit/';
const { feelAgain } = await import(W + 'fn/lamp-models.js'), { speciesOf } = await import(W + 'fn/tree-shapes.js'), { plantType } = await import(W + 'plant3d.js'), { species } = await import(W + 'fn/plant-shapes.js');
const shape = (name, choice, hung) => feelAgain(null, name, choice, hung).fam;
const each = (text, f) => { for (const row of text.trim().split('\n')) { const [name, want] = row.split('|').map((s) => s.trim()); f(name, want); } };

test('an English name gives the shape it tells of', () => each(`
  Living room floor lamp | floorLamp
  Table lamp | tableLamp
  Desk lamp | tableLamp
  Bedside lamp | tableLamp
  Window lamp | tableLamp
  Shelf light | tableLamp
  Wall lamp hall | wallLamp
  Ceiling lamp | lightBulb
  Kitchen pendant | lightBulb
  Corner lamp | cornerLamp
  LED strip | list
  String lights | lightString
  Porch lantern | outdoorLamp
  Path lights | groundLamps
  Kitchen spots | spot
  Garden floodlight | outdoorSpot
  Tree spotlights | outdoorSpot
  light.living_room_floor_lamp | floorLamp`, (n, want) => assert.equal(shape(n), want, n)));

test('the word that belongs to the lamp goes before the place it stands in', () => each(`
  Table lamp by the wall | tableLamp
  Wall lamp by the table | wallLamp
  Wall by the table lamp | tableLamp
  Lamp on the wall above the table | wallLamp
  Ceiling light over the table | lightBulb
  Corner floor lamp | floorLamp
  Floor lamp in the corner | floorLamp
  Wall string lights | lightString
  Wall light strip | list
  Table lamp Thornton | tableLamp
  Border wall light | wallLamp`, (n, want) => assert.equal(shape(n), want, n)));

test('only whole words count, and the floor of a house is no floor lamp', () => {
  for (const n of ['Walls', 'Stable', 'Tablet', 'Flooring', 'Downstairs', 'Wallpaper', 'Windowless', 'Ground floor hall', 'First floor', 'Floor 2', 'Lamp 1']) assert.equal(shape(n), 'lightBulb', n);
  assert.equal(shape('Stairs table'), 'tableLamp'); assert.equal(shape('Floor 2 wall lamp'), 'wallLamp'); assert.equal(shape('Upstairs floor lamp'), 'floorLamp');
});

test('a Swedish name gives the shape it always gave', () => each(`
  Golvlampan i hörnet | floorLamp
  Bordslampa | tableLamp
  Bordslampan vid väggen | wallLamp
  Skrivbordslampa | tableLamp
  Vägglampa hall | wallLamp
  Taklampan i köket | lightBulb
  Taklampa över matbordet | tableLamp
  Fönsterlampa | tableLamp
  Bokhyllan | tableLamp
  Byrån i sovrummet | tableLamp
  Hörnlampa | cornerLamp
  Ledlist soffan | list
  Sockelbelysning | list
  Ljusslinga altan | lightString
  Lyktan vid grinden | outdoorLamp
  Marklampor | groundLamps
  Strålkastare uppfart | outdoorSpot
  Spotlights vid trädet | outdoorSpot
  Spotlights trädgården | spot
  Sänglampa | lightBulb
  Klotet | lightBulb`, (n, want) => assert.equal(shape(n), want, n)));

test('what somebody has chosen goes before the name, and so does the model', () => {
  assert.equal(shape('Living room floor lamp', { fam: 'wallLamp' }), 'wallLamp'); assert.equal(shape('Wall lamp', { nr: 'H6020' }), 'tableLamp');
  assert.equal(feelAgain({ model: 'LWA001' }, 'Table lamp').fam, 'lightBulb');
});

const wall = (id, a, b) => ({ id, a, b, t: 0.2, storey: 0 }), P = [[0, 0], [6, 0], [6, 5], [0, 5]];
const d = await drawn({ v: 1, use: true, ceilHeight: 2.4, building: { type: 'villa' }, openings: [], roof: 'flat', bodyList: [{ id: 'k1', storeys: 1, ceilHeight: 2.4, roof: { form: 'flat' } }], wallList: P.map((a, i) => wall('v' + i, a, P[(i + 1) % 4])), room: [{ id: 'hall', area_id: 'hall', nameLabel: 'Hall', p: P, storey: 0 }] });
const [x0, z0, x1] = d.room[0].box, ID = 'light.hall_one', named = (name) => ({ [ID]: { entity_id: ID, area_id: 'hall', name } });
const middle = (k) => { const L = k._newerL[ID]; return L.c0.y + L.meshes[0].position.y; };

test('in the room a floor lamp stands on the floor, and one that is saved as hanging stays where it hangs', async () => {
  const k = await lampHome(d, { entities: named('Hall floor lamp') }), L = k._newerL[ID]; assert.equal(L.modelRef.fam, 'floorLamp'); assert.ok(middle(k) < 1.2, `${middle(k)}`);
  const saved = { [ID]: { x: x0 + 1, z: z0 + 1, modeKey: 'roof', h: 2.2 } }, before = JSON.stringify(saved), hung = await lampHome(d, { entities: named('Hall floor lamp'), positions: saved });
  assert.equal(hung._newerL[ID].modelRef.fam, 'lightBulb'); assert.ok(Math.abs(middle(hung) - 2.2) < 0.01); assert.equal(JSON.stringify(saved), before);
  hung._lampModBuild(ID, { aimDir: 90 }, false); assert.equal(hung._newerL[ID].modelRef.fam, 'lightBulb', 'also after it is turned');
  hung._lampModBuild(ID, { fam: 'floorLamp' }, true); assert.equal(hung._newerL[ID].modelRef.fam, 'floorLamp', 'but a chosen shape counts');
  for (const p of [{ x: x0 + 1, z: z0 + 1, modeKey: 'floor' }, [x0 + 1, z0 + 1]]) assert.equal((await lampHome(d, { entities: named('Hall floor lamp'), positions: { [ID]: p } }))._newerL[ID].modelRef.fam, 'floorLamp');
  assert.equal((await lampHome(d, { entities: named('Golvlampa'), positions: saved }))._newerL[ID].modelRef.fam, 'floorLamp', 'a Swedish name is as before');
});

test('a floor lamp without a saved place stands in its own room, where a ceiling lamp would have hung, and not in the middle of the house', async () => {
  const h = await drawn({   // so wide that the point 0, 0 is in the big room
    v: 1, use: true, ceilHeight: 2.4, building: { type: 'villa' }, openings: [], roof: 'flat', bodyList: [{ id: 'k1', storeys: 1, ceilHeight: 2.4, roof: { form: 'flat' } }], wallList: [[0, 0], [26, 0], [26, 5], [0, 5]].map((a, i, P) => wall('v' + i, a, P[(i + 1) % 4])).concat(wall('m', [20, 0], [20, 5])), room: [{ id: 'big', area_id: 'big', nameLabel: 'Big', p: [[0, 0], [20, 0], [20, 5], [0, 5]], storey: 0 }, { id: 'hall', area_id: 'hall', nameLabel: 'Hall', p: [[20, 0], [26, 0], [26, 5], [20, 5]], storey: 0 }] });
  const at = async (name) => { const L = (await lampHome(h, { entities: named(name) }))._newerL[ID], p = L.meshes[0].position; return [L.c0.x + p.x, L.c0.z + p.z]; }, want = await at('Taklampa'), box = h.room.find((r) => r.id === 'hall').box;
  assert.ok(want[0] > box[0] && want[0] < box[2] && want[1] > box[1] && want[1] < box[3]);
  for (const name of ['Golvlampa', 'Floor lamp']) assert.deepEqual(await at(name), want, name);
});

test('a string of lights drawn outside has its cord and its bulbs whatever it is called, and a strip has not', async () => {
  const p = Array.from({ length: 8 }, (_, i) => [8 + i * 0.3, 2.2, 1]), body = async (ent, choice) => { const h = structuredClone(d); h.outdoorLamps = [{ ent: [ent], style: 'lightString', p }]; const k = await lampHome(h); if (choice) { k._lampModChoice = { [ent]: choice }; k._outdoorAway(k._outdoor[0]); k._outdoorBuild({ ent: [ent], style: 'lightString', p }); } return k._outdoor[0].body?.group?.name; };
  for (const e of ['light.ljusslinga', 'light.patio_lights', 'light.porch_string_lights']) assert.equal(await body(e), 'slingkropp', e);
  assert.equal(await body('light.patio_led_strip'), 'utekropp_list'); assert.equal(await body('light.patio_lights', { fam: 'list' }), 'utekropp_list', 'a chosen shape goes first');
});

test('the mark round a chosen string or strip follows its line, whatever it is called', async () => {
  const { lampStretches } = await import(W + 'fn/lamp-mark.js'), p = Array.from({ length: 8 }, (_, i) => [i * 0.3, 2.2, 1]);
  for (const [style, ent] of [['altanslinga', 'light.a'], ['lightString', 'light.patio'], ['point', 'light.deck_strip']]) assert.equal(lampStretches(p, style, ent).lines.length, 1, `${style} ${ent}`);
  assert.equal(lampStretches(p, 'point', 'light.deck_lights').lines.length, 0);
});

test('a tree is the same kind in both languages, and a chosen kind goes first', () => {
  for (const [sv, en, want] of [['Björken', 'Birch', 'birch'], ['Rönnen vid studsmattan', 'Rowan', 'rowan'], ['Rönn', 'Mountain ash', 'rowan'], ['Lönnen', 'Red maple', 'maple'], ['Granen', 'Norway spruce', 'spruce'], ['Ädelgran', 'Silver fir', 'spruce'], ['Tallen', 'Scots pine', 'pine'], ['Tuja', 'Thuja', 'thuja'], ['Prydnadsapel', 'Crab apple', 'young'], ['Ungt träd', 'Young tree', 'young']])
    for (const nameLabel of [sv, en]) assert.equal(speciesOf({ nameLabel, type: 'lov', height: 9 }), want, nameLabel);
  assert.equal(speciesOf({ nameLabel: 'Tall birch', height: 9 }), 'birch'); assert.equal(speciesOf({ nameLabel: 'Tall tree', height: 9 }), 'rowan');
  assert.equal(speciesOf({ nameLabel: 'Birch', species: 'maple' }), 'maple'); assert.equal(speciesOf({ nameLabel: 'Birch', type: 'pine' }), 'pine'); assert.equal(speciesOf({ nameLabel: 'Tree', type: 'lov', height: 3 }), 'young');
});

const PLANTS = `Humle|Hops;Björnbär|Blackberry;Hallon|Raspberry;Gula hallon|Yellow raspberry;Höst hallon|Autumn raspberry;Blåbärstry|Honeyberry;Blåbär|Blueberry;Svarta vinbär|Blackcurrant;Vita vinbär|White currant;Röda vinbär|Red currant;Krusbär|Gooseberry;Benved|Spindle tree;Benved|Burning bush;Körsbärsbuske|Bush cherry;Vipphortensia|Panicle hydrangea;Syrenhortensia|Panicle hydrangea;Hortensia|Hydrangea;Tuvrör|Feather reed grass;Funkia|Hosta;Snöbollsbuske|Guelder rose;Snöboll|Snowball bush;Schersmin|Mock orange;Syren|Lilac;Spirea|Bridal wreath;Tuja|Arborvitae;Enbuske|Juniper;Rabarber|Rhubarb;Gräslök|Chives;Prydnadsgräs|Ornamental grass;Prydnadsapel|Crab apple;Gran|Spruce;Silvergran|Colorado fir;Tall|Scots pine;Rönn|Mountain ash;Lönn|Maple;Björk|Birch;Ek|Oak;Ask|Ash;Alm|Elm;Lind|Lime tree;Hägg|Bird cherry;Äpple|Apple tree;Päron|Pear;Plommon|Plum;Körsbär|Cherry;Buske|Shrub;Träd|Tree;Pion|Peony;Lavendel|Lavender;Tulpan|Tulip;Ros|Rose;Daglilja|Daylily;Solhatt|Coneflower;Rudbeckia|Black-eyed Susan;Påsklilja|Daffodil`.split(';').map((p) => p.split('|'));
test('a plant is drawn the same in both languages, and every kind in the list is found', async () => {
  const look = (nameLabel) => { const type = plantType({ nameLabel }); return [type, species(type, { nameLabel })]; };
  for (const [sv, en] of PLANTS) assert.deepEqual(look(en), look(sv), `${sv} and ${en}`);
  assert.deepEqual([...new Set(PLANTS.map(([, en]) => plantType({ nameLabel: en })))].sort(), ['barrtrad', 'benved', 'bjornbar', 'blabar', 'blabarstry', 'frukttrad', 'funkia', 'gras', 'hallon', 'hortensia', 'humle', 'korsbarsbuske', 'krusbar', 'lov', 'perenn', 'prydnadsapel', 'rabarber', 'schersmin', 'shrub', 'snoboll', 'spirea', 'syren', 'syrenhortensia', 'thuja', 'tuvror', 'vinbar']);
  for (const n of ['Tall phlox', 'Tall ornamental verbena']) assert.equal(plantType({ nameLabel: n }), 'perenn', n);
  assert.equal(plantType({ category: 'Prydnadsträd', type: 'Tall', nameLabel: 'Tallen' }), 'barrtrad');
});

// How much light the lamps give in the light level map: as they are now with everything lit, and with "all on at max".
const { LightLevel } = await import(W + 'fn/light-level.js');
const level = (k, modeKey) => LightLevel.prototype._light.call({ k: Object.assign(k, { _lightKnown: k.sources, _lightSt: k._hass.states }), modeKey }).map((l) => [l.ent, l.type, l.outdoor, Math.round(l.stream), l.p]);
const line = (points, cc) => ({ [ID]: [x0 + 3, z0 + 1, { form: { d: [points], cc, s: 0, f: 'own' } }] });
const corners = [[x0 + 0.1, 2.2, z0 + 0.1], [x1 - 0.1, 2.2, z0 + 0.1], [x1 - 0.1, 2.2, z0 + 3]], short = [[x0 + 1, 2.2, z0 + 1], [x0 + 3, 2.2, z0 + 1]];
test('a strip counts once in "all on at max", with the light it gives when it is lit: straight, with corners and with only two points', async () => {
  for (const [why, outdoor, points] of [['straight', {}, 1], ['corners', line(corners, 0.2), 20], ['two points', line(short, 2), 2]]) {
    const k = await lampHome(d, { entities: named('Hall LED strip'), outdoor }), now = level(k, 'now'), max = level(k, 'max');
    assert.equal(now.length, 1, `${why}: lit`); assert.deepEqual(max, now, why); assert.ok(max[0][4].length >= points, why); assert.equal(max[0][2], false, `${why}: it lights the room`);
  }
});
test('the same for strings outside, and for one that the list of a room also has', async () => {
  const h = structuredClone(d); h.outdoorLamps = [{ ent: ['light.porch'], style: 'lightString', p: [[8, 2, 1], [9.5, 2, 1]] }, { ent: ['light.deck'], style: 'list', p: Array.from({ length: 30 }, (_, i) => [8 + (i < 15 ? i * 0.2 : 3), 2, i < 15 ? 3 : i * 0.2]) }]; h.room[0].light = ['light.deck'];
  const k = await lampHome(h), now = level(k, 'now'), max = level(k, 'max'); assert.deepEqual(now.map(([e]) => e).sort(), ['light.deck', 'light.porch']); assert.deepEqual(max, now);
});
