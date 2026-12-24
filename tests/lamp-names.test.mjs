/* A lamp, a tree and a plant get the same shape whether their name is Swedish or English, and what somebody has chosen or saved goes before the name. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { THREE, drawn, lampHome } from './lamp-home.mjs';
const W = '../custom_components/windowlit/www/windowlit/';
const { feelAgain } = await import(W + 'fn/lamp-models.js'), { speciesOf } = await import(W + 'fn/tree-shapes.js'), { plantType } = await import(W + 'plant3d.js'), { species } = await import(W + 'fn/plant-shapes.js');
const shape = (name, choice, saved) => feelAgain(null, name, choice, saved).fam;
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
  Skrivbordslampa | tableLamp
  Vägglampa hall | wallLamp
  Taklampan i köket | lightBulb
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

test('a Swedish name: the word the lamp is made of goes before the place it is at, also in the definite form and in an id', () => each(`
  Taklampa över matbordet | lightBulb
  Taklampan över matbordet | lightBulb
  Taklampan vid fönstret | lightBulb
  Taklampan i hörnet | lightBulb
  Taklampa vid väggen | lightBulb
  Taklampa på väggen vid trappan | lightBulb
  Taklampan ovanför köksbänken | lightBulb
  Taklampor över bordet | lightBulb
  Taklamporna över skrivbordet | lightBulb
  Matbord taklampa | lightBulb
  Matbordet - taklampan | lightBulb
  Vid bordet: taklampa | lightBulb
  Tak lampa över bordet | lightBulb
  Taklampa bakom ledlisten | lightBulb
  Taklampa med spotlights | spot
  light.taklampa_over_matbordet | lightBulb
  Takbelysning över köksbordet | lightBulb
  Pendel över matbordet | lightBulb
  Kristallkronan över matbordet | lightBulb
  Taklampa | lightBulb
  Taklampan i köket | lightBulb
  Taklampan gästrum 2 | lightBulb
  Bordslampan vid väggen | tableLamp
  Bordslampa på golvet | tableLamp
  Bordslampan i hörnet | tableLamp
  Bordslampan under taklampan | tableLamp
  Bordslamporna mot väggen | tableLamp
  Bords lampa vid väggen | tableLamp
  light.bordslampan_vid_vaggen | tableLamp
  Skrivbordslampa vid väggen | tableLamp
  Skrivbordslampan i hörnet | tableLamp
  Nattduksbordslampa vid väggen | tableLamp
  Bordslampa | tableLamp
  Bordslampan i fönstret | tableLamp
  Skrivbordslampa | tableLamp
  Golvlampa vid väggen | floorLamp
  Golvlampan i hörnet | floorLamp
  Golvlampan vid bordet | floorLamp
  Golvlampan bakom tv-bänken | floorLamp
  Golvlampan under ljusslingan | floorLamp
  Golvlampan bredvid strålkastaren | floorLamp
  Golvlampa | floorLamp
  Golvlamporna i vardagsrummet | floorLamp
  light.golvlampan_vid_vaggen | floorLamp
  Vägglampa vid sängen | wallLamp
  Vägglampan i hörnet | wallLamp
  Vägglampan över golvet | wallLamp
  Vägglampan ovanför bordet | wallLamp
  Vägglampan vid ledlisten | wallLamp
  Vägglamporna vid golvet | wallLamp
  Hörnet vägglampa | wallLamp
  light.vagglampan_i_hornet | wallLamp
  Vägglampa hall | wallLamp
  Väggbelysning vid hörnet | wallLamp
  Fönsterlampan vid väggen | tableLamp
  Fönsterlampa i hörnet | tableLamp
  Fönsterlampan ovanför golvet | tableLamp
  Fönsterlamporna mot väggen | tableLamp
  light.fonsterlampan_vid_vaggen | tableLamp
  Fönsterlampa | tableLamp
  Fönsterlampan i vardagsrummet | tableLamp
  Hörnlampan på golvet | cornerLamp
  Stavlampan vid golvlisten | cornerLamp
  Hörnlampa | cornerLamp
  Byrålampan vid väggen | tableLamp
  Hyllampan på väggen | tableLamp
  Sänglampa | lightBulb
  Nattduksbordet | tableLamp
  Bokhyllan | tableLamp
  Bänken i garaget | tableLamp
  Lampan vid väggen | wallLamp
  Lampan i taket | lightBulb
  Ledlist bakom bordslampan | list
  LED-list under taklampan | list
  Ljusslinga över bordslampan | lightString
  Marklampor vid väggen | groundLamps
  Spotlights vid trädet | outdoorSpot
  Spotlights över köksbordet | spot
  Lyktan vid grinden | outdoorLamp
  Strålkastare uppfart | outdoorSpot
  Sockelbelysning | list
  Klotet | lightBulb
  Gustavs lampa | cornerLamp`, (n, want) => assert.equal(shape(n), want, n)));

test('a lamp that is saved where the old shape fits, and the new one would hang in the air, keeps the old one', () => {
  for (const [name, was, now, fits] of [['Taklampa över matbordet', 'tableLamp', 'lightBulb', ['roof']], ['Bordslampan vid väggen', 'wallLamp', 'tableLamp', ['auto', 'floor']], ['Vägglampan i hörnet', 'cornerLamp', 'wallLamp', ['wall']], ['Golvlampan under ljusslingan', 'lightString', 'floorLamp', ['auto', 'floor']]])
    for (const saved of ['roof', 'wall', 'own', 'auto', 'floor', 'opening', null]) assert.equal(shape(name, null, saved), !saved || fits.includes(saved) ? now : was, `${name}, saved ${saved}`);
  assert.equal(shape('Taklampa över matbordet', { fam: 'wallLamp' }, 'own'), 'wallLamp', 'what somebody has chosen goes first');
  assert.equal(feelAgain({ model: 'H6020' }, 'Taklampa över matbordet').fam, 'tableLamp', 'and the model');
});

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

test('in the room a Swedish lamp that is saved hangs or stands where it did, and gets its new shape where that fits', async () => {
  const lamp = async (name, p) => { const k = await lampHome(d, { entities: named(name), positions: p ? { [ID]: p } : {} }), L = k._newerL[ID]; return [L.modelRef.fam, middle(k), k]; }, at = (modeKey, h) => [x0 + 1, z0 + 1, { modeKey, h }];
  const [fam, y] = await lamp('Taklampa över matbordet'); assert.equal(fam, 'lightBulb'); assert.ok(y > 2, `${y}`);
  const [kept, low, k] = await lamp('Taklampa över matbordet', at('own', 1.1)); assert.equal(kept, 'tableLamp'); assert.ok(Math.abs(low - 1.1) < 0.01);
  k._lampModBuild(ID, { aimDir: 90 }, false); assert.equal(k._newerL[ID].modelRef.fam, 'tableLamp', 'also after it is turned');
  k._lampModBuild(ID, { fam: 'lightBulb' }, true); assert.equal(k._newerL[ID].modelRef.fam, 'lightBulb', 'but a chosen shape counts'); assert.ok(middle(k) > 2);
  assert.equal((await lamp('Taklampa över matbordet', at('roof', 2.2)))[0], 'lightBulb'); assert.equal((await lamp('Taklampa över matbordet', [x0 + 1, z0 + 1]))[0], 'lightBulb');
  assert.equal((await lamp('Bordslampan vid väggen', at('own', 1.7)))[0], 'wallLamp'); assert.equal((await lamp('Bordslampan vid väggen', at('floor')))[0], 'tableLamp');
  assert.equal((await lamp('Bordslampan vid väggen', { x: x0 + 1, z: z0 + 1, h: 1.7 }))[0], 'wallLamp', 'a height without a mode is a height of its own');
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
  assert.deepEqual([...new Set(PLANTS.map(([, en]) => plantType({ nameLabel: en })))].sort(), ['barrtrad', 'benved', 'bjornbar', 'blabar', 'blabarstry', 'blackEyedSusan', 'chives', 'coneflower', 'daffodil', 'daylily', 'frukttrad', 'funkia', 'gras', 'hallon', 'hortensia', 'humle', 'juniper', 'korsbarsbuske', 'krusbar', 'lavender', 'lov', 'peony', 'prydnadsapel', 'rabarber', 'rose', 'schersmin', 'shrub', 'snoboll', 'spirea', 'syren', 'syrenhortensia', 'thuja', 'tulip', 'tuvror', 'vinbar']);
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
test('a wall lamp outside gives the same light in "all on at max" as when it is lit: down, up and down, and the two at the entrance', async () => {
  const h = structuredClone(d), box = (x, y, z, w, high) => { const g = new THREE.BoxGeometry(w * 200, high * 200, w * 200).translate(x * 100, y * 100, z * 100); return { m: 'black', p: [...g.attributes.position.array], i: [...g.index.array] }; };
  const fixture = (n, x) => h.object.push({ n: n + '_fot', d: [box(x, 1.6, 9, 0.03, 0.04)] }, { n: n + '_kropp', d: [{ ...box(x, 1.6, 9.06, 0.04, 0.1), m: 'grey' }] });
  fixture('armatur_uppner_drive', 9); fixture('forrad_vagglampa', 12); fixture('armatur_uppner_entrance', 16);
  h.outdoorLamps = [{ ent: ['light.drive'], style: 'lykta', p: [[9, 1.6, 9.1]] }, { ent: ['light.shed'], style: 'point', p: [[12, 1.6, 9.1]] }, { ent: ['light.entrance_1', 'light.entrance_2'], style: 'sheen', p: [[16.5, 0.1, 10.3]] }, { ent: ['light.gate'], style: 'lykta', p: [[22, 1.8, 9]] }];
  const k = await lampHome(h), by = (l) => l.map(([ent, type, , stream, p]) => JSON.stringify([ent, type, stream, p])).sort(), now = by(level(k, 'now')), pylons = () => JSON.stringify(k._upDownward.map((U) => U.pylon.map((m) => [m.visible, m.position, m.scale, m.material.color])));
  assert.equal(k._upDownward.length, 3); for (const [ent, type, stream] of [['light.drive', 'upDown', 200], ['light.shed', 'downlight', 300], ['light.entrance_1', 'wallLantern', 400], ['light.entrance_2', 'upDown', 200], ['light.gate', 'wallLantern', 400]]) assert.equal(now.filter((l) => l.startsWith(JSON.stringify([ent, type, stream]).slice(0, -1))).length, 1, `${ent} ${now}`);
  const before = pylons(); assert.deepEqual(by(level(k, 'max')), now);
  for (const s of Object.values(k._hass.states)) s.state = 'off'; assert.deepEqual(by(level(k, 'max')), now, 'also when they are off'); assert.equal(pylons(), before, 'counting draws nothing');
  k._isHidden = (_, e) => e === 'light.shed'; assert.ok(!level(k, 'max').some(([e]) => e === 'light.shed'), 'a hidden lamp is not counted');
});
test('a floodlight counts where its light lands, and a room counts every lamp that is not drawn, also in "all on at max"', async () => {
  const h = structuredClone(d); h.outdoorLamps = [{ ent: ['light.flood'], style: 'cold', p: [[9, 3, 6]] }]; for (const r of h.room.slice(0, 2)) r.light = ['light.one', 'light.two', 'light.three'];
  const on = Object.fromEntries(['light.flood', ...h.room[0].light].map((e) => [e, 'on'])), k = await lampHome(h, { states: on }), now = level(k, 'now'), max = level(k, 'max'), of = (l, type) => l.filter((x) => x[1] === type);
  assert.equal(of(now, 'spotlight').length, 1); assert.deepEqual(of(max, 'spotlight'), of(now, 'spotlight')); assert.notDeepEqual(of(max, 'spotlight')[0][4][0].filter((_, i) => i !== 1), [9, 6], 'not under the lamp itself');
  const lm = (l) => of(l, 'room').map((x) => x[3]); assert.deepEqual(lm(now), [2400]); assert.deepEqual(lm(max), [2400]);
});
