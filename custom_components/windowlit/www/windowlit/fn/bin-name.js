/* What the name of a waste bin says about it. */
import { homeWords, says } from "./home-words.js";
import { plainName } from "./name-words.js";
/** Sensors that by their id are about the collection of waste, in the languages of the card. */
export const AUTO = /^binary_sensor\..*(sophamt|sopor|waste|garbage|refuse|trash)/;
const MORE_IDS = /^binary_sensor\.(.*_)?(mull(?!er)|muell(?!er)|abfall|abfuhr|afval|huisvuil|vuilnis|affald|skrald|avfall|soppel|jate|jatehuolto|roskat?_|dechets|ordures|poubelles?|basura|residuos|rifiuti|spazzatura|immondizia|smieci|odpady|contenedor(?:es)?_(?:de_)?(?:papel|carton|vidrio|plastico|organico|resto|envases|amarillo|azul|verde|marron)|biotonne|papiertonne|restmull|biomull|hausmull|gelbe_tonne|gelber_sack|restafval)/;
/** The nine languages with files of their own (home-words.js) are asked last. A bin that is full or has its lid open says nothing about the collection. */
export const AUTO_MORE = { test: (e) => MORE_IDS.test(e) || (homeWords().length > 0 && e.startsWith("binary_sensor.") && says("signs", "waste", e.slice(14)) && !says("signs", "none", e.slice(14))) };
const LETTER = /(?:k[aä]rl|\bbin)\s+([a-z0-9])\b/i;
// In the other languages the letter has to stand last or before a bracket: "bac à verre" and "pojemnik z papierem" have no letter.
const LETTER_MORE = /(?:tonne|container|kliko|spand|beholder|dunk|astia|säiliö|bac|poubelle|cubo|contenedor|bidone|cassonetto|pojemnik|kosz)\s+([a-z0-9])\s*(?=$|[(:,.–-])/i;
const letterHome = (name) => { const m = homeWords().length ? /^(.+?)\s+([a-z0-9])\s*(?=$|[(:,.–-])/i.exec(name || "") : null; return m && (says("signs", "bin", m[1], "end") || says("signs", "waste", m[1], "end")) ? m : null; };
/** "Bin A" and "Kärl A": the letter many collectors use for a bin. */
export const binLetter = (name) => (LETTER.exec(name || "") || LETTER_MORE.exec(name || ""))?.[1].toLowerCase() || letterHome(name)?.[2].toLowerCase();
/** Every bin letter that a text names: "Tonne A, Tonne B". */
export const lettersIn = (text) => String(text || "").split(/[,;+&/]/).map(binLetter).filter(Boolean);

/** The words that tell one bin from another, for the languages that idle-bin.js does not read by itself: "GFT", "Pap", "Orgánico". */
const BIN_WORD = /^(tonne|mulltonne|mull|abfall|container|kliko|afval|afvalbak|spand|beholder|dunk|affald|skrald|soppel|avfall|jate|jateastia|astia|roska|bac|poubelle|dechets?|ordures?|cubo|contenedor|basura|residuos|bidone|cassonetto|rifiuti|pojemnik|kosz|smieci|odpady|kasten|waste|trash|garbage|karl|sopkarl|sopor|tunna|soptunna|with|para|pour|fur|voor)$/;
export const ANY_BIN = { test: (w) => BIN_WORD.test(w) || (homeWords().length > 0 && (says("signs", "bin", w, "all") || says("signs", "waste", w, "all"))) };
export const binWords = (name) => plainName(name).split(" ").filter((w) => (w.length > 3 || /^(gft|pap|pmd)$/.test(w)) && !ANY_BIN.test(w));

/* The labels on a sorting bin: "Bin B (residual, plastic)" gets a black one and a purple one, in that order. */
const SORTED = [["#cca87d", /^(papp|paper|kartong|cardboard)/], ["#54a854", /^(mat$|matavfall|food|organi|kompost|compost|bio)/], ["#1f1f21", /^(rest|residual|general|brännbart|landfill)/], ["#9e5499", /^plast/], ["#8a939b", /^metal/], ["#3f8f8a", /^gla/]];
/* The other languages, letter for letter as plainName() writes them. Only the sort of the waste is read. "Gelber Sack", PMD, "Recyclage" and garden waste are mixed or differ
   between countries, and a colour in the name ("Blaue Tonne") is that of the bin: they keep the ordinary labels. A "Papierkorb" is a waste basket. */
const MORE = [["#cca87d", /^((alt)?papier(?!korb)|pappe|kartonn?|karton(gen|age)|papir(?!kurv)|pap$|karton|pahvi|kartonki|paperi(?!kori)|cart(a|one|on|ons)$|papel$|makulatur)/],
  ["#54a854", /^(bio|kompost|compost|matavf|gft|groente|madaffald|madrest|matrest|essensrest|speiserest|kuchenabf|biodechet|alimentaire|organi|umido$|ruokajat)/],
  ["#1f1f21", /^(rest|sekajat|hausmull|huisvuil|dagrenovation|menager|residuo$|indifferenziat|secco$|zmieszan)/], ["#9e5499", /^(plast|kunststof|muovi|tworzyw)/], ["#8a939b", /^(metal|altmetall)/], ["#3f8f8a", /^(gla[sz]|altglas|verre|vidrio|vetro|szkl|lasi$|lasij|lasinker)/]];
const FOOD = /\brest[eo]?s? (?:de )?(?:comida|cocina|cuisine|repas|table|alimentaires?)\b/g;   // "restos de comida" is food, "resto" is what remains
const SORTS = { paper: "#cca87d", food: "#54a854", rest: "#1f1f21", plastic: "#9e5499", metal: "#8a939b", glass: "#3f8f8a" };
const atHome = (text) => text.split(/[^\p{L}\p{N}]+/u).flatMap((w) => { const k = w && Object.keys(SORTS).find((s) => says("bins", s, w, "all")); return k ? [SORTS[k]] : []; });
export function binLabels(name, pal) {
  const find = (list, w) => list.find(([, r]) => r.test(w))?.[0] || [], text = String(name || "").toLowerCase(), food = plainName(text).replace(FOOD, "organico");
  let l = food === plainName(text) ? text.split(/[^a-zåäö]+/).flatMap((w) => find(SORTED, w)) : [];
  const more = food.split(" ").flatMap((w) => find(MORE, w)); if (more.length > l.length) l = more;
  if (homeWords().length) { const own = atHome(text); if (own.length > l.length) l = own; }
  return l.length ? { ...pal, label1: l[0], label2: l[1] || l[0] } : pal;
}

/* Letters of 3 × 5 squares, row by row from the top. */
const FONT = { a: "25755", b: "65656", c: "34443", d: "65556", e: "74647", f: "74644", g: "34553", h: "55755", 1: "26227", 2: "61247", 3: "61216", 4: "55711", 5: "74616", 6: "34757", 7: "71122", 8: "75757", 9: "75716" };
/** The filled squares of a letter as [column, row from the top]; none for a letter without a drawing. */
export const squares = (c) => [...(FONT[c] || "")].flatMap((v, row) => [0, 1, 2].filter((k) => +v & (4 >> k)).map((k) => [k, row]));
