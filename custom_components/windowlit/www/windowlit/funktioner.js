import { adaptSource, moduleFile, translateData } from "./fn/sv2en.js";
// Funktionsmoduler för sg-hus-3d (PLAN-3D fas 0).
// Varje funktion har metadata här och en egen modul i fn/<id>.js som laddas först när funktionen slås på.
// Modulens kontrakt: export default { start(ctx), uppdatera(hass), tidpunkt(t), stopp() } (alla valfria).
// Valen per skärm sparas i HA (frontend system data "sg_hus_skarmar"), med kopia i localStorage för offline.
//   { standard: { telefon|platta|dator: { id: bool } }, skarmar: { skarmId: { namn, typ, funktioner: { id: bool }, senast_sedd } } }
// Ordning: kortets YAML (funktioner:) > skärmens val i HA > skärmens lokala val > typens standard i HA > inbyggd standard.

export const GROUPS = ["Överblick", "Tid", "Klimat", "Säkerhet", "Trädgård", "Planering", "Utseende"];
export const TYPES = [["telefon", "Telefon"], ["tile", "Platta"], ["computer", "Dator"]];
const COST = { low: "lätt", average: "average", high: "tung på plattan" };

// standard: [telefon, platta, dator]
export const FEATURES = [
  { id: "everythingOk", nameLabel: "Är allt OK?", group: "Överblick", cost: "low", standard: [1, 1, 1], description: "Olåst, öppet, tänt utan rörelse, batterier, enheter som inte svarar – i klartext under huset och i 3D." },
  { id: "atHome", nameLabel: "Hemma/borta", group: "Överblick", cost: "low", standard: [1, 1, 1], description: "Vilka som är hemma och om bilen är hemma. Rum med rörelse lyser svagt en stund (inte vem)." },
  { id: "find", nameLabel: "Hitta", group: "Överblick", cost: "low", standard: [1, 1, 1], description: "Sök ett rum, en sak, en lampa eller en givare – kameran flyger dit och markerar. Visar bara det profilen får se." },
  { id: "ga", nameLabel: "Gå runt", group: "Överblick", cost: "average", standard: [1, 1, 1], description: "Stå i huset i ögonhöjd och gå mellan rummen: tryck där du vill gå (eller W A S D/pilar), dra för att titta, välj ett rum under Gå till. Minikarta i hörnet, och titta på en lampa för att tända eller släcka den. Hela väggar och innertak medan du går." },
  { id: "bus", nameLabel: "Bussen på gatan", group: "Överblick", cost: "average", standard: [1, 1, 1], description: "Nästa buss från hållplatsen och bussen som rullar in på gatan vid avgång. Admin kan rita bussens väg och hållplats i 3D." },
  { id: "sun", nameLabel: "Riktig sol", group: "Utseende", cost: "low", standard: [1, 1, 1], description: "Solen där den står just nu, åt rätt väderstreck – ljus och skuggor faller som i verkligheten." },
  { id: "season", requires: ["plot"], nameLabel: "Årstid", group: "Utseende", cost: "low", standard: [0, 0, 1], description: "Välj nu, vår, sommar, höst eller vinter: gräset, löven, snön och solens bana anpassar sig. En skylt säger tydligt när det inte är läget just nu." },
  { id: "weather", nameLabel: "Väder", group: "Klimat", cost: "high", standard: [0, 1, 1], description: "Regn och snöfall, träd som rör sig i vinden, molnighet och utetemperaturen på fasaden." },
  { id: "climate", system: "heat", nameLabel: "Klimat inne", group: "Klimat", cost: "low", standard: [0, 1, 1], description: "Temperatur och fukt i varje rum. Knappen Värmekarta färgar golven efter temperaturen, med siffran i varje rum." },
  { id: "energy", system: "energy", nameLabel: "Ström just nu", group: "Klimat", cost: "low", standard: [0, 0, 1], description: "Hur mycket huset drar nu, elpriset och vilka apparater som drar ström – med effekten i 3D." },
  { id: "time", nameLabel: "Tidsresa", group: "Tid", cost: "average", standard: [1, 0, 1], description: "Vad hände? Dra bakåt i tiden (24 h, 7 dygn eller en valfri dag): lampor, dörrar, lås och rörelse som de var, händelser i en lista – och solen och skuggorna vilken dag som helst. Av på plattan (barnvakter)." },
  { id: "pattern", nameLabel: "Mönster → automation", group: "Tid", cost: "low", standard: [0, 0, 1], admin: true, description: "Letar vanor i 14 dygns historik (t.ex. hallampan tänds vardagar 06:40) och öppnar HA:s automationsredigerare förifylld. Inget sparas förrän du sparar i HA." },
  { id: "cameras", modelRef: true, nameLabel: "Kameror", group: "Säkerhet", cost: "low", standard: [0, 0, 1], description: "Var kamerorna sitter och vad de ser: en kon på marken när du öppnar listan, eller när kameran ser en person, ett fordon eller ett djur. Följer Tidsresan. Bild och live bara för admin." },
  { id: "robots", modelRef: true, nameLabel: "Robotar", group: "Överblick", cost: "low", standard: [1, 0, 1], description: "Dammsugaren där den är just nu, rummet den städar och spåret från omgången – och klipparens läge (i vinterförvaring, klipper, fel). Inget styrs." },
  { id: "show", nameLabel: "Enheter på kartan", group: "Överblick", cost: "average", standard: [1, 1, 1], description: "Raden \"Visa:\" – lampor, lås, sensorer m.m. som symboler och lista." },
  { id: "places", modelRef: true, nameLabel: "Genvägar till platser", group: "Överblick", cost: "low", standard: [1, 1, 1], description: "Knappar som flyger till uteköket, altanen, uppfarten …" },
  { id: "plants", modelRef: true, nameLabel: "Växter – namn och info", group: "Trädgård", cost: "high", standard: [0, 0, 1], description: "Växterna syns alltid. Lagret lägger till namn, ringar, info och flytt." },
  { id: "zigbee", nameLabel: "Zigbee-enheter", group: "Planering", cost: "average", standard: [0, 0, 0], description: "Knappen Zigbee: var enheterna sitter." },
  { id: "rorligt", nameLabel: "Gardin och lock", group: "Planering", cost: "low", standard: [1, 1, 1], description: "Gardin och spabadslock följer sin entitet." },
  { id: "relocateLamps", nameLabel: "Flytta lampor", group: "Planering", cost: "low", standard: [0, 0, 1], admin: true, description: "Knappen för att flytta lampor och armaturer." },
  { id: "network", nameLabel: "Nätet (Wi-Fi och Zigbee)", group: "Planering", cost: "low", standard: [0, 0, 1], admin: true, description: "Knappen Nät: Wi-Fi-nätets accesspunkter i 3D, hur de hänger ihop och hur stark länken är, vilka enheter som går via vilken – och råd om vad som blir bättre. Zigbee-nätet (länkar och signal mellan Zigbee-enheterna) nås från samma knapp när Zigbee-enheter är på. Bara läsning, inget i routern ändras." },
  { id: "sensors", nameLabel: "Sensorplanering", group: "Planering", cost: "low", standard: [0, 0, 1], admin: true, description: "Var huset saknar sensorer: vattenpunkter utan läckagesensor, öppningar utan dörr/fönster-sensor och rum utan termometer – en lista att handla efter och markörer i 3D. Kameratäckning: vad kamerorna ser och inte ser och förslag på nya kameraplatser." },
  { id: "planera", nameLabel: "Mät och tänk om", group: "Planering", cost: "low", standard: [0, 0, 1], description: "Mät avstånd och höjd mellan två punkter i 3D. Admin kan dessutom göra utkast (Tänk om): flytta, vrida, ta bort och lägga till möbler och saker utan att huset ändras." },
  { id: "items", nameLabel: "Föremål", group: "Planering", cost: "low", standard: [1, 1, 1], description: "Möbler och saker efter verkligheten: lägg till ur byggsatsen (soffa, bord, säng, hylla, lampor …) med egna mått och färger, byt ut eller dölj modellens möbler. Lägg till lampa söker bland modeller från Govee och Zigbee2MQTT. Alla ser föremålen; bara admin kan ändra dem (Lägg till föremål, Ändra föremål)." },
  { id: "designer", nameLabel: "Husritaren", group: "Planering", cost: "low", standard: [0, 0, 1], admin: true, description: "Ge rummen egna namn och koppla dem till HA:s områden – eller rita ett eget hus på ett rutnät (väggar och rum i meter) som visas i 3D i stället för modellen." },
  { id: "export", nameLabel: "Fil och export", group: "Planering", cost: "low", standard: [0, 0, 1], description: "Spara huset som 3D-fil (.glb) eller tvillingfil (.json) under Planera → Fil och export." },
  { id: "tips", nameLabel: "Hjälptext", group: "Utseende", cost: "low", standard: [1, 1, 1], description: "Raden under bilden om hur man vrider och zoomar." },
  { id: "idle", nameLabel: "Vila och dörrklocka", group: "Överblick", cost: "low", standard: [0, 1, 0], description: "För väggplattan: efter 2 minuter utan tryck går den tillbaka till startvyn. Klockan 22–06 dämpas skärmen och första trycket väcker den bara. När det ringer på dörren visas kameran i 30 sekunder." },
  { id: "vilavrid", nameLabel: "Vrid huset i vila", group: "Överblick", cost: "high", standard: [0, 0, 0], description: "Huset vrids långsamt medan skärmen vilar. Kräver Vila och dörrklocka. Står still på natten och när reducerad rörelse är vald." },
  { id: "roomName", nameLabel: "Rumsnamn i bilden", group: "Utseende", cost: "low", standard: [1, 1, 1], description: "Rummens namn, hur många lampor som är tända och temperaturen som text i 3D-bilden. Utomhus en rad för hela huset. Högst åtta åt gången." },
  { id: "isOpen", nameLabel: "Öppna dörrar och fönster", group: "Överblick", cost: "low", standard: [1, 1, 1], description: "En öppen dörr eller ett öppet fönster får en färgad yta i öppningen och skylten Öppen/Öppet (N13, PRODUKT-I35). Bara i nya designen." },
  { id: "visanar", nameLabel: "Visa bara när …", group: "Utseende", cost: "low", standard: [1, 1, 1], description: "Föremål som syns eller lever efter en entitet: julgranen vid jul, kylen som öppnas, spisen som glöder. Regler i YAML: visa_nar, levande." },
  { id: "compass", nameLabel: "Kompass", group: "Utseende", cost: "low", standard: [1, 1, 1], description: "En liten kompass i bildens hörn som visar var norr är och följer kameran. Tryck på den så vrids bilden så att norr är uppåt." },
  { id: "throughWall", nameLabel: "Se genom väggar", group: "Utseende", cost: "average", standard: [1, 0, 1], description: "Inomhus och nära tonas väggarna mellan dig och rummet bort, så att rummet syns. Inte medan du placerar eller inreder." },
  { id: "goodnight", nameLabel: "God natt", group: "Överblick", cost: "low", standard: [0, 0, 0], description: "Knappen God natt: rummen släcks ett i taget och kameran följer med. På en barnskärm bara barnets rum." },
  { id: "barnvakt", nameLabel: "Barnvaktspanel", group: "Överblick", cost: "low", standard: [0, 0, 0], profile: true, description: "Stora knappar för rummens lampor, TV:n och Hitta. Startas av profilen Barnvakt." },
  { id: "plotBoundary", modelRef: true, nameLabel: "Tomtgränsen", group: "Trädgård", cost: "low", standard: [0, 0, 0], description: "Fastighetsgränsen enligt Lantmäteriet med gränsrör i hörnen. Marken utanför tomten blir randig och det som står där (lekstugan, vedförrådet …) får en skylt. Jämför med Eniro och situationsplanen 1975." },
  { id: "lawn", modelRef: true, nameLabel: "Gräsmattan", group: "Trädgård", cost: "low", standard: [0, 0, 0], description: "Robotklipparens karta: var gräsmattan faktiskt är (ca 700 m²) och undantagen klipparen kör runt – samma karta som i trädgårdskartan." },
  { id: "surroundings", modelRef: true, nameLabel: "Grannskapet", group: "Utseende", cost: "average", standard: [0, 1, 1], description: "Grannhusen runt tomten med fasader, tak och häckar som i verkligheten, och gatlyktor som tänds när det skymmer." },
  { id: "tree", modelRef: true, nameLabel: "Träd och buskar", group: "Utseende", cost: "average", standard: [0, 1, 1], description: "Tomtens träd och tujor med riktiga former, och tall- och granskogen runt tomten som på satellitbilden. Löven följer årstiden och barrträden får snö på grenarna." },
  { id: "photo", nameLabel: "Fotoläge", group: "Utseende", cost: "average", standard: [0, 0, 1], description: "Vy för forumbild: fri kamera, brännvidd, skärpedjup, bild i upp till 4K och en kort film där kameran flyger runt huset eller genom dina egna vyer. Knapparna syns inte i bilden." },
  { id: "surfaces", nameLabel: "Egna ytor", group: "Utseende", cost: "low", standard: [1, 1, 1], description: "Golv, väggar, fasad, tak och möbler med eget material eller ett foto du tar (Ta ett kort). Alla ser ytorna; bara admin kan ändra dem med knappen Ändra ytor." },
  { id: "bildlage", modelRef: true, nameLabel: "Bildläge", group: "Utseende", cost: "low", standard: [1, 1, 0], description: "Bilder av huset (dag, skymning och natt, fem vyer) med tryckbara lampor och dörrar i stället för 3D – för plattor som inte orkar. Slås på av sig själv när 3D går trögt; Visa 3D går tillbaka." },
  { id: "prestanda", nameLabel: "Prestandamätare", group: "Utseende", cost: "low", standard: [0, 0, 0], admin: true, description: "Bilder/s, ritanrop och trianglar i ett hörn – för att mäta på plattan." },
];
// NAV N1 (DESIGN-NAV §2–3, REGISTER NAV-2): fyra sorters val. lager = av/på i bilden (lagerpanelen); verktyg och koll = finns alltid
// (gamla av-värden och typstandarder gäller inte längre för dem – de gjorde Koll tom, granskning NAV G-1); skarm = skärmens beteende (⚙).
// Bara kortets YAML (funktioner: { id: false }) och "Dölj verktyg" (vy.dolj) tar bort ett verktyg; profilerna spärrar som förut.
const KIND = {
  koll: ["everythingOk", "atHome", "bus", "climate", "energy", "cameras", "robots"],
  tools: ["find", "ga", "time", "pattern", "places", "relocateLamps", "planera", "items", "designer", "export", "photo", "surfaces"],
  display: ["visanar", "tips", "idle", "vilavrid", "goodnight", "barnvakt", "prestanda", "bildlage"],   // bildlage kan slå till av sig själv: ett skärmval
};
const LAYER_GROUP = { show: "hemmet", roomName: "hemmet", throughWall: "hemmet", compass: "hemmet", plotBoundary: "tomten", lawn: "tomten", plants: "tomten", tree: "tomten", surroundings: "tomten", sun: "time", season: "time", weather: "time", zigbee: "planera", network: "planera", sensors: "planera" };
for (const f of FEATURES) { f.kind = Object.keys(KIND).find((s) => KIND[s].includes(f.id)) || "layer"; if (f.kind === "layer") f.layerGroup = LAYER_GROUP[f.id] || "hemmet"; }
// NAV N2 (DESIGN-NAV §2b+§9, G11/G12/G26): lagerpanelen byggs ur de här tabellerna – en ny stil eller ett nytt lager är en rad här, inget specialfall i fn/lager.js.
// GRUNDVY: rutor (en vald) som sätter flera lager. LAGERGRUPPER: ordningen i panelen. LAGER_TEXT: kort namn + en rad som alltid syns (G11).
export const BASE_VIEW = [
  { id: "huset", nameLabel: "Bara huset", icon: "M4 11 12 4l8 7v9h-5v-6H9v6H4z", layer: { surroundings: false, tree: false } },
  { id: "tomten", nameLabel: "Med tomten", icon: "M12 2 6 11h3l-4 6h6v5h2v-5h6l-4-6h3z", layer: { surroundings: false, tree: true } },
  { id: "neighbourhood", nameLabel: "Med grannskapet", icon: "M1 21V11l5-4 5 4v10zm12 0V8l5-4 5 4v13zM4 15h4v4H4zm12-4h4v4h-4z", layer: { surroundings: true, tree: true } },
];
export const LAYER_GROUPS = [{ id: "hemmet", nameLabel: "Hemmet" }, { id: "tomten", nameLabel: "Tomten" }, { id: "time", nameLabel: "Tid och väder" }, { id: "planera", nameLabel: "Planera", admin: true }];
export const LAYER_TEXT = {
  show: ["Enheter", "Lampor, lås och givare som symboler i bilden."],
  roomName: ["Rumsnamn", "Namn, tända lampor och temperatur i rummen."],
  isOpen: ["Öppet", "Öppna dörrar och fönster syns som en färgad yta med skylt."],
  compass: ["Kompass", "Visar var norr är. Tryck på den för att vrida bilden så att norr är uppåt."],
  throughWall: ["Se genom väggar", "Väggarna framför rummet tonas bort när du är nära."],
  plotBoundary: ["Tomtgräns", "Fastighetsgränsen med gränsrör i hörnen."],
  lawn: ["Klippgräns", "Gräsmattan som robotklipparen kör, med undantag."],
  plants: ["Växter – namn och info", "Växterna syns alltid. Lagret lägger till namn, ringar, info och flytt."],
  sun: ["Riktig sol", "Ljus och skuggor efter var solen står nu."],
  season: ["Årstid", "Gräs, löv och snö efter vald årstid."],
  weather: ["Väder", "Regn, snö, vind och moln som ute just nu."],
  zigbee: ["Zigbee-enheter", "Var Zigbee-enheterna sitter i huset."],
  network: ["Nätet", "Wi-Fi och Zigbee: accesspunkter och länkar."],
  sensors: ["Sensorplan", "Var huset saknar givare."],
};
// NAV N5: en rad per verktyg i ⚙ → Avancerat → Dölj verktyg på den här skärmen
export const TOOLS_TEXT = {
  find: "Sök ett rum, en sak eller en lampa – kameran flyger dit.",
  ga: "Gå runt i huset i ögonhöjd.",
  time: "Dra bakåt i tiden och se vad som hände.",
  pattern: "Hittar vanor i historiken och föreslår automationer.",
  places: "Knappar som flyger till uteköket, altanen och uppfarten.",
  relocateLamps: "Flytta lampor och armaturer.",
  planera: "Mät avstånd och gör utkast med Tänk om.",
  items: "Möbler och saker: lägg till, byt ut och dölj.",
  designer: "Rumsnamn, HA-områden och egna husritningar.",
  export: "Spara huset som 3D-fil eller tvillingfil.",
  photo: "Bilder och film av huset i hög upplösning.",
  surfaces: "Egna material och foton på golv, väggar och möbler.",
};
export const CHIP_LAYER = ["plotBoundary", "lawn", "plants", "weather", "zigbee"];   // lager som syns som chip med ✕ under bilden när de är på
export const alwaysDar = (f) => !!f && (f.kind === "tools" || f.kind === "koll");
// Koll-korten i Koll (N1): vad kortet säger när huset saknar data för det (DESIGN-NAV §2c tomlägen)
export const CHECK_PLOT = {
  // NAV-G23: en mening om vad som saknas och en om vad man gör, utan fackord
  everythingOk: "Inga lås, dörrar, fönster eller batterier hittades i HA. Lägg till dem i HA under Inställningar → Enheter och tjänster.",
  atHome: "Inga personer finns i HA. Lägg till personer i HA under Inställningar → Personer.",
  bus: "Ingen busshållplats finns i HA. Lägg till en reseintegration i HA (till exempel Trafiklab) under Inställningar → Enheter och tjänster.",
  cameras: "Inga kameror finns i HA. Lägg till dem i HA under Inställningar → Enheter och tjänster.",
  robots: "Ingen dammsugare eller robotklippare finns i HA. Lägg till den i HA under Inställningar → Enheter och tjänster.",
  climate: "Inga temperaturgivare i rummen finns i HA. Lägg till givare och koppla dem till rum i HA.",
  energy: "Ingen elmätare finns i HA. Lägg till den i HA under Inställningar → Energi.",
  weather: "Vädret ute visas när lagret Väder är på. Slå på det här eller i lagerpanelen.",
};

