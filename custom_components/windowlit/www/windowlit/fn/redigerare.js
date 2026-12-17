// GUI-1 (REGISTER GUI-1/GUI-1b): kortens inställningar i Home Assistants visuella redigerare, svenska + engelska.
// Laddas bara när redigeraren öppnas (dynamisk import ur getConfigForm), aldrig med kortet. YAML fungerar som förut.
// Regel: varje ny kortinställning får sitt fält här i samma steg. Det formuläret inte kan visa (t.ex. visa_3d per snabbval)
// kastar i assertConfig – då byter HA själv till YAML-läget med meningen som förklaring.
import { isSv as sv } from "./sprak.js";   // HX-3a: samma språkregel som korten
import { partField, CHOICE } from "./delar.js";   // SL-b0
const choice = (...v) => ({ select: { mode: "dropdown", options: v.map(([value, s, e]) => ({ value, label: sv() ? s : e })) } });
const enh = (domain) => ({ entity: { multiple: true, domain } });

/** falt: [namn, selektor, etikett sv, etikett en, hjälp sv, hjälp en, standard]; standard gör att ett reglage utan värde visas rätt; kontroll(c) kastar när YAML behövs */
export function formEl(field, verification) {
  const t = {};
  // SL-b0: en grupp är ["namn", null, sv, en, hjälp sv, hjälp en, [fält…]] → HA:s hopfällda ruta med platta nycklar
  const sch = (f) => f.map(([name, selector, ...x]) => { t[name] = x; return selector ? (x[4] === undefined ? { name, selector } : { name, selector, default: x[4] }) : { type: "expandable", name, flatten: true, schema: sch(x[4]) }; });
  const schema = sch(field);
  const g = (s, i) => (t[s.name] || [])[i + (sv() ? 0 : 1)];
  return {
    schema,
    computeLabel: (s) => g(s, 0),
    computeHelper: (s) => g(s, 2),
    assertConfig: (c) => { const f = verification && verification(c || {}); if (f) throw new Error(sv() ? f[0] : f[1]); },
  };
}

export const quickCardForm = () => formEl([
  ["title", { text: {} }, "Rubrik", "Title", "Visas överst i kortet.", "Shown at the top of the card."],
  ["actions", enh(), "Snabbval (högst sex)", "Quick actions (up to six)",
    "Det du använder oftast, i den ordning handen ska hitta dem. Lampor tänds och släcks, skript körs, resten öppnar Home Assistants ruta.",
    "What you use most, in the order your hand should find them. Lights toggle, scripts run, the rest open Home Assistant's dialog."],
  ["photo", choice(["auto", "Automatiskt", "Automatic"], ["photo", "Foto", "Photo"], ["plan", "Ritning", "Floor plan"], ["none", "Ingen bild", "No picture"]),
    "Bild", "Picture", "Tomt = automatiskt: fotot när det är gjort ur samma modell som ritningen, annars ritningen.",
    "Empty = automatic: the photo when it is made from the same model as the plan, otherwise the plan."],
  ["plot", choice(["without", "Bara huset", "House only"], ["including", "Med tomten och utelamporna", "With the garden and outdoor lights"]),
    "Tomten i bilden", "Garden in the picture", "Tomt = bara huset.", "Empty = house only."],
  ["theme", choice(["auto", "Följ Home Assistant", "Follow Home Assistant"], ["bright", "Ljust", "Light"], ["isDark", "Mörkt", "Dark"]),
    "Färgtema", "Colour theme", "Tomt = följ Home Assistant.", "Empty = follow Home Assistant."],
  ["view3d", { text: {} }, "Sida för 3D-vyn", "3D view path", "Dit Öppna i 3D leder. Tomt = /huset-3d/huset.", "Where Open in 3D goes. Empty = /huset-3d/huset."],
  ["persons", enh("person"), "Personer som räknas", "People to count", "Tomt = alla personer utom surfplattor och liknande.", "Empty = all people except tablets and similar."],
  ["read", enh("lock"), "Lås som räknas", "Locks to count", "Tomt = alla lås.", "Empty = all locks."],
  ["openings", enh(["binary_sensor", "cover"]), "Dörrar och fönster som räknas", "Doors and windows to count",
    "Tomt = alla dörr-, fönster- och portgivare.", "Empty = all door, window and garage door sensors."],
  ["battery", { number: { min: 5, max: 50, step: 5, mode: "box", unit_of_measurement: "%" } }, "Gräns för lågt batteri", "Low battery limit",
    "Batterier under gränsen nämns. Tomt = 15 %.", "Batteries below the limit are mentioned. Empty = 15 %."],
  // SL-12 V4: kortets delar går att slå av, tomt = visas
  ["sn_visas", null, "Det som visas", "What is shown", "Slå av det kortet inte ska visa.", "Turn off what the card should not show.", [
    ["heading", "Rubriken", "Title"], ["atHome", "Hemma", "Home"], ["sakert", "Lås och dörrar", "Locks and doors"], ["need", "Behöver dig", "Needs you"],
    ["source", "Förklaringen längst ned", "Footnote"]].map(([id, s, e]) => [id === "heading" || id === "source" ? `show_${id}` : `visa_${id}`, { boolean: {} }, s, e, "Standard: på.", "Default: on.", true])],
], (c) => (c.actions || []).some((x) => typeof x != "string") ? ["Snabbval med egna val (t.ex. visa_3d) redigeras i YAML.", "Quick actions with own options (e.g. visa_3d) are edited in YAML."]
  : typeof c.image == "string" ? ["En egen bildadress redigeras i YAML.", "A custom picture address is edited in YAML."] : null);

