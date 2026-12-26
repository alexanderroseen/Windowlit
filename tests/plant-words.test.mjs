/* Trees and plants under their Latin names and in nine languages: the shape in the garden, the shape in the plant list and the care. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const www = new URL('../custom_components/windowlit/www/windowlit/', import.meta.url), json = async (path) => JSON.parse(await readFile(new URL(path, www), 'utf8')), mod = (path) => import(new URL(path, www));
const { fetchPlantWords, homeLanguages, plantWords, setHome } = await mod('fn/name-words.js'), { fetchTreeNames, speciesOf } = await mod('fn/tree-shapes.js'), { fetchTrees, inEnglish, plantType, treeSpecies } = await mod('plant3d.js');
const { species } = await mod('fn/plant-shapes.js'), { plantSize } = await mod('fn/plant-heights.js'), { skotsel } = await mod('plants/plantdata.js'), { _om, ...care } = await json('plants/care.json');
const home = (language, country) => setHome({ config: { language, country }, language }), tree = (nameLabel, more) => speciesOf({ nameLabel, height: 9, type: 'lov', ...more });
const look = (v) => [plantType(v), treeSpecies(v), JSON.stringify({ ...species(plantType(inEnglish(v)), inEnglish(v)) })];

// before the words have come: what a home in Swedish or English sees today, and the plants of the first house
const SWEDISH = `Äpple Päron Plommon Benved Björnbär Blåbär Blåbärstry Funkia Hallon Hortensia Humle Körbärsbuske Krusbär Prydnadsapel Schersmin Syrén Syrénhortensia Tuvrör Vinbär Snöbollsbuske Gran Rönn Tall Lönn Björk Ek Bok Ask Alm Lind Hägg En Al Asp Idegran Tuja Buxbom Krokus Solros Julros Snödroppe Ljung Potatis Gurka Morötter Sallad Lök Vitlök Purjolök Paprika Mandel Lager Lagerhägg Palm Agave Jasmin Cypress Citrus Kamelia Lilja Näva Ormbunke Klocka Dagöga Murgröna Kaprifol Vindruva Magnolia Hassel Fläder Liguster Hagtorn Oxel Avenbok Valnöt Kastanj Rosalind Rosé Montana Bram Omen Omar Mint Oliver Apelsin Pioneer Pearl Tomatillo Humlesuga`.split(' ');
const ENGLISH = `Apple|Pear|Plum|Blueberry|Oak|Beech|Ash|Elm|Linden|Lime tree|Horse chestnut|Willow|Larch|Hazel|Hornbeam|Hornbeam hedge|Yew|Holly|Ivy|Laurel|Bay|Jasmine|Hibiscus|Cypress|Palm|Citrus|Lime|Agave|Eucalyptus|Bottlebrush|Camellia|Olive willow|Lemon balm|Fern|Geranium|Poppy|Primrose|Skylark|Gold|Pink|Garlic|Leek|Sauce|Charm|Den|If|Pin|Pin oak|Tree|Tall tree|Shrub|Hedge|Weeping willow|Queen palm|Creeping thyme|Sweet pea|Lisbon tree|Pineapple plant`.split('|');
const MINE = [['Fruktträd', 'Äpple', 'Norland'], ['Prydnadsbuskar', 'Benved', 'Körbärsbenved'], ['Bärbuskar', 'Blåbär', 'Goldtraube 71'], ['Bärbuskar', 'Blåbär', 'Spartan'], ['Bärbuskar', 'Blåbärstry', 'Aurora'], ['Övriga växter', 'Funkia', 'Vitbrokig Funkia'], ['Bärbuskar', 'Hallon', 'Twotimer Sugana Yellow'], ['Blommor', 'Hortensia', 'Incrediball/Strong Anabelle'], ['Prydnadsbuskar', 'Hortensia', 'Living Colourful Cocktai'], ['Övriga växter', 'Humle', 'Okänd'], ['Bärbuskar', 'Körbärsbuske', 'Chokladkörsbär'], ['Bärbuskar', 'Krusbär', 'Letsi Röd'], ['Fruktträd', 'Päron', 'Moskovskaja'], ['Fruktträd', 'Plommon', 'Czar'], ['Prydnadsträd', 'Prydnadsapel', 'Rudolph'], ['Prydnadsbuskar', 'Schersmin', 'Smultronschersmin'], ['Prydnadsbuskar', 'Syrén', 'Syrén'], ['Blommor', 'Syrénhortensia', 'Grandiflora'], ['Övriga växter', 'Tuvrör', 'Karl Foerster'], ['Bärbuskar', 'Vinbär', 'Svarta vinbär'], ['Bärbuskar', 'Vinbär', 'Jonkheer van Tets - Röda'], ['Prydnadsbuskar', 'Snöbollsbuske', 'Viburnum opulus Roseum'], ['Prydnadsträd', 'Gran', 'vid uppfarten'], ['Prydnadsträd', 'Rönn', 'vid studsmattan'], ['Prydnadsträd', 'Tall', 'vid studsmattan'], ['Prydnadsträd', 'Träd (okänd art)', 'framför sovrumsgaveln']].map(([category, type, nameLabel]) => ({ category, type, nameLabel }));
const TREES = [['Granen', 'spruce', 9], ['Rönnen vid studsmattan', 'lov', 7], ['Tallen', 'pine', 16], ['Lönnen', 'lov', 8], ['Ungt träd framför sovrumsgaveln', 'lov', 3], ['Rönnen vid spaljén', 'lov', 6]].map(([nameLabel, type, height]) => ({ nameLabel, type, height }));
const SAME = [...SWEDISH, ...ENGLISH].flatMap((n) => [{ type: n }, { nameLabel: n }]), answers = () => JSON.stringify([...MINE, ...SAME].map((v) => [v, look(v), plantSize(v, 2026), skotsel(care, v)?.latin]).concat([...TREES, ...SAME.filter((v) => v.nameLabel)].map((t) => [t, speciesOf(t)])));
const before = answers();

test('the words are fetched by a home that needs them, and by nobody else', async () => {
  home('sv', 'SE'); await fetchTreeNames([{ nameLabel: 'Rönnen' }, { nameLabel: 'Eiche', species: 'oak' }, {}], null); await fetchTrees([{ type: 'Äpple', nameLabel: 'Norland' }, { type: '', nameLabel: 'Hallon' }]); assert.equal(plantWords(), null);
  await fetchTreeNames([{ nameLabel: 'Eiche' }], { config: { language: 'en', country: 'DE' }, language: 'en' }); assert.ok(plantWords()); assert.deepEqual(homeLanguages(), ['en', 'en', 'de']); assert.equal(await fetchPlantWords(), false, 'once');
});
test('Swedish and English names, and the plants and trees of the first house, give the same answer as before the words came', () => { for (const [l, c] of [['sv', 'SE'], ['en', 'GB'], ['en', 'US']]) { home(l, c); const now = JSON.parse(answers()); JSON.parse(before).forEach((was, i) => assert.deepEqual(now[i], was)); } });

const WANT = { oak: 'Eiche|Eik|Chêne|Quercia|Roble|Dąb|Tammi|Eg', birch: 'Birke|Berk|Bouleau|Betulla|Abedul|Brzoza|Koivu|Bjørk', spruce: 'Fichte|Fijnspar|Épicéa|Abete rosso|Pícea|Świerk|Kuusi|Rødgran', pine: 'Kiefer|Den|Pin sylvestre|Pino|Pino silvestre|Sosna|Mänty|Furu', appleTree: 'Apfelbaum|Appelboom|Pommier|Melo|Manzano|Jabłoń|Omenapuu|Æbletræ', maple: 'Ahorn|Esdoorn|Érable|Acero|Arce|Klon|Vaahtera|Lønn' };
const TONGUES = { oak: 'de nl fr it es pl fi da', birch: 'de nl fr it es pl fi no', spruce: 'de nl fr it es pl fi da', pine: 'de nl fr it es pl fi no', appleTree: 'de nl fr it es pl fi da', maple: 'de nl fr it es pl fi no' };
test('48 trees on eight languages are the right tree', () => { for (const [want, names] of Object.entries(WANT)) names.split('|').forEach((n, i) => { home(TONGUES[want].split(' ')[i]); assert.equal(tree(n), want, n); }); });

const EN = 'Apple|Pear|Cherry|Strawberry|Raspberry|Redcurrant|Rose|Lilac|Lavender|Tulip|Daffodil|Peony|Rhubarb|Tomato|Cucumber plant|Carrots|Lettuce|Onions|Yew|Boxwood|Ivy|Grapevine|Olive tree|Lemon tree|Spruce|Pine|Birch|Maple|Hydrangea|Sunflower'.split('|');
const LISTS = {
  de: 'Apfelbaum|Birnbaum|Kirschbaum|Erdbeere|Himbeere|Johannisbeere|Rosen|Flieder|Lavendel|Tulpen|Narzisse|Pfingstrose|Rhabarber|Tomaten|Gurke|Karotten|Salat|Zwiebeln|Eibe|Buchsbaum|Efeu|Weinrebe|Olivenbaum|Zitronenbaum|Fichte|Kiefer|Birke|Ahorn|Hortensie|Sonnenblume',
  nl: 'Appelboom|Perenboom|Kersenboom|Aardbei|Framboos|Aalbes|Rozen|Sering|Lavendel|Tulpen|Narcis|Pioenroos|Rabarber|Tomaten|Komkommer|Wortelen|Sla|Uien|Taxus|Buxus|Klimop|Druif|Olijfboom|Citroenboom|Fijnspar|Den|Berk|Esdoorn|Hortensia|Zonnebloem',
  da: 'Æbletræ|Pæretræ|Kirsebærtræ|Jordbær|Hindbær|Ribs|Roser|Syren|Lavendel|Tulipaner|Påskelilje|Pæon|Rabarber|Tomat|Agurk|Gulerod|Salat|Løg|Taks|Buksbom|Vedbend|Vindrue|Oliventræ|Citrontræ|Rødgran|Fyr|Birk|Løn|Hortensia|Solsikke',
  no: 'Epletre|Pæretre|Kirsebærtre|Jordbær|Bringebær|Rips|Roser|Syrin|Lavendel|Tulipaner|Påskelilje|Peon|Rabarbra|Tomat|Agurk|Gulrot|Salat|Løk|Barlind|Buksbom|Eføy|Vindrue|Oliventre|Sitrontre|Gran|Furu|Bjørk|Lønn|Hortensia|Solsikke',
  fi: 'Omenapuu|Päärynäpuu|Kirsikkapuu|Mansikka|Vadelma|Viinimarja|Ruusu|Syreeni|Laventeli|Tulppaani|Narsissi|Pioni|Raparperi|Tomaatti|Kurkku|Porkkana|Salaatti|Sipuli|Marjakuusi|Puksipuu|Muratti|Viiniköynnös|Oliivipuu|Sitruunapuu|Kuusi|Mänty|Koivu|Vaahtera|Hortensia|Auringonkukka',
  fr: 'Pommier|Poirier|Cerisier|Fraisier|Framboisier|Groseillier|Rosier|Lilas|Lavande|Tulipes|Narcisse|Pivoine|Rhubarbe|Tomates|Concombre|Carottes|Laitue|Oignons|If|Buis|Lierre|Vigne|Olivier|Citronnier|Épicéa|Pin|Bouleau|Érable|Hortensia|Tournesol',
  es: 'Manzano|Peral|Cerezo|Fresa|Frambuesa|Grosella|Rosal|Lila|Lavanda|Tulipanes|Narciso|Peonía|Ruibarbo|Tomate|Pepino|Zanahorias|Lechuga|Cebollas|Tejo|Boj|Hiedra|Vid|Olivo|Limonero|Pícea|Pino|Abedul|Arce|Hortensia|Girasol',
  it: 'Melo|Pero|Ciliegio|Fragola|Lampone|Ribes|Rosa|Lillà|Lavanda|Tulipani|Narciso|Peonia|Rabarbaro|Pomodoro|Cetriolo|Carote|Lattuga|Cipolle|Tasso|Bosso|Edera|Vite|Olivo|Limone|Peccio|Pino|Betulla|Acero|Ortensia|Girasole',
  pl: 'Jabłoń|Grusza|Wiśnia|Truskawka|Malina|Porzeczka|Róża|Lilak|Lawenda|Tulipan|Narcyz|Piwonia|Rabarbar|Pomidor|Ogórek|Marchew|Sałata|Cebula|Cis|Bukszpan|Bluszcz|Winorośl|Oliwka|Cytryna|Świerk|Sosna|Brzoza|Klon|Hortensja|Słonecznik',
};
test('thirty common names in every language have the shape and the care of the plant', () => {
  const wrong = [];
  for (const [l, names] of Object.entries(LISTS)) { home(l); names.split('|').forEach((n, i) => { const en = { type: EN[i] }; for (const v of [{ type: n }, { nameLabel: n }]) { const a = look(v), b = look(en); if (a.join() !== b.join()) wrong.push(`${l} ${n}: ${a[0]} ${a[1]}, ${b[0]} ${b[1]}`); if (skotsel(care, v) !== skotsel(care, en)) wrong.push(`${l} ${n}: care ${skotsel(care, v)?.latin}`); } }); }
  assert.deepEqual(wrong, []);
});
test('many have Home Assistant in English and a garden in their own language: the country says which', () => {
  home('en', 'FR'); assert.equal(tree('If'), 'yew'); assert.equal(tree('Pin'), 'pine'); home('en', 'BE'); assert.equal(tree('Den'), 'pine'); home('nb'); assert.equal(tree('Rogn'), 'rowan'); home('de-CH'); assert.equal(tree('Eibe'), 'yew');
});

const latinOf = (row) => row.latin.split(/[(/,]/)[0].trim();
test('the Latin name alone gives the care and the shape of all 123 species, as the type, as the name and in its own field, also with a variety after it', () => {
  const rows = Object.entries(care).filter(([name]) => name !== 'Canary palm'); assert.equal(rows.length, 122);   // the palm in a pot has the Latin of the one in the garden
  const wrong = [];
  for (const l of ['sv', 'de', 'fr']) { home(l); for (const [name, row] of rows) { const L = latinOf(row); for (const n of [L, `${L} 'Boskoop'`, `${L} ‘Pink Pearl’`]) for (const v of [{ type: n }, { nameLabel: n }, { latin: n, nameLabel: 'Boskoop' }, { type: '', latin: n, nameLabel: '' }]) {
    if (skotsel(care, v) !== row) wrong.push(`${l} care ${JSON.stringify(v)} ${skotsel(care, v)?.latin}`); if (plantType(v) !== plantType({ type: name })) wrong.push(`${l} shape ${JSON.stringify(v)} ${plantType(v)}, ${name} ${plantType({ type: name })}`); } } }
  assert.deepEqual(wrong.slice(0, 40), []);
});
test('another species of the same genus has its shape at the most, and never its care', () => {
  home('en');
  for (const [n, type] of Object.entries({ 'Quercus ilex': 'lov', 'Malus sylvestris': 'prydnadsapel', 'Rosa canina': 'rose', 'Prunus spinosa': 'shrub', 'Prunus laurocerasus': 'shrub', 'Acer palmatum': 'lov', 'Pinus nigra': 'barrtrad', 'Allium giganteum': 'perenn', 'Solanum melongena': 'perenn', 'Brassica oleracea var. capitata': 'perenn', 'Salix alba': 'lov', 'Abies koreana': 'barrtrad', 'Carpinus betulus': 'lov', 'Hydrangea petiolaris': 'climber' })) for (const v of [{ type: n }, { nameLabel: n }, { latin: n }]) { assert.equal(plantType(v), type, n); assert.equal(skotsel(care, v), null, n); }
  assert.equal(treeSpecies({ type: 'Quercus ilex' }), 'oak'); assert.equal(tree('Quercus robur'), 'oak'); assert.equal(tree("Prunus padus 'Colorata'"), 'birdCherry'); assert.equal(tree('Picea pungens'), 'spruce');
});
test('what somebody has chosen goes before the name', () => {
  home('de');
  assert.equal(tree('Eiche', { species: 'birch' }), 'birch'); assert.equal(tree('Eiche', { type: 'pine' }), 'pine');
  for (const [type, nameLabel, latin, want, row] of [['Apfelbaum', 'Tulpe', '', 'frukttrad', 'Apple'], ['Tulpe', 'Rose', '', 'tulip', 'Tulip'], ['Birke', 'an der Eiche', 'Quercus robur', 'lov', 'Birch'], ['Weide', 'Apfel', '', 'lov', null], ['Baum', 'Birke', '', 'lov', 'Birch'], ['', 'Holly', 'Malus domestica', 'frukttrad', 'Apple'], ['Spruce', 'Eiche', 'Quercus robur', 'barrtrad', 'Spruce']]) { const v = { type, nameLabel, latin }; assert.equal(plantType(v), want, type); assert.equal(skotsel(care, v), row && care[row], `${type} ${nameLabel}`); }
  assert.equal(treeSpecies({ type: 'Birke', nameLabel: 'Eiche' }), 'birch');
});
test('a word counts when it is whole or ends a longer one, and a short one only where it is spoken', () => {
  home('de');
  for (const [n, want] of Object.entries({ Stieleiche: 'oak', 'Hängebirke': 'birch', 'Weißtanne': 'spruce', 'Eiche neben der Garage': 'oak', 'Hainbuche': 'beech', 'Alter Apfelbaum': 'appleTree', Tannenberg: 'rowan', Eichendorff: 'rowan', Birkenhead: 'rowan', Baum: 'rowan' })) assert.equal(tree(n), want, n);
  for (const [n, want] of Object.entries({ Buchenhecke: 'beechHedge', Eibenhecke: 'yew', Hainbuchenhecke: 'shrub', Himbeerstrauch: 'hallon', Zierstrauch: 'shrub', Trompetenbaum: 'lov', Erdbeerbaum: 'lov', Tulpenbaum: 'lov', Apfelminze: 'perenn', Stockrose: 'perenn', Christrose: 'perenn', Seerose: 'perenn', Zitronenmelisse: 'perenn', Rosenkohl: 'perenn' })) assert.equal(plantType({ type: n }), want, n);
  for (const n of ['Stieleiche', 'Eiche neben der Garage', 'Erdbeerbaum', 'Tulpenbaum', 'Apfelminze', 'Zitronenmelisse', 'Hainbuche', 'Baum']) assert.equal(skotsel(care, { type: n }), null, n);
  const SHORT = { nl: ['Den', 'Eik', 'Es', 'Els', 'Sla'], fr: ['If', 'Pin', 'Buis', 'Charme'], da: ['Eg', 'El', 'Bøg', 'Løg'], no: ['Or', 'Løk'], es: ['Vid', 'Tejo', 'Haya', 'Sauce'], it: ['Pero', 'Vite', 'Melo'], pl: ['Cis', 'Buk', 'Dąb'], fi: ['Paju'] };
  for (const [l, names] of Object.entries(SHORT)) for (const n of names) { home(l); const at = look({ nameLabel: n }); for (const other of ['sv', 'en', l === 'de' ? 'fr' : 'de']) { home(other); assert.equal(tree(n), 'rowan', `${n} in ${other}`); assert.equal(plantType({ nameLabel: n }), 'perenn', `${n} in ${other}`); } home(l); assert.deepEqual(look({ nameLabel: n }), at); if (!['Sla', 'Løg', 'Løk'].includes(n)) assert.notEqual(at[0], 'perenn', `${n} in ${l}`); }
});
test('words of the garden that are no plant stay what they were, in every language', () => {
  const NOT = { de: 'Terrasse|Rasen|Gartenhaus|Beet am Zaun|Kräuter|Farn', nl: 'Terras|Gazon|Tuinhuis|Kruiden|Varen', da: 'Terrasse|Græsplæne|Skur|Krydderurter|Bregne', no: 'Terrasse|Plen|Bod|Urter|Bregne', fi: 'Terassi|Nurmikko|Vaja|Yrtit|Saniainen', fr: 'Terrasse|Pelouse|Abri|Fougère|Potager', es: 'Terraza|Césped|Cobertizo|Helecho|Huerto', it: 'Terrazza|Prato|Capanno|Felce|Orto', pl: 'Taras|Trawnik|Szopa|Paproć|Zioła' };
  for (const [l, names] of Object.entries(NOT)) { home(l); for (const n of names.split('|')) { assert.equal(tree(n), 'rowan', `${l} ${n}`); assert.equal(plantType({ nameLabel: n }), 'perenn', `${l} ${n}`); assert.equal(skotsel(care, { nameLabel: n }), null, `${l} ${n}`); } }
});