// Profiler per skärm (PLAN-3D fas 6). Bekvämlighet, inte skydd: kortet styr inte lås/kameror och visar inte historik i barnvakt/barn,
// men ett icke-admin-konto kan fortfarande nå allt via HA. pa = alltid på i profilen, tillat = får slås på, allt annat är av.
export const PROFILER = {
  alla: { nameLabel: "Alla funktioner" },
  barnvakt: { nameLabel: "Barnvakt", turnedOn: ["barnvakt"], allow: ["sun", "weather", "bus", "places", "tips", "goodnight", "bildlage", "idle", "roomName", "throughWall"],
    desc: "Rum, lampor, TV och Hitta. Inga lås, kameror, historik eller inställningar." },
  barn: { nameLabel: "Barn", turnedOn: ["goodnight"], allow: ["sun", "weather", "bus", "tips", "bildlage", "idle"],
    desc: "Barnets rum och God natt. Bara lamporna i barnets rum kan styras." },
};
// tillåtlistor: allt annat (lås, kameror, portar, men också switch/script/scene som kan ligga framför en port) styrs inte
const CHILD_GUARD_DOMAINS = ["light", "media_player", "fan"];
const KID_DOMAINS = ["light"];
const FULL_MS = 10 * 60e3;
const META = Object.fromEntries(FEATURES.map((f) => [f.id, f]));
export const costText = (k) => COST[k] || k;

