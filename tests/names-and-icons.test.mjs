// What a room is by the icon of its area when no language here knows its name, and windows, the babysitter, washing machines, doorbells and the waste by name in more languages.
// Of every language: names that are right and names that only look like it. Nobody with these languages as a mother tongue has read them.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
globalThis.self ??= globalThis; globalThis.location ??= new URL("http://localhost/"); globalThis.document ??= { createElement: () => ({ getContext: () => null }) };
globalThis.fetch = async (u) => ({ ok: true, json: async () => JSON.parse(await readFile(new URL(String(u).split("?")[0]), "utf8")) });
const at = (f) => import("../custom_components/windowlit/www/windowlit/fn/" + f);
const { loadNames, nameCodes } = await at("home-words.js"), { areaRows } = await at("plan-from-areas.js"), { useByIcon, useByArea } = await at("area-icon.js"), { roomUses, useByName, useOfRoom } = await at("room-use.js"), { targetValue } = await at("light-level.js"), { roomChoices, betterRoom } = await at("furnish-suggestions.js");
const { windowName } = await at("door-type.js"), { isSitter } = await at("home-state.js"), { bells } = await at("away.js"), { AUTO, AUTO_MORE } = await at("bin-name.js"), { machineOf } = await at("name-words.js"), { priceUnit } = await at("system/price-list.js"), { powerPriceFmt } = await at("ui/price-bars.js"), { t } = await at("lang.js");

