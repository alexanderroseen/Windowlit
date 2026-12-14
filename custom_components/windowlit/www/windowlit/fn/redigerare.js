// GUI-1 (REGISTER GUI-1/GUI-1b): kortens inställningar i Home Assistants visuella redigerare, svenska + engelska.
// Laddas bara när redigeraren öppnas (dynamisk import ur getConfigForm), aldrig med kortet. YAML fungerar som förut.
// Regel: varje ny kortinställning får sitt fält här i samma steg. Det formuläret inte kan visa (t.ex. visa_3d per snabbval)
// kastar i assertConfig – då byter HA själv till YAML-läget med meningen som förklaring.
import { arSv as sv } from "./sprak.js";   // HX-3a: samma språkregel som korten
import { delFalt } from "./delar.js";   // SL-b0
const val = (...v) => ({ select: { mode: "dropdown", options: v.map(([value, s, e]) => ({ value, label: sv() ? s : e })) } });
const enh = (domain) => ({ entity: { multiple: true, domain } });

/** falt: [namn, selektor, etikett sv, etikett en, hjälp sv, hjälp en, standard]; standard gör att ett reglage utan värde visas rätt; kontroll(c) kastar när YAML behövs */
export function formular(falt, kontroll) {
  const t = {};
  // SL-b0: en grupp är ["namn", null, sv, en, hjälp sv, hjälp en, [fält…]] → HA:s hopfällda ruta med platta nycklar
  const sch = (f) => f.map(([name, selector, ...x]) => { t[name] = x; return selector ? (x[4] === undefined ? { name, selector } : { name, selector, default: x[4] }) : { type: "expandable", name, flatten: true, schema: sch(x[4]) }; });
  const schema = sch(falt);
  const g = (s, i) => (t[s.name] || [])[i + (sv() ? 0 : 1)];
  return {
    schema,
    computeLabel: (s) => g(s, 0),
    computeHelper: (s) => g(s, 2),
    assertConfig: (c) => { const f = kontroll && kontroll(c || {}); if (f) throw new Error(sv() ? f[0] : f[1]); },
  };
}

export const snabbkortForm = () => formular([
  ["titel", { text: {} }, "Rubrik", "Title", "Visas överst i kortet.", "Shown at the top of the card."],
  ["handlingar", enh(), "Snabbval (högst sex)", "Quick actions (up to six)",
    "Det du använder oftast, i den ordning handen ska hitta dem. Lampor tänds och släcks, skript körs, resten öppnar Home Assistants ruta.",
    "What you use most, in the order your hand should find them. Lights toggle, scripts run, the rest open Home Assistant's dialog."],
  ["foto", val(["auto", "Automatiskt", "Automatic"], ["foto", "Foto", "Photo"], ["plan", "Ritning", "Floor plan"], ["ingen", "Ingen bild", "No picture"]),
    "Bild", "Picture", "Tomt = automatiskt: fotot när det är gjort ur samma modell som ritningen, annars ritningen.",
    "Empty = automatic: the photo when it is made from the same model as the plan, otherwise the plan."],
  ["tomt", val(["utan", "Bara huset", "House only"], ["med", "Med tomten och utelamporna", "With the garden and outdoor lights"]),
    "Tomten i bilden", "Garden in the picture", "Tomt = bara huset.", "Empty = house only."],
  ["tema", val(["auto", "Följ Home Assistant", "Follow Home Assistant"], ["ljust", "Ljust", "Light"], ["morkt", "Mörkt", "Dark"]),
    "Färgtema", "Colour theme", "Tomt = följ Home Assistant.", "Empty = follow Home Assistant."],
  ["vy3d", { text: {} }, "Sida för 3D-vyn", "3D view path", "Dit Öppna i 3D leder. Tomt = /huset-3d/huset.", "Where Open in 3D goes. Empty = /huset-3d/huset."],
  ["personer", enh("person"), "Personer som räknas", "People to count", "Tomt = alla personer utom surfplattor och liknande.", "Empty = all people except tablets and similar."],
  ["las", enh("lock"), "Lås som räknas", "Locks to count", "Tomt = alla lås.", "Empty = all locks."],
  ["oppningar", enh(["binary_sensor", "cover"]), "Dörrar och fönster som räknas", "Doors and windows to count",
    "Tomt = alla dörr-, fönster- och portgivare.", "Empty = all door, window and garage door sensors."],
  ["batteri", { number: { min: 5, max: 50, step: 5, mode: "box", unit_of_measurement: "%" } }, "Gräns för lågt batteri", "Low battery limit",
    "Batterier under gränsen nämns. Tomt = 15 %.", "Batteries below the limit are mentioned. Empty = 15 %."],
  // SL-12 V4: kortets delar går att slå av, tomt = visas
  ["sn_visas", null, "Det som visas", "What is shown", "Slå av det kortet inte ska visa.", "Turn off what the card should not show.", [
    ["rubrik", "Rubriken", "Title"], ["hemma", "Hemma", "Home"], ["sakert", "Lås och dörrar", "Locks and doors"], ["behov", "Behöver dig", "Needs you"],
    ["kalla", "Förklaringen längst ned", "Footnote"]].map(([id, s, e]) => [`visa_${id}`, { boolean: {} }, s, e, "Standard: på.", "Default: on.", true])],
], (c) => (c.handlingar || []).some((x) => typeof x != "string") ? ["Snabbval med egna val (t.ex. visa_3d) redigeras i YAML.", "Quick actions with own options (e.g. visa_3d) are edited in YAML."]
  : typeof c.bild == "string" ? ["En egen bildadress redigeras i YAML.", "A custom picture address is edited in YAML."] : null);

