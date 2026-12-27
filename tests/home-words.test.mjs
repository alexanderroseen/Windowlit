import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
/* Rooms, lamps and machines with names in Portuguese, Czech, Slovak, Hungarian, Romanian, Turkish, Russian, Ukrainian and Greek. ROOMS, LAMPS and MACHINES were written by somebody
   who had not seen the words (assignment 156). MORE and THINGS are the hard ones: two rooms in a name, inflections, guests, and ids. "-" and unknown: the name says too little. */
globalThis.self ??= globalThis; globalThis.location ??= new URL('http://localhost/'); globalThis.document ??= { createElement: () => ({ getContext: () => null }) };
const base = new URL('../custom_components/windowlit/www/windowlit/fn/', import.meta.url), at = (f) => import(new URL(f, base));
let asked = [], gone = false; globalThis.fetch = async (u) => { const url = new URL(String(u)); asked.push(url.pathname.split('/fn/')[1]); return gone ? { ok: false, status: 404 } : { ok: true, json: async () => JSON.parse(await readFile(new URL(url.pathname, 'file:'), 'utf8')) }; };
const { homeWords, loadNames, nameCodes, said } = await at('home-words.js'), { roomUses, useByName } = await at('room-use.js'), { targetValue } = await at('light-level.js'), { feelAgain } = await at('lamp-models.js'), { machineOf, thingIn } = await at('name-words.js'), { loadLanguage } = await at('lang.js');
const CODES = 'pt cs sk hu ro tr ru uk el'.split(' '), home = (language, country) => ({ language, config: { language, country } });
const lamp = (n, saved) => feelAgain(null, n, null, saved).fam, machine = (n) => machineOf(n) || ['micro', 'freezer', 'fridge'].find((k) => thingIn(n, k)) || 'none', FAM = { ceiling: 'lightBulb', unknown: 'lightBulb', strip: 'list' };
const ROOMS = {
  pt: { kitchen: "Cozinha|Copa-cozinha", bath: "Casa de banho do corredor|Banheiro social|Lavabo", living: "Sala de estar|Sala de jantar", bedroom: "Quarto dos pais|Quarto das crianças|Quarto 2|Suíte master", office: "Escritorio", hall: "Hall de entrada|Corredor do andar de cima", laundry: "Lavandaria|Área de serviço", storage: "Despensa|Closet do casal|Arrumos", garage: "Garagem", outdoors: "Varanda gourmet|Alpendre", stairs: "Escadas", gym: "Academia", sauna: "Sauna", unknown: "Quarto de hóspedes|Sótão|Cave|Sala das máquinas|Rafael" },
  cs: { kitchen: "Kuchyň|Kuchyňský kout", bath: "Koupelna v patře|Záchod dole|WC pro hosty", living: "Obývák|Jídelna", bedroom: "Loznice rodicu|Dětský pokoj 2|Pokojíček", office: "Pracovna", hall: "Předsíň|Chodba v přízemí|Zádveří", laundry: "Prádelna", storage: "Spíž|Šatna|Komora", garage: "Garáž", outdoors: "Terasa|Balkon|Pergola", stairs: "Schodiště", gym: "Posilovna", sauna: "Sauna", unknown: "Pokoj pro hosty|Půda|Kotelna|První patro|Honzík" },
  sk: { kitchen: "Kuchyňa|Kuchynský kút", bath: "Kúpeľňa na poschodí|Záchod|Hosťovské WC", living: "Obyvacka|Jedáleň", bedroom: "Spálňa|Detská izba|Izba rodičov|Izba dievčat", office: "Pracovňa", hall: "Predsieň|Chodba hore", laundry: "Práčovňa", storage: "Komora|Šatník|Špajza", garage: "Garáž", outdoors: "Terasa|Balkón|Altánok", stairs: "Schodisko", gym: "Posilňovňa", sauna: "Sauna", unknown: "Hosťovská izba|Povala|Pivnica|Kotolňa|Samko" },
  hu: { kitchen: "Konyha", bath: "Emeleti fürdő|Vendég WC|Mosdó", living: "Nappali|Étkező", bedroom: "Haloszoba|Szülői háló|Gyerekszoba 2|Lányok szobája", office: "Dolgozószoba", hall: "Előszoba|Felső folyosó|Közlekedő", laundry: "Mosókonyha", storage: "Kamra|Gardrób", garage: "Garázs", outdoors: "Terasz|Erkély|Kocsibeálló", stairs: "Lépcsőház", gym: "Edzőszoba", sauna: "Szauna", unknown: "Vendégszoba|Padlás|Pince|Kazánház|Hobbiszoba|Bence" },
  ro: { kitchen: "Bucătărie|Bucataria de vara", bath: "Baie|Baia de la etaj|Toaletă parter", living: "Living|Sufragerie", bedroom: "Dormitor 1|Dormitorul părinților|Camera copiilor|Camera fetelor", office: "Birou", hall: "Hol intrare|Antreu", laundry: "Spălătorie", storage: "Cămară|Debara|Dressing", garage: "Garaj", outdoors: "Terasă|Balcon|Foișor", stairs: "Casa scării", gym: "Sală de fitness", sauna: "Saună", unknown: "Camera de oaspeți|Pod|Beci|Camera centralei|Andrei" },
  tr: { kitchen: "Mutfak", bath: "Üst kat banyo|Ebeveyn banyosu|Misafir tuvaleti", living: "Salon|Oturma odasi|Yemek odası", bedroom: "Yatak odası|Çocuk odası 2|Kızların odası|Bebek odası", office: "Çalışma odası", hall: "Antre|Koridor", laundry: "Çamaşır odası", storage: "Kiler|Giyinme odası|Depo", garage: "Garaj", outdoors: "Teras|Arka balkon|Kamelya", stairs: "Merdiven", gym: "Spor odası", sauna: "Sauna", unknown: "Misafir odası|Çatı katı|Bodrum|Kazan dairesi|Elif" },
  ru: { kitchen: "Кухня", bath: "Ванная|Санузел на втором этаже|Гостевой туалет", living: "Гостиная|Зал|Столовая", bedroom: "Спальня родителей|Детская|Комната девочек", office: "Кабинет", hall: "Прихожая|Коридор внизу|Тамбур", laundry: "Постирочная", storage: "Кладовка|Гардеробная", garage: "Гараж", outdoors: "Терраса|Балкон|Беседка", stairs: "Лестница", gym: "Тренажерный зал", sauna: "Сауна|Баня", unknown: "Гостевая|Чердак|Подвал|Котельная|Миша" },
  uk: { kitchen: "Кухня|Літня кухня", bath: "Ванна кімната|Санвузол нагорі|Туалет на першому поверсі", living: "Вітальня|Їдальня", bedroom: "Спальня батьків|Дитяча|Кімната хлопців", office: "Кабінет", hall: "Передпокій|Коридор|Хол", laundry: "Пральня", storage: "Комора|Гардеробна|Сарай", garage: "Гараж", outdoors: "Тераса|Балкон 2|Альтанка", stairs: "Сходи", gym: "Спортзал", sauna: "Сауна", unknown: "Кімната для гостей|Горище|Підвал|Котельня|Оленка" },
  el: { kitchen: "Κουζινα", bath: "Μπάνιο|Τουαλέτα επισκεπτών|WC ισογείου", living: "Σαλόνι|Καθιστικό|Τραπεζαρία", bedroom: "Κρεβατοκάμαρα|Υπνοδωμάτιο 2|Παιδικό|Δωμάτιο κοριτσιών", office: "Γραφείο", hall: "Είσοδος|Διάδρομος πάνω ορόφου|Χολ", laundry: "Πλυσταριό", storage: "Αποθήκη|Γκαρνταρόμπα", garage: "Γκαράζ", outdoors: "Βεράντα|Μπαλκόνι σαλονιού|Πέργκολα", stairs: "Σκάλα", gym: "Γυμναστήριο", sauna: "Σάουνα", unknown: "Ξενώνας|Σοφίτα|Υπόγειο|Λεβητοστάσιο|Γιώργος" },
};
const LAMPS = {
  pt: { floorLamp: "Candeeiro de pé", tableLamp: "Abajur da mesinha|Candeeiro de secretária", wallLamp: "Arandela do corredor", ceiling: "Lustre da sala de jantar|Plafon do quarto", lightString: "Pisca-pisca da varanda", strip: "Fita LED da TV", spot: "Focos da cozinha", outdoorLamp: "Candeeiro de jardim", unknown: "Luz da cozinha|Lâmpada do escritório" },
  cs: { floorLamp: "Stojací lampa", tableLamp: "Lampička na nočním stolku|Stolní lampa", wallLamp: "Nástěnné svítidlo chodba", ceiling: "Lustr v obýváku|Stropní světlo ložnice", lightString: "Světelný řetěz balkon", strip: "LED pásek za televizí", spot: "Bodovky v kuchyni", outdoorLamp: "Zahradní lampa", unknown: "Světlo v garáži|Lampa pracovna" },
  sk: { floorLamp: "Stojacia lampa", tableLamp: "Nočná lampička|Stolová lampa", wallLamp: "Nástenná lampa pri posteli", ceiling: "Luster v obývačke|Stropné svetlo v spálni", lightString: "Svetelná reťaz", strip: "LED pásik pod linkou", spot: "Bodovky kúpeľňa", outdoorLamp: "Lampáš na terase", unknown: "Svetlo v kuchyni|Lampa v detskej" },
  hu: { floorLamp: "Állólámpa", tableLamp: "Éjjeli lámpa|Íróasztali lámpa", wallLamp: "Falikar az előszobában", ceiling: "Csillár|Mennyezeti lámpa háló", lightString: "Fényfüzér az erkélyen", strip: "LED szalag a konyhapult alatt", spot: "Szpotok a fürdőben", outdoorLamp: "Kerti lámpa", unknown: "Konyha lámpa|Garázs világítás" },
  ro: { floorLamp: "Lampadar living", tableLamp: "Veioză noptieră|Lampă de birou", wallLamp: "Aplică hol", ceiling: "Lustra din sufragerie|Plafonieră dormitor", lightString: "Ghirlandă luminoasă balcon", strip: "Bandă LED bucătărie", spot: "Spoturi baie", outdoorLamp: "Felinar grădină", unknown: "Lumină garaj|Lumina din camera copiilor" },
  tr: { floorLamp: "Lambader", tableLamp: "Başucu lambası|Masa lambası", wallLamp: "Koridor aplik", ceiling: "Salon avizesi|Sarkıt yemek masası", lightString: "Peri ışıkları", strip: "Şerit LED mutfak", spot: "Banyo spotları", outdoorLamp: "Bahçe feneri", unknown: "Mutfak ışığı|Yatak odası lambası" },
  ru: { floorLamp: "Торшер в гостиной", tableLamp: "Лампа на тумбочке|Настольная лампа", wallLamp: "Бра в спальне", ceiling: "Люстра|Потолочный светильник кухня", lightString: "Гирлянда на балконе", strip: "Светодиодная лента под шкафами", spot: "Споты в коридоре", outdoorLamp: "Уличный фонарь", unknown: "Свет в ванной|Лампа в детской" },
  uk: { floorLamp: "Торшер", tableLamp: "Настільна лампа|Лампа на тумбочці", wallLamp: "Бра в коридорі", ceiling: "Люстра у вітальні|Стельовий світильник", lightString: "Гірлянда", strip: "LED стрічка кухня", spot: "Точкові світильники ванна", outdoorLamp: "Ліхтар у дворі", unknown: "Світло в гаражі|Лампа спальня" },
  el: { floorLamp: "Φωτιστικό δαπέδου", tableLamp: "Πορτατίφ κομοδίνου|Επιτραπέζιο φωτιστικό", wallLamp: "Απλίκα διαδρόμου", ceiling: "Πολυέλαιος|Πλαφονιέρα κουζίνας", lightString: "Φωτάκια μπαλκονιού", strip: "Ταινία LED τηλεόρασης", spot: "Σποτ μπάνιου", outdoorLamp: "Φανάρι κήπου", unknown: "Φως κουζίνας|Λάμπα υπνοδωματίου" },
};
const MACHINES = {
  pt: { washer: "Máquina de lavar roupa|Lavadora", dryer: "Máquina de secar", dish: "Máquina da loiça", oven: "Forno", fridge: "Geladeira", freezer: "Arca congeladora", micro: "Micro-ondas", both: "Lava e seca", none: "Secador de cabelo|Lava-loiça|Varal de roupa" },
  cs: { washer: "Pračka|Pračka ve sklepě", dryer: "Sušička prádla", dish: "Myčka", oven: "Trouba", fridge: "Lednice", freezer: "Mrazák v garáži", micro: "Mikrovlnka", both: "Pračka se sušičkou", none: "Koš na prádlo|Sušák na prádlo|Digestoř" },
  sk: { washer: "Práčka|Pracka v kupelni", dryer: "Sušička", dish: "Umývačka riadu", oven: "Rúra", fridge: "Chladnička", freezer: "Mraznička", micro: "Mikrovlnka", both: "Práčka so sušičkou", none: "Sušiak na bielizeň|Sušič vlasov|Kuchynský drez" },
  hu: { washer: "Mosógép|Elöltöltős mosógép", dryer: "Szárítógép", dish: "Mosogatógép", oven: "Sütő", fridge: "Hűtő", freezer: "Fagyasztóláda", micro: "Mikró", both: "Mosó-szárítógép", none: "Mosogató|Hajszárító|Szennyestartó" },
  ro: { washer: "Mașină de spălat|Masina de spalat rufe", dryer: "Mașină de uscat rufe", dish: "Mașină de spălat vase", oven: "Cuptor", fridge: "Frigider", freezer: "Congelator", micro: "Cuptor cu microunde", both: "Mașină de spălat cu uscător", none: "Uscător de păr|Coș de rufe|Hotă" },
  tr: { washer: "Çamaşır makinesi|Çamaşır makinası üst kat", dryer: "Kurutma makinesi", dish: "Bulaşık makinesi", oven: "Fırın", fridge: "Buzdolabı", freezer: "Derin dondurucu", micro: "Mikrodalga", both: "Kurutmalı çamaşır makinesi", none: "Saç kurutma makinesi|Çamaşır sepeti|Davlumbaz" },
  ru: { washer: "Стиралка|Стиральная машина", dryer: "Сушильная машина", dish: "Посудомойка", oven: "Духовка", fridge: "Холодильник", freezer: "Морозилка", micro: "Микроволновка", both: "Стиральная машина с сушкой", none: "Сушилка для посуды|Корзина для белья|Вытяжка" },
  uk: { washer: "Пралка|Пральна машина", dryer: "Сушильна машина", dish: "Посудомийка", oven: "Духова шафа", fridge: "Холодильник", freezer: "Морозильна камера", micro: "Мікрохвильовка", both: "Пральна машина з сушкою", none: "Фен для волосся|Кошик для білизни|Кухонна мийка" },
  el: { washer: "Πλυντήριο|Πλυντήριο ρούχων", dryer: "Στεγνωτήριο", dish: "Πλυντήριο πιάτων", oven: "Φούρνος", fridge: "Ψυγείο", freezer: "Καταψύκτης", micro: "Φούρνος μικροκυμάτων", both: "Πλυντήριο-στεγνωτήριο", none: "Πιστολάκι μαλλιών|Απλώστρα|Απορροφητήρας" },
};
const MORE = {
  pt: "Banheiro da suíte=bath, Varanda da cozinha=outdoors, Armário debaixo da escada=storage, Corredor dos quartos=hall, Quarto de banho=bath, Quarto de hóspedes=-, Casa de banho de hóspedes=bath, Sala de jogos=-, Sala e cozinha=living, Jardim de inverno=-, Sotao=-, Camarim=-, Salada=-, Quarto da Maria=bedroom",
  cs: "Kuchyňský balkon=outdoors, Dětská koupelna=bath, Koupelna u ložnice=bath, Šatna v ložnici=storage, V kuchyni=kitchen, Obývák s kuchyní=living, Zimní zahrada=-, Zahradní domek=-, Koupelnové světlo=-, Pokoj pro hosty=-, Hostinský pokoj=-, Chodba u garáže=hall, Halali=-",
  sk: "Detská kúpeľňa=bath, Pracovna=office, Práčovni=laundry, Obývačka s kuchyňou=living, Balkón pri spálni=outdoors, Hosťovská izba=-, V chodbe=hall, Izba Janka=-, Kuchynský balkón=outdoors, Kúpeľňa hostia=bath",
  hu: "Konyhai kamra=storage, Hálószobai erkély=outdoors, Gyerekszoba melletti fürdő=bath, Nappali konyhával=living, Vendégszoba=-, Vendég WC=bath, Mosókonyha=laundry, Télikert=-, Lépcső alatti tároló=storage, Kertészkedés=-, Kati szobája=-, Amerikai konyhás nappali=living",
  ro: "Baia copiilor=bath, Balconul din dormitor=outdoors, Dulap sub scară=storage, Living cu bucătărie=living, Camera de oaspeți=-, Baie oaspeți=bath, Camera lui Andrei=-, Holul de la etaj=hall, Baia mare=bath, Mansardă=-, Birou mansardă=office, Curtea din spate=outdoors",
  tr: "Mutfak balkonu=outdoors, Yatak odası banyosu=bath, Ebeveyn banyosu=bath, Misafir odası=-, Misafir tuvaleti=bath, Giriş katı=-, Giriş katı banyosu=bath, Salon mutfak=living, Merdiven altı dolabı=storage, Spor salonu=gym, Çocuk odasında=bedroom, Ayşe'nin odası=-, Bodrum=-, Kış bahçesi=-",
  ru: "Детская ванная=bath, Кухня-гостиная=living, Балкон в спальне=outdoors, Гостевой санузел=bath, Гостевая комната=-, В спальне=bedroom, На кухне=kitchen, Шкаф в коридоре=storage, С/У=bath, Спортивный зал=gym, Зимний сад=-, Комната Маши=-, Кухонная вытяжка=-, Подвал=-, Ванная у спальни=bath",
  uk: "Дитяча ванна=bath, Кухня-вітальня=living, Балкон у спальні=outdoors, Гостьова кімната=-, На кухні=kitchen, Шафа в коридорі=storage, Санвузол для гостей=bath, Кімната Олі=-, Горище=-, Подвір'я=outdoors, Зимовий сад=-, Ґанок=outdoors, Літня кухня=kitchen",
  el: "Μπάνιο κρεβατοκάμαρας=bath, Μπαλκόνι κουζίνας=outdoors, Σαλόνι κουζίνα=living, Ξενώνας=-, Δωμάτιο Μαρίας=-, Στο σαλόνι=living, Υπόγειο=-, Παιδικό μπάνιο=bath, Σοφίτα=-, Σαλοκουζίνα=living, ΚΟΥΖΙΝΑ=kitchen, Γραφειο=office",
};
const THINGS = {   // lamps and machines, also as an id in Home Assistant
  pt: "Luz do quarto=l:lightBulb, Candeeiro da mesa de cabeceira=l:tableLamp, Aplique exterior=l:outdoorLamp, light.candeeiro_de_pe_sala=l:floorLamp, Spot do teto=l:spot, Lava-louças=m:dish, Lava e seca=m:both, Forno micro-ondas=m:micro, Secador de cabelo=m:none, Lavandaria=m:none, sensor.maquina_de_lavar_roupa=m:washer",
  cs: "Lampička u postele=l:tableLamp, Horní světlo=l:lightBulb, LED pásek pod linkou=l:list, Venkovní nástěnné světlo=l:outdoorLamp, Lustr nad stolem=l:lightBulb, Pračka se sušičkou=m:both, Sušička na ruce=m:none, sensor.mycka_stav=m:dish, Kombinovaná lednice s mrazákem=m:fridge",
  sk: "Lampa na nočnom stolíku=l:tableLamp, Horné svetlo=l:lightBulb, Práčka so sušičkou=m:both, Práčovňa=m:none, sensor.umyvacka_riadu=m:dish, Kombinovaná chladnička=m:fridge",
  hu: "Kültéri fali lámpa=l:outdoorLamp, Az ágy melletti asztali lámpa=l:tableLamp, Folyosó takaréklámpa=l:lightBulb, Mikrohullámú sütő=m:micro, Mosó-szárítógép=m:both, Hűtő-fagyasztó=m:fridge, Hajszárító=m:none, Mosógép helyiség=m:none, sensor.mosogatogep=m:dish",
  ro: "Veioză lângă pat=l:tableLamp, Aplică exterioară=l:outdoorLamp, Bandă LED bucătărie=l:list, Cuptor cu microunde=m:micro, Uscător de păr=m:none, Mașină de spălat vase=m:dish, Mașina de spălat cu uscător=m:both, sensor.masina_de_spalat_rufe=m:washer",
  tr: "Masanın yanındaki duvar lambası=l:wallLamp, Bahçe aydınlatması=l:outdoorLamp, Şerit LED=l:list, Duvar ısıtıcısı=l:lightBulb, Çamaşır kurutma makinesi=m:dryer, Kurutmalı çamaşır makinesi=m:both, Çamaşır makinesi odası=m:none, Mikrodalga fırın=m:micro, sensor.bulasik_makinesi=m:dish",
  ru: "Бра у кровати=l:wallLamp, Уличный настенный светильник=l:outdoorLamp, light.torsher_v_gostinoi=l:floorLamp, light.nastolnaia_lampa=l:tableLamp, Люстра над столом=l:lightBulb, Подсветка кухни=l:list, Стирально-сушильная машина=m:both, Стиральная машина с сушкой=m:both, Сушилка для белья=m:none, sensor.stiralnaia_mashina=m:washer, sensor.posudomoechnaia_mashina=m:dish, Фен=m:none",
  uk: "Бра біля ліжка=l:wallLamp, Ліхтар у саду=l:outdoorLamp, light.torsher=l:floorLamp, Пральна машина з сушкою=m:both, Пральня=m:none, Сушарка для білизни=m:none, sensor.pralna_mashina=m:washer",
  el: "Απλίκα εξωτερική=l:outdoorLamp, Φωτιστικό οροφής=l:lightBulb, Φούρνος μικροκυμάτων=m:micro, Πλυντήριο-στεγνωτήριο=m:both, Πλυντήριο πιάτων=m:dish, sensor.plunterio_rouchon=m:washer, Στεγνωτήρας μαλλιών=m:none",
};
const wrong = (table, ask, want = (w) => w) => Object.entries(table).flatMap(([w, l]) => l.split('|').filter((n) => ask(n) !== want(w)).map((n) => `${n}: ${ask(n)}, not ${w}`));