export const adjustForm = () => formEl([
  ["room", { entity: { domain: "light" } }, "Rum (ljusgrupp)", "Room (light group)",
    "Gruppen vars ljus justeras. Väljer du ett rum gäller kortet bara det.", "The group whose light is adjusted. Choosing a room limits the card to it."],
  ["whole_theHouse", { boolean: {} }, "Hela huset", "Whole house", "Justerar alla ljusgrupper samtidigt när inget rum är valt.",
    "Adjusts all light groups at once when no room is chosen."],
  ["groups", enh("light"), "Grupper som räknas i hela huset", "Groups counted for the whole house",
    "Tomt = alla ljusgrupper.", "Empty = all light groups."],
], (c) => !c.room && !c.whole_theHouse ? ["Välj ett rum eller slå på Hela huset.", "Choose a room or turn on Whole house."] : null);

export const house3dForm = () => formEl([
  ["modeKey", choice(["standard", "Standard", "Standard"], ["idle", "Skärmsläckare", "Screensaver"], ["wall", "Väggpanel", "Wall panel"]),
    "Visning", "Display", "Skärmsläckare: huset roterar lugnt utan knappar. Väggpanel: väder, tid och rummen för en fast skärm på väggen. Tomt = standard.",
    "Screensaver: the house turns slowly without buttons. Wall panel: weather, time and rooms for a fixed screen on the wall. Empty = standard."],
  // YT-4f/SL-b0: skärmsläckarens val (gäller bara Visning = Skärmsläckare) ur den gemensamma dellistan fn/delar.js, hopfällda
  ["sk_visas", null, "Skärmsläckare – det som visas", "Screensaver – what is shown", "", "", [...partField().turnedOn,
    ...CHOICE.map(([n, sn, en, hs, he, itemList]) => [n, choice(...itemList), sn, en, hs, he])]],
  ["sk_kallor", null, "Skärmsläckare – datakällor", "Screensaver – data sources", "", "", partField().ent],
  ["start", choice(["utomhus", "Utifrån", "Outside"], ["inomhus", "Inifrån", "Inside"]), "Startvy", "Start view", "Tomt = utifrån.", "Empty = outside."],
  ["quality", choice(["auto", "Automatiskt", "Automatic"], ["low", "Låg", "Low"], ["medium", "Mellan", "Medium"], ["high", "Hög", "High"], ["ultra", "Högsta", "Ultra"]),
    "Bildkvalitet", "Picture quality", "Automatiskt anpassar efter skärmen och sänker ett steg om bilden hackar.", "Automatic adapts to the screen and steps down if the picture stutters."],
  ["aspect", { text: {} }, "Proportioner", "Proportions", "Bredd/höjd på bred skärm. Tomt = 16/10.", "Width/height on a wide screen. Empty = 16/10."],
  ["chips", { boolean: {} }, "Rumsknappar under bilden", "Room buttons below the picture", "Standard: på.", "Default: on.", true],
  ["animera", { boolean: {} }, "Rörelse och övergångar", "Motion and transitions", "Standard: på. Av gör samma sak som reducerad rörelse.", "Default: on. Off does the same as reduced motion.", true],
  ["weather", { entity: { domain: "weather" } }, "Väder", "Weather", "Tomt = första väderentiteten.", "Empty = the first weather entity."],
  ["bus", { entity: { domain: "sensor" } }, "Bussavgångar", "Bus departures", "Tomt = ingen buss.", "Empty = no bus."],
  ["buss_mot", { entity: { domain: "sensor" } }, "Bussavgångar andra hållet", "Bus departures, other direction", "Bara bussen i bilden. Tomt = modellens val eller ingen.", "Only the bus in the picture. Empty = the model's choice, or none."],
  ["persons_not", enh("person"), "Personer som inte räknas", "People not counted", "T.ex. surfplattor som har ett personkonto.", "E.g. tablets that have a person account."],
  ["ring", { text: {} }, "Vem larmet ber dig ringa", "Who the alarm asks you to call", "Tomt = den som bor här.", "Empty = whoever lives here."],
], (c) => c.panel === "wall" && c.modeKey !== "wall" ? ["Väggpanelen är satt med panel: vagg – redigeras i YAML (eller byt till lage: vagg).", "The wall panel is set with panel: vagg – edit in YAML (or change to lage: vagg)."] : null);
