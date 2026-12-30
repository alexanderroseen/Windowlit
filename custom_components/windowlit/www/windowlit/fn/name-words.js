// The words for machines, and for what else is warm or cold than a room, in eleven languages. Those for rooms are in light-level.js.
// Nine more languages have files of their own, fetched where they are spoken: home-words.js.
// A name is a guess: what somebody has chosen or Home Assistant says goes first.
import { homeWords, said, says } from "./home-words.js";
const LETTERS = { ß: "ss", ø: "o", æ: "a", œ: "o", ł: "l", ae: "a", oe: "o", ue: "u" };   // "kuehlschrank" in an id
const letters = (s) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ß|ø|æ|œ|ł|[aou]e/g, (c) => LETTERS[c]);
export const plainName = (s) => letters(String(s ?? "")).replace(/[^\p{L}\p{N}]+/gu, " ").trim();

const ROOM = "(?![a-z]*(?:raum|rum|rom|huone|kamer|ruimte|hok|zimmer|keller|hau?s|huis)(?:s|met|en)?(?![a-z]))";
/** A test for whole words. "*" is any letters, for machines not a room ("Waschmaschinenraum"). */
export function named(list, machines) {
  let re;
  return (text) => (re ||= new RegExp("(?:^|[^a-z])(?:" + letters(list).replace(/\\w\*|([a-z)]?)\*/g, (all, c) => (c === undefined ? all : c + (machines && c ? ROOM : "") + "[a-z]*")) + ")(?![a-z])")).test(plainName(text));
}

// The hall inside the front door, and what only leads from one room to another.
const ENTRY = "foyer|lobby|mud ?room|boot ?room|farstu*|förstuga*|kapprum*|*flur|diele|*eingang|eingangsbereich|windfang|vorzimmer|vorraum|(?:voor)?hal|inkomhal|ingang|voorportaal|yttergang|vindfang|forstue|indgang*|inngang*|*eteinen|eteis*|aula|tuulikaappi|vestibule|recibidor|zaguán|vestíbulo|ingresso|anticamera|przedpok(?:ó|o)j|hol|wiatrołap|przedsionek|sień|wejście";
const PASSAGE = "korridor*|corridor|passage|(?:achter|tussen)hal|gang|gangen|overloop|(?:fordelings|mellem|bag)gang|käytävä*|couloirs?|dégagement|palier|pasillo|distribuidor|corridoio|disimpegno|korytarz*";
/** Places that more than the light asks about: light-level.js, room-use.js, motion.js, idle-board.js and outer-doors.js. */
export const PLACES = {
  hall: ENTRY + "|" + PASSAGE,
  entry: ENTRY,
  backWay: "bryggers*|grovkjøkken*|bijkeuken|groventré*",   // where the washing is done, and the door people use every day in some countries
  garage: "*garasje(?:n|r)?|autohalli|garaje|garaż*|autotalli*|autorimessa|box auto|cochera",
  patio: "terras|terassi*|terra[sz]a|terrazza|terrazzo|taras*",
};

