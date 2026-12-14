// Funktionsmoduler för sg-hus-3d (PLAN-3D fas 0).
// Varje funktion har metadata här och en egen modul i fn/<id>.js som laddas först när funktionen slås på.
// Modulens kontrakt: export default { start(ctx), uppdatera(hass), tidpunkt(t), stopp() } (alla valfria).
// Valen per skärm sparas i HA (frontend system data "sg_hus_skarmar"), med kopia i localStorage för offline.
//   { standard: { telefon|platta|dator: { id: bool } }, skarmar: { skarmId: { namn, typ, funktioner: { id: bool }, senast_sedd } } }
// Ordning: kortets YAML (funktioner:) > skärmens val i HA > skärmens lokala val > typens standard i HA > inbyggd standard.

export const GRUPPER = ["Överblick", "Tid", "Klimat", "Säkerhet", "Trädgård", "Planering", "Utseende"];
export const TYPER = [["telefon", "Telefon"], ["platta", "Platta"], ["dator", "Dator"]];
const KOSTNAD = { lag: "lätt", medel: "medel", hog: "tung på plattan" };

// standard: [telefon, platta, dator]
export const FUNKTIONER = [
  { id: "alltOk", namn: "Är allt OK?", grupp: "Överblick", kostnad: "lag", standard: [1, 1, 1], beskrivning: "Olåst, öppet, tänt utan rörelse, batterier, enheter som inte svarar – i klartext under huset och i 3D." },
  { id: "hemma", namn: "Hemma/borta", grupp: "Överblick", kostnad: "lag", standard: [1, 1, 1], beskrivning: "Vilka som är hemma och om bilen är hemma. Rum med rörelse lyser svagt en stund (inte vem)." },
  { id: "hitta", namn: "Hitta", grupp: "Överblick", kostnad: "lag", standard: [1, 1, 1], beskrivning: "Sök ett rum, en sak, en lampa eller en givare – kameran flyger dit och markerar. Visar bara det profilen får se." },
  { id: "ga", namn: "Gå runt", grupp: "Överblick", kostnad: "medel", standard: [1, 1, 1], beskrivning: "Stå i huset i ögonhöjd och gå mellan rummen: tryck där du vill gå (eller W A S D/pilar), dra för att titta, välj ett rum under Gå till. Minikarta i hörnet, och titta på en lampa för att tända eller släcka den. Hela väggar och innertak medan du går." },
  { id: "buss", namn: "Bussen på gatan", grupp: "Överblick", kostnad: "medel", standard: [1, 1, 1], beskrivning: "Nästa buss från hållplatsen och bussen som rullar in på gatan vid avgång. Admin kan rita bussens väg och hållplats i 3D." },
  { id: "sol", namn: "Riktig sol", grupp: "Utseende", kostnad: "lag", standard: [1, 1, 1], beskrivning: "Solen där den står just nu, åt rätt väderstreck – ljus och skuggor faller som i verkligheten." },
  { id: "arstid", kraver: ["tomt"], namn: "Årstid", grupp: "Utseende", kostnad: "lag", standard: [0, 0, 1], beskrivning: "Välj nu, vår, sommar, höst eller vinter: gräset, löven, snön och solens bana anpassar sig. En skylt säger tydligt när det inte är läget just nu." },
  { id: "vader", namn: "Väder", grupp: "Klimat", kostnad: "hog", standard: [0, 1, 1], beskrivning: "Regn och snöfall, träd som rör sig i vinden, molnighet och utetemperaturen på fasaden." },
  { id: "klimat", system: "varme", namn: "Klimat inne", grupp: "Klimat", kostnad: "lag", standard: [0, 1, 1], beskrivning: "Temperatur och fukt i varje rum. Knappen Värmekarta färgar golven efter temperaturen, med siffran i varje rum." },
  { id: "energi", system: "energi", namn: "Ström just nu", grupp: "Klimat", kostnad: "lag", standard: [0, 0, 1], beskrivning: "Hur mycket huset drar nu, elpriset och vilka apparater som drar ström – med effekten i 3D." },
  { id: "tid", namn: "Tidsresa", grupp: "Tid", kostnad: "medel", standard: [1, 0, 1], beskrivning: "Vad hände? Dra bakåt i tiden (24 h, 7 dygn eller en valfri dag): lampor, dörrar, lås och rörelse som de var, händelser i en lista – och solen och skuggorna vilken dag som helst. Av på plattan (barnvakter)." },
  { id: "monster", namn: "Mönster → automation", grupp: "Tid", kostnad: "lag", standard: [0, 0, 1], admin: true, beskrivning: "Letar vanor i 14 dygns historik (t.ex. hallampan tänds vardagar 06:40) och öppnar HA:s automationsredigerare förifylld. Inget sparas förrän du sparar i HA." },
  { id: "kameror", modell: true, namn: "Kameror", grupp: "Säkerhet", kostnad: "lag", standard: [0, 0, 1], beskrivning: "Var kamerorna sitter och vad de ser: en kon på marken när du öppnar listan, eller när kameran ser en person, ett fordon eller ett djur. Följer Tidsresan. Bild och live bara för admin." },
  { id: "robotar", modell: true, namn: "Robotar", grupp: "Överblick", kostnad: "lag", standard: [1, 0, 1], beskrivning: "Dammsugaren där den är just nu, rummet den städar och spåret från omgången – och klipparens läge (i vinterförvaring, klipper, fel). Inget styrs." },
  { id: "visa", namn: "Enheter på kartan", grupp: "Överblick", kostnad: "medel", standard: [1, 1, 1], beskrivning: "Raden \"Visa:\" – lampor, lås, sensorer m.m. som symboler och lista." },
  { id: "platser", modell: true, namn: "Genvägar till platser", grupp: "Överblick", kostnad: "lag", standard: [1, 1, 1], beskrivning: "Knappar som flyger till uteköket, altanen, uppfarten …" },
  { id: "vaxter", modell: true, namn: "Växter – namn och info", grupp: "Trädgård", kostnad: "hog", standard: [0, 0, 1], beskrivning: "Växterna syns alltid. Lagret lägger till namn, ringar, info och flytt." },
  { id: "zigbee", namn: "Zigbee-enheter", grupp: "Planering", kostnad: "medel", standard: [0, 0, 0], beskrivning: "Knappen Zigbee: var enheterna sitter." },
  { id: "flyttaLampor", namn: "Flytta lampor", grupp: "Planering", kostnad: "lag", standard: [0, 0, 1], admin: true, beskrivning: "Knappen för att flytta lampor och armaturer." },
  { id: "nat", namn: "Nätet (Wi-Fi och Zigbee)", grupp: "Planering", kostnad: "lag", standard: [0, 0, 1], admin: true, beskrivning: "Knappen Nät: Wi-Fi-nätets accesspunkter i 3D, hur de hänger ihop och hur stark länken är, vilka enheter som går via vilken – och råd om vad som blir bättre. Zigbee-nätet (länkar och signal mellan Zigbee-enheterna) nås från samma knapp när Zigbee-enheter är på. Bara läsning, inget i routern ändras." },
  { id: "sensorer", namn: "Sensorplanering", grupp: "Planering", kostnad: "lag", standard: [0, 0, 1], admin: true, beskrivning: "Var huset saknar sensorer: vattenpunkter utan läckagesensor, öppningar utan dörr/fönster-sensor och rum utan termometer – en lista att handla efter och markörer i 3D. Kameratäckning: vad kamerorna ser och inte ser och förslag på nya kameraplatser." },
  { id: "planera", namn: "Mät och tänk om", grupp: "Planering", kostnad: "lag", standard: [0, 0, 1], beskrivning: "Mät avstånd och höjd mellan två punkter i 3D. Admin kan dessutom göra utkast (Tänk om): flytta, vrida, ta bort och lägga till möbler och saker utan att huset ändras." },
  { id: "foremal", namn: "Föremål", grupp: "Planering", kostnad: "lag", standard: [1, 1, 1], beskrivning: "Möbler och saker efter verkligheten: lägg till ur byggsatsen (soffa, bord, säng, hylla, lampor …) med egna mått och färger, byt ut eller dölj modellens möbler. Lägg till lampa söker bland modeller från Govee och Zigbee2MQTT. Alla ser föremålen; bara admin kan ändra dem (Lägg till föremål, Ändra föremål)." },
  { id: "ritare", namn: "Husritaren", grupp: "Planering", kostnad: "lag", standard: [0, 0, 1], admin: true, beskrivning: "Ge rummen egna namn och koppla dem till HA:s områden – eller rita ett eget hus på ett rutnät (väggar och rum i meter) som visas i 3D i stället för modellen." },
  { id: "export", namn: "Fil och export", grupp: "Planering", kostnad: "lag", standard: [0, 0, 1], beskrivning: "Spara huset som 3D-fil (.glb) eller tvillingfil (.json) under Planera → Fil och export." },
  { id: "tips", namn: "Hjälptext", grupp: "Utseende", kostnad: "lag", standard: [1, 1, 1], beskrivning: "Raden under bilden om hur man vrider och zoomar." },
  { id: "vila", namn: "Vila och dörrklocka", grupp: "Överblick", kostnad: "lag", standard: [0, 1, 0], beskrivning: "För väggplattan: efter 2 minuter utan tryck går den tillbaka till startvyn. Klockan 22–06 dämpas skärmen och första trycket väcker den bara. När det ringer på dörren visas kameran i 30 sekunder." },
  { id: "vilavrid", namn: "Vrid huset i vila", grupp: "Överblick", kostnad: "hog", standard: [0, 0, 0], beskrivning: "Huset vrids långsamt medan skärmen vilar. Kräver Vila och dörrklocka. Står still på natten och när reducerad rörelse är vald." },
  { id: "rumsnamn", namn: "Rumsnamn i bilden", grupp: "Utseende", kostnad: "lag", standard: [1, 1, 1], beskrivning: "Rummens namn, hur många lampor som är tända och temperaturen som text i 3D-bilden. Utomhus en rad för hela huset. Högst åtta åt gången." },
  { id: "oppet", namn: "Öppna dörrar och fönster", grupp: "Överblick", kostnad: "lag", standard: [1, 1, 1], beskrivning: "En öppen dörr eller ett öppet fönster får en färgad yta i öppningen och skylten Öppen/Öppet (N13, PRODUKT-I35). Bara i nya designen." },
  { id: "visanar", namn: "Visa bara när …", grupp: "Utseende", kostnad: "lag", standard: [1, 1, 1], beskrivning: "Föremål som syns eller lever efter en entitet: julgranen vid jul, kylen som öppnas, spisen som glöder. Regler i YAML: visa_nar, levande." },
  { id: "kompass", namn: "Kompass", grupp: "Utseende", kostnad: "lag", standard: [1, 1, 1], beskrivning: "En liten kompass i bildens hörn som visar var norr är och följer kameran. Tryck på den så vrids bilden så att norr är uppåt." },
  { id: "genomvagg", namn: "Se genom väggar", grupp: "Utseende", kostnad: "medel", standard: [1, 0, 1], beskrivning: "Inomhus och nära tonas väggarna mellan dig och rummet bort, så att rummet syns. Inte medan du placerar eller inreder." },
  { id: "godnatt", namn: "God natt", grupp: "Överblick", kostnad: "lag", standard: [0, 0, 0], beskrivning: "Knappen God natt: rummen släcks ett i taget och kameran följer med. På en barnskärm bara barnets rum." },
  { id: "barnvakt", namn: "Barnvaktspanel", grupp: "Överblick", kostnad: "lag", standard: [0, 0, 0], profil: true, beskrivning: "Stora knappar för rummens lampor, TV:n och Hitta. Startas av profilen Barnvakt." },
  { id: "tomtgrans", modell: true, namn: "Tomtgränsen", grupp: "Trädgård", kostnad: "lag", standard: [0, 0, 0], beskrivning: "Fastighetsgränsen enligt Lantmäteriet med gränsrör i hörnen. Marken utanför tomten blir randig och det som står där (lekstugan, vedförrådet …) får en skylt. Jämför med Eniro och situationsplanen 1975." },
  { id: "grasmatta", modell: true, namn: "Gräsmattan", grupp: "Trädgård", kostnad: "lag", standard: [0, 0, 0], beskrivning: "Robotklipparens karta: var gräsmattan faktiskt är (ca 700 m²) och undantagen klipparen kör runt – samma karta som i trädgårdskartan." },
  { id: "omgivning", modell: true, namn: "Grannskapet", grupp: "Utseende", kostnad: "medel", standard: [0, 1, 1], beskrivning: "Grannhusen runt tomten med fasader, tak och häckar som i verkligheten, och gatlyktor som tänds när det skymmer." },
  { id: "trad", modell: true, namn: "Träd och buskar", grupp: "Utseende", kostnad: "medel", standard: [0, 1, 1], beskrivning: "Tomtens träd och tujor med riktiga former, och tall- och granskogen runt tomten som på satellitbilden. Löven följer årstiden och barrträden får snö på grenarna." },
  { id: "foto", namn: "Fotoläge", grupp: "Utseende", kostnad: "medel", standard: [0, 0, 1], beskrivning: "Vy för forumbild: fri kamera, brännvidd, skärpedjup, bild i upp till 4K och en kort film där kameran flyger runt huset eller genom dina egna vyer. Knapparna syns inte i bilden." },
  { id: "ytor", namn: "Egna ytor", grupp: "Utseende", kostnad: "lag", standard: [1, 1, 1], beskrivning: "Golv, väggar, fasad, tak och möbler med eget material eller ett foto du tar (Ta ett kort). Alla ser ytorna; bara admin kan ändra dem med knappen Ändra ytor." },
  { id: "bildlage", modell: true, namn: "Bildläge", grupp: "Utseende", kostnad: "lag", standard: [1, 1, 0], beskrivning: "Bilder av huset (dag, skymning och natt, fem vyer) med tryckbara lampor och dörrar i stället för 3D – för plattor som inte orkar. Slås på av sig själv när 3D går trögt; Visa 3D går tillbaka." },
  { id: "prestanda", namn: "Prestandamätare", grupp: "Utseende", kostnad: "lag", standard: [0, 0, 0], admin: true, beskrivning: "Bilder/s, ritanrop och trianglar i ett hörn – för att mäta på plattan." },
];
// NAV N1 (DESIGN-NAV §2–3, REGISTER NAV-2): fyra sorters val. lager = av/på i bilden (lagerpanelen); verktyg och koll = finns alltid
// (gamla av-värden och typstandarder gäller inte längre för dem – de gjorde Koll tom, granskning NAV G-1); skarm = skärmens beteende (⚙).
// Bara kortets YAML (funktioner: { id: false }) och "Dölj verktyg" (vy.dolj) tar bort ett verktyg; profilerna spärrar som förut.
const SLAG = {
  koll: ["alltOk", "hemma", "buss", "klimat", "energi", "kameror", "robotar"],
  verktyg: ["hitta", "ga", "tid", "monster", "platser", "flyttaLampor", "planera", "foremal", "ritare", "export", "foto", "ytor"],
  skarm: ["visanar", "tips", "vila", "vilavrid", "godnatt", "barnvakt", "prestanda", "bildlage"],   // bildlage kan slå till av sig själv: ett skärmval
};
const LAGERGRUPP = { visa: "hemmet", rumsnamn: "hemmet", genomvagg: "hemmet", kompass: "hemmet", tomtgrans: "tomten", grasmatta: "tomten", vaxter: "tomten", trad: "tomten", omgivning: "tomten", sol: "tid", arstid: "tid", vader: "tid", zigbee: "planera", nat: "planera", sensorer: "planera" };
for (const f of FUNKTIONER) { f.slag = Object.keys(SLAG).find((s) => SLAG[s].includes(f.id)) || "lager"; if (f.slag === "lager") f.lagerGrupp = LAGERGRUPP[f.id] || "hemmet"; }
// NAV N2 (DESIGN-NAV §2b+§9, G11/G12/G26): lagerpanelen byggs ur de här tabellerna – en ny stil eller ett nytt lager är en rad här, inget specialfall i fn/lager.js.
// GRUNDVY: rutor (en vald) som sätter flera lager. LAGERGRUPPER: ordningen i panelen. LAGER_TEXT: kort namn + en rad som alltid syns (G11).
export const GRUNDVY = [
  { id: "huset", namn: "Bara huset", ikon: "M4 11 12 4l8 7v9h-5v-6H9v6H4z", lager: { omgivning: false, trad: false } },
  { id: "tomten", namn: "Med tomten", ikon: "M12 2 6 11h3l-4 6h6v5h2v-5h6l-4-6h3z", lager: { omgivning: false, trad: true } },
  { id: "grannskap", namn: "Med grannskapet", ikon: "M1 21V11l5-4 5 4v10zm12 0V8l5-4 5 4v13zM4 15h4v4H4zm12-4h4v4h-4z", lager: { omgivning: true, trad: true } },
];
export const LAGERGRUPPER = [{ id: "hemmet", namn: "Hemmet" }, { id: "tomten", namn: "Tomten" }, { id: "tid", namn: "Tid och väder" }, { id: "planera", namn: "Planera", admin: true }];
export const LAGER_TEXT = {
  visa: ["Enheter", "Lampor, lås och givare som symboler i bilden."],
  rumsnamn: ["Rumsnamn", "Namn, tända lampor och temperatur i rummen."],
  oppet: ["Öppet", "Öppna dörrar och fönster syns som en färgad yta med skylt."],
  kompass: ["Kompass", "Visar var norr är. Tryck på den för att vrida bilden så att norr är uppåt."],
  genomvagg: ["Se genom väggar", "Väggarna framför rummet tonas bort när du är nära."],
  tomtgrans: ["Tomtgräns", "Fastighetsgränsen med gränsrör i hörnen."],
  grasmatta: ["Klippgräns", "Gräsmattan som robotklipparen kör, med undantag."],
  vaxter: ["Växter – namn och info", "Växterna syns alltid. Lagret lägger till namn, ringar, info och flytt."],
  sol: ["Riktig sol", "Ljus och skuggor efter var solen står nu."],
  arstid: ["Årstid", "Gräs, löv och snö efter vald årstid."],
  vader: ["Väder", "Regn, snö, vind och moln som ute just nu."],
  zigbee: ["Zigbee-enheter", "Var Zigbee-enheterna sitter i huset."],
  nat: ["Nätet", "Wi-Fi och Zigbee: accesspunkter och länkar."],
  sensorer: ["Sensorplan", "Var huset saknar givare."],
};
// NAV N5: en rad per verktyg i ⚙ → Avancerat → Dölj verktyg på den här skärmen
export const VERKTYG_TEXT = {
  hitta: "Sök ett rum, en sak eller en lampa – kameran flyger dit.",
  ga: "Gå runt i huset i ögonhöjd.",
  tid: "Dra bakåt i tiden och se vad som hände.",
  monster: "Hittar vanor i historiken och föreslår automationer.",
  platser: "Knappar som flyger till uteköket, altanen och uppfarten.",
  flyttaLampor: "Flytta lampor och armaturer.",
  planera: "Mät avstånd och gör utkast med Tänk om.",
  foremal: "Möbler och saker: lägg till, byt ut och dölj.",
  ritare: "Rumsnamn, HA-områden och egna husritningar.",
  export: "Spara huset som 3D-fil eller tvillingfil.",
  foto: "Bilder och film av huset i hög upplösning.",
  ytor: "Egna material och foton på golv, väggar och möbler.",
};
export const CHIP_LAGER = ["tomtgrans", "grasmatta", "vaxter", "vader", "zigbee"];   // lager som syns som chip med ✕ under bilden när de är på
export const alltidDar = (f) => !!f && (f.slag === "verktyg" || f.slag === "koll");
// Koll-korten i Koll (N1): vad kortet säger när huset saknar data för det (DESIGN-NAV §2c tomlägen)
export const KOLL_TOMT = {
  // NAV-G23: en mening om vad som saknas och en om vad man gör, utan fackord
  alltOk: "Inga lås, dörrar, fönster eller batterier hittades i HA. Lägg till dem i HA under Inställningar → Enheter och tjänster.",
  hemma: "Inga personer finns i HA. Lägg till personer i HA under Inställningar → Personer.",
  buss: "Ingen busshållplats finns i HA. Lägg till en reseintegration i HA (till exempel Trafiklab) under Inställningar → Enheter och tjänster.",
  kameror: "Inga kameror finns i HA. Lägg till dem i HA under Inställningar → Enheter och tjänster.",
  robotar: "Ingen dammsugare eller robotklippare finns i HA. Lägg till den i HA under Inställningar → Enheter och tjänster.",
  klimat: "Inga temperaturgivare i rummen finns i HA. Lägg till givare och koppla dem till rum i HA.",
  energi: "Ingen elmätare finns i HA. Lägg till den i HA under Inställningar → Energi.",
  vader: "Vädret ute visas när lagret Väder är på. Slå på det här eller i lagerpanelen.",
};

