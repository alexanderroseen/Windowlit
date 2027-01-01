/* The sun, the home battery, the meter, the heating and the car charger found by their names in a home without the Energy dashboard (assignment 258), in every language with a file, and never an appliance, a phase or a part of the house.
   Swedish, English and German homes get the answers they had. No browser. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
await import('./lamp-home.mjs');
const F = new URL('../custom_components/windowlit/www/windowlit/fn/', import.meta.url), was = globalThis.fetch; let asked = [], gone = false;
globalThis.fetch = async (u) => { const m = /\/(names|energy-words)\/(\w+)\.json/.exec(String(u)); if (!m) return was(u); if (m[1] === 'energy-words') asked.push(m[2]); return gone ? new Response('', { status: 404 }) : new Response(fs.readFileSync(new URL(`${m[1]}/${m[2]}.json`, F))); };
const at = (f) => import(new URL(f, F)), { findEnergy, isStore, isSun } = await at('system/energy-find.js'), { findHeat } = await at('system/heat-find.js'), { isCharger } = await at('system/ev-find.js'), W = await at('system/energy-words.js'), { loadNames } = await at('home-words.js'), { letters, plain } = await at('system/units.js');
const LAND = { cs: 'CZ', da: 'DK', de: 'DE', el: 'GR', es: 'ES', fi: 'FI', fr: 'FR', hu: 'HU', it: 'IT', nb: 'NO', nl: 'NL', pl: 'PL', pt: 'PT', ro: 'RO', ru: 'RU', sk: 'SK', tr: 'TR', uk: 'UA', bg: 'BG', ca: 'ES', et: 'EE', he: 'IL', hr: 'HR', ja: 'JP', ko: 'KR', lt: 'LT', lv: 'LV', sl: 'SI', zh: 'CN', sv: 'SE', en: 'GB' };
/** A home with these sensors: [name, device class, state, what the attributes say more, device]. The id is numbered, so that only the name can tell. */
const home = (language, sensors = [], country = LAND[language]) => {
  const h = { language, locale: { language }, config: { country, language, unit_system: { temperature: '°C' } }, states: {}, entities: {}, devices: {}, areas: {}, callWS: async () => { throw Object.assign(new Error('no'), { code: 'not_found' }); } };
  sensors.forEach(([friendly_name, device_class, state = '1200', more = {}, dev = 'd' + h.config.country + friendly_name], i) => {
    const dom = more.domain || 'sensor', e = more.id || `${dom}.x${'abcdefghijklmnopqrstuvwxyz'[i]}`; h.states[e] = { entity_id: e, state, attributes: { friendly_name, ...(device_class ? { device_class } : {}), unit_of_measurement: { power: 'W', temperature: '°C', battery: '%', energy: 'kWh' }[device_class], state_class: 'measurement', ...more.a } };
    h.entities[e] = { entity_id: e, device_id: dev, platform: 'x' }; h.devices[dev] ??= { id: dev, name: more.device || friendly_name, manufacturer: more.maker, model: more.model };
  });
  return h;
};
const GUESS = /its name/, role = (r, k) => { const p = r.parts.find((x) => x.role === k); if (p && k !== 'price') assert.match(p.why, GUESS); return p ? p.itemList : []; };
const energy = async (l, ...sensors) => findEnergy(home(l, sensors)), heat = async (l, n, more = {}) => (await findHeat(home(l, [[n, 'temperature', '45', more]]))).sources;
const words = async (l) => { const h = home(l); await loadNames(h); await W.loadEnergyWords(h); };