const KEY = "sg_hus_skarmar";
const LS_VIEW = "sg_hus_skarm_vy", LS_ID = "sg_hus_skarm_id", LS_TYPE = "sg_hus_skarm_typ", LS_CUSTOM = "sg_hus_skarm_egna", LS_CACHE = "sg_hus_skarmar_cache";
const ls = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
const lsJson = (k, d) => { try { return translateData(JSON.parse(ls.get(k))) || d; } catch (e) { return d; } };

export function guessType() {
  const w = Math.min(screen.width || innerWidth, screen.height || innerHeight);
  if (w < 600) return "telefon";
  return matchMedia("(pointer: coarse)").matches ? "tile" : "computer";
}

// en id per webbläsare; typen gissas en gång och sparas (så att en platta som vrids inte byter typ)
export function denHasTheDisplay() {
  let id = ls.get(LS_ID);
  if (!id || !/^[a-z0-9]{6,20}$/.test(id)) { id = "s" + Math.random().toString(36).slice(2, 10); ls.set(LS_ID, id); }
  let type = translateData(ls.get(LS_TYPE));
  if (!TYPES.some(([t]) => t === type)) { type = guessType(); ls.set(LS_TYPE, type); }
  return { id, type };
}

export class Features {
  constructor(card) {
    this.card = card;
    this.display = denHasTheDisplay();
    this.data = lsJson(LS_CACHE, { standard: {}, displays: {} });
    this.custom = lsJson(LS_CUSTOM, {});      // lokala val för den här skärmen (gäst/familj, eller innan HA svarat)
    this.activeOnes = new Map();              // id -> modul (startad)
    this.loading = new Map();              // id -> Promise
    this.error = new Set();                 // id som inte gick att ladda
    this.retrieved = false;
  }