export const justeraForm = () => formular([
  ["rum", { entity: { domain: "light" } }, "Rum (ljusgrupp)", "Room (light group)",
    "Gruppen vars ljus justeras. Väljer du ett rum gäller kortet bara det.", "The group whose light is adjusted. Choosing a room limits the card to it."],
  ["hela_huset", { boolean: {} }, "Hela huset", "Whole house", "Justerar alla ljusgrupper samtidigt när inget rum är valt.",
    "Adjusts all light groups at once when no room is chosen."],
  ["grupper", enh("light"), "Grupper som räknas i hela huset", "Groups counted for the whole house",
    "Tomt = alla ljusgrupper.", "Empty = all light groups."],
], (c) => !c.rum && !c.hela_huset ? ["Välj ett rum eller slå på Hela huset.", "Choose a room or turn on Whole house."] : null);

export const hus3dForm = () => formular([
  ["lage", val(["standard", "Standard", "Standard"], ["vila", "Skärmsläckare", "Screensaver"], ["vagg", "Väggpanel", "Wall panel"]),
    "Visning", "Display", "Skärmsläckare: huset roterar lugnt utan knappar. Väggpanel: väder, tid och rummen för en fast skärm på väggen. Tomt = standard.",
    "Screensaver: the house turns slowly without buttons. Wall panel: weather, time and rooms for a fixed screen on the wall. Empty = standard."],
  // YT-4f/SL-b0: skärmsläckarens val (gäller bara Visning = Skärmsläckare) ur den gemensamma dellistan fn/delar.js, hopfällda
  ["sk_visas", null, "Skärmsläckare – det som visas", "Screensaver – what is shown", "", "", [...delFalt().pa,
    ["vila_grannskap", val(["svagt", "Svagt", "Faint"], ["dolt", "Dolt – bara den egna marken", "Hidden – only your own ground"], ["fullt", "Fullt synligt", "Fully visible"]),
      "Grannskapet", "Neighbourhood", "Gator, grannhus och skog runt tomten. Tomt = svagt.", "Streets, neighbouring houses and forest around the plot. Empty = faint."],
    ["vila_omrade", val(["gard", "Gården (tomten och gräset som klipps)", "The yard (plot and mowed grass)"], ["tomt", "Tomten (tomtgränsen)", "The plot (property line)"]),
      "Område som visas", "Area shown", "Vad som räknas som din mark. Utan klippkarta visas tomten. Tomt = gården.", "What counts as your ground. Without a mowing map the plot is shown. Empty = the yard."],
    ["vila_bild", val(["auto", "Automatiskt", "Automatic"], ["levande", "Levande 3D", "Live 3D"], ["stillbild", "Stillbild", "Still picture"]),
      "Bilden i vila", "Picture when resting", "Stillbild sparar kraft på äldre plattor. Automatiskt byter när plattan inte hinner med. Tomt = automatiskt.", "A still picture saves power on older tablets. Automatic switches when the tablet cannot keep up. Empty = automatic."],
    ["vila_rorelse", val(["pendel", "Pendlar lugnt fram och tillbaka", "Swings gently back and forth"], ["varv", "Hela varv", "Full turns"], ["stilla", "Stilla, små hopp", "Still, small jumps"], ["av", "Av, helt stilla", "Off, completely still"]),
      "Kamerarörelse", "Camera movement", "Små hopp skyddar ändå skärmen mot inbränning, det gör inte Av. Tomt = pendlar.", "Small jumps still protect the screen from burn-in, Off does not. Empty = swings."]]],
  ["sk_kallor", null, "Skärmsläckare – datakällor", "Screensaver – data sources", "", "", delFalt().ent],
  ["start", val(["utomhus", "Utifrån", "Outside"], ["inomhus", "Inifrån", "Inside"]), "Startvy", "Start view", "Tomt = utifrån.", "Empty = outside."],
  ["quality", val(["auto", "Automatiskt", "Automatic"], ["low", "Låg", "Low"], ["medium", "Mellan", "Medium"], ["high", "Hög", "High"], ["ultra", "Högsta", "Ultra"]),
    "Bildkvalitet", "Picture quality", "Automatiskt anpassar efter skärmen och sänker ett steg om bilden hackar.", "Automatic adapts to the screen and steps down if the picture stutters."],
  ["aspect", { text: {} }, "Proportioner", "Proportions", "Bredd/höjd på bred skärm. Tomt = 16/10.", "Width/height on a wide screen. Empty = 16/10."],
  ["chips", { boolean: {} }, "Rumsknappar under bilden", "Room buttons below the picture", "Standard: på.", "Default: on.", true],
  ["animera", { boolean: {} }, "Rörelse och övergångar", "Motion and transitions", "Standard: på. Av gör samma sak som reducerad rörelse.", "Default: on. Off does the same as reduced motion.", true],
  ["vader", { entity: { domain: "weather" } }, "Väder", "Weather", "Tomt = första väderentiteten.", "Empty = the first weather entity."],
  ["buss", { entity: { domain: "sensor" } }, "Bussavgångar", "Bus departures", "Tomt = ingen buss.", "Empty = no bus."],
  ["buss_mot", { entity: { domain: "sensor" } }, "Bussavgångar andra hållet", "Bus departures, other direction", "Bara bussen i bilden. Tomt = modellens val eller ingen.", "Only the bus in the picture. Empty = the model's choice, or none."],
  ["personer_ej", enh("person"), "Personer som inte räknas", "People not counted", "T.ex. surfplattor som har ett personkonto.", "E.g. tablets that have a person account."],
  ["ring", { text: {} }, "Vem larmet ber dig ringa", "Who the alarm asks you to call", "Tomt = den som bor här.", "Empty = whoever lives here."],
], (c) => c.panel === "vagg" && c.lage !== "vagg" ? ["Väggpanelen är satt med panel: vagg – redigeras i YAML (eller byt till lage: vagg).", "The wall panel is set with panel: vagg – edit in YAML (or change to lage: vagg)."] : null);