// Profiler per skärm (PLAN-3D fas 6). Bekvämlighet, inte skydd: kortet styr inte lås/kameror och visar inte historik i barnvakt/barn,
// men ett icke-admin-konto kan fortfarande nå allt via HA. pa = alltid på i profilen, tillat = får slås på, allt annat är av.
export const PROFILER = {
  alla: { namn: "Alla funktioner" },
  barnvakt: { namn: "Barnvakt", pa: ["barnvakt"], tillat: ["sol", "vader", "buss", "platser", "tips", "godnatt", "bildlage", "vila", "rumsnamn", "genomvagg"],
    beskr: "Rum, lampor, TV och Hitta. Inga lås, kameror, historik eller inställningar." },
  barn: { namn: "Barn", pa: ["godnatt"], tillat: ["sol", "vader", "buss", "tips", "bildlage", "vila"],
    beskr: "Barnets rum och God natt. Bara lamporna i barnets rum kan styras." },
};
// tillåtlistor: allt annat (lås, kameror, portar, men också switch/script/scene som kan ligga framför en port) styrs inte
const BARNVAKT_DOMANER = ["light", "media_player", "fan"];
const BARN_DOMANER = ["light"];
const FULLT_MS = 10 * 60e3;
const META = Object.fromEntries(FUNKTIONER.map((f) => [f.id, f]));
export const kostnadText = (k) => KOSTNAD[k] || k;