const FREEZER = "freezer|\\w*frys(?!skydd|e?punkt|risk|esikr)\\w*|gefrier(?!punkt|schutz)*|vriezer*|vrieska*|vrieskist*|diepvries*|*pakasti*|congel*|zamraża*";
const THINGS = {
  freezer: FREEZER,
  fridge: "fridge|refriger*|kyl|kylen|kylskåp\\w*|*kühlschr*|*koelkast*|kj?øleska[bp]*|jääkaap*|frigo*|nevera*|lodówk*|lodówce|" + FREEZER,
  dish: "dishwasher|diskmaskin\\w*|*geschirrspül*|spülmaschin*|vaatwas*|opp?vaske?maskin*|astianpesu*|lave ?vaisselle|lavavajilla*|lavastovigli*|zmywark*|zmywarce",
  washer: "washing machine|washer|tvättmaskin\\w*|*waschmaschin*|wasmachine*|vaskemaskin*|*pesukone*|lave ?linge|lavadora*|lavatric*|pralk*|pralce",
  dryer: "dryer|tumble\\w*|\\w*torktumlar\\w*|tork(?:skåp|maskin)\\w*|(?!hande|haar)*trockner*|(?:was)?droger|tørretumbl*|tørketrom*|tørr?k?eska[bp]*|kuivausrum*|sèche ?linge|secadora*|asciugatric*|suszark*|suszarce",
  oven: "oven|ugn\\w*|*backofen*|ofen|ofentür|(?:steke|bag?e)?ovn(?:en)?|ovnsdør*|uunin?|porte du four|horno*|forn[oi]|piekarnik*",
  micro: "microwave|mikrovågsugn\\w*|mikrowell*|magnetron*|mikrobølge*|mikroaalto*|micro ?ond*|mikrofal*",
  box: "(?:letter|mail) ?box|parcel box|(?:post|brev|paket)låd\\w*|briefkasten*|brievenbus*|postkass*|pakk?e?t?bo(?:x|ks)*|postilaatik*|boîte aux lettres|buz[oó]n*|cassetta (?:delle lett|post)*|skrzynk[ai] (?:na listy|poczt*)",
  pool: "pool(?! ?(?:room|house|rum|raum|hus|haus))\\w*|swimming|spa|(?:spabad|badtunn)\\w*|jacuzzi|hot ?tub|whirlpool|schwimmb*|zwembad*|svømmeba*|basseng*|uima ?al*|palju*|piscin(?:a|e)|basenu?|sauna(?:n|en|ofen|ovn)?|kiuas|bastu\\w*|badstu(?:en?)?|a(?:qu|kv|kw)arium|terrarium|akvaario|acq?uario",
  water: "varmvatten\\w*|vattenvarmare|water ?heater|(?:hot|warm) ?water|dhw|(?:warm|brauch)wasser*|varmt ?van[dn]*|brugsvand*|käyttöve*|lämmin ?ve*|eau chaude|chauffe eau|agua caliente|acqua calda|scalda(?:bagno|cqua)|ciepła woda|cwu",
  // a bed, not a bedroom ("camera da letto") and not a flower bed ("Blumenbeet")
  bed: "(?:doppel|einzel|ehe|kinder|baby|gäste|hoch|stock|etagen|boxspring|himmel)?bett(?:en|s|kasten|rahmen|licht|leiste|beleuchtung)?|(?:\\w+persoons|kinder|baby|stapel|hoog|boxspring)bed|ledikant|(?:dobbelt|enkelt|kontinental|kø[jy]e|barne|børne|baby)?seng(?:en|e|ekant*|egavl*|elys*)?|\\w*sänky(?!kamari)\\w*|\\w*sängyn?|\\w*sängyssä|lits?|camas?|literas?|(?<!(?:camera|stanza) da |zona )letto|(?<!zona )lett(?:o|ino) (?:matrimoniale|singolo|a castello)|lettin[oi]|łóżk*|łóżecz*",
};
const TEST = Object.fromEntries(Object.entries(THINGS).map(([k, list]) => [k, named(list, 1)]));
// "Cuarto de la lavadora" is a room
const ITS_ROOM = /\b(cuarto|stanza|locale?) d[a-z]+ (l[ae] )?[a-z]+/g;
const seen = new Map(), MACHINES = new Set("fridge freezer dish washer dryer oven micro".split(" ")), IS = { both: "washer dryer", freezer: "freezer fridge" };
let words = null;
export function thingIn(text, kinds = "fridge dish washer dryer oven micro") {
  if (words !== homeWords()) { words = homeWords(); seen.clear(); }
  const key = kinds + "|" + text; if (seen.has(key)) return seen.get(key);
  const s = plainName(text).replace(ITS_ROOM, " "), own = said("machines", text)?.kind, is = own && (IS[own] || own).split(" "), hit = kinds.split(" ").some((k) => (own && MACHINES.has(k) ? is.includes(k) : TEST[k](s)));
  if (seen.size > 3000) seen.clear(); seen.set(key, hit); return hit;
}

// Loose, as in the makers' keys ("upperoven_time_left"). The dryer goes first: it often stands in the laundry room.
const LOOSE = { dish: /dish/, dryer: /dryer/, washer: /washer|washing|tvatten/, oven: /oven|(^|[^l])ugn(en)?([^a-z]|$)|(^|[^a-z])cooker([^a-z]|$)/ };
const BOTH = named("*wash(?:er|ing)? ?(?:and )?(?:tumble ?)?dry*|kombinerad tvätt*|waschtrockn*|was ?droog*|vasketørr*|kuivaava pesu*|lava(?:dora)? ?secadora|lavasciuga|lavante séch*|pralko ?susz*");
/** print, both (washes and dries), dish, dryer, washer, oven, "", or null: nobody waits for it */
export function machineOf(text) {
  const own = said("machines", text)?.kind; if (own) return own === "micro" ? null : /none|fridge|freezer/.test(own) ? "" : own;
  const s = plainName(text); if (/mikro|microwave|dish ?warmer|hood|flakt/.test(s) || TEST.micro(s)) return null;
  return /3d *(print|skriv|druck)|octoprint|prusa|bambu ?lab/.test(s) ? "print" : BOTH(s) ? "both" : Object.keys(LOOSE).find((k) => LOOSE[k].test(s) || TEST[k](s)) || "";
}

// An outer door beside a machine is still an outer door.
const OUTER = named("front door|next to|ytterdör*|bredvid|haustür*|eingangstür*|neben|voordeur*|naast|(?:hoved|yder|inngangs)dør*|ved siden|ulko ?ov*|vieres*|porte d entrée|à côté|puerta (?:de )?(?:principal|entrada)|junto|al lado|porta d ingresso|accanto|drzwi wejś*|obok");
/** A machine or a letter box. What is not certain is a door of the house. */
export const notADoor = (s) => thingIn(s, "box") || (thingIn(s) && !OUTER(s));

