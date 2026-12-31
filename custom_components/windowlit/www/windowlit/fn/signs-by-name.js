// A doorbell and the collection of waste, known by the name they have in Home Assistant when the id says nothing: "Türklingel" on binary_sensor.shelly_input_0.
// Only the languages of the home are asked, and English. A wrong hit is worse than none: the doorbell has to stand last, and the waste has to be collected, for "garbage disposal" is a sink and "waste water" a pump.
// The languages with a file of their own (home-words.js) use the words in it. Written as names; accents and capitals do not matter.
import { homeWords, says, tongues, wordTest } from "./home-words.js";
import { swedish } from "./land.js";

const RING = {
  en: "door ?bells?(?: (?:button|press|pressed|ring|ringing|rang|visitor))?", sv: "(?:dörr|ring|port|entré)klock(?:a|an)", de: "(?:haus)?tür(?:klingel|glocke)|klingel(?:taster|knopf)?", nl: "(?:voor)?deurbel", da: "(?:dør|ringe)klokken?",
  nb: "(?:ringe|dør)klokk(?:e|en|a)", fi: "ovikello", fr: "sonnette(?: de (?:la )?porte| d entrée)?", es: "timbre(?: de (?:la )?(?:puerta|entrada|calle))?", it: "campanello(?: (?:della )?porta| d ingresso)?", pl: "dzwonek(?: do drzwi)?",
};
const NO_RING = {
  en: "silen*|mute*|quiet|snooz*|disabl*|no|not|without|phone|bike|bicycle|school|test", sv: "tyst*|ljudlös|ingen|utan|telefon*|cykel|skol*", de: "stumm*|lautlos*|leise|keine?|ohne|handy|telefon|fahrrad|schul*", nl: "stil*|geen|zonder|telefoon|fiets|school",
  da: "lydløs|stille|ingen|uden|telefon|cykel|skole", nb: "lydløs|stille|ingen|uten|telefon|sykkel|skole", fi: "äänetön|hiljainen|ei|puhelin|pyörän|koulun", fr: "silen*|muet*|sans|pas|téléphone|vélo|école", es: "silen*|sin|no|teléfono|móvil|bicicleta|colegio|escuela",
  it: "silen*|muto|senza|nessun|telefono|bicicletta|scuola", pl: "cich*|wycisz*|bez|brak|telefon*|rower*|szkoln*",
};
const WASTE = {
  en: "(?:waste|garbage|refuse|trash|rubbish|recycling|bins?) (?:collection|pick ?up|day)", sv: "sop(?:hämtning|tömning)*|(?:avfalls|sop)hämtning", de: "(?:müll|abfall|sperrmüll|papier|bio|restmüll|altpapier)?abfuhr|(?:müll|abfall|papier|biomüll|restmüll)abholung|mülltag",
  nl: "(?:afval|vuil|vuilnis|huisvuil)(?:ophaal|ophaling|inzameling)*|ophalen (?:afval|vuilnis)", da: "(?:affalds|skralde)(?:afhentning|tømning|dag)|tømning af (?:affald|skrald)", nb: "(?:søppel|avfalls|boss)(?:tømming|henting|dag)", fi: "jäte(?:huolto|auto)|roska(?:auto|päivä)|(?:roskien|jätteiden|jäteastian) (?:tyhjennys|nouto|keräys)",
  fr: "(?:collecte|ramassage|passage) (?:d(?:es?|u) )?(?:déchets|ordures|poubelles?|recyclables|tri|verre|papier)|jour des poubelles", es: "recogida (?:de )?(?:la )?(?:basuras?|residuos|papel|vidrio|envases|orgánica)", it: "(?:raccolta|ritiro) (?:de(?:i|lla) )?(?:rifiuti|differenziata|carta|plastica|umido|vetro|spazzatura)",
  pl: "(?:wywóz|odbiór) (?:śmieci|odpadów|papieru|szkła|plastiku|bio)",
};
const NO_WASTE = "full|missed|cancel*|skip*|lid|no|not|fault|error|problem|battery|silen*|mute*|disabl*|enabl*|voll|verpasst|fehler|batterie|kein*|vol|gemist|geen|fout|batterij|fuld|aflyst|ingen|fejl|batteri|inställd|missad|full|avlyst|feil|täynnä|peruttu|ei|pleine?|manquée?|annulée?|erreur|pas|llen[oa]|cancelada|error|sin|batería|pien[oa]|annullat[oa]|errore|batteria|pełn[ya]|odwołan[ya]|błąd|brak|bateria";

const TESTS = new Map(), test = (list, kind, edge) => { let t = TESTS.get(list + kind + edge); if (!t) TESTS.set(list + kind + edge, (t = wordTest(list, edge))); return t; };
let known = new Map(), of = null, spoken = "";
function ask(h, e, part, lists, no, edge) {
  const s = h.states[e], r = (h.entities || {})[e] || {}, name = s?.attributes?.friendly_name; if (!name || swedish(h) || r.translation_key || r.entity_category || r.hidden) return false;
  const L = ["en", ...tongues(h)], key = L.join(); if (of !== homeWords() || spoken !== key || known.size > 4000) { known = new Map(); of = homeWords(); spoken = key; }   // asked about every sensor again and again
  const id = part + name; let hit = known.get(id); if (hit !== undefined) return hit;
  hit = (L.some((l) => lists[l] && test(lists[l], part, edge)(name)) && !L.some((l) => { const n = typeof no === "string" ? no : no[l]; return n && test(n, "no" + part, "")(name); })) || (homeWords().length > 0 && says("signs", part, name, edge) && !says("signs", "none", name));
  known.set(id, hit); return hit;
}
/** Is this binary sensor a doorbell by its name? Not when the integration says what it is. */
export const ringsByName = (h, e) => e.startsWith("binary_sensor.") && !h.states[e]?.attributes?.device_class && ask(h, e, "ring", RING, NO_RING, "end");
/** Does its name say that the waste is collected? */
export const wasteByName = (h, e) => e.startsWith("binary_sensor.") && ask(h, e, "waste", WASTE, NO_WASTE, "");