  get hass() { return this.card._hass; }
  get admin() { return this.card.isAdmin(); }
  get loadUp() {   // YAML: { id: true/false }. zigbee: true (Zigbee 3D-vyn) låser Zigbee på.
    const c = this.card._config || {};
    return Object.assign(c.zigbee ? { zigbee: true } : {}, c.features || {});
  }

  // värdet för en funktion på en viss skärm (eller en typs standard om skarmId är null)
  varde(id, displayId = this.display.id, type) {
    const f = META[id]; if (!f) return false;
    if (displayId === this.display.id && id in this.loadUp) return !!this.loadUp[id];
    const s = displayId && this.data.displays && this.data.displays[displayId];
    type = type || (s && s.type) || this.display.type;
    if (s && s.features && id in s.features) return !!s.features[id];
    if (displayId === this.display.id && id in this.custom) return !!this.custom[id];
    const st = this.data.standard && this.data.standard[type];
    if (st && id in st) return !!st[id];
    return !!f.standard[TYPES.findIndex(([t]) => t === type)];
  }
  // skärmens typ: det admin sparat i HA går före gissningen (samma som i varde)
  type() { const s = this.data.displays && this.data.displays[this.display.id]; return (s && s.type) || this.display.type; }
  // passar funktionen huset? modell = bara originalhusets hus (GENOMGANG #6); kraver tomt = inte för en lägenhet (LG-3, PLAN-LAGENHET)
  fits(f) {
    const d = this.card._data;
    // ett ritat hus med egna träd eller egen tomtgräns får de lagren (P3); tomtgränsen kräver alltid en gräns
    if (f.id === "plotBoundary") return !!(d && d.plotBoundary);
    if (f.modelRef && d && d.drawn && !(f.id === "tree" && d.tree && d.tree.length)) return false;
    if ((f.requires || []).includes("plot") && d && d.type === "apartment") return false;
    // PR-2b: bara bekräftade system (fn/system.js). Innan modulen laddats gäller det gamla (tillampa väntar in den före start).
    if (f.system && this.sysLib && !this.sysLib.shows(this.card, this.sys, f.system)) return false;
    return true;
  }
  // på OCH tillåten (admin-funktioner startas aldrig för icke-admin)
  active(id) {
    const f = META[id]; if (!f || this.error.has(id)) return false;
    if (!this.fits(f)) return false;
    const P = PROFILER[this.profile()];
    const V = this.card._rest, turnedOn = alwaysDar(f) ? !this.concealed(id) : V && V.idling && f.kind === "layer" && !(id in this.loadUp) ? V.layer(id) : this.varde(id);   // SL-44: vilan har egna lager
    if (P.turnedOn || P.allow) return (P.turnedOn || []).includes(id) || ((P.allow || []).includes(id) && turnedOn);
    return !f.profile && turnedOn && (!f.admin || this.admin);
  }
  // finns funktionen alls här (profil, admin, huset) – oavsett om ett lager är av. För Koll-tomlägen och lagerpanelen.
  finns(id) {
    const f = META[id]; if (!f || !this.fits(f) || f.profile) return false;
    const P = PROFILER[this.profile()];
    if (P.turnedOn || P.allow) return (P.turnedOn || []).includes(id) || (P.allow || []).includes(id);
    return !f.admin || this.admin;
  }
  // N1: verktyg tas bara bort av YAML (false) eller "Dölj verktyg" på skärmen
  concealed(id) { return (id in this.loadUp && !this.loadUp[id]) || this.view().hide.includes(id); }
  // Skärmens vy (N1): { koll: { ordning, dolda }, dolj: [verktyg] }. HA (admin sparar) går före den lokala kopian.
  view() {
    const s = this.data.displays && this.data.displays[this.display.id], v = (s && s.view) || lsJson(LS_VIEW, {});
    const itemList = (x) => (Array.isArray(x) ? x.filter((i) => typeof i === "string" && META[i]).slice(0, 60) : []);
    const k = v.koll || {};
    return { koll: { order: itemList(k.order), hiddenOnes: itemList(k.hiddenOnes) }, hide: itemList(v.hide) };
  }
  // NAV-G8/G9: är valet låst för den här användaren? "yaml" = kortets inställningar, "admin" = admin sparat för skärmen
  // (icke-admin: HA:s val går före det lokala, så en knapp skulle inte göra något). "" = fritt.
  last(id) {
    if (id in this.loadUp) return "yaml";
    if (this.admin) return "";
    const s = this.data.displays && this.data.displays[this.display.id];
    return s && s.features && id in s.features ? "admin" : "";
  }
  viewLast() { if (this.admin) return ""; const s = this.data.displays && this.data.displays[this.display.id]; return s && s.view ? "admin" : ""; }
  async assignView(others) {
    const v = this.view(); others(v); ls.set(LS_VIEW, JSON.stringify(v));
    if (this.admin && this.hass && this.hass.callWS) {
      try { await this.write((d) => { const s = d.displays[this.display.id] || (d.displays[this.display.id] = { type: this.display.type, nameLabel: this.nameLabel() }); s.view = v; }); }
      catch (e) { console.warn("sg-hus-3d: vyn sparades bara på den här skärmen", e); }
    }   // icke-admin: bara lokalt; har admin sparat en vy för skärmen gäller den (som adminSatt)
    await this.apply();
  }
  // profilen för den här skärmen: YAML > hjälparen (plattor) > skärmens val i HA > alla. Admin kan gå ur tillfälligt (10 min).
  profileGround() {
    const c = this.card._config || {};
    if (c.profile && PROFILER[c.profile]) return c.profile;
    const s = this.data.displays && this.data.displays[this.display.id], own = s && PROFILER[s.profile] ? s.profile : "alla";
    const he = this.hass && this.hass.states && this.hass.states[c.childGuard_entity || "input_boolean.barnvaktslage"];
    if (he && he.state === "on" && this.display.type === "tile" && own === "alla") return "barnvakt";
    return own;
  }
  profile() { return this.admin && this.fullTo > Date.now() ? "alla" : this.profileGround(); }
  limited() { return this.profile() !== "alla"; }
  profileVia() {   // varför profilen gäller (för texten i panelen)
    const c = this.card._config || {}, s = this.data.displays && this.data.displays[this.display.id];
    if (c.profile && PROFILER[c.profile]) return "yaml";
    return s && PROFILER[s.profile] && s.profile !== "alla" ? "display" : this.profileGround() !== "alla" ? "hjalpare" : "";
  }
  kidRoom(displayId = this.display.id) {
    const c = this.card._config || {}; if (displayId === this.display.id && Array.isArray(c.room)) return c.room;
    const s = this.data.displays && this.data.displays[displayId]; return (s && Array.isArray(s.room)) ? s.room : [];
  }
  // barnets rumsgrupper i barnprofilen; tom lista = inga rum valda än (då gäller förslaget: rum som heter "<namn>s rum")
  kidGroups() {
    const g = this.card._data ? this.card._data.roomGroups : [], v = this.kidRoom();
    return v.length ? g.filter((x) => v.includes(x.id)) : g.filter((x) => /s rum$/i.test(x.nameLabel));
  }
  // får kortet styra / öppna more-info för entiteten i den här profilen?
  isAllowed(ent) {
    const p = this.profile(); if (p === "alla" || !ent) return true;
    const dom = String(ent).split(".")[0];
    if (p === "barn") return KID_DOMAINS.includes(dom) && (dom === "x" || this.kidGroups().some((g) => g.light.includes(ent)));
    return CHILD_GUARD_DOMAINS.includes(dom);
  }
  // U8 NP-2.2: lås per skärm, sparas bredvid profilen. bara = visar allt men styr inget, vinkel = går inte att vrida.
  // Bekvämlighet, inte skydd (samma konto kan styra på annat håll i HA). Fullt läge i 10 minuter går förbi båda.
  displayRead(displayId = this.display.id) { const s = this.data.displays && this.data.displays[displayId], l = (s && s.read) || {}; return { only: !!l.only, angle: !!l.angle }; }
  read_(what) { return !(this.admin && this.fullTo > Date.now()) && this.displayRead()[what]; }
  only() { return this.read_("only"); }
  async assignRead(displayId, what, turnedOn) {
    await this.write((d) => { const s = d.displays[displayId] || (d.displays[displayId] = { type: this.display.type, nameLabel: this.nameLabel(displayId) }); s.read = Object.assign({}, s.read, { [what]: !!turnedOn }); });
    await this.apply();
  }
  async assignProfile(displayId, profile, room) {
    await this.write((d) => {
      const s = d.displays[displayId] || (d.displays[displayId] = { type: this.display.type, nameLabel: this.nameLabel(displayId) });
      if (PROFILER[profile]) s.profile = profile;
      if (Array.isArray(room)) s.room = room.map(String).slice(0, 20);
    });
    await this.apply();
  }
  fullMode(turnedOn) {
    if (!this.admin) return;
    clearTimeout(this._fullT);
    this.fullTo = turnedOn ? Date.now() + FULL_MS : 0;
    if (turnedOn) this._fullT = setTimeout(() => { this.fullTo = 0; this.apply(); }, FULL_MS + 50);
    return this.apply();
  }
  // icke-admin: värdet är satt av admin i HA för den här skärmen och kan inte ändras här
  adminAssign(id) { const s = this.data.displays && this.data.displays[this.display.id]; return !this.admin && !!(s && s.features && id in s.features); }
  nameLabel(displayId = this.display.id) { const s = this.data.displays && this.data.displays[displayId]; return (s && s.nameLabel) || (displayId === this.display.id ? "Den här skärmen" : displayId); }