const KEY = "sg_hus_skarmar";
const LS_VY = "sg_hus_skarm_vy", LS_ID = "sg_hus_skarm_id", LS_TYP = "sg_hus_skarm_typ", LS_EGNA = "sg_hus_skarm_egna", LS_CACHE = "sg_hus_skarmar_cache";
const ls = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
const lsJson = (k, d) => { try { return JSON.parse(ls.get(k)) || d; } catch (e) { return d; } };

export function gissaTyp() {
  const w = Math.min(screen.width || innerWidth, screen.height || innerHeight);
  if (w < 600) return "telefon";
  return matchMedia("(pointer: coarse)").matches ? "platta" : "dator";
}

// en id per webbläsare; typen gissas en gång och sparas (så att en platta som vrids inte byter typ)
export function denHarSkarmen() {
  let id = ls.get(LS_ID);
  if (!id || !/^[a-z0-9]{6,20}$/.test(id)) { id = "s" + Math.random().toString(36).slice(2, 10); ls.set(LS_ID, id); }
  let typ = ls.get(LS_TYP);
  if (!TYPER.some(([t]) => t === typ)) { typ = gissaTyp(); ls.set(LS_TYP, typ); }
  return { id, typ };
}

export class Funktioner {
  constructor(kort) {
    this.kort = kort;
    this.skarm = denHarSkarmen();
    this.data = lsJson(LS_CACHE, { standard: {}, skarmar: {} });
    this.egna = lsJson(LS_EGNA, {});      // lokala val för den här skärmen (gäst/familj, eller innan HA svarat)
    this.aktiva = new Map();              // id -> modul (startad)
    this.laddar = new Map();              // id -> Promise
    this.fel = new Set();                 // id som inte gick att ladda
    this.hamtad = false;
  }