test('every file is one of the nine, and every language has rooms, lamps and machines', async () => {
  assert.deepEqual((await readdir(new URL('names/', base))).sort(), CODES.map((c) => c + '.json').sort());
  for (const c of CODES) { const d = JSON.parse(await readFile(new URL(`names/${c}.json`, base), 'utf8')); for (const [part, n] of [['rooms', 14], ['lamps', 9], ['machines', 9]]) assert.equal(Object.keys(d[part]).length, n, `${c} ${part}`); }
});
for (const c of CODES) test(`${c}: rooms, lamps and machines`, async () => {
  await loadNames(home(c));
  assert.deepEqual(wrong(ROOMS[c], (n) => useByName(n) || 'unknown'), []); assert.deepEqual(wrong(LAMPS[c], (n) => lamp(n), (w) => FAM[w] || w), []); assert.deepEqual(wrong(MACHINES[c], machine), []);
  for (const row of MORE[c].split(', ')) { const [n, w] = row.split('='); assert.equal(useByName(n) || '-', w, n); }
  for (const row of THINGS[c].split(', ')) { const [, n, part, w] = /^(.*)=(.):(.*)$/.exec(row); assert.equal(part === 'l' ? lamp(n) : machine(n), w, n); }
});
test('a word that means something else in another country changes nothing there', async () => {
  const names = ['Cama', 'Sala', 'Sala giochi', 'Baie vitrée', 'Baie', 'Hol', 'Depo', 'Salon', 'Quarto', 'Pracovna', 'Hala', 'Bra', 'Fan', 'Living', 'Closet', 'Dressing room', 'Hall Closet', 'Camera degli ospiti'], ask = (n) => [useByName(n), targetValue(n, 'x').type, lamp(n), machine(n)].join();
  await loadNames(home('en', 'US')); const before = names.map(ask); assert.equal(useByName('Baie vitrée'), null);
  for (const c of ['sv', 'de', 'nl', 'fr', 'es', 'it', 'pl', 'da', 'nb', 'fi']) for (const land of ['PT', 'RO', 'TR', 'CZ']) { asked = []; assert.equal(loadNames(home(c, land)), null); assert.deepEqual(asked, []); assert.deepEqual(names.map(ask), before, c); }
  await loadNames(home('ro')); assert.equal(useByName('Baie'), 'bath'); await loadNames(home('fr')); assert.equal(useByName('Baie'), null, 'and it is forgotten when the home speaks something else');
});
test('English names still work in a home that has words of its own', async () => {
  for (const land of ['PT', 'BR', 'CZ', 'SK', 'HU', 'RO', 'TR', 'RU', 'UA', 'GR']) {
    await loadNames(home('en', land)); assert.equal(homeWords().length, 1, land);
    for (const [n, w] of Object.entries({ Kitchen: 'kitchen', 'Living room': 'living', 'Hall Closet': 'storage', Hall: 'hall', 'Dressing room': null, Garage: 'garage', Terrace: 'outdoors', Office: 'office' })) assert.equal(useByName(n), w, `${land} ${n}`);
    assert.equal(lamp('Floor lamp'), 'floorLamp'); assert.equal(machine('Dishwasher'), 'dish');
  }
});
test('which files a home needs: its languages, and the country only beside English', () => {
  assert.deepEqual(nameCodes(home('pt-BR', 'BR')), ['pt']); assert.deepEqual(nameCodes(home('en-GB', 'GR')), ['el']); assert.deepEqual(nameCodes({ language: 'ru', config: { language: 'uk', country: 'UA' } }), ['ru', 'uk']);
  assert.deepEqual(nameCodes(home('sv', 'TR')), []); assert.deepEqual(nameCodes(home('en', 'SE')), []); assert.deepEqual(nameCodes({}), []); assert.deepEqual(nameCodes(null), []);
});
test('fetched once, asked for again when it did not come, and the card is told to draw again', async () => {
  await loadNames(home('en')); asked = []; gone = true; const { homeWords: now, loadNames: load, said: says } = await import(new URL('home-words.js?again', base));
  assert.equal(await load(home('tr')), false); assert.equal(says('rooms', 'Mutfak'), null); gone = false; const first = load(home('tr')); assert.equal(load(home('tr')), first, 'the same wait for everybody'); assert.equal(await first, true); assert.equal(load(home('tr')), null);
  assert.equal(says('rooms', 'Mutfak').kind, 'kitchen'); assert.equal(now().length, 1); assert.equal(asked.length, 2); assert.equal(load(null), null);
  const slow = load(home('el')); load(home('en')); assert.equal(await slow, false); assert.equal(now().length, 0, 'the home that was asked for last counts');
  assert.equal(await loadLanguage(home('en', 'CZ')), true); assert.equal(await loadLanguage(home('en', 'CZ')), false); assert.equal(await loadLanguage(home('en', 'US')), false);
});
test('light, heat and the shape of a lamp follow, and a lamp keeps the place its owner gave it', async () => {
  await loadNames(home('ru')); assert.equal(targetValue('Кухня', 'x').lx, 150); assert.equal(targetValue('Ванная', 'x').lx, 200); assert.equal(targetValue('Балкон', 'x').lx, 100); assert.equal(said('rooms', 'Кухня').kind, 'kitchen');
  const uses = (...names) => roomUses({ _data: { room: names.map((nameLabel, i) => ({ id: 'r' + i, nameLabel, box: [0, 0, 4, 4], y: 0 })), object: [], planItems: {} } });
  assert.deepEqual(uses('Кухня-гостиная', 'Лоджия', 'Подвал'), { r0: { use: 'living', kitchen: true }, r1: { use: 'outdoors', kitchen: false }, r2: { use: null, kitchen: false } });
  assert.equal(lamp('Торшер', 'roof'), 'lightBulb'); assert.equal(lamp('Торшер', 'floor'), 'floorLamp');
  assert.equal(thingIn('Холодильник', 'fridge'), true); await loadNames(home('en')); assert.equal(thingIn('Холодильник', 'fridge'), false, 'an answer is not remembered in another language');
});