// The right names, those that only look like it, and the ids of both where the id is what is read.
const NAMES = {
  window: {
    pt: ["Janela da cozinha|Janela do quarto|Janelas sala|Claraboia|Janela junto à porta", "Porta da varanda|Estore da janela|Cortina janela sala|Robô limpa janelas|Porta da frente|Janeiro|Portão"],
    cs: ["Okno v kuchyni|Okno ložnice|Střešní okno|Okna obývák|Okno u dveří", "Dveře na balkon|Roleta okno kuchyně|Žaluzie na okně|Robot na mytí oken|Vchodové dveře|Okolí domu|Brána"],
    sk: ["Okno v kuchyni|Okno spálňa|Strešné okno|Okná obývačka|Okno pri dverách", "Dvere na balkón|Roleta okno kuchyňa|Žalúzie na okne|Robot na umývanie okien|Vchodové dvere|Okolie domu|Brána"],
    hu: ["Konyhai ablak|Hálószoba ablak|Tetőablak|Nappali ablaka|Ajtó melletti ablak", "Bejárati ajtó|Ablak redőny|Ablaktisztító robot|Függöny ablak|Erkélyajtó|Ablaktörlő|Garázskapu"],
    ro: ["Fereastra bucătărie|Fereastră dormitor|Geam baie|Ferestre living|Fereastra de lângă ușă", "Ușa de la intrare|Jaluzele fereastra dormitor|Perdea geam|Robot curățat geamuri|Poarta|Geamandura|Ușa balcon"],
    tr: ["Mutfak penceresi|Yatak odası pencere|Çatı penceresi|Salon pencereleri|Kapı yanındaki pencere", "Balkon kapısı|Pencere perdesi|Pencere panjuru|Pencere temizleme robotu|Giriş kapısı|Pençe|Garaj kapısı"],
    ru: ["Окно на кухне|Окно в спальне|Окна гостиная|Форточка|Окно у двери", "Дверь на балкон|Штора на окне|Робот для мойки окон|Жалюзи окно|Входная дверь|Окончание стирки|Ворота"],
    uk: ["Вікно на кухні|Вікно спальня|Вікна вітальня|Кватирка|Вікно біля дверей", "Двері на балкон|Штора на вікні|Робот для миття вікон|Жалюзі вікно|Вхідні двері|Вік дитини|Ворота"],
    el: ["Παράθυρο κουζίνας|Παράθυρο υπνοδωματίου|Παράθυρα σαλονιού|Φεγγίτης|Παράθυρο δίπλα στην πόρτα", "Πόρτα εισόδου|Κουρτίνα παράθυρο|Ρολό παραθύρου|Ρομπότ καθαρισμού παραθύρων|Μπαλκονόπορτα|Πόρτα γκαράζ|Παραθυρεοειδής"],
  },
  sitter: {
    pt: ["Modo babá|Babá em casa|Modo ama|Modo babysitter", "Luz da babá|Quarto da babá|Babá wifi|Ama|Monitor de bebé|Baba ghanoush", "modo_baba|baba_em_casa|modo_ama|modo_babysitter", "luz_da_baba|quarto_da_baba|baba_wifi|ama|monitor_de_bebe|baba_ghanoush"],
    cs: ["Hlídání dětí|Režim chůva|Chůva doma|Hlídačka dětí", "Hlídání domu|Hlídání|Lampa chůva|Chůvička|Pokoj chůvy|Dětský pokoj", "hlidani_deti|rezim_chuva|chuva_doma|hlidacka_deti", "hlidani_domu|hlidani|lampa_chuva|chuvicka|pokoj_chuvy|detsky_pokoj"],
    sk: ["Opatrovateľka|Režim opatrovateľky|Stráženie detí|Pestúnka doma", "Stráženie domu|Stráženie|Lampa opatrovateľka|Izba opatrovateľky|Detská izba|Opatrovanie", "opatrovatelka|rezim_opatrovatelky|strazenie_deti|pestunka_doma", "strazenie_domu|strazenie|lampa_opatrovatelka|izba_opatrovatelky|detska_izba|opatrovanie"],
    hu: ["Bébiszitter|Bébiszitter mód|Bébicsősz itthon|Gyermekfelügyelet mód", "Bébiszitter lámpa|Bébiőr|Gyerekszoba|Szülői felügyelet|Felügyelet|Bébiszitter szoba", "bebiszitter|bebiszitter_mod|bebicsosz_itthon|gyermekfelugyelet_mod", "bebiszitter_lampa|bebior|gyerekszoba|szuloi_felugyelet|felugyelet|bebiszitter_szoba"],
    ro: ["Bona|Mod bonă|Bona acasă|Mod babysitter", "Lampa bonei|Camera bonei|Bonus|Bon|Camera copiilor|Bona wifi", "bona|mod_bona|bona_acasa|mod_babysitter", "lampa_bonei|camera_bonei|bonus|bon|camera_copiilor|bona_wifi"],
    tr: ["Bebek bakıcısı|Bebek bakıcısı modu|Bakıcı evde|Çocuk bakıcısı", "Bakıcı lambası|Bakıcı odası|Bebek odası|Bebek telsizi|Bakım modu|Bakıcı", "bebek_bakicisi|bebek_bakicisi_modu|bakici_evde|cocuk_bakicisi", "bakici_lambasi|bakici_odasi|bebek_odasi|bebek_telsizi|bakim_modu|bakici"],
    ru: ["Няня|Режим няни|Няня дома|Режим няня", "Лампа няни|Комната няни|Радионяня|Видеоняня|Детская|Няня wifi", "niania|rezhim_niani|niania_doma|rezhim_niania", "lampa_niani|komnata_niani|radioniania|videoniania|detskaia|niania_wifi"],
    uk: ["Няня|Режим няні|Няня вдома|Режим няня", "Лампа няні|Кімната няні|Радіоняня|Відеоняня|Дитяча|Няня wifi", "niania|rezhim_niani|niania_vdoma|rezhim_niania", "lampa_niani|kimnata_niani|radioniania|videoniania|ditiacha|niania_wifi"],
    el: ["Νταντά|Λειτουργία νταντάς|Νταντά στο σπίτι|Μπέιμπι σίτερ", "Φως νταντάς|Δωμάτιο νταντάς|Παιδικό δωμάτιο|Ενδοεπικοινωνία μωρού|Νταντά wifi|Λειτουργία", "ntanta|leitourgia_ntantas|ntanta_sto_spiti|mpeimpi_siter", "phos_ntantas|domatio_ntantas|paidiko_domatio|endoepikoinonia_morou|ntanta_wifi|leitourgia"],
  },
  washer: {
    bg: ["Пералня|Перална машина|Пералнята в мазето", "Перално помещение|Съдомиялна машина|Сушилня|Прах за пране|Кош за пране|Парно"],
    hr: ["Perilica rublja|Perilica|Stroj za pranje rublja", "Perilica posuđa|Praonica|Košara za rublje|Sušilica rublja|Perilica suđa|Prašak"],
    sl: ["Pralni stroj|Pralni stroj klet|Poraba pralnega stroja", "Pomivalni stroj|Pralnica|Košara za perilo|Sušilni stroj|Pralni prašek|Sesalni stroj"],
    lt: ["Skalbyklė|Skalbimo mašina|Skalbimo mašinos galia", "Indaplovė|Skalbyklos kambarys|Skalbinių krepšys|Džiovyklė|Skalbimo milteliai|Kavos mašina"],
    lv: ["Veļas mašīna|Veļas mazgājamā mašīna|Veļasmašīna", "Trauku mazgājamā mašīna|Veļas telpa|Veļas grozs|Veļas žāvētājs|Veļas pulveris|Kafijas mašīna"],
    et: ["Pesumasin|Pesumasina võimsus|Pesumasin keldris", "Nõudepesumasin|Pesuruum|Pesukorv|Pesukuivati|Pesupulber|Kohvimasin"],
    ca: ["Rentadora|Màquina de rentar|Rentadora soterrani", "Rentaplats|Cistell de la roba|Assecadora|Rentamans|Màquina de rentar plats|Habitació de la rentadora"],
    zh: ["洗衣机|滚筒洗衣机|阳台洗衣机功率", "洗衣房|洗碗机|洗衣液|洗衣机房|烘干机|洗衣篮"],
    ja: ["洗濯機|ドラム式洗濯機|洗濯乾燥機", "食器洗い機|洗濯室|洗濯かご|洗濯物|乾燥機|洗濯洗剤"],
    ko: ["세탁기|드럼세탁기|세탁기 전력", "식기세척기|세탁실|세탁소|건조기|세탁물|세탁 바구니"],
    he: ["מכונת כביסה|מכונת הכביסה|מכונת כביסה במרתף", "מדיח כלים|חדר כביסה|סל כביסה|מייבש כביסה|מכונת קפה|אבקת כביסה"],
  },
  ring: {
    bg: ["Звънец|Входен звънец", "Училищен звънец|Телефонен звънец|Тих звънец|Звънец батерия|Звънене|Входна врата", "zvnets|vkhoden_zvnets", "uchilishchen_zvnets|telefonen_zvnets|tikh_zvnets|zvnets_bateriia|zvnene|vkhodna_vrata"],
    hr: ["Zvono na vratima|Zvono", "Školsko zvono|Zvono telefona|Zvono baterija|Tiho zvono|Zvonik|Ulazna vrata", "zvono_na_vratima|zvono", "skolsko_zvono|zvono_telefona|zvono_baterija|tiho_zvono|zvonik|ulazna_vrata"],
    sl: ["Hišni zvonec|Zvonec", "Šolski zvonec|Telefonski zvonec|Zvonec baterija|Tihi zvonec|Zvonik|Vhodna vrata", "hisni_zvonec|zvonec", "solski_zvonec|telefonski_zvonec|zvonec_baterija|tihi_zvonec|zvonik|vhodna_vrata"],
    lt: ["Durų skambutis|Lauko skambutis", "Praleistas skambutis|Telefono skambutis|Skambutis|Durų skambutis baterija|Mokyklos skambutis|Lauko durys", "duru_skambutis|lauko_skambutis", "praleistas_skambutis|telefono_skambutis|skambutis|duru_skambutis_baterija|mokyklos_skambutis|lauko_durys"],
    lv: ["Durvju zvans|Zvans pie durvīm", "Neatbildēts zvans|Tālruņa zvans|Zvans|Durvju zvans baterija|Skolas zvans|Ārdurvis", "durvju_zvans|zvans_pie_durvim", "neatbildets_zvans|talruna_zvans|zvans|durvju_zvans_baterija|skolas_zvans|ardurvis"],
    et: ["Uksekell|Uksekella", "Kell|Koolikell|Uksekell aku|Vaikne uksekell|Äratuskell|Välisuks", "uksekell|uksekella", "kell|koolikell|uksekell_aku|vaikne_uksekell|aratuskell|valisuks"],
    ca: ["Timbre de la porta|Visitant", "Timbre de l'escola|Porta|Timbre bateria|Porta principal|Tambor|Telèfon", "timbre_de_la_porta|visitant", "timbre_de_l_escola|porta|timbre_bateria|porta_principal|tambor|telefon"],
    zh: ["门铃|門鈴", "门铃电池|静音门铃|铃声|大门|手机铃声|访客网络", "men_ling|men_ling", "men_ling_dian_chi|jing_yin_men_ling|ling_sheng|da_men|shou_ji_ling_sheng|fang_ke_wang_luo"],
    ja: ["ドアベル|玄関チャイム|インターホン|呼び鈴", "ドアベル電池|学校チャイム|玄関ドア|電話ベル|ドア|チャイム", "toaheru|xuan_guan_tiyaimu|intahon|hu_hiling", "toaherudian_chi|xue_xiao_tiyaimu|xuan_guan_toa|dian_hua_heru|toa|tiyaimu"],
    ko: ["초인종|도어벨|현관 벨", "초인종 배터리|학교 벨|전화 벨|현관문|벨트|무음 초인종", "coinjong|doeobel|hyeongwan_bel", "coinjong_baeteori|haggyo_bel|jeonhwa_bel|hyeongwanmun|belteu|mueum_coinjong"],
    he: ["פעמון|פעמון דלת|פעמון הדלת", "פעמון שקט|פעמון סוללה|דלת כניסה|פעמון בית ספר|טלפון|שער", "p_mvn|p_mvn_dlt|p_mvn_hdlt", "p_mvn_shqt|p_mvn_svllh|dlt_knysh|p_mvn_byt_spr|tlpvn|sh_r"],
  },
  waste: {
    bg: ["Сметосъбиране|Извозване на боклука", "Кофа за боклук пълна|Боклук|Отпадъчна вода|Сметка|Спам|Капак кофа", "smetosbirane|izvozvane_na_bokluka", "kofa_za_bokluk_plna|bokluk|otpadchna_voda|smetka|spam|kapak_kofa"],
    hr: ["Odvoz smeća|Prikupljanje otpada", "Kanta za smeće puna|Smeće|Otpadna voda|Spam|Poklopac|Odvoz djece", "odvoz_smeca|prikupljanje_otpada", "kanta_za_smece_puna|smece|otpadna_voda|spam|poklopac|odvoz_djece"],
    sl: ["Odvoz smeti|Zbiranje odpadkov", "Koš za smeti poln|Smeti|Odpadna voda|Smetana|Spam|Odvoz otrok", "odvoz_smeti|zbiranje_odpadkov", "kos_za_smeti_poln|smeti|odpadna_voda|smetana|spam|odvoz_otrok"],
    lt: ["Šiukšlių išvežimas|Atliekų surinkimas", "Šiukšlių dėžė pilna|Šiukšlės|Nuotekos|Spam|Dangtis|Vandens surinkimas", "siuksliu_isvezimas|atlieku_surinkimas", "siuksliu_deze_pilna|siuksles|nuotekos|spam|dangtis|vandens_surinkimas"],
    lv: ["Atkritumu izvešana|Atkritumu savākšana", "Atkritumu tvertne pilna|Atkritumi|Notekūdeņi|Spam|Vāks|Ūdens savākšana", "atkritumu_izvesana|atkritumu_savaksana", "atkritumu_tvertne_pilna|atkritumi|notekudeni|spam|vaks|udens_savaksana"],
    et: ["Prügivedu|Jäätmevedu", "Prügikast täis|Prügi|Reovesi|Spämm|Kaas|Koolivedu", "prugivedu|jaatmevedu", "prugikast_tais|prugi|reovesi|spamm|kaas|koolivedu"],
    ca: ["Recollida d'escombraries|Recollida de residus", "Cubell ple|Escombraries|Aigües residuals|Correu brossa|Tapa|Recollida de nens", "recollida_d_escombraries|recollida_de_residus", "cubell_ple|escombraries|aigues_residuals|correu_brossa|tapa|recollida_de_nens"],
    zh: ["垃圾收集|垃圾清运|垃圾收運", "垃圾桶满|垃圾邮件|垃圾|垃圾处理器|快递收集|污水", "la_ji_shou_ji|la_ji_qing_yun|la_ji_shou_yun", "la_ji_tong_man|la_ji_you_jian|la_ji|la_ji_chu_li_qi|kuai_di_shou_ji|wu_shui"],
    ja: ["ごみ収集|ゴミの日|ゴミ出し", "ゴミ箱満杯|迷惑メール|ゴミ箱|生ごみ処理機|郵便収集|下水", "komishou_ji|kominori|komichu_si", "komixiang_man_bei|mi_huo_meru|komixiang|sheng_komichu_li_ji|you_bian_shou_ji|xia_shui"],
    ko: ["쓰레기 수거|분리수거|재활용 수거", "쓰레기통 가득|쓰레기통|스팸|음식물 처리기|택배 수거|하수", "sseuregi_sugeo|bunrisugeo|jaehwalyong_sugeo", "sseuregitong_gadeug|sseuregitong|seupaem|eumsigmul_ceorigi|taegbae_sugeo|hasu"],
    he: ["פינוי אשפה|איסוף אשפה|פינוי זבל", "פח מלא|פח אשפה|ספאם|מי ביוב|מכסה הפח|איסוף ילדים", "pynvy_shph|ysvp_shph|pynvy_zbl", "pkh_ml|pkh_shph|spm|my_byvb|mksh_hpkh|ysvp_yldym"],
  },
};
const S = (id, attributes = {}) => ({ [id]: { state: "off", attributes } });
const ASK = {
  window: (n) => windowName({ _hass: { states: S("x", { friendly_name: n }) } }, "x"), washer: (n) => machineOf(n) === "washer",
  sitter: (n, id) => { const a = isSitter("input_boolean." + id, ""), b = isSitter("input_boolean.helper", n); assert.equal(a, b, n); return a; },
  ring: (n, id) => bells({ states: S("binary_sensor." + id), entities: {} }).length === 1, waste: (n, id) => AUTO.test("binary_sensor." + id) || AUTO_MORE.test("binary_sensor." + id),
};
for (const [what, langs] of Object.entries(NAMES)) test(`${what}: found by name in ${Object.keys(langs).length} languages, and not by a name that only looks like it`, async () => {
  for (const [l, [yes, no, yesId = "", noId = ""]] of Object.entries(langs)) {
    await loadNames({ language: l, config: {} }); const say = (list, ids) => list.split("|").filter((n, i) => ASK[what](n, ids.split("|")[i]));
    assert.deepEqual(say(yes, yesId), yes.split("|"), l); assert.deepEqual(say(no, noId), [], l); assert.ok(no.split("|").length >= 5);
  }
  await loadNames({ language: "en", config: {} });
});
test("a word of one home is forgotten in another", async () => {
  await loadNames({ language: "cs", config: {} }); assert.equal(isSitter("input_boolean.hlidani_deti", ""), true); assert.equal(ASK.window("Janela da cozinha"), false);
  await loadNames({ language: "sv", config: {} }); assert.equal(isSitter("input_boolean.hlidani_deti", ""), false); assert.equal(machineOf("洗濯機"), "");
  assert.deepEqual([nameCodes({ language: "en", config: { country: "JP" } }), nameCodes({ language: "zh-Hans", config: {} }), nameCodes({ language: "sv", config: { country: "BG" } })], [["ja"], ["zh"], []]);
});