// language: solar panels / home battery / the meter / what heats, with its answer (? for one that is not ticked) / car charger
const FOUND = {
  de: 'Solaranlage, Photovoltaikanlage, Balkonkraftwerk, PV-Anlage / Hausbatterie, Heimspeicher, Stromspeicher / Stromzähler, Netzbezug, Hauptzähler Leistung / Gastherme=gas, Ölheizung=oil, Schwedenofen=wood, Heizkessel=gas? / Wallbox, E-Auto Laden, Auto laden, Ladesäule',
  fr: 'Panneaux solaires, Panneau photovoltaïque, Production solaire / Batterie maison, Batterie domestique, Stockage d’énergie / Compteur Linky, Compteur électrique, Puissance réseau / Chaudière fioul=oil, Chaudière gaz=gas, Chaudière à granulés=wood, Poêle à bois=wood, Pompe à chaleur=heatpump, Chaudière=gas?, Chaudière électrique=electric_boiler, Géothermie=ground, Cheminée=wood? / Borne de recharge, Prise voiture électrique, Recharge voiture, Chargeur voiture',
  es: 'Placas solares, Paneles solares, Producción solar / Batería casa, Batería doméstica, Batería de la casa / Contador, Contador de luz, Potencia de la red, Medidor eléctrico / Caldera de gas=gas, Caldera de gasóleo=oil, Estufa de pellets=wood, Estufa de leña=wood, Aerotermia=air_water, Geotermia=ground, Caldera=gas?, Caldera eléctrica=electric_boiler / Cargador coche, Cargador de coche, Punto de recarga, Cargador del coche eléctrico',
  it: 'Fotovoltaico, Pannelli solari, Produzione solare / Accumulo, Batteria di casa, Batteria domestica / Contatore, Contatore Enel, Potenza dalla rete / Caldaia a gas=gas, Caldaia a pellet=wood, Caldaia a gasolio=oil, Caldaia elettrica=electric_boiler, Stufa a legna=wood, Pompa di calore=heatpump, Teleriscaldamento=district / Colonnina, Ricarica auto, Caricatore auto',
  nl: 'Zonnepanelen, Zonnestroom, Opbrengst zonne-energie / Thuisbatterij, Thuisaccu, Zonnebatterij / Slimme meter, Stroommeter, Netafname / Olieketel=oil, CV-ketel=gas, Pelletkachel=wood, Houtkachel=wood, Warmtepomp=heatpump, Bodemwarmtepomp=ground, Stadsverwarming=district / Laadpaal, Auto laden, Laadstation',
  da: 'Solceller, Solcelleanlæg, Solenergi / Hjemmebatteri, Husbatteri, Solcellebatteri / Elmåler, Hovedmåler, Elmåler effekt / Brændeovn=wood, Oliefyr=oil, Gasfyr=gas, Pillefyr=wood, Fjernvarme=district, Jordvarmepumpe=ground, Pejs=wood? / Ladeboks, Elbillader, Bil opladning, Ladestander',
  nb: 'Solceller, Solcellepanel, Solkraft / Hjemmebatteri, Husbatteri, Batterilager / Strømmåler, Hovedmåler, Sikringsskap / Vedovn=wood, Oljefyr=oil, Elkjel=electric_boiler, Pelletskamin=wood, Fjernvarme=district, Varmepumpe=heatpump, Bergvarme=ground / Elbillader, Ladestasjon, Bil lading, Billader',
  fi: 'Aurinkopaneelit, Aurinkosähkö, Aurinkovoimala / Kotiakku, Aurinkoakku, Talon akku / Sähkömittari, Päämittari, Sähköpääkeskus / Öljykattila=oil, Takka=wood?, Puukattila=wood, Maalämpöpumppu=ground, Ilmalämpöpumppu=air_air, Kaukolämpö=district, Sähkökattila=electric_boiler, Pellettikattila=wood / Auton lataus, Sähköauton lataus, Latausasema, Auton laturi',
  pl: 'Fotowoltaika, Panele słoneczne, Panele fotowoltaiczne / Magazyn energii, Domowy magazyn energii, Akumulator domowy / Licznik, Licznik prądu, Pobór z sieci energetycznej / Kocioł gazowy=gas, Pompa ciepła=heatpump, Piec na pellet=wood, Kocioł olejowy=oil, Kominek=wood?, Kocioł elektryczny=electric_boiler, Gruntowa pompa ciepła=ground / Stacja ładowania, Ładowarka samochodu, Ładowanie samochodu, Ładowarka do auta',
  pt: 'Painéis solares, Painel fotovoltaico, Produção solar / Bateria da casa, Bateria doméstica, Bateria solar / Contador, Medidor de energia, Quadro geral / Caldeira a gás=gas, Bomba de calor=heatpump, Salamandra a pellets=wood, Recuperador de calor=wood, Lareira=wood?, Caldeira a gasóleo=oil / Carregador do carro, Posto de carregamento, Carregador carro elétrico',
  cs: 'Fotovoltaika, Solární panely, FVE / Domácí baterie, Bateriové úložiště, Baterie FVE / Elektroměr, Hlavní jistič, Příkon ze sítě / Tepelné čerpadlo=heatpump, Plynový kotel=gas, Kotel na pelety=wood, Krbová kamna=wood, Kotel=gas?, Elektrokotel=electric_boiler, Krb=wood? / Nabíječka auta, Nabíjecí stanice, Nabíjení elektromobilu',
  sk: 'Fotovoltika, Solárne panely, Fotovoltaická elektráreň / Domáca batéria, Batériové úložisko / Elektromer, Hlavný istič, Spotreba zo siete / Tepelné čerpadlo=heatpump, Plynový kotol=gas, Kotol na pelety=wood, Krb=wood? / Nabíjačka auta, Nabíjacia stanica',
  hu: 'Napelem, Napelemek, Naperőmű / Otthoni akkumulátor, Energiatároló / Villanyóra, Főmérő, Hálózati fogyasztás / Gázkazán=gas, Hőszivattyú=heatpump, Kandalló=wood?, Pelletkazán=wood, Kazán=gas?, Villanykazán=electric_boiler, Távhő=district / Autótöltő, Elektromos autó töltő, Töltőállomás',
  ro: 'Panouri solare, Panouri fotovoltaice, Producție solară / Baterie casă, Baterie de stocare / Contor, Contor electric, Tablou general / Centrală pe gaz=gas, Pompă de căldură=heatpump, Sobă pe lemne=wood, Șemineu=wood?, Centrală termică=gas?, Centrală electrică=electric_boiler / Încărcător mașină, Stație de încărcare, Încărcare mașină electrică',
  tr: 'Güneş paneli, Güneş enerjisi, Güneş panelleri / Ev bataryası, Enerji depolama / Elektrik sayacı, Ana sayaç, Şebeke gücü / Kombi=gas, Isı pompası=heatpump, Şömine=wood?, Doğalgaz kazanı=gas, Elektrikli kombi=electric_boiler, Kazan=gas? / Araç şarj, Şarj istasyonu, Elektrikli araç şarj',
  ru: 'Солнечные панели, Солнечная электростанция, Солнечные батареи / Домашний аккумулятор, Накопитель энергии / Счётчик, Электросчётчик, Потребление из сети / Газовый котёл=gas, Тепловой насос=heatpump, Камин=wood?, Дровяная печь=wood, Электрокотёл=electric_boiler, Котёл=gas?, Центральное отопление=district / Зарядка авто, Зарядная станция, Зарядка электромобиля',
  uk: 'Сонячні панелі, Сонячна електростанція / Домашній акумулятор, Накопичувач енергії / Лічильник, Електролічильник / Газовий котел=gas, Тепловий насос=heatpump, Камін=wood?, Котел=gas?, Електрокотел=electric_boiler / Зарядка авто, Зарядна станція, Заряджання електромобіля',
  el: 'Φωτοβολταϊκά, Ηλιακά πάνελ / Οικιακή μπαταρία, Μπαταρία σπιτιού / Μετρητής, Μετρητής ρεύματος / Λέβητας αερίου=gas, Αντλία θερμότητας=heatpump, Τζάκι=wood?, Λέβητας πετρελαίου=oil, Ξυλόσομπα=wood / Φορτιστής αυτοκινήτου, Σταθμός φόρτισης',
  bg: 'Соларни панели, Фотоволтаици / Домашна батерия, Батерия за дома / Електромер, Главно табло / Газов котел=gas, Термопомпа=heatpump, Камина=wood?, Котел на пелети=wood / Зарядна станция, Зареждане на кола',
  ca: 'Plaques solars, Panells solars / Bateria de casa, Bateria domèstica / Comptador, Comptador de llum / Caldera de gas=gas, Bomba de calor=heatpump, Llar de foc=wood?, Estufa de llenya=wood / Carregador cotxe, Punt de recàrrega',
  et: 'Päikesepaneelid, Päikeseelekter / Koduaku, Energiasalvesti / Elektriarvesti, Peakilp / Gaasikatel=gas, Soojuspump=heatpump, Maasoojuspump=ground, Kamin=wood?, Kaugküte=district / Autolaadija, Laadimisjaam',
  he: 'פאנלים סולאריים, מערכת סולארית / סוללה ביתית, אגירת אנרגיה / מונה חשמל, לוח חשמל ראשי / משאבת חום=heatpump, קמין עצים=wood, דוד הסקה=gas? / עמדת טעינה, מטען לרכב',
  hr: 'Solarni paneli, Sunčana elektrana, Fotonapon / Kućna baterija, Spremnik energije / Brojilo, Električno brojilo / Plinski kotao=gas, Dizalica topline=heatpump, Kamin=wood?, Kotao na pelete=wood / Punjač za auto, Punionica',
  ja: '太陽光発電, ソーラーパネル / 蓄電池, 家庭用バッテリー / スマートメーター, 主幹電力 / ガスボイラー=gas, 薪ストーブ=wood, ヒートポンプ=heatpump, 暖炉=wood? / EV充電器, 電気自動車',
  ko: '태양광, 태양광 발전 / 가정용 배터리, 에너지 저장장치 / 스마트 미터, 전력량계 / 가스보일러=gas, 히트펌프=heatpump, 보일러=gas?, 벽난로=wood? / 전기차 충전기, 차량 충전기',
  lt: 'Saulės elektrinė, Saulės moduliai / Namų baterija, Energijos kaupiklis / Skaitiklis, Elektros skaitiklis / Dujinis katilas=gas, Šilumos siurblys=heatpump, Židinys=wood?, Granulinis katilas=wood / Įkrovimo stotelė, Elektromobilio įkrovimas',
  lv: 'Saules paneļi, Saules elektrostacija / Mājas baterija, Enerģijas uzkrāšana / Skaitītājs, Elektrības skaitītājs / Gāzes katls=gas, Siltumsūknis=heatpump, Kamīns=wood?, Granulu katls=wood / Uzlādes stacija, Auto uzlāde',
  sl: 'Sončna elektrarna, Sončni paneli / Hišna baterija, Hranilnik energije / Števec, Električni števec / Plinski kotel=gas, Toplotna črpalka=heatpump, Kamin=wood?, Kotel na pelete=wood / Polnilnica, Polnilna postaja',
  zh: '太阳能, 光伏发电, 太陽能板 / 家用电池, 储能系统 / 电表, 智能电表, 市电功率 / 燃气锅炉=gas, 热泵=heatpump, 壁炉=wood?, 空气源热泵=air_water / 充电桩, 电动汽车充电',
  en: 'Solar power, PV power, Solar panels / Home battery, Powerwall, Battery storage / Grid power, Grid, Mains power, Electricity meter, Smart meter power, P1 meter Active power / Gas furnace=gas, Combi boiler=gas?, Furnace=gas?, Heat pump=heatpump, Wood stove=wood, Pellet stove=wood, Oil boiler=oil, Oil furnace=oil, Electric furnace=electric_boiler / Tesla charger, EV charger, Car charger, Wallbox, EV charging',
  sv: 'Solceller, Solpaneler, Solkraft / Hembatteri, Husbatteri, Batterilager / Elmätaren, Elnätet effekt, Huvudmätare / Bergvärmepump=ground, Fjärrvärme=district, Vedpanna=wood, Elpanna=electric_boiler, Braskamin=wood / Laddbox, EV-laddare, Elbilsladdare, Tesla laddare',
};
const split = (l) => FOUND[l].split(' / ').map((x) => x.split(', '));
test('there is a file for every language in words/ and names/, and all have the same kinds', () => {
  const list = (d) => fs.readdirSync(new URL(d, F)); assert.deepEqual(list('energy-words/').sort(), [...new Set([...list('words/'), ...list('names/')])].sort());
  for (const f of list('energy-words/')) { const d = JSON.parse(fs.readFileSync(new URL('energy-words/' + f, F), 'utf8')); for (const k of 'sun notSun store meter house fill gas oil boiler electricBoiler wood hearth electric else charger notCar'.split(' ')) assert.ok(d[k], `${f} ${k}`); }
  assert.ok(Object.keys(FOUND).length >= 12); for (const i of [0, 1, 2, 3, 4]) assert.ok(Object.keys(FOUND).flatMap((l) => split(l)[i]).length >= 15);
});
for (const l of Object.keys(FOUND)) test(`${l}: the sun, the battery, the meter, the heating and the charger`, async () => {
  const [sun, store, meter, heats, chargers] = split(l), wrong = [];
  for (const n of sun) { const r = await energy(l, [n, 'power']); if (role(r, 'sun')[0] !== 'sensor.xa' || r.empty) wrong.push('sun: ' + n); }
  for (const n of store) { const r = await energy(l, [n, 'battery', '55']); if (role(r, 'battery')[0] !== 'sensor.xa') wrong.push('battery: ' + n); }
  for (const n of meter) { const r = await energy(l, [n, 'power']); if (role(r, 'total')[0] !== 'sensor.xa' || r.empty) wrong.push('meter: ' + n); }
  for (const row of heats) { const [n, w] = row.split('='), s = await heat(l, n), got = s.map((x) => x.id + (x.sure ? '' : '?')).join('+'); if (got !== w) wrong.push(`${n}: ${got || 'nothing'}, not ${w}`); }
  await words(l); for (const n of chargers) if (!isCharger(home(l, [[n, 'power']]), { id: 'sensor.xa', nameLabel: n })) wrong.push('charger: ' + n);
  assert.deepEqual(wrong, []);
});

