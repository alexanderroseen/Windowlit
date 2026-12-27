import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
/* The catalogue searched in ten languages that it has no words for itself: a file of words for each, fetched when the catalogue is opened, and never in a Swedish or an English home. */
globalThis.self ??= globalThis; globalThis.location ??= { search: '', hash: '', pathname: '/' }; globalThis.localStorage ??= { getItem: () => null, setItem() {} }; globalThis.document ??= { createElement: () => ({ getContext: () => null }) };
const base = new URL('../custom_components/windowlit/www/windowlit/fn/', import.meta.url), load = (n) => import(new URL(n, base)), json = async (n) => JSON.parse(await readFile(new URL(n, base), 'utf8'));
const kit = await load('kit.js'), types = await kit.types(json), shelves = kit.SHELVES, { makeFinder } = await load('catalogue-search.js'), { WORD_FILES, loadWords, withWords, wordCodes, wordsNow } = await load('catalogue-words.js');
const find = makeFinder(types, shelves), once = new Map(), rank = find.rank; find.rank = (s) => { let r = once.get(s); if (!r) once.set(s, r = rank(s)); return r; };
const files = Object.fromEntries(await Promise.all(WORD_FILES.map(async (c) => [c, await json(`words/${c}.json`)]))), home = (c) => ({ language: c, locale: { language: c } });
const THIRTY = {
  en: "sofa|armchair|bed|table|chair|wardrobe|bookshelf|desk|mirror|rug|curtain|washing machine|dishwasher|fridge|oven|toilet|shower|bathtub|television|ceiling lamp|floor lamp|radiator|heat pump|smoke detector|bicycle|car|grill|greenhouse|trampoline|mailbox",
  nl: "bank|fauteuil|bed|tafel|stoel|kledingkast|boekenkast|bureau|spiegel|vloerkleed|gordijn|wasmachine|vaatwasser|koelkast|oven|toilet|douche|badkuip|televisie|plafondlamp|vloerlamp|radiator|warmtepomp|rookmelder|fiets|auto|barbecue|kas|trampoline|brievenbus",
  fr: "canapé|fauteuil|lit|table|chaise|armoire|bibliothèque|bureau|miroir|tapis|rideau|lave-linge|lave-vaisselle|réfrigérateur|four|toilettes|douche|baignoire|télévision|plafonnier|lampadaire|radiateur|pompe à chaleur|détecteur de fumée|vélo|voiture|barbecue|serre|trampoline|boîte aux lettres",
  es: "sofá|sillón|cama|mesa|silla|armario|estantería|escritorio|espejo|alfombra|cortina|lavadora|lavavajillas|nevera|horno|inodoro|ducha|bañera|televisor|lámpara de techo|lámpara de pie|radiador|bomba de calor|detector de humo|bicicleta|coche|barbacoa|invernadero|cama elástica|buzón",
  it: "divano|poltrona|letto|tavolo|sedia|armadio|libreria|scrivania|specchio|tappeto|tenda|lavatrice|lavastoviglie|frigorifero|forno|water|doccia|vasca da bagno|televisore|plafoniera|lampada da terra|termosifone|pompa di calore|rilevatore di fumo|bicicletta|auto|barbecue|serra|tappeto elastico|cassetta postale",
  pl: "kanapa|fotel|łóżko|stół|krzesło|szafa|regał na książki|biurko|lustro|dywan|zasłona|pralka|zmywarka|lodówka|piekarnik|toaleta|prysznic|wanna|telewizor|lampa sufitowa|lampa podłogowa|grzejnik|pompa ciepła|czujnik dymu|rower|samochód|grill|szklarnia|trampolina|skrzynka na listy",
  da: "sofa|lænestol|seng|bord|stol|klædeskab|bogreol|skrivebord|spejl|gulvtæppe|gardin|vaskemaskine|opvaskemaskine|køleskab|ovn|toilet|bruser|badekar|fjernsyn|loftlampe|gulvlampe|radiator|varmepumpe|røgalarm|cykel|bil|grill|drivhus|trampolin|postkasse",
  nb: "sofa|lenestol|seng|bord|stol|klesskap|bokhylle|skrivebord|speil|teppe|gardin|vaskemaskin|oppvaskmaskin|kjøleskap|stekeovn|toalett|dusj|badekar|tv|taklampe|gulvlampe|radiator|varmepumpe|røykvarsler|sykkel|bil|grill|drivhus|trampoline|postkasse",
  fi: "sohva|nojatuoli|sänky|pöytä|tuoli|vaatekaappi|kirjahylly|työpöytä|peili|matto|verho|pesukone|astianpesukone|jääkaappi|uuni|wc|suihku|kylpyamme|televisio|kattovalaisin|lattiavalaisin|patteri|lämpöpumppu|palovaroitin|polkupyörä|auto|grilli|kasvihuone|trampoliini|postilaatikko",
  de: "Sofa|Sessel|Bett|Tisch|Stuhl|Kleiderschrank|Bücherregal|Schreibtisch|Spiegel|Teppich|Vorhang|Waschmaschine|Geschirrspüler|Kühlschrank|Backofen|Toilette|Dusche|Badewanne|Fernseher|Deckenlampe|Stehlampe|Heizkörper|Wärmepumpe|Rauchmelder|Fahrrad|Auto|Grill|Gewächshaus|Trampolin|Briefkasten",
  pt: "sofá|poltrona|cama|mesa|cadeira|guarda-roupa|estante|escrivaninha|espelho|tapete|cortina|máquina de lavar|lava-louças|geladeira|forno|sanita|chuveiro|banheira|televisão|candeeiro de teto|candeeiro de pé|radiador|bomba de calor|detetor de fumo|bicicleta|carro|churrasqueira|estufa|trampolim|caixa de correio",
}, OTHERS = {
  en: "Coffee table|TV bench|Pouffe|Throw cushion|Bedside table|Chest of drawers|Bunk bed|Alarm clock|Bar stool|Microwave|Kettle|Coffee maker|Toaster|Cooker hood|Towel warmer|Toilet brush|Bathroom scale|Tumble dryer|Ironing board|Shoe rack|Cot|Swing set|Fan|Dehumidifier|Robot vacuum|Speaker|Sun lounger|Parasol|Wheelbarrow|Workbench",
  nl: "salontafel|tv-meubel|poef|sierkussen|nachtkastje|ladekast|stapelbed|wekker|barkruk|magnetron|waterkoker|koffiezetapparaat|broodrooster|afzuigkap|handdoekradiator|toiletborstel|weegschaal|wasdroger|strijkplank|schoenenrek|babybedje|schommel|ventilator|luchtontvochtiger|robotstofzuiger|speaker|ligbed|parasol|kruiwagen|werkbank",
  fr: "table basse|meuble tv|pouf|coussin|table de chevet|commode|lits superposés|réveil|tabouret de bar|micro-ondes|bouilloire|cafetière|grille-pain|hotte|sèche-serviettes|brosse wc|pèse-personne|sèche-linge|table à repasser|meuble à chaussures|lit bébé|balançoire|ventilateur|déshumidificateur|aspirateur robot|enceinte|transat|parasol|brouette|établi",
  es: "mesa de centro|mueble tv|puf|cojines|mesita de noche|cómoda|litera|despertador|taburete|microondas|hervidor de agua|cafetera|tostadora|campana extractora|toallero eléctrico|escobilla de baño|báscula de baño|secadora|tabla de planchar|zapatero|cuna|columpio|ventilador|deshumidificador|robot aspirador|altavoz|tumbona|sombrilla|carretilla|banco de trabajo",
  it: "tavolino da salotto|mobile tv|pouf|cuscini|comodino|cassettiera|letto a castello|sveglia|sgabello|microonde|bollitore|macchina da caffè|tostapane|cappa|scaldasalviette|scopino wc|bilancia pesapersone|asciugatrice|asse da stiro|scarpiera|lettino|altalena|ventilatore|deumidificatore|robot aspirapolvere|casse|sdraio|ombrellone|carriola|banco da lavoro",
  pl: "stolik kawowy|szafka rtv|pufa|poduszka dekoracyjna|szafka nocna|komoda|łóżko piętrowe|budzik|hoker|mikrofalówka|czajnik|ekspres do kawy|toster|okap|grzejnik łazienkowy|szczotka do wc|waga łazienkowa|suszarka bębnowa|deska do prasowania|półka na buty|łóżeczko|huśtawka|wentylator|osuszacz powietrza|robot sprzątający|głośnik|leżak|parasol ogrodowy|taczka|stół warsztatowy",
  da: "sofabord|tv-bord|puf|pyntepude|sengebord|kommode|køjeseng|vækkeur|barstol|mikroovn|elkedel|kaffemaskine|brødrister|emhætte|håndklædetørrer|toiletbørste|badevægt|tørretumbler|strygebræt|skoreol|tremmeseng|gyngestativ|ventilator|affugter|robotstøvsuger|højtaler|solseng|parasol|trillebør|arbejdsbord",
  nb: "salongbord|tv-benk|puff|pyntepute|nattbord|kommode|køyeseng|vekkerklokke|barkrakk|mikrobølgeovn|vannkoker|kaffetrakter|brødrister|kjøkkenvifte|håndkletørker|toalettbørste|badevekt|tørketrommel|strykebrett|skohylle|sprinkelseng|huskestativ|vifte|avfukter|robotstøvsuger|høyttaler|solseng|parasoll|trillebår|arbeidsbenk",
  fi: "sohvapöytä|tv-taso|rahi|koristetyyny|yöpöytä|lipasto|kerrossänky|herätyskello|baarijakkara|mikroaaltouuni|vedenkeitin|kahvinkeitin|leivänpaahdin|liesituuletin|pyyhekuivain|wc-harja|henkilövaaka|kuivausrumpu|silityslauta|kenkäteline|pinnasänky|keinu|tuuletin|ilmankuivain|robotti-imuri|kaiutin|aurinkotuoli|aurinkovarjo|kottikärryt|työpenkki",
  de: "Couchtisch|TV-Schrank|Pouf|Zierkissen|Nachttisch|Kommode|Etagenbett|Wecker|Barhocker|Mikrowelle|Wasserkocher|Kaffeemaschine|Toaster|Dunstabzugshaube|Handtuchheizkörper|Klobürste|Personenwaage|Wäschetrockner|Bügelbrett|Schuhregal|Babybett|Schaukel|Ventilator|Luftentfeuchter|Saugroboter|Lautsprecher|Sonnenliege|Sonnenschirm|Schubkarre|Werkbank",
  pt: "mesa de centro|rack|pufe|almofada|mesa de cabeceira|cómoda|beliche|despertador|banqueta|micro-ondas|chaleira|máquina de café|torradeira|exaustor|toalheiro elétrico|piaçaba|balança|máquina de secar roupa|tábua de passar|sapateira|berço|baloiço|ventoinha|desumidificador|robô aspirador|coluna de som|espreguiçadeira|guarda-sol|carrinho de mão|bancada de trabalho",
};
let asked = [], gone = false; globalThis.fetch = async (url) => { const name = String(url).split('/fn/')[1]; asked.push(name); return gone ? { ok: false, status: 404 } : { ok: true, json: () => json(name) }; };