  // läser valen ur HA (anropas när hass först finns och därefter ibland)
  async retrieve() {
    if (!this.hass || !this.hass.callWS) return;
    try {
      this.data = Object.assign({ standard: {}, displays: {} }, (await (await import(new URL("./fn/halager.js" + new URL(import.meta.url).search, import.meta.url).href)).read(this.hass, KEY)) || {});
      ls.set(LS_CACHE, JSON.stringify(this.data));
      this.retrieved = true;
      if (this.admin) await this._register();
    } catch (e) { console.warn("sg-hus-3d: kunde inte läsa funktionsvalen ur HA, använder senaste kopian", e); }
    await this.loadSystem();
    await this.apply();
  }

  // admin-skärmar registrerar sig själva (namn "Platta 1" osv.) och uppdaterar senast_sedd högst en gång per timme
  async _register() {
    if (/Headless|Electron/.test(navigator.userAgent)) return;   // automatiska webbläsare (prov) blir inga skärmar
    const s = this.data.displays[this.display.id];
    const now = Date.now();
    if (s && s.latest_seen && now - Date.parse(s.latest_seen) < 3600e3) return;
    await this.write((d) => {
      const x = d.displays[this.display.id] || {};
      if (!x.nameLabel) {
        const tn = TYPES.find(([t]) => t === this.display.type)[1];
        const n = Object.values(d.displays).filter((y) => y.type === this.display.type).length + 1;
        x.nameLabel = `${tn} ${n}`;
      }
      x.type = x.type || this.display.type;
      if (!x.features && Object.keys(this.custom).length) x.features = Object.assign({}, this.custom);
      x.latest_seen = new Date(now).toISOString();
      d.displays[this.display.id] = x;
      for (const [i, y] of Object.entries(d.displays)) if (/(Dator|Telefon|Platta) \d+$/.test(y.nameLabel) && !(y.features || y.view || y.read || y.profile || y.room) && now - Date.parse(y.latest_seen) > 6e8) delete d.displays[i];   // oanvända standardnamn
    });
  }