  get hass() { return this.kort._hass; }
  get admin() { return this.kort.arAdmin(); }
  get lasta() {   // YAML: { id: true/false }. zigbee: true (Zigbee 3D-vyn) låser Zigbee på.
    const c = this.kort._config || {};
    return Object.assign(c.zigbee ? { zigbee: true } : {}, c.funktioner || {});
  }

  // värdet för en funktion på en viss skärm (eller en typs standard om skarmId är null)
  varde(id, skarmId = this.skarm.id, typ) {
    const f = META[id]; if (!f) return false;
    if (skarmId === this.skarm.id && id in this.lasta) return !!this.lasta[id];
    const s = skarmId && this.data.skarmar && this.data.skarmar[skarmId];
    typ = typ || (s && s.typ) || this.skarm.typ;
    if (s && s.funktioner && id in s.funktioner) return !!s.funktioner[id];
    if (skarmId === this.skarm.id && id in this.egna) return !!this.egna[id];
    const st = this.data.standard && this.data.standard[typ];
    if (st && id in st) return !!st[id];
    return !!f.standard[TYPER.findIndex(([t]) => t === typ)];
  }
  // skärmens typ: det admin sparat i HA går före gissningen (samma som i varde)
  typ() { const s = this.data.skarmar && this.data.skarmar[this.skarm.id]; return (s && s.typ) || this.skarm.typ; }
  // passar funktionen huset? modell = bara originalhusets hus (GENOMGANG #6); kraver tomt = inte för en lägenhet (LG-3, PLAN-LAGENHET)
  passar(f) {
    const d = this.kort._data;
    if (f.modell && d && d.ritad) return false;
    if ((f.kraver || []).includes("tomt") && d && d.typ === "lagenhet") return false;
    // PR-2b: bara bekräftade system (fn/system.js). Innan modulen laddats gäller det gamla (tillampa väntar in den före start).
    if (f.system && this.sysLib && !this.sysLib.visar(this.kort, this.sys, f.system)) return false;
    return true;
  }
  // på OCH tillåten (admin-funktioner startas aldrig för icke-admin)
  aktiv(id) {
    const f = META[id]; if (!f || this.fel.has(id)) return false;
    if (!this.passar(f)) return false;
    const P = PROFILER[this.profil()];
    const pa = alltidDar(f) ? !this.dolt(id) : this.varde(id);
    if (P.pa || P.tillat) return (P.pa || []).includes(id) || ((P.tillat || []).includes(id) && pa);
    return !f.profil && pa && (!f.admin || this.admin);
  }
  // finns funktionen alls här (profil, admin, huset) – oavsett om ett lager är av. För Koll-tomlägen och lagerpanelen.
  finns(id) {
    const f = META[id]; if (!f || !this.passar(f) || f.profil) return false;
    const P = PROFILER[this.profil()];
    if (P.pa || P.tillat) return (P.pa || []).includes(id) || (P.tillat || []).includes(id);
    return !f.admin || this.admin;
  }
  // N1: verktyg tas bara bort av YAML (false) eller "Dölj verktyg" på skärmen
  dolt(id) { return (id in this.lasta && !this.lasta[id]) || this.vy().dolj.includes(id); }
  // Skärmens vy (N1): { koll: { ordning, dolda }, dolj: [verktyg] }. HA (admin sparar) går före den lokala kopian.
  vy() {
    const s = this.data.skarmar && this.data.skarmar[this.skarm.id], v = (s && s.vy) || lsJson(LS_VY, {});
    const lista = (x) => (Array.isArray(x) ? x.filter((i) => typeof i === "string" && META[i]).slice(0, 60) : []);
    const k = v.koll || {};
    return { koll: { ordning: lista(k.ordning), dolda: lista(k.dolda) }, dolj: lista(v.dolj) };
  }
  // NAV-G8/G9: är valet låst för den här användaren? "yaml" = kortets inställningar, "admin" = admin sparat för skärmen
  // (icke-admin: HA:s val går före det lokala, så en knapp skulle inte göra något). "" = fritt.
  last(id) {
    if (id in this.lasta) return "yaml";
    if (this.admin) return "";
    const s = this.data.skarmar && this.data.skarmar[this.skarm.id];
    return s && s.funktioner && id in s.funktioner ? "admin" : "";
  }
  vyLast() { if (this.admin) return ""; const s = this.data.skarmar && this.data.skarmar[this.skarm.id]; return s && s.vy ? "admin" : ""; }
  async sattVy(andra) {
    const v = this.vy(); andra(v); ls.set(LS_VY, JSON.stringify(v));
    if (this.admin && this.hass && this.hass.callWS) {
      try { await this.skriv((d) => { const s = d.skarmar[this.skarm.id] || (d.skarmar[this.skarm.id] = { typ: this.skarm.typ, namn: this.namn() }); s.vy = v; }); }
      catch (e) { console.warn("sg-hus-3d: vyn sparades bara på den här skärmen", e); }
    }   // icke-admin: bara lokalt; har admin sparat en vy för skärmen gäller den (som adminSatt)
    await this.tillampa();
  }
  // profilen för den här skärmen: YAML > hjälparen (plattor) > skärmens val i HA > alla. Admin kan gå ur tillfälligt (10 min).
  profilGrund() {
    const c = this.kort._config || {};
    if (c.profil && PROFILER[c.profil]) return c.profil;
    const s = this.data.skarmar && this.data.skarmar[this.skarm.id], egen = s && PROFILER[s.profil] ? s.profil : "alla";
    const he = this.hass && this.hass.states && this.hass.states[c.barnvakt_entitet || "input_boolean.barnvaktslage"];
    if (he && he.state === "on" && this.skarm.typ === "platta" && egen === "alla") return "barnvakt";
    return egen;
  }
  profil() { return this.admin && this.fulltTill > Date.now() ? "alla" : this.profilGrund(); }
  begransad() { return this.profil() !== "alla"; }
  profilVia() {   // varför profilen gäller (för texten i panelen)
    const c = this.kort._config || {}, s = this.data.skarmar && this.data.skarmar[this.skarm.id];
    if (c.profil && PROFILER[c.profil]) return "yaml";
    return s && PROFILER[s.profil] && s.profil !== "alla" ? "skarm" : this.profilGrund() !== "alla" ? "hjalpare" : "";
  }
  barnRum(skarmId = this.skarm.id) {
    const c = this.kort._config || {}; if (skarmId === this.skarm.id && Array.isArray(c.rum)) return c.rum;
    const s = this.data.skarmar && this.data.skarmar[skarmId]; return (s && Array.isArray(s.rum)) ? s.rum : [];
  }
  // barnets rumsgrupper i barnprofilen; tom lista = inga rum valda än (då gäller förslaget: rum som heter "<namn>s rum")
  barnGrupper() {
    const g = this.kort._data ? this.kort._data.rumgrupper : [], v = this.barnRum();
    return v.length ? g.filter((x) => v.includes(x.id)) : g.filter((x) => /s rum$/i.test(x.namn));
  }
  // får kortet styra / öppna more-info för entiteten i den här profilen?
  tillats(ent) {
    const p = this.profil(); if (p === "alla" || !ent) return true;
    const dom = String(ent).split(".")[0];
    if (p === "barn") return BARN_DOMANER.includes(dom) && (dom === "x" || this.barnGrupper().some((g) => g.ljus.includes(ent)));
    return BARNVAKT_DOMANER.includes(dom);
  }
  // U8 NP-2.2: lås per skärm, sparas bredvid profilen. bara = visar allt men styr inget, vinkel = går inte att vrida.
  // Bekvämlighet, inte skydd (samma konto kan styra på annat håll i HA). Fullt läge i 10 minuter går förbi båda.
  skarmLas(skarmId = this.skarm.id) { const s = this.data.skarmar && this.data.skarmar[skarmId], l = (s && s.las) || {}; return { bara: !!l.bara, vinkel: !!l.vinkel }; }
  las_(vad) { return !(this.admin && this.fulltTill > Date.now()) && this.skarmLas()[vad]; }
  bara() { return this.las_("bara"); }
  async sattLas(skarmId, vad, pa) {
    await this.skriv((d) => { const s = d.skarmar[skarmId] || (d.skarmar[skarmId] = { typ: this.skarm.typ, namn: this.namn(skarmId) }); s.las = Object.assign({}, s.las, { [vad]: !!pa }); });
    await this.tillampa();
  }
  async sattProfil(skarmId, profil, rum) {
    await this.skriv((d) => {
      const s = d.skarmar[skarmId] || (d.skarmar[skarmId] = { typ: this.skarm.typ, namn: this.namn(skarmId) });
      if (PROFILER[profil]) s.profil = profil;
      if (Array.isArray(rum)) s.rum = rum.map(String).slice(0, 20);
    });
    await this.tillampa();
  }
  fulltLage(pa) {
    if (!this.admin) return;
    clearTimeout(this._fulltT);
    this.fulltTill = pa ? Date.now() + FULLT_MS : 0;
    if (pa) this._fulltT = setTimeout(() => { this.fulltTill = 0; this.tillampa(); }, FULLT_MS + 50);
    return this.tillampa();
  }
  // icke-admin: värdet är satt av admin i HA för den här skärmen och kan inte ändras här
  adminSatt(id) { const s = this.data.skarmar && this.data.skarmar[this.skarm.id]; return !this.admin && !!(s && s.funktioner && id in s.funktioner); }
  namn(skarmId = this.skarm.id) { const s = this.data.skarmar && this.data.skarmar[skarmId]; return (s && s.namn) || (skarmId === this.skarm.id ? "Den här skärmen" : skarmId); }

