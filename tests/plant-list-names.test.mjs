import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../custom_components/windowlit/www/windowlit/three.module.min.js';
import { fetchTrees, plantModelRef, plantType, treeSpecies } from '../custom_components/windowlit/www/windowlit/plant3d.js';
import { plantSize } from '../custom_components/windowlit/www/windowlit/fn/plant-heights.js';

/* What people call their plants. The right answer is the species where Windowlit has a drawing of it, otherwise a plain form: lov (tree), barrtrad (conifer),
 * shrub, climber, perenn (perennial), gras. A plant must never be drawn as another species. Swedish names | English names | answer. */
const NAMES = `Björk, Vårtbjörk, Hängbjörk|Birch, Silver birch|birch
Lönn, Skogslönn|Maple, Norway maple|maple
Japansk lönn|Japanese maple|lov
Rönn|Rowan, Mountain ash|rowan
Oxel|Swedish whitebeam|lov
Ek, Skogsek|Oak, English oak|oak
Lind, Skogslind|Linden, Lime tree, Small-leaved lime|linden
Ask|Ash, Ash tree|ash
Alm|Elm, Wych elm|elm
Bok, Blodbok|Beech, Copper beech|beech
Avenbok|Hornbeam|lov
Avenbokshäck|Hornbeam hedge|shrub
Bokhäck|Beech hedge|beechHedge
Hägg, Blodhägg|Bird cherry|birdCherry
Häggmispel|Serviceberry, Juneberry|shrub
Lagerhägg|Cherry laurel|shrub
Körsbär, Körsbärsträd, Fågelbär|Cherry, Sweet cherry|cherryTree
Japanskt körsbär, Prydnadskörsbär|Flowering cherry, Japanese cherry|lov
Kastanj, Hästkastanj|Horse chestnut|lov
Asp|Aspen|lov
Sälg, Tårpil|Willow, Weeping willow|lov
Al, Klibbal|Alder|lov
Magnolia, Tulpanträd|Magnolia, Tulip tree|lov
Valnöt|Walnut|lov
Lärk|Larch|lov
Hassel, Trollhassel|Hazel, Witch hazel|shrub
Gran, Rödgran, Blågran|Spruce, Norway spruce|spruce
Ädelgran, Kungsgran|Silver fir|barrtrad
Tall|Pine, Scots pine|scotsPine
Bergtall|Mountain pine|barrtrad
En, Enbuske|Juniper|juniper
Krypen|Creeping juniper|barrtrad
Idegran|Yew|yew
Tuja, Ädelcypress|Arborvitae, Lawson cypress|thuja
Buxbom|Boxwood, Box hedge|boxwood
Äpple, Äppelträd|Apple, Apple tree|frukttrad
Päron|Pear|frukttrad
Plommon, Körsbärsplommon|Plum, Cherry plum|frukttrad
Persika, Kvitten|Peach, Quince|frukttrad
Rosenkvitten|Japanese quince|shrub
Prydnadsapel|Crab apple|prydnadsapel
Vindruva, Murgröna, Vildvin|Grapevine, Ivy, Virginia creeper|climber
Kaprifol, Blåregn|Honeysuckle, Wisteria|climber
Klätterhortensia|Climbing hydrangea|climber
Klematis|Clematis|clematis
Humle|Hops|humle
Humleblomster|Geum|perenn
Hortensia|Hydrangea|hortensia
Syren|Lilac|syren
Fjärilsbuske, Buddleja|Butterfly bush, Summer lilac|shrub
Forsythia|Forsythia|shrub
Ros, Klätterros, Vresros|Rose, Climbing rose|rose
Julros, Stockros, Solros|Christmas rose, Hollyhock, Sunflower|perenn
Pion, Luktpion|Peony|peony
Trädpion|Tree peony|shrub
Lavendel|Lavender|lavender
Rododendron|Rhododendron|rhododendron
Azalea|Azalea|shrub
Hallon|Raspberry|hallon
Björnbär|Blackberry|bjornbar
Jordgubbar, Smultron|Strawberries, Wild strawberry|strawberry
Svarta vinbär|Blackcurrant|vinbar
Måbär, Rosenrips|Alpine currant, Flowering currant|shrub
Krusbär|Gooseberry|krusbar
Blåbär|Blueberry|blabar
Havtorn, Slån, Hagtorn|Sea buckthorn, Blackthorn, Hawthorn|shrub
Fläder, Aronia, Liguster|Elder, Chokeberry, Privet|shrub
Berberis, Ölandstok, Oxbär|Barberry, Cinquefoil, Cotoneaster|shrub
Olvon|Guelder rose|snoboll
Perukbuske, Kornell|Smoke tree, Dogwood|shrub
Rabarber|Rhubarb|rabarber
Tulpan|Tulip|tulip
Påsklilja, Pingstlilja|Daffodil, Narcissus|daffodil
Krokus, Snödroppe, Pärlhyacint|Crocus, Snowdrop, Grape hyacinth|perenn
Lilja, Liljekonvalj|Lily, Lily of the valley|perenn
Daglilja|Daylily|daylily
Solhatt|Coneflower|coneflower
Rudbeckia, Gul solhatt|Black-eyed Susan|blackEyedSusan
Funkia|Hosta|funkia
Astilbe, Höstflox, Kärleksört|Astilbe, Tall phlox, Stonecrop|perenn
Ormbunke, Riddarsporre, Näva|Fern, Delphinium, Cranesbill|perenn
Gräslök|Chives|chives
Prydnadsgräs, Miscanthus|Ornamental grass, Miscanthus|gras
Tuvrör|Feather reed grass|tuvror
Tomat|Tomato|tomato
Squash|Courgette|squash
Potatis, Purjolök, Gurka|Potato, Leek, Cucumber|perenn
Spirea|Bridal wreath|spirea
Schersmin|Mock orange|schersmin
Benved|Spindle|benved`.split('\n').map((l) => l.split('|')).map(([sv, en, want]) => ({ names: [...sv.split(', '), ...en.split(', ')], want }));
const got = (v) => treeSpecies(v) || plantType(v);