for (const c of WORD_FILES) test(`${c}: everyday words find the right thing`, () => {
  const own = withWords(find, [files[c]]);
  for (const [list, least] of [[THIRTY, 27], [OTHERS, 27]]) {
    const en = list.en.split('|'), miss = list[c].split('|').filter((w, i) => { const r = own(w), want = find.rank(en[i]).hits.slice(0, 12); return r.near || !want.includes(r.hits[0]); });
    assert.ok(en.length === 30 && en.length - miss.length >= least, `${c}: ${miss.join(', ')}`);
  }
});
test('the files hold at most three words for each thing, each is about something in the catalogue, and none is left out of the list', async () => {
  assert.deepEqual((await readdir(new URL('words/', base))).sort(), WORD_FILES.map((c) => c + '.json').sort());
  for (const [c, d] of Object.entries(files)) {
    assert.ok(Object.keys(d.words).length >= 200, c);
    for (const [en, s] of Object.entries(d.words)) { const l = s.split(', '); assert.ok(l.length <= 3 && l.every((w) => w && w === w.trim()) && new Set(l).size === l.length, `${c} ${en}: ${s}`); const r = find.rank(en); assert.ok(!r.near && r.hits.length, `${c}: the catalogue has no ${en}`); }
  }
});
test('the word of the home goes before a guess, and English still works there', () => {
  const fr = withWords(find, [files.fr]), es = withWords(find, [files.es]), de = withWords(find, [files.de]), nl = withWords(find, [files.nl]);
  assert.equal(types[find('lit').hits[0]].shelf, 'basins'); assert.equal(fr('lit').hits[0], 'bed');
  for (const f of [fr, es, de, nl]) for (const w of ['sofa', 'car', 'bathtub', 'Coffee table', 'washing machine']) assert.equal(f(w).hits[0], find(w).hits[0], w);
  assert.ok(es('zzzz').near); assert.deepEqual(es('zzzz'), find('zzzz'));
});
test('a Portuguese word is not the Swedish or English one it looks like', () => {
  const pt = withWords(find, [files.pt]); assert.equal(find('carro').hits[0], 'carrot');
  for (const [w, en] of [['carro', 'car'], ['carros', 'car'], ['cama', 'bed'], ['vaso de flores', 'potted plant'], ['vaso sanitário', 'toilet'], ['lava-loiça', 'sink unit'], ['cadeirões', 'armchair'], ['árvore', 'deciduous tree']]) { const r = pt(w); assert.ok(!r.near && find.rank(en).hits.slice(0, 12).includes(r.hits[0]), `${w}: ${r.hits.slice(0, 3)}`); }
});
test('endings, sizes, colours, places and letters that were left out are no hindrance', () => {
  for (const [c, text, id] of [['es', 'altavoces', 'speaker'], ['es', 'sofá rojo grande', 'sofa'], ['fr', 'une chaise haute pour bébé', 'growingHighChair'], ['it', 'tavolo da pranzo rotondo', 'diningTable'], ['de', 'Kuehlschrank', 'kyl'], ['de', 'weißes Bett 180x200', 'bed'],
    ['da', 'laenestol', 'armchair'], ['pl', 'łóżka', 'bed'], ['fi', 'kaiuttimet', 'speaker'], ['nl', 'leeslampje', 'tableLamp']]) {
    const r = withWords(find, [files[c]])(text), want = id === 'kyl' ? find('fridge freezer').hits : find(types[id]?.nameLabel || id).hits; assert.ok(!r.near && want.slice(0, 12).includes(r.hits[0]), `${c} ${text}: ${r.near ? 'near ' : ''}${r.hits.slice(0, 3)}`);
  }
});
test('which file a home needs: the language of Home Assistant, also where Windowlit has no texts, and none for Swedish and English', async () => {
  assert.deepEqual(['es-419', 'nn', 'no', 'pt-BR', 'sv', 'en-GB', '', undefined].map((c) => wordCodes(home(c))), [['es'], ['nb'], ['nb'], ['pt'], [], [], [], []]); assert.deepEqual(wordCodes(null), []);
  asked = []; for (const c of ['sv', 'en', 'cs']) assert.equal(await loadWords(home(c)), false); assert.deepEqual(asked, []); assert.equal(withWords(find), find, 'the same finder, so the same answers');
  gone = true; assert.equal(await loadWords(home('es')), false); gone = false; assert.equal(await loadWords(home('es')), true); assert.equal(await loadWords(home('es')), false); assert.deepEqual(asked, ['words/es.json', 'words/es.json'], 'asked for again when it did not come, and then kept');
  const slow = loadWords(home('it')), last = loadWords(home('sv')); assert.equal(await slow, false); assert.equal(await last, true); assert.deepEqual(wordsNow(), [], 'the language that was asked for last counts');
});
const { WHAT, readSearch } = await load('furnish-catalogue.js'), ids = (html) => [...html.matchAll(/data-fm="type" data-v="(\w+)"/g)].map((m) => m[1]);
const panel = (hass) => {
  const el = () => ({ hidden: false, innerHTML: '', textContent: '', contains: () => false, insertAdjacentHTML() {} }), out = el(), parts = { '.fmall': el(), '.fmhits': out, '.fmstat': el(), '.fmfind': { value: '', isConnected: true, addEventListener() {} } };
  return Object.assign(Object.create(WHAT), { draft: { id: 'fm_1', type: null, x: 0, z: 0 }, catalog: {}, k: { _roomAt: () => ({}), _hass: hass }, panel: { querySelector: (s) => parts[s] || null, querySelectorAll: () => [] }, out });
};
test('the search comes with the list, not with the home: a word written before it is here is answered when it comes', async () => {
  const text = await readFile(new URL('furnish-catalogue.js', base), 'utf8'); assert.doesNotMatch(text, /^import [^\n]*catalogue-(search|words)\.js/m, 'fetched when the list is opened');
  const m = panel(home('en')); m.whatHtml({ x: 0, z: 0 }); m.whatSearch('sofa'); assert.equal(m.out.innerHTML, ''); assert.equal(m.panel.querySelector('.fmstat').textContent, 'Reading the furniture catalogue …');
  for (let i = 0; i < 400 && !ids(m.out.innerHTML).length; i++) await new Promise((r) => setTimeout(r, 5)); assert.equal(ids(m.out.innerHTML)[0], 'sofa'); assert.equal(await readSearch(), false);
});
test('the list under Add object fetches the words when it opens, and searches again when somebody was faster', async () => {
  asked = []; const m = panel(home('nl')); m.whatHtml({ x: 0, z: 0 }); assert.deepEqual(asked, []); m.whatReady(); m.whatSearch('kledingkast'); assert.ok(!ids(m.out.innerHTML).includes('wardrobe'));
  for (let i = 0; i < 400 && ids(m.out.innerHTML)[0] !== 'wardrobe'; i++) await new Promise((r) => setTimeout(r, 5)); assert.equal(ids(m.out.innerHTML)[0], 'wardrobe'); assert.equal(asked.filter((n) => n === 'words/nl.json').length, 1);
  assert.match(m.hits('garagedeur').html, /data-fm="house" data-v="garageDoor"/, 'a garage door is drawn with the house'); assert.doesNotMatch(m.hits('voordeur').html, /data-fm="house"/);
  await loadWords(home('de')); assert.match(m.hits('Garagentor').html, /data-fm="house"/); assert.doesNotMatch(m.hits('Garagentorantrieb').html, /data-fm="house"/);
  await loadWords(home('da')); const chair = m.hits('lænestol'); assert.equal(ids(chair.html)[0], 'armchair'); assert.equal(chair.wait, false, 'a word of the home is no maker of lamps'); await loadWords(home('en'));
});
test('a drawing from an assistant may name its furniture in the language of the home', async () => {
  const { check } = await load('plan-check.js'), { readKinds } = await load('plan-furniture.js');
  const drawing = () => JSON.stringify({ v: 2, bodies: [{ id: 'k1', floors: 1, ceiling: 2.5, roof: { shape: 'gable' } }], walls: [[0, 0, 6, 0], [6, 0, 6, 6], [6, 6, 0, 6], [0, 6, 0, 0]].map(([a, b, c, d], i) => ({ id: 'w' + i, a: [a, b], b: [c, d], t: 0.2, floor: 0 })), rooms: [{ id: 'r', name: 'Room', p: [[0, 0], [6, 0], [6, 6], [0, 6]], floor: 0 }], openings: [],
    furniture: [{ type: 'divano', x: 3, y: 0.7, floor: 0, facing: 'down' }, { type: 'letto', x: 1.2, y: 4.5, floor: 0, facing: 'up' }, { type: 'table', x: 4.4, y: 4, floor: 0 }] });
  const of = async (c) => { const kinds = await readKinds(home(c)); return (check(drawing(), { kinds }).furniture || []).map((f) => f.type); };
  const it = await of('it'); assert.deepEqual(it.slice(0, 2), ['sofa', 'bed']); assert.equal(it.length, 3); assert.notDeepEqual((await of('en')).slice(0, 2), ['sofa', 'bed']);
});