// What is not the whole house: an appliance, a phase, a part of the house, what goes out, a limit.
const NOT_HOUSE = {
  en: 'Washing machine power meter, Grid phase 1 power, Grid L2 power, Garage meter, Guest house meter, Grid export power, Grid power limit, Heat pump meter, Car charger meter, Kitchen power, Battery grid power, Grid frequency monitor plug',
  sv: 'Elmätare tvättmaskin, Elmätare L1, Elmätare garage, Elmätare värmepump, Elmätare laddbox, Elnätet fas 2, Köket effekt, Nätverk effekt',
  de: 'Zähler Wärmepumpe, Stromzähler L1, Stromzähler Einliegerwohnung, Netzeinspeisung, Zwischenzähler, Zähler Waschmaschine, Zähler Wallbox, Stromzähler Phase 1',
  fr: 'Compteur lave-linge, Compteur phase 1, Compteur garage, Injection réseau, Compteur pompe à chaleur, Réseau puissance, Compteur piscine',
  es: 'Contador lavadora, Contador L1, Contador garaje, Contador piscina, Contador fase 2, Exportación red, Red potencia, Contador bomba de calor, Contador casa invitados',
  it: 'Contatore lavatrice, Contatore fase 1, Contatore garage, Immissione in rete, Contatore pompa di calore',
  pl: 'Licznik pralka, Licznik L1, Licznik garaż, Licznik faza 1, Licznik pompa ciepła, Oddawanie do sieci', nl: 'Meter wasmachine, Slimme meter L1, Meter garage, Teruglevering, Meter warmtepomp, Slimme meter fase 1', fi: 'Sähkömittari sauna, Sähkömittari L1, Sähkömittari autotalli, Sähkömittari lämpöpumppu',
  da: 'Elmåler vaskemaskine, Elmåler fase 1, Elmåler varmepumpe, Elmåler gæstehus', nb: 'Strømmåler hytte, Strømmåler fase 1, Strømmåler varmepumpe, Strømmåler elbil', cs: 'Elektroměr pračka, Elektroměr fáze 1, Elektroměr garáž, Dodávka do sítě', pt: 'Contador máquina de lavar, Contador fase 1, Contador garagem', ru: 'Счётчик гараж, Счётчик фаза 1, Счётчик стиральная машина, Счётчик баня', hu: 'Villanyóra garázs, Villanyóra 1 fázis, Villanyóra mosógép', ja: 'スマートメーター L1, スマートメーター 車庫, 冷蔵庫の電力', zh: '电表 车库, 电表 A相, 冰箱功率',
};
const NOT_SUN = { en: 'Solar garden lamp, Solar forecast, Solar irradiance', de: 'Solarlampe, Solarthermie, Solarprognose', es: 'Lámpara solar, Previsión producción solar, Ducha solar, Bomba solar, Persiana solar', fr: 'Lampe solaire, Prévision production solaire, Chauffe-eau solaire, Projecteur solaire, Volet solaire', it: 'Lampada solare, Previsione produzione solare, Impianto solare termico', pl: 'Lampa słoneczna, Prognoza produkcja słoneczna', nl: 'Zonneboiler, Voorspelling zonne-energie, Zonnescherm', fi: 'Aurinkolämpö, Aurinkoenergia ennuste, Aurinkovalaisin', pt: 'Aquecedor solar, Previsão produção solar, Estore solar', da: 'Solvarme, Solenergi prognose', cs: 'Předpověď solární výroby, Solární kolektory' };
const NOT_STORE = { en: 'Phone battery, Smoke alarm battery', fr: 'Batterie téléphone, Capteur maison batterie', es: 'Batería móvil, Sensor casa batería', it: 'Batteria telefono, Sensore casa batteria', de: 'Türsensor Batterie, Handy Akku', nl: 'Thermometer batterij, Telefoon accu', fi: 'Puhelimen akku', pl: 'Bateria czujnika, Bateria telefonu', nb: 'Batteri i dørsensor', cs: 'Baterie čidla' };
const NOT_HEAT = { en: 'Pool heat pump, Furnace room, Tumble dryer', es: 'Bomba de calor piscina, Secadora bomba de calor, Coche, Cuarto de caldera, Termómetro salón', fr: 'Pompe à chaleur piscine, Sèche-linge pompe à chaleur, Voiture, Chaufferie, Thermomètre salon', it: 'Pompa di calore piscina, Asciugatrice pompa di calore, Automobile, Termometro cucina', pl: 'Pompa ciepła basen, Suszarka z pompą ciepła, Samochód, Kotłownia', nl: 'Warmtepomp zwembad, Warmtepompdroger, Elektrische auto, Thermometer keuken', da: 'Varmepumpe pool, Tørretumbler med varmepumpe, Bilen, Elkedel', nb: 'Varmepumpe basseng, Tørketrommel med varmepumpe, Elbil', fi: 'Uima-altaan lämpöpumppu, Kuivausrumpu lämpöpumppu, Auton lämmitys, Kattilahuone', de: 'Wärmepumpe Schwimmbad, Wärmepumpentrockner, Elektroauto, Heizungsraum', cs: 'Tepelné čerpadlo bazén, Sušička s tepelným čerpadlem, Automobil, Kotelna', hu: 'Medence hőszivattyú, Szárítógép hőszivattyús, Gépkocsi, Kazánház', pt: 'Bomba de calor piscina, Secadora bomba de calor, Carro', ro: 'Pompă de căldură piscină, Uscător cu pompă de căldură, Vehicul', tr: 'Havuz ısı pompası, Kurutma makinesi ısı pompalı, Araba, Kazan dairesi', ru: 'Тепловой насос бассейн, Сушильная машина с тепловым насосом, Автомобиль, Котельная', el: 'Αντλία θερμότητας πισίνας, Στεγνωτήριο με αντλία θερμότητας, Αυτοκίνητο', sk: 'Tepelné čerpadlo bazén, Sušička s tepelným čerpadlom, Automobil, Kotolňa' };
const NOT_CHARGER = { en: 'E-bike charger, Phone charger, Robot charging station, Tesla Powerwall', sv: 'Elcykel laddare, Laddstation robotdammsugare, Mobilladdare, Batteriladdare', de: 'Fahrrad laden, Handy Ladegerät, Roboter Ladestation, Ladestation Mähroboter', es: 'Cargador móvil, Cargador bici, Estación de carga robot, Cargador patinete', fr: 'Chargeur téléphone, Recharge vélo, Station de recharge robot, Chargeur batteries', it: 'Caricatore telefono, Ricarica bici, Stazione di ricarica robot', nl: 'Fiets laden, Telefoon oplader, Laadstation robot, Laadstation grasmaaier', fi: 'Pyörän lataus, Puhelimen laturi, Latausasema robotti-imuri', pl: 'Ładowarka roweru, Ładowarka telefonu, Stacja ładowania robota', da: 'Elcykel lader, Ladestation robotstøvsuger, Telefon oplader', nb: 'Elsykkel lader, Ladestasjon robotstøvsuger, Mobillader', cs: 'Nabíječka kola, Nabíjecí stanice robota, Nabíječka telefonu', pt: 'Carregador telemóvel, Estação de carregamento robô, Carregador bicicleta', ru: 'Зарядка телефона, Зарядная станция робота, Зарядка велосипеда', hu: 'Kerékpár töltő, Töltőállomás robot, Telefon töltő', ja: '自転車充電器, ロボット充電ステーション', zh: '手机充电器, 扫地机器人充电站' };
const names = (o) => Object.entries(o).flatMap(([l, s]) => s.split(', ').map((n) => [l, n]));
test('an appliance, a phase and a part of the house are never the whole house', async () => {
  assert.ok(names(NOT_HOUSE).length >= 40); const wrong = [];
  for (const [l, n] of names(NOT_HOUSE)) { const r = await energy(l, [n, 'power', '9000']); if (role(r, 'total').length || role(r, 'house').length) wrong.push(`${l} ${n}`); }
  assert.deepEqual(wrong, []);
  const r = await energy('es', ['Contador lavadora', 'power', '9000'], ['Contador L1', 'power', '5000'], ['Contador', 'power', '700']); assert.deepEqual(role(r, 'total'), ['sensor.xc'], 'and beside them the meter is still found');
  assert.deepEqual(role(await energy('sv', ['Tork', 'power', '9000', { id: 'sensor.torktumlare_power_meter' }], ['Huset', 'power', '700', { id: 'sensor.elmatare_effekt' }]), 'total'), ['sensor.elmatare_effekt'], 'nor by the id');
  assert.deepEqual(role(await energy('es', ['Contador', 'power', '900', { device: 'Lavadora' }]), 'total'), [], 'nor by the device');
});
test('a lamp, a forecast, solar heat, a phone, a pool, a dryer, a car, a bicycle and a robot are not what they look like', async () => {
  const wrong = [];
  for (const [l, n] of names(NOT_SUN)) if (role(await energy(l, [n, 'power']), 'sun').length) wrong.push(`sun ${l} ${n}`);
  for (const [l, n] of names(NOT_STORE)) if (role(await energy(l, [n, 'battery', '50']), 'battery').length) wrong.push(`battery ${l} ${n}`);
  for (const [l, n] of names(NOT_HEAT)) { const s = await heat(l, n); if (s.length) wrong.push(`heat ${l} ${n}: ${s.map((x) => x.id)}`); }
  for (const [l, n] of names(NOT_CHARGER)) { await words(l); if (isCharger(home(l, [[n, 'power']]), { id: 'sensor.xa', nameLabel: n })) wrong.push(`charger ${l} ${n}`); }
  assert.deepEqual(wrong, []);
});