test('the names people use give the right species, or a plain form, in Swedish and English', () => {
  assert.ok(NAMES.length >= 60);
  const wrong = NAMES.flatMap(({ names, want }) => names.flatMap((n) => [{ type: n }, { nameLabel: n }].map((v) => [n, got(v), want]))).filter(([, have, want]) => have !== want);
  assert.deepEqual(wrong, []);
});

test('the category of the plant list does not make a tree without a drawing a fruit tree', () => {
  for (const category of ['Prydnadsträd', 'Ornamental trees']) for (const type of ['Kastanj', 'Magnolia', 'Träd (okänd art)', 'Paulownia', '']) assert.equal(got({ category, type }), 'lov', `${category} ${type}`);
  for (const category of ['Fruktträd', 'Fruit trees']) for (const type of ['Persika', 'Mirabell']) assert.equal(got({ category, type }), 'frukttrad', type);
  assert.equal(got({ category: 'Prydnadsbuskar', type: 'Kolkwitzia' }), 'shrub'); assert.equal(got({ category: 'Trädgårdsväxter', type: 'Näva' }), 'perenn');
  const colours = (v, month) => { const all = new Set(); plantModelRef(THREE, { id: 'a', nameLabel: '', planted: '2010', ...v }, { isIt: 2026, month }).traverse((o) => o.isMesh && all.add(o.material.color.getHexString())); return all; };
  assert.ok(!colours({ category: 'Prydnadsträd', type: 'Kastanj' }, 9).has('c0392b'), 'no red fruit in a chestnut'); assert.ok(colours({ category: 'Fruktträd', type: 'Äpple' }, 9).has('c0392b'));
});

test('the name of a variety does not change the species', () => {
  for (const [type, nameLabel, want] of [['Äpple', 'Holly', 'frukttrad'], ['Astilbe', 'Rose', 'perenn'], ['Phlox', 'Lavender Cloud', 'perenn'], ['Kastanj', 'vid björken', 'lov'], ['Magnolia', 'Tulip', 'lov'], ['Björk', 'vid häcken av liguster', 'birch'], ['Ros', 'Pearl', 'rose'], ['Tulpan', 'Apple Blossom', 'tulip'], ['Syren', 'Aspen', 'syren']]) assert.equal(got({ type, nameLabel }), want, `${type} ${nameLabel}`);
  for (const [type, nameLabel, want] of [['Buske', 'Häggmispel', 'shrub'], ['Träd', 'Björk', 'birch'], ['Hortensia', 'Vipphortensia', 'syrenhortensia'], ['', 'Pearl', 'perenn'], ['', 'Pioneer', 'perenn'], ['', 'Apelsin', 'perenn'], ['', 'Rosé', 'perenn'], ['', 'Humlesuga', 'perenn'], ['', 'Tomatillo', 'perenn']]) assert.equal(got({ type, nameLabel }), want, `${type} ${nameLabel}`);
});

test('a plain climber and a plain grass are drawn in every season, and are bare or dry in winter unless they are evergreen', async () => {
  await fetchTrees([{ type: 'Ek' }]);
  const draw = (type, month, snow = false) => { const g = plantModelRef(THREE, { id: 'k', type, nameLabel: '', planted: '2020' }, { isIt: 2026, month, snow }), box = new THREE.Box3(), colours = new Set(); g.updateMatrixWorld(true); for (const o of g.children) if (o.material.opacity) { box.expandByObject(o); colours.add(o.material.color.getHexString()); } return { h: box.max.y, low: box.min.y, colours }; };
  const size = plantSize({ type: 'Murgröna', planted: '2020' }, 2026), summer = draw('Murgröna', 7), winter = draw('Kaprifol', 1);
  assert.ok(Math.abs(summer.h - size.h) < 0.35 && Math.abs(summer.low) < 0.1, `${summer.h} ${size.h}`); assert.ok(summer.colours.has('4e7d3a') && !winter.colours.has('4e7d3a')); assert.ok(winter.h > 1); for (const type of ['Murgröna', 'Kaprifol']) assert.ok(draw(type, 1, true).colours.has('eef3fb'), type);
  assert.ok(!draw('Miscanthus', 6).colours.has('9a6fb8'), 'no chive flowers in a grass');
});