  // läs om → ändra → skriv (en annan skärm kan ha skrivit under tiden). Bara admin kan skriva i HA.
  async write(others) {
    if (!this.admin || !this.hass || !this.hass.callWS) throw new Error("ej admin");
    const L = await import(new URL("./datakalla.js" + new URL(import.meta.url).search, import.meta.url).href);   // krockvakten; går läsningen inte skrivs inget
    const d = await L.readAndWrite(adaptSource(L.haSource(() => this.hass)), KEY, (v) => { others(v); }, (v) => Object.assign({ standard: {}, displays: {} }, v));
    this.data = d; ls.set(LS_CACHE, JSON.stringify(d));
  }

  // ändra ett val. mal = { skarm: id } eller { typ: "platta" }
  async assign(id, turnedOn, goal = { display: this.display.id }) {
    if (goal.display === this.display.id && !this.admin) {
      this.custom[id] = !!turnedOn; ls.set(LS_CUSTOM, JSON.stringify(this.custom));
      await this.apply();
      return "lokalt";
    }
    await this.write((d) => {
      if (goal.type) { d.standard[goal.type] = Object.assign({}, d.standard[goal.type], { [id]: !!turnedOn }); return; }
      const s = d.displays[goal.display] || (d.displays[goal.display] = { type: this.display.type, nameLabel: this.nameLabel(goal.display) });
      s.features = Object.assign({}, s.features, { [id]: !!turnedOn });
    });
    if (goal.display === this.display.id) { this.custom[id] = !!turnedOn; ls.set(LS_CUSTOM, JSON.stringify(this.custom)); }
    await this.apply();
    return "ha";
  }