  // läser valen ur HA (anropas när hass först finns och därefter ibland)
  async hamta() {
    if (!this.hass || !this.hass.callWS) return;
    try {
      this.data = Object.assign({ standard: {}, skarmar: {} }, (await (await import(new URL("./fn/halager.js" + new URL(import.meta.url).search, import.meta.url).href)).las(this.hass, KEY)) || {});
      ls.set(LS_CACHE, JSON.stringify(this.data));
      this.hamtad = true;
      if (this.admin) await this._registrera();
    } catch (e) { console.warn("sg-hus-3d: kunde inte läsa funktionsvalen ur HA, använder senaste kopian", e); }
    await this.laddaSystem();
    await this.tillampa();
  }

  // admin-skärmar registrerar sig själva (namn "Platta 1" osv.) och uppdaterar senast_sedd högst en gång per timme
  async _registrera() {
    const s = this.data.skarmar[this.skarm.id];
    const nu = Date.now();
    if (s && s.senast_sedd && nu - Date.parse(s.senast_sedd) < 3600e3) return;
    await this.skriv((d) => {
      const x = d.skarmar[this.skarm.id] || {};
      if (!x.namn) {
        const tn = TYPER.find(([t]) => t === this.skarm.typ)[1];
        const n = Object.values(d.skarmar).filter((y) => y.typ === this.skarm.typ).length + 1;
        x.namn = `${tn} ${n}`;
      }
      x.typ = x.typ || this.skarm.typ;
      if (!x.funktioner && Object.keys(this.egna).length) x.funktioner = Object.assign({}, this.egna);
      x.senast_sedd = new Date(nu).toISOString();
      d.skarmar[this.skarm.id] = x;
    });
  }