const N = { sv: ["Kök", "Sovrum", "Badrum", "Vardagsrum"], bg: ["Кухня", "Спалня", "Баня", "Хол"], hr: ["Kuhinja", "Spavaća soba", "Kupaonica", "Dnevni boravak"], sl: ["Kuhinja", "Spalnica", "Kopalnica", "Dnevna soba"], lt: ["Virtuvė", "Miegamasis", "Vonia", "Svetainė"], lv: ["Virtuve", "Guļamistaba", "Vannas istaba", "Dzīvojamā istaba"], et: ["Köök", "Magamistuba", "Vannituba", "Elutuba"], ca: ["Cuina", "Dormitori", "Bany", "Sala d'estar"], zh: ["厨房", "卧室", "浴室", "客厅"], ja: ["キッチン", "寝室", "浴室", "リビング"], ko: ["주방", "침실", "욕실", "거실"], he: ["מטבח", "חדר שינה", "חדר אמבטיה", "סלון"] };
const WANT = ["kitchen", "bedroom", "bath", "living"], ICON = ["mdi:silverware-fork-knife", "mdi:bed", "mdi:shower", "mdi:sofa"];
const home = (language, names, icons) => ({ language, areas: Object.fromEntries(names.map((name, i) => ["a" + i, { area_id: "a" + i, name, icon: icons[i] || null }])), states: {}, entities: {}, devices: {}, floors: {}, config: {} });
test("the icon of an area says what the room is, in twelve languages", async () => {
  for (const [l, names] of Object.entries(N)) { const h = home(l, names, ICON); await loadNames(h); assert.deepEqual(areaRows(h).rows.map((r) => r.use), WANT, l); }
  await loadNames({ language: "en", config: {} });
});
test("the name goes before the icon, and an icon that means many things says nothing", () => {
  const h = home("sv", ["Kök", "Garage", "Leo", "Kajutan", "Hemma", "Verandan", "Balkong mot söder"], ["mdi:bed", "mdi:sofa", "mdi:bed-outline", "mdi:home", "mdi:door", "mdi:sofa", null]);
  assert.deepEqual(areaRows(h).rows.map((r) => r.use), ["kitchen", "garage", "bedroom", null, null, "outdoors", "outdoors"]);
  for (const i of ["mdi:home", "mdi:door", "mdi:lightbulb", "mdi:stairs-down", "mdi:car", "mdi:flower", "mdi:star", "mdi:bed-", "hass:bed", "bed", "", null, undefined, "mdi:constructor"]) assert.equal(useByIcon(i), null, String(i));
});
test("a drawn room: what the drawing says, the name, the icon, then what stands there", () => {
  const room = (id, nameLabel, more) => ({ id, nameLabel, box: [0, 0, 4, 4], y: 0, ...more }), areas = { a: { area_id: "a", icon: "mdi:bed" }, b: { area_id: "b", icon: "mdi:balcony" }, c: { area_id: "c", icon: "mdi:stove" }, e: { area_id: "e", icon: "mdi:home" } };
  const k = { _hass: { areas }, _data: { regions: { a: "r0", b: "r1", c: "r3", e: "r4" }, object: [], planItems: {}, room: [room("r0", "寝室"), room("r1", "Rum"), room("r2", "Eget", { area_id: "c" }), room("r3", "Uterum", { outdoor: true }), room("r4", "Kajutan"), room("r5", "Sovrum", { area_id: "c" })] } }, U = roomUses(k);
  assert.deepEqual(Object.values(U).map((u) => u.use), ["bedroom", null, "kitchen", "outdoors", null, "bedroom"]); assert.equal(U.r2.kitchen, true); assert.equal(useOfRoom(k, k._data.room[0]), "bedroom"); assert.equal(useByArea(null, null, null), null);
  const one = (furniture) => roomUses({ ...k, _data: { ...k._data, room: [k._data.room[0]], planItems: { f: { type: furniture, x: 2, z: 2, y: 0 } } } }).r0.use; assert.equal(one("sofa"), "bedroom", "the icon somebody chose goes before a sofa");
});
test("the light and the suggestions for a room follow its icon, and never against its name", () => {
  assert.equal(targetValue("寝室", "x", {}, null, "bedroom").lx, targetValue("Bedroom", "x").lx); assert.equal(targetValue("Kök", "x", {}, null, "bedroom").lx, targetValue("Kök", "x").lx); assert.equal(targetValue("寝室", "x", {}, "kitchen", "bedroom").lx, 150); assert.equal(targetValue("寝室", "x").lx, 100);
  for (const use of ["bath", "laundry", "office", "hall", "living", "stairs", "gym", "garage", "storage"]) assert.notEqual(targetValue("寝室", "x", {}, null, use).type, "room", use);
  const types = Object.fromEntries("bed wardrobe kitchenRow fridge sofa".split(" ").map((x) => [x, { shelf: true }])); assert.deepEqual(roomChoices({ nameLabel: "寝室" }, types, "bedroom"), ["bed", "wardrobe"]); assert.deepEqual(roomChoices({ nameLabel: "Kök" }, types, "bedroom"), ["kitchenRow", "fridge"]); assert.deepEqual(roomChoices({ nameLabel: "寝室" }, types), []);
  const A = { id: "a", nameLabel: "浴室", box: [0, 0, 2, 2] }, B = { id: "b", nameLabel: "客厅", box: [2, 0, 6, 4] }; assert.equal(betterRoom("sofa", [A, B], A), null); assert.equal(betterRoom("sofa", [A, B], A, (r) => ({ a: "bath", b: "living" })[r.id]), B);
});