  // NAV-G18: flera val i en skrivning och en tillampa (startlägen, grundvy). map = { id: bool }. Bara den här skärmen.
  async assignSeveral(map) {
    const ids = Object.keys(map || {}).filter((id) => META[id]); if (!ids.length) return;
    for (const id of ids) this.custom[id] = !!map[id];
    ls.set(LS_CUSTOM, JSON.stringify(this.custom));
    if (this.admin && this.hass && this.hass.callWS) {
      try { await this.write((d) => { const s = d.displays[this.display.id] || (d.displays[this.display.id] = { type: this.display.type, nameLabel: this.nameLabel() }); s.features = Object.assign({}, s.features, Object.fromEntries(ids.map((i) => [i, !!map[i]]))); }); }
      catch (e) { console.warn("sg-hus-3d: lagren sparades bara på den här skärmen", e); }
    }
    await this.apply();
  }
  // startlägen (G14): Enkel = telefonkolumnen, Vanlig = plattan, Allt = alla (inte tunga på telefon). Bara lager som finns här.
  startModeModule(nameLabel) {
    const i = { simple: 0, common: 1 }[nameLabel], tel = this.type() === "telefon", out = {};
    for (const f of FEATURES) if (f.kind === "layer" && this.finns(f.id) && !this.last(f.id)) out[f.id] = i === undefined ? !(tel && f.cost === "high") : !!f.standard[i];
    return out;
  }
  async dop(displayId, nameLabel, type) {
    nameLabel = String(nameLabel || "").trim().slice(0, 40);
    await this.write((d) => { const s = d.displays[displayId]; if (!s) return; if (nameLabel) s.nameLabel = nameLabel; if (type) s.type = type; });
    if (displayId === this.display.id && type) { this.display.type = type; ls.set(LS_TYPE, type); }
    await this.apply();
  }

