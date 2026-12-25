/* The common plants under their Swedish and English names in the plant list: the care, the shape on the map, and what is left of them in winter. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

globalThis.self ??= globalThis;
const www = new URL('../custom_components/windowlit/www/windowlit/', import.meta.url), json = async (path) => JSON.parse(await readFile(new URL(path, www), 'utf8'));
const { _om, ...care } = await json('plants/care.json'), { types } = await json('fn/catalog.json');
const { skotsel } = await import(new URL('plants/plantdata.js', www)), { species, plantShape, shades } = await import(new URL('fn/plant-shapes.js', www)), { plantType, diesDown } = await import(new URL('plant3d.js', www));
const { placedKind } = await import(new URL('fn/plant-heights.js', www)), { PARTS, loadPart } = await import(new URL('fn/home-templates-parts.js', www));
const LATIN = { 'Solros': 'Helianthus annuus', Krokus: 'Crocus', 'Snödroppe': 'Galanthus nivalis', Julros: 'Helleborus niger', Ringblomma: 'Calendula officinalis', Ljung: 'Calluna vulgaris', Vinranka: 'Vitis vinifera', Kaprifol: 'Lonicera periclymenum', 'Murgröna': 'Hedera helix', Potatis: 'Solanum tuberosum', Gurka: 'Cucumis sativus', 'Morötter': 'Daucus carota subsp. sativus', Sallad: 'Lactuca sativa', Paprika: 'Capsicum annuum', 'Ärtor': 'Pisum sativum', 'Gul lök': 'Allium cepa', 'Grönkål': 'Brassica oleracea (Acephala Group)', Basilika: 'Ocimum basilicum', Persilja: 'Petroselinum crispum', Rosmarin: 'Salvia rosmarinus', Timjan: 'Thymus vulgaris', Mynta: 'Mentha spicata', dill: 'Anethum graveolens', 'Drakträd': 'Dracaena marginata', Gummifikus: 'Ficus elastica', magnolia: 'Magnolia × soulangeana', Crocus: 'Crocus', Grape: 'Vitis vinifera', Potato: 'Solanum tuberosum' };
test('the name in the plant list finds the care of that species', () => { for (const [name, latin] of Object.entries(LATIN)) assert.equal(skotsel(care, { type: name })?.latin, latin, name); });
test('a name that is close to one of them finds no care', () => { for (const name of ['Vitlök', 'Purjolök', 'Lök', 'Salvia', 'Pepparmynta', 'Chili', 'Tagetes', 'Bönor', 'Majs', 'Sötpotatis', 'Palettblad', 'Luktärt', 'Benjaminfikus', 'Vildvin', 'Krysantemum', 'Oregano', 'Koriander', 'Höstkrokus']) assert.equal(skotsel(care, { type: name }), null, name); });
test('the shape has the size and the flowers of the species', async () => {
  const THREE = await import(new URL('three.module.min.js', www));
  for (const [name, high, months] of [['Magnolia', 5, [5]], ['Lupin', 1.1, [6, 7]], ['Solros', 2, [8, 9]], ['Krokus', 0.12, [4]], ['Snödroppe', 0.16, [3, 4]], ['Dahlia', 1, [7, 8, 9]], ['Kaprifol', 3, [6, 7, 8]], ['Potatis', 0.55, [7]]]) {
    const v = { type: name }, s = species(plantType(v), v); assert.equal(s.h[2], high, name); for (const month of [1, 4, 7, 10]) assert.ok(shades(s, month, false).leaf && plantShape(THREE, { rnd: () => 0.5, s, h: high, w: high * s.wide, month }), name);
    for (let month = 1; month <= 12; month++) assert.equal(month >= s.bloom[0] && month <= s.bloom[1], months.includes(month), `${name} ${month}`);
  }
  assert.equal(species(plantType({ type: 'Vinranka' }), { type: 'Vinranka' }).fruit[2], 'berry_plum'); assert.ok(species('climber', { type: 'Murgröna', nameLabel: 'Murgröna vid kaprifolen' }).evergreen); assert.equal(diesDown({ type: 'Potatis' }), true);
});
test('the wind and the winter know every new species', async () => {
  for (const part of ['flowers', 'climbers', 'vegetables']) { const draw = (await loadPart(part)).drawings(); for (const type of PARTS[part].split(' ')) {
    const kind = placedKind(type), m = types[type].m, top = Math.max(...draw[type](...m.map((v) => v / 100), null, 0, false, { month: 1 }).flatMap((q) => q.p.filter((_, k) => k % 3 === 1))) * 100;
    assert.ok(kind, type); assert.ok(kind === 'low' ? top < 40 : top > m[2] * 0.45, `${type} is ${Math.round(top)} of ${m[2]} cm in winter`);
  } }
});