/* A switch for guest mode, in eleven languages. The whole name has to say it: "Gästemodus an" and "Gäste im Haus" do, "Gäste-WC", "Guest house" and "Wifi invités" do not.
   A miss is seen in the settings, a wrong one hides the locks whenever the light in the guest room is on. */
const GUEST_MODE = "(?:gäst|besöks)läget?|(?:guests?|visitors?) mode|(?:gäste?|besuch(?:s|er)?) ?mod(?:us|e)|(?:gast(?:en)?|logeer|logees?|bezoek(?:ers)?) ?(?:modus|mode|stand)|(?:gæste?|gjeste?|besøgs?|besøks?) ?(?:modus|mode|tilstand)(?:en)?"
  + "|(?:vieras|vierailu|vierailija) ?(?:tila|moodi)|mode (?:des )?(?:invité|visiteur)s?|modo (?:de |para )?(?:invitad[oa]|huésped|huéspede|visita)s?|mod(?:alità|o) (?:per )?(?:gli )?ospit[ei]|tryb (?:dla )?goś(?:cia|ci|cinny)";
const GUESTS_HERE = "gäst(?:er|erna)?|guests?|gäste?|gast(?:en)?|gæst(?:er|erne)?|gjest(?:er|ene)?|vieraat|vieraita|invités?|invitad[oa]s?|huésped(?:es)?|ospit[ei]|goś(?:ć|cie|ci)";
// What may stand beside it. The word for a house only beside the mode: "Guest house" and "Casa ospiti" are houses.
const HERE = "hemma|på besök|på|aktivt?|(?:at )?home|here|staying|present|on|active|enabled|da|zu ?hause|im haus|anwesend|aktiv|an|ein|thuis|in huis|aanwezig|aan|actief|hjemme|på besøg|på besøk|kotona|kylässä|paikalla|päällä|à la maison|présente?s?|activée?|en casa|presentes|activ[oa]s?|in casa|presenti|attiv[oa]|w domu|obecni|aktywny|włączony";
const LEAD = "vi har|har|we have|have|wir haben|we hebben|meillä on|on a des|les|des|hay|tenemos|abbiamo|gli|mamy|są", HOUSE = "hus|huset|home|house|haus|huis|hjem|koti|maison|casa|dom";
let guestRe;
/** Does this name (or id, without its domain) say guest mode? */
export function guestName(text) {
  const s = plainName(text).replace(/ \d+$/, ""); if (!s || /\bgusts?\b/i.test(text)) return false;   // the ue of "guest" is folded, and then a gust of wind looks the same
  if (says("home", "guest", String(text).replace(/[ _]\d+$/, ""), "all")) return true;   // the nine languages with files of their own
  return (guestRe ||= new RegExp(letters(`^(?:(?:(?:${HOUSE}|${HERE}) )*(?:${GUEST_MODE})(?: (?:${HOUSE}|${HERE}))*|(?:(?:${LEAD}) )?(?:${GUESTS_HERE})(?: (?:${HERE}))*)$`))).test(s);
}

/* "Today" and "tomorrow" as the sensors for waste and post say them. The whole text has to be the word: "Morgen" is a day, "Morgenrot" and "Guten Morgen" are not. */
const DAYS = ["idag|i dag|today|heute|vandaag|tänään|aujourd'hui|hoy|oggi|dziś|dzisiaj", "imorgon|i morgon|tomorrow|morgen|imorgen|i morgen|huomenna|demain|mañana|domani|jutro"];
const DAY_OF = new Map(DAYS.flatMap((list, n) => list.split("|").map((w) => [plainName(w), n])));
/** 0 for today, 1 for tomorrow, null for anything else. */
export const dayWord = (text) => DAY_OF.get(plainName(text)) ?? (says("home", "today", text, "all") ? 0 : says("home", "tomorrow", text, "all") ? 1 : null);

/* plant-words.js, fetched when a plant or a tree needs it. */
const TONGUE = { nb: "no", nn: "no", dk: "da", at: "de", ch: "de", be: "nl" };
let plants = null, coming = null, home = [];
export const plantWords = () => plants;
/** Also the language of the country: many have an English Home Assistant and a German garden. */
export const homeLanguages = () => home;
export function setHome(hass) {
  const c = hass?.config;
  if (hass) home = [c?.language, hass.language, c?.country].filter(Boolean).map((l) => { const [s] = l.toLowerCase().split(/[-_]/); return TONGUE[s] || s; });
}
export const isAbroad = () => home.some((l) => "de nl da no fi fr es it pl".includes(l));
/** Never fails. True when they came now. */
export const fetchPlantWords = async () => !plants && (coming ||= import(new URL("./plant-words.js" + new URL(import.meta.url).search, import.meta.url).href).then((m) => { plants = m; return true; }, () => { coming = null; return false; }));