  async forget(displayId) { await this.write((d) => { delete d.displays[displayId]; }); await this.apply(); }
  // NAV-G6: ta bort flera skärmar i en skrivning (aldrig den här). Svarar med antalet som togs bort.
  async clear(ids) { let n = 0; await this.write((d) => { n = 0; for (const id of ids) if (id !== this.display.id && d.displays[id]) { delete d.displays[id]; n++; } }); return n; }

  // startar det som ska vara på och stoppar det som ska vara av
  // PR-2b: vilka system hemmet har bekräftat (sg_system). Misslyckas läsningen behålls det förra.
  async loadSystem() {
    try {
      this.sysLib = this.sysLib || await import(new URL("./fn/system.js" + new URL(import.meta.url).search, import.meta.url).href);
      this.sys = this.sysLib.normSystem(await this.card._readOut(this.sysLib.KEY));
    } catch (e) { console.warn("sg-hus-3d: systemen (sg_system) kunde inte läsas", e); }
  }
  async apply() {
    if (!this.card._scen) return;
    if (!this.sysLib) await this.loadSystem();
    const job = [];
    for (const f of FEATURES) {
      const should = this.active(f.id);
      if (should && !this.activeOnes.has(f.id)) job.push(this._startUp(f.id));
      if (!should && this.activeOnes.has(f.id)) this._halt(f.id);
    }
    await Promise.all(job);
    this.card._fnChanged && this.card._fnChanged();
  }

  async _startUp(id) {
    if (this.loading.has(id)) return this.loading.get(id);
    const p = (async () => {
      try {
        const url = new URL(`./fn/${moduleFile(id)}.js` + new URL(import.meta.url).search, import.meta.url).href;
        const m = (await import(url)).default || {};
        if (!this.active(id) || !this.card._scen) return;   // hann slås av medan modulen laddades
        const setting = typeof m === "function" ? new m() : Object.create(m);
        this.activeOnes.set(id, setting);
        if (setting.start) await setting.start({ card: this.card, hass: this.hass, admin: this.admin, rotation: this.card.shadowRoot });
      } catch (e) {
        console.error(`sg-hus-3d: funktionen ${id} kunde inte laddas`, e);
        this.activeOnes.delete(id); this.error.add(id);
      } finally { this.loading.delete(id); }
    })();
    this.loading.set(id, p);
    return p;
  }

  _halt(id) {
    const m = this.activeOnes.get(id); this.activeOnes.delete(id);
    try { m && m.stop && m.stop(); } catch (e) { console.error(`sg-hus-3d: ${id}.stopp`, e); }
  }

  haltAll() { clearTimeout(this._fullT); this.fullTo = 0; for (const id of [...this.activeOnes.keys()]) this._halt(id); }
  update(h) {
    const p = this.profile(); if (this._laterProfile !== undefined && p !== this._laterProfile) this.apply();   // hjälparen slogs på/av
    this._laterProfile = p;
    for (const m of this.activeOnes.values()) if (m.update) try { m.update(h); } catch (e) { console.error(e); } }
  displayMode() { for (const m of this.activeOnes.values()) if (m.displayMode) try { m.displayMode(); } catch (e) { console.error(e); } }
  instant(t) { for (const m of this.activeOnes.values()) if (m.instant) try { m.instant(t); } catch (e) { console.error(e); } }
}