test("one of a thing is said as one", async () => {
  const h = { language: "en" }, say = (s, v) => t(h, s, v), sv = JSON.parse(await readFile(new URL("../../lang/sv.json", import.meta.url), "utf8").catch(() => readFile(new URL("../custom_components/windowlit/lang/sv.json", import.meta.url), "utf8")));
  assert.equal(say("Tied to {n} things", { n: 1 }), "Tied to 1 thing"); assert.equal(say("Tied to {n} things", { n: 2 }), "Tied to 2 things"); assert.equal(say("{n} rooms", { n: 1 }), "1 room"); assert.equal(say("All {n} lights off", { n: 1 }), "The light is off");
  assert.equal(say("{a} walls, {b} rooms, {c} doors and windows.", { a: 4, b: 1, c: 1 }), "Walls: 4, rooms: 1, doors and windows: 1.");
  assert.deepEqual(sv["{n} sensors not responding"], ["{n} sensor svarar inte", "{n} sensorer svarar inte"]);
  const source = await readFile(new URL("../custom_components/windowlit/www/windowlit/fn/lang.js", import.meta.url), "utf8"), P = JSON.parse(source.match(/const PLURAL = (\{.*?\});/)[1]);
  for (const [k, l] of Object.entries(P)) { assert.equal(l.length, 2, k); assert.deepEqual([...l[0].matchAll(/\{\w+\}/g)].map(String).filter((x) => x !== "{n}"), [...l[1].matchAll(/\{\w+\}/g)].map(String).filter((x) => x !== "{n}"), k); }
});

test("opening contacts keep the class and ambiguous ones keep a neutral name", async () => {
  const { sensorKind, itemsIcon } = await at("item-names.js"), { watch } = await at("away.js");
  const id = "binary_sensor.x";
  try {
    for (const [language, [yes]] of Object.entries(NAMES.window)) {
      await loadNames({ language, config: {} });
      const name = yes.split("|")[0];
      for (const [dc, label, expected] of [["opening", name, "window"], ["door", name, "door"], ["window", "Door", "window"], ["opening", "X71", "opening"]]) {
        const h = { states: S(id, { device_class: dc, friendly_name: label }), entities: {} };
        assert.equal(sensorKind(label, dc), expected + " sensor", language);
        assert.equal(itemsIcon({ _hass: h }, { ent: id }), dc === "door" ? "fonster-oppet" : ({ window: "fonster-oppet", opening: "" })[expected]);   // the icon shows what it sits on, the words what Home Assistant calls it
        assert.equal(watch(h, { openings: [id] }).doors[0].kind, expected);
      }
    }
  } finally { await loadNames({ language: "en", config: {} }); }
});