test('what the whole house uses is said to be that, and the meter goes first', async () => {
  for (const [l, n] of names({ en: 'Home consumption, Whole house power', es: 'Consumo casa, Consumo total', fr: 'Consommation maison, Consommation totale', de: 'Hausverbrauch, Gesamtverbrauch', it: 'Consumo casa', nl: 'Huisverbruik', pl: 'Zużycie domu', fi: 'Talon kulutus', sv: 'Husets förbrukning' })) { const r = await energy(l, [n, 'power']); assert.deepEqual([role(r, 'house'), role(r, 'total'), r.empty], [['sensor.xa'], [], null], `${l} ${n}`); }
  const r = await energy('es', ['Consumo casa', 'power', '3000'], ['Contador', 'power', '900']); assert.deepEqual([role(r, 'total'), role(r, 'house')], [['sensor.xb'], []]);
  assert.deepEqual(role(await energy('fr', ['Shelly EM Compteur', 'power', '900', { maker: 'Shelly', model: 'Shelly EM' }]), 'total'), ['sensor.xa'], 'the maker may stand in the name');
});
test('a whole home in eight languages', async () => {
  for (const [l, ...n] of [['en', 'Solar power', 'Home battery', 'Grid power'], ['fr', 'Production panneaux solaires', 'Batterie maison', 'Compteur Linky puissance'], ['es', 'Placas solares potencia', 'Batería casa', 'Contador potencia'], ['it', 'Fotovoltaico potenza', 'Accumulo', 'Contatore potenza'], ['pl', 'Fotowoltaika moc', 'Magazyn energii', 'Licznik moc'], ['nl', 'Zonnepanelen vermogen', 'Thuisbatterij', 'Slimme meter vermogen'], ['fi', 'Aurinkopaneelit teho', 'Kotiakku', 'Sähkömittari teho'], ['de', 'Solaranlage Leistung', 'Hausbatterie', 'Stromzähler Leistung']]) {
    const r = await energy(l, [n[0], 'power'], [n[1], 'battery', '40'], [n[2], 'power'], ['TV', 'power', '4000']); assert.deepEqual([r.empty, r.source, role(r, 'sun'), role(r, 'battery'), role(r, 'total')], [null, 'search', ['sensor.xa'], ['sensor.xb'], ['sensor.xc']], l);
  }
});
test('a word counts only in its own language', async () => {
  for (const l of ['sv', 'en']) for (const n of ['Contador', 'Licznik', 'Compteur', 'Kombi', 'Accumulo', 'Zähler']) { const r = await energy(l, [n, 'power'], [n + ' b', 'battery', '40']); assert.ok(r.empty, `${l} ${n}`); assert.deepEqual(await heat(l, n), []); }
  assert.deepEqual(await heat('de', 'Kombi'), [], 'a car in Germany, a gas boiler in Turkey'); assert.equal((await heat('tr', 'Kombi'))[0].id, 'gas');
  const abroad = home('en', [['Contador', 'power']], 'ES'); assert.deepEqual(role(await findEnergy(abroad), 'total'), ['sensor.xa'], 'Home Assistant in English in a Spanish home');
});
test('a Swedish and an English home fetch nothing more, the others one small file, once', async () => {
  for (const [l, c] of [['sv', 'SE'], ['en', 'GB'], ['en', 'US'], ['en', 'SE'], ['sv', 'FI']]) { asked = []; const h = home(l, [['Grid', 'power']], c); await findEnergy(h); await findHeat(h); assert.deepEqual(asked, [], l + c); assert.equal(W.loadEnergyWords(h), null); assert.equal(W.energyWords().length, 1); }
  asked = []; await findHeat(home('eu', [], 'ES')); assert.deepEqual(asked, [], 'a language without a file');
  for (const f of fs.readdirSync(new URL('energy-words/', F))) assert.ok(fs.statSync(new URL('energy-words/' + f, F)).size < 7000, f);
});
test('a file that does not come stops nothing, and is asked for again', async () => {
  await words('sv'); const { loadEnergyWords, energyWords } = W; gone = true; const h = home('sl', [['Števec', 'power']]);
  // a copy of the module that has never seen the file
  const fresh = await import(new URL('system/energy-words.js?fresh', F)); assert.equal(await fresh.loadEnergyWords(h), false); assert.equal(fresh.wholeHome(h, 'sensor.xa'), null); gone = false; assert.equal(await fresh.loadEnergyWords(h), true); assert.equal(fresh.wholeHome(h, 'sensor.xa'), 'grid');
  await loadEnergyWords(home('sv')); assert.equal(energyWords().length, 1);
});