  // läs om → ändra → skriv (en annan skärm kan ha skrivit under tiden). Bara admin kan skriva i HA.
  async skriv(andra) {
    if (!this.admin || !this.hass || !this.hass.callWS) throw new Error("ej admin");
    const L = await import(new URL("./datakalla.js" + new URL(import.meta.url).search, import.meta.url).href);   // krockvakten; går läsningen inte skrivs inget
    const d = await L.lasOchSkriv(L.haKalla(() => this.hass), KEY, (v) => { andra(v); }, (v) => Object.assign({ standard: {}, skarmar: {} }, v));
    this.data = d; ls.set(LS_CACHE, JSON.stringify(d));
  }

  // ändra ett val. mal = { skarm: id } eller { typ: "platta" }
  async satt(id, pa, mal = { skarm: this.skarm.id }) {
    if (mal.skarm === this.skarm.id && !this.admin) {
      this.egna[id] = !!pa; ls.set(LS_EGNA, JSON.stringify(this.egna));
      await this.tillampa();
      return "lokalt";
    }
    await this.skriv((d) => {
      if (mal.typ) { d.standard[mal.typ] = Object.assign({}, d.standard[mal.typ], { [id]: !!pa }); return; }
      const s = d.skarmar[mal.skarm] || (d.skarmar[mal.skarm] = { typ: this.skarm.typ, namn: this.namn(mal.skarm) });
      s.funktioner = Object.assign({}, s.funktioner, { [id]: !!pa });
    });
    if (mal.skarm === this.skarm.id) { this.egna[id] = !!pa; ls.set(LS_EGNA, JSON.stringify(this.egna)); }
    await this.tillampa();
    return "ha";
  }

