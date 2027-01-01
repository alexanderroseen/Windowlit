// The question before something is switched off that does harm when it is off: "Switch off Freezer?". One rule and the same words for the 3D card, the quick card
// and the dashboard. What an administrator has chosen under "Ask first" in the 3D card goes before the name; when the choice cannot be read the name decides.
import { dom, nameLabel } from "./entity-names.js";
import { says } from "./home-words.js";
import { named, thingIn } from "./name-words.js";
import { t, listCard } from "./lang.js";

export const ON_OF = new Set(["switch", "fan", "input_boolean", "humidifier"]);
// What does harm when it is switched off by mistake. Fridges and hot water are in name-words.js; here is the rest: aquariums, ventilation and boilers, pumps, networks, alarms and
// medical equipment. The first line reads parts of words, so "Kylpyhuone" (a bathroom), "Decoration", "Pumpkin" and "Servering" are taken out. A fan ("Lüfter", "Ventilador") is not ventilation.
const IMPORTANT = /frys|kyl(?!py|ie|e(?!n|l))|freezer|fridge|router|modem|server(?!ing)|proxmox|\bnas\b|deco(?!r)|unifi|pump(?!kin)|varmvatten|akvari|larm|ventilation|ftx/i;
const HARM = named("deep freeze|furnace|immersion heater|kühl(?:truhe|box)*|koelvries*|kylmiö*|kylmäkaap*|viinikaap*|chłodziark*|heladera|surgelatore"
  + "|*a(?:qu|kv|kw)ari*|*akvaario*|acuario*|acquari*|terrari*|terraario*|pecera"
  + "|*lüftung(?:s*)?|kwl|*ventilatiesysteem|*ventilatie(?:box|unit)?|wtw|*ventilasjon*|*ilmanvaihto*|vmc|ventilación|ventilazione|wentylacj*|rekuperat*|mvhr"
  + "|boiler(?! ?(?:room|raum|ruimte))*|*heizkessel*|durchlauferhitzer*|cv ?ketel|chaudière|cumulus|caldera|caldaia|calentador(?: de agua)?|termo eléctrico|bojler*|kocioł|kotła|podgrzewacz* wody|*varaaja*|vandvarmer*|varmt(?:vands|vanns)*"
  + "|*pomp|pompes?|pomp(?:a|y)|bombas?(?: de)?|*pumppu*"
  + "|routeur|ruter*|reitit*|rúter|enrutador|modeemi*|módem|serveur|servidor|palvelin*|palvelime*|serwer*|fritz ?box*|(?:free|live)box"
  + "|*hälyt*|*varoit*|antifurt*|einbruch*|inbraak*"
  + "|cpap|bipap|respira(?:t|d)*|andningsapparat*|(?:medical|breathing) (?:device|equipment|machine|cpap)|medicinsk(?:t|a)?|medizin(?:isch|gerät|technik)*|medisch*|medisinsk*|lääkint*|appareil médical|(?:equipo|aparato) médico|(?:apparecchio|dispositivo) medico|medyczn*"
  + "|oxygen*|syrgas*|*sauerstoff*|*zuurstof*|(?:oksygen|syre|ilt)(?:koncentrator|konsentrator|apparat)*|happi(?:rikas|kone|laite)*|oxygène|oxígeno|ossigeno|tlenu|tlenow*|*beatmung*|beademing*|hengityskone*|dial(?:ys|is|iz)*|insulin*|insuliin*");
const important = (s) => IMPORTANT.test(s) || thingIn(s, "fridge water") || HARM(s) || says("home", "harm", s);
/** Ask before this is switched off? saved: the choice under "Ask first", true or false; anything else = nobody has chosen. */
export const asksOff = (e, name, saved) => (typeof saved === "boolean" ? saved : ON_OF.has(dom(e)) && important(e + " " + name));
/** Question, explanation and the button that does it. The other button is "Cancel". */
export const OFF_WORDS = (ents) => (ents.every((e) => dom(e) === "light") ? ["Turn off {a}?", "Is usually on, or is set to ask first.", "Turn off"] : ["Switch off {a}?", "Is usually on, or is set to ask first.", "Switch off"]);

const chosen = new WeakMap(), NONE = { v: {}, read: Promise.resolve() };   // one list per connection, followed: a choice made on another screen counts at once
function store(h) {
  const c = h?.connection; if (!c?.subscribeMessage) return NONE;
  if (!chosen.has(c)) {
    const o = { v: {} }; chosen.set(c, o);
    o.read = new Promise((done) => { setTimeout(done, 1000); import("./ha-storage.js").then((S) => S.follow(h, "sg_fraga_forst", (v) => { o.v = v && typeof v === "object" ? v : {}; done(); })).catch(done); });
  }
  return chosen.get(c);
}
export const choices = (h) => store(h).v;
/** When the choices have been read, or after a second without an answer. */
export const ready = (h) => store(h).read;
/** Those of the entities that are on now and must not be switched off without a question. label: what a button calls the thing, when it has a name of its own. */
export const risky = (h, ents, label = "") => { const saved = choices(h); return ents.filter((e) => h.states[e]?.state === "on" && asksOff(e, `${nameLabel(h, e)} ${label}`, saved[e])); };
const stateOf = (h, ents) => ents.map((e) => h?.states?.[e]?.state).join();
export function question(h, ents, name) {
  const [q, text, yes] = OFF_WORDS(ents); return { q: t(h, q, { a: name || listCard(h, ents.map((e) => nameLabel(h, e))) }), text: t(h, text), yes: t(h, yes), ents, was: stateOf(h, ents) };
}
/** A question about something that has changed since it was asked is no question any more. */
export const outdated = (h, q) => !!q && q.was !== undefined && stateOf(h, q.ents) !== q.was;