test('letters that are no accents are read as in an id, and other alphabets are left whole', () => {
  assert.equal(plain('Pompa Ciepła', 'Stacja ładowania'), 'pompa ciepla | stacja ladowania'); assert.equal(plain('Brændeovn Kjøleskap Straße Œuvre Đorđe Isı'), 'braendeovn kjoleskap strasse oeuvre dorde isi');
  assert.equal(plain('Ångström Kühl-Gerät'), 'angstrom kuhl gerat'); assert.equal(plain('スマートメーター'), 'スマートメーター'); assert.equal(plain('보일러'), '보일러'); assert.equal(letters('İSTANBUL'), 'istanbul');
});

// The answers of the code before assignment 258, for names that it found.
const BEFORE = {
  sv: { sun: 'Solceller effekt, Solpanel, Solel, Solar power', battery: 'Hembatteri, Husbatteri', heat: 'Bergvärmepump=ground, Fjärrvärme=district, Frånluftsvärmepump=exhaust, Luft-vatten värmepump=air_water, Luft-luft värmepump=air_air, Elpanna=electric_boiler, Vedpanna=wood, Pelletspanna=wood, Oljepanna=oil, Gaspanna=gas, Braskamin=wood, Kakelugn=wood?, Värmepump=heatpump, Jordvärme=ground', charger: 'Laddbox, Laddstolpe, Laddstation, Elbil, Billaddare, Elbilsladdare' },
  de: { sun: 'Solar Leistung, PV Leistung, Photovoltaik', battery: 'Hausbatterie, Batteriespeicher', heat: 'Wärmepumpe=heatpump, Erdwärmepumpe=ground, Gastherme=gas, Gasheizung=gas, Pelletofen=wood, Pelletkessel=wood, Kaminofen=wood, Holzofen=wood, Ölheizung=oil, Ölkessel=oil, Fernwärme=district, Elektrokessel=electric_boiler, Kamin=wood?, Luft-Wasser-Wärmepumpe=air_water, Abluftwärmepumpe=exhaust', charger: 'Wallbox, Ladestation, Autoladestation' },
  en: { sun: 'Solar power, PV power, Photovoltaic', battery: 'Home battery, House battery, Powerwall, Battery storage', heat: 'Heat pump=heatpump, Ground source heat pump=ground, Gas boiler=gas, Oil boiler=oil, Wood stove=wood, Pellet stove=wood, Log burner=wood, Fireplace=wood?, District heating=district, Electric boiler=electric_boiler, Air to water heat pump=air_water, Mini split heat pump=air_air', charger: 'Wallbox, EV charger, Car charger, Charge point, Charging station, Wall connector, EVSE' },
};
test('Swedish, German and English homes get the answers they had', async () => {
  const wrong = []; for (const [l, x] of Object.entries(BEFORE)) {
    for (const n of x.sun.split(', ')) if (role(await energy(l, [n, 'power']), 'sun')[0] !== 'sensor.xa') wrong.push(`${l} ${n}`);
    for (const n of x.battery.split(', ')) if (role(await energy(l, [n, 'battery', '50']), 'battery')[0] !== 'sensor.xa') wrong.push(`${l} ${n}`);
    for (const row of x.heat.split(', ')) { const [n, w] = row.split('='), got = (await heat(l, n)).map((s) => s.id + (s.sure ? '' : '?')).join('+'); if (got !== w) wrong.push(`${l} ${n}: ${got}, not ${w}`); }
    await words(l); for (const n of x.charger.split(', ')) if (!isCharger(home(l, [[n, 'power']]), { id: 'sensor.xa', nameLabel: n })) wrong.push(`${l} ${n}`);
    for (const id of 'ams_power han_effekt elmatare_effekt power_meter energy_meter_power grid_import total_power huset_effekt'.split(' ')) if (role(await energy(l, ['X', 'power', '500', { id: 'sensor.' + id }], ['Y', 'power', '9000']), 'total')[0] !== 'sensor.' + id) wrong.push(`${l} ${id}`);
  }
  assert.deepEqual(wrong, []);
  let r = await energy('de', ['Solar Leistung', 'power', '100'], ['Solaranlage gesamt', 'power', '100']); assert.deepEqual(role(r, 'sun'), ['sensor.xa'], 'what was found is not counted twice with the new words');
  const three = await findHeat(home('de', [['Heizkessel T', 'temperature', '45', {}, 'a'], ['Heizkessel', 'energy', '5', {}, 'a'], ['Ölheizung', 'energy', '5', {}, 'b'], ['Holzofen T', 'temperature', '45', {}, 'c'], ['Holzofen', 'energy', '5', {}, 'c']])); assert.deepEqual(three.parts.find((p) => p.role === 'heatEnergy').itemList, ['sensor.xc', 'sensor.xe'], 'and what was found keeps its place');
  r = await energy('en', ['Meter', 'power', 'unavailable', { id: 'sensor.power_meter' }], ['Grid', 'power']); assert.deepEqual(role(r, 'total'), [], 'a meter that is silent now is not changed for another');
});
test('the Energy dashboard still goes first', async () => {
  const h = home('fr', [['Compteur', 'power', '500'], ['Panneaux solaires', 'power', '900'], ['Linky énergie', 'energy', '5', {}, 'dFRCompteur']]); h.callWS = async () => ({ energy_sources: [{ type: 'grid', stat_energy_from: 'sensor.xc' }], device_consumption: [] });
  const r = await findEnergy(h); assert.equal(r.source, 'panel'); assert.ok(!r.parts.some((p) => p.role === 'sun')); assert.ok(isSun(plain('Panneaux solaires')) && isStore(plain('Batterie maison')));
});