  // NAV-G18: flera val i en skrivning och en tillampa (startlägen, grundvy). map = { id: bool }. Bara den här skärmen.
  async sattFlera(map) {
    const ids = Object.keys(map || {}).filter((id) => META[id]); if (!ids.length) return;
    for (const id of ids) this.egna[id] = !!map[id];
    ls.set(LS_EGNA, JSON.stringify(this.egna));
    if (this.admin && this.hass && this.hass.callWS) {
      try { await this.skriv((d) => { const s = d.skarmar[this.skarm.id] || (d.skarmar[this.skarm.id] = { typ: this.skarm.typ, namn: this.namn() }); s.funktioner = Object.assign({}, s.funktioner, Object.fromEntries(ids.map((i) => [i, !!map[i]]))); }); }
      catch (e) { console.warn("sg-hus-3d: lagren sparades bara på den här skärmen", e); }
    }
    await this.tillampa();
  }
  // startlägen (G14): Enkel = telefonkolumnen, Vanlig = plattan, Allt = alla (inte tunga på telefon). Bara lager som finns här.
  startlage(namn) {
    const i = { enkel: 0, vanlig: 1 }[namn], tel = this.typ() === "telefon", ut = {};
    for (const f of FUNKTIONER) if (f.slag === "lager" && this.finns(f.id) && !this.last(f.id)) ut[f.id] = i === undefined ? !(tel && f.kostnad === "hog") : !!f.standard[i];
    return ut;
  }
  async dop(skarmId, namn, typ) {
    namn = String(namn || "").trim().slice(0, 40);
    await this.skriv((d) => { const s = d.skarmar[skarmId]; if (!s) return; if (namn) s.namn = namn; if (typ) s.typ = typ; });
    if (skarmId === this.skarm.id && typ) { this.skarm.typ = typ; ls.set(LS_TYP, typ); }
    await this.tillampa();
  }

  async glom(skarmId) { await this.skriv((d) => { delete d.skarmar[skarmId]; }); await this.tillampa(); }
  // NAV-G6: ta bort flera skärmar i en skrivning (aldrig den här). Svarar med antalet som togs bort.
  async rensa(ids) { let n = 0; await this.skriv((d) => { n = 0; for (const id of ids) if (id !== this.skarm.id && d.skarmar[id]) { delete d.skarmar[id]; n++; } }); return n; }

  // startar det som ska vara på och stoppar det som ska vara av
  // PR-2b: vilka system hemmet har bekräftat (sg_system). Misslyckas läsningen behålls det förra.
  async laddaSystem() {
    try {
      this.sysLib = this.sysLib || await import(new URL("./fn/system.js" + new URL(import.meta.url).search, import.meta.url).href);
      this.sys = this.sysLib.normSystem(await this.kort._lasa(this.sysLib.KEY));
    } catch (e) { console.warn("sg-hus-3d: systemen (sg_system) kunde inte läsas", e); }
  }
  async tillampa() {
    if (!this.kort._scen) return;
    if (!this.sysLib) await this.laddaSystem();
    const jobb = [];
    for (const f of FUNKTIONER) {
      const ska = this.aktiv(f.id);
      if (ska && !this.aktiva.has(f.id)) jobb.push(this._starta(f.id));
      if (!ska && this.aktiva.has(f.id)) this._stoppa(f.id);
    }
    await Promise.all(jobb);
    this.kort._fnAndrad && this.kort._fnAndrad();
  }

  async _starta(id) {
    if (this.laddar.has(id)) return this.laddar.get(id);
    const p = (async () => {
      try {
        const url = new URL(`./fn/${id}.js` + new URL(import.meta.url).search, import.meta.url).href;
        const m = (await import(url)).default || {};
        if (!this.aktiv(id) || !this.kort._scen) return;   // hann slås av medan modulen laddades
        const inst = typeof m === "function" ? new m() : Object.create(m);
        this.aktiva.set(id, inst);
        if (inst.start) await inst.start({ kort: this.kort, hass: this.hass, admin: this.admin, rot: this.kort.shadowRoot });
      } catch (e) {
        console.error(`sg-hus-3d: funktionen ${id} kunde inte laddas`, e);
        this.aktiva.delete(id); this.fel.add(id);
      } finally { this.laddar.delete(id); }
    })();
    this.laddar.set(id, p);
    return p;
  }

  _stoppa(id) {
    const m = this.aktiva.get(id); this.aktiva.delete(id);
    try { m && m.stopp && m.stopp(); } catch (e) { console.error(`sg-hus-3d: ${id}.stopp`, e); }
  }

  stoppaAlla() { clearTimeout(this._fulltT); this.fulltTill = 0; for (const id of [...this.aktiva.keys()]) this._stoppa(id); }
  uppdatera(h) {
    const p = this.profil(); if (this._senProfil !== undefined && p !== this._senProfil) this.tillampa();   // hjälparen slogs på/av
    this._senProfil = p;
    for (const m of this.aktiva.values()) if (m.uppdatera) try { m.uppdatera(h); } catch (e) { console.error(e); } }
  visning() { for (const m of this.aktiva.values()) if (m.visning) try { m.visning(); } catch (e) { console.error(e); } }
  tidpunkt(t) { for (const m of this.aktiva.values()) if (m.tidpunkt) try { m.tidpunkt(t); } catch (e) { console.error(e); } }
}
