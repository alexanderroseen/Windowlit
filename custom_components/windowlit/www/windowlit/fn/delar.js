// SL-b0 (REGISTER SL-12, design/sl-delar.md): gemensam lista över delar som kan visas på skärmsläckaren (senare snabbkortet).
// Enda sanningen: redigeraren bygger sina fält härifrån, vilan frågar delPa/delEnt. Del utan data visas inte, även om den är på.
// Lat: laddas av redigeraren och av fn/viloinfo.js, aldrig med kortets start.
// rad: [id, namn sv, namn en, hjälp sv, hjälp en, standard, entitetsdomän (eget val) | null]
const R = [
  ["vecka", "Veckonummer", "Week number", "Efter datumet.", "After the date.", true, null],
  ["flaggdag", "Flaggdag", "Flag day", "Flaggdagens namn efter datumet.", "The name of the flag day after the date.", true, "sensor"],
  ["tradgard", "Trädgårdssidan växlar in", "Garden side alternates", "Var 15:e min visas husets baksida när ingen egen vy är sparad.", "Every 15 min the back of the house is shown when no own view is saved.", false, null],
  ["dygn", "Efter tid på dygnet", "By time of day", "Morgon: buss och sopor i dag. Kväll: sopor i morgon och elpriset. Natt 22–05: bara klockan och varningar.", "Morning: bus and bins today. Evening: bins tomorrow and electricity price. Night 22–05: only the clock and warnings.", false, null],
  ["tradfram", "Träd framför huset", "Trees in front of the house", "Visar även träd som skymmer huset.", "Also shows trees that block the house.", false, null],
  ["flaggstang", "Flaggstång", "Flag pole", "Flaggstång på tomten på flaggdagar.", "A flag pole on the plot on flag days.", true, null],
  ["advent", "Adventsljus", "Advent candles", "Ljusstake under advent.", "During Advent.", true, null],
  ["vader", "Väder", "Weather", "Temperatur, väder och vind.", "Temperature, weather and wind.", true, null],
  ["sol", "Solen", "Sun", "Solbåge, sol upp eller ner och dagens längd.", "Sunrise or sunset and day length.", true, null],
  ["mane", "Månen", "Moon", "Månens fas när det är mörkt och inte mulet.", "The moon phase when it is dark and not overcast.", true, null],
  ["himmel", "Himlen", "Sky", "Sol, måne, moln, stjärnor och norrsken överst i bilden.", "Sun, moon, clouds, stars and northern lights at the top of the picture.", true, null],
  ["norrsken", "Norrsken", "Northern lights", "Grönt skimmer på himlen när sensorn är på.", "A green shimmer in the sky when the sensor is on.", true, "binary_sensor"],
  ["frost", "Frost", "Frost", "Iskristaller i hörnen vid −15 °C eller kallare.", "Ice in the corners at −15 °C or colder.", true, null],
  ["varning", "Varningar", "Warnings", "T.ex. risk för halka. Får egen plats först i raden nederst.", "E.g. risk of ice. Gets its own place first in the bottom row.", true, "binary_sensor"],
  ["behover", "Behöver dig", "Needs you", "Larm och låga batterier, utan namn.", "Alarms and low batteries, without names.", true, null],
  ["buss", "Bussen", "Bus", "Nästa avgång.", "Next departure.", true, null],
  ["bussbild", "Bussen i bilden", "Bus in the picture", "Bussen syns på gatan när den kommer.", "The bus is seen in the street when it arrives.", true, null],
  ["kamera", "Kameror", "Camera alerts", "Person, fordon eller djur vid kamerans plats, en minut vid ny upptäckt. Ingen bild.", "Person, vehicle or animal at the camera, for a minute on a new detection. No picture.", false, "binary_sensor"],
  ["kameraljus", "Lys upp vid person vid entrén", "Light up for a person at the door", "Nattdämpningen släpper i en minut (gäller Kameror).", "Night dimming lifts for a minute (needs Camera alerts).", true, null],
  ["oppet", "Öppet och olåst", "Open and unlocked", "Olåsta lås och öppna dörrar, fönster och garageport. Syns på väggen.", "Unlocked locks and open doors, windows and garage. Visible on the wall.", false, null],
  ["attgora", "Att göra", "To-do", "Att göra-listor (antal) eller givare som visas med namn när de är på. Tomt = första listan.", "To-do lists (count) or sensors shown by name when on. Empty = the first list.", true, ["todo", "binary_sensor", "input_boolean", "sensor"]],
  ["hemma", "Hemma", "Home", "Vilka som är hemma. Visar namn på väggen.", "Who is home. Shows names on the wall.", false, null],
  ["el", "Elpriset", "Electricity price", "", "", true, null],
  ["post", "Posten", "Post", "Visas när entiteten säger att posten kommer i dag.", "Shown when the entity says post arrives today.", true, ["sensor", "binary_sensor", "calendar"]],
  ["sopor", "Sophämtning", "Bin collection", "Visas dagen före och samma dag.", "Shown the day before and on the day.", true, ["sensor", "calendar", "binary_sensor"]],
  ["karl", "Sopkärlet lyser", "Highlight the bin", "Kärlet som ska tömmas markeras från dagen före.", "The bin to be emptied is marked from the day before.", true, null],
  ["fonster", "Tända fönster", "Lit windows", "Rum med tänt lyser i fönstren.", "Rooms with lights on glow in the windows.", true, null],
  ["natt", "Nattdämpning", "Night dimming", "Mörkare 22–06.", "Darker 22–06.", true, null],
];
export const DELAR = R.map(([id, sv, en, hsv, hen, std, dom]) => ({ id, sv, en, hsv, hen, std, dom, ytor: ["vila"] }));
const D = Object.fromEntries(DELAR.map((d) => [d.id, d]));

/** är delen påslagen på det här kortet? tomt = standard */
export function delPa(c, id) {
  const v = (c || {})["vila_" + id], d = D[id];
  return v === undefined || v === null || v === "" ? !!(d && d.std) : v !== false;
}

/** eget valt entitets-id (`<id>_ent`, ev. lista) eller null; delen hittar själv sin auto-källa */
export function delEnt(c, id) {
  const v = (c || {})[id + "_ent"];
  return Array.isArray(v) ? (v.length ? v : null) : v || null;
}

/** fält till redigeraren: två hopfällda grupper (visas / datakällor), platta nycklar */
export function delFalt() {
  const pa = DELAR.map((d) => [`vila_${d.id}`, { boolean: {} }, d.sv, d.en, `${d.hsv} Standard: ${d.std ? "på" : "av"}.`.trim(), `${d.hen} Default: ${d.std ? "on" : "off"}.`.trim(), d.std]);
  const ent = DELAR.filter((d) => d.dom).map((d) => [`${d.id}_ent`, { entity: { domain: d.dom, multiple: ["varning", "kamera", "attgora"].includes(d.id) } }, d.sv, d.en, "Tomt = automatiskt.", "Empty = automatic."]);
  ent.push(["kamera_styr", { entity: { domain: ["automation", "input_boolean", "switch"] } }, "Kameror: visa bara när denna är på", "Cameras: only when this is on", "Till exempel notisautomationen. Tomt = alltid.", "E.g. the notification automation. Empty = always."]);
  ent.push(["bussfarg", { color_rgb: {} }, "Bussens färg", "Bus colour", "Tomt = modellens färg eller blå.", "Empty = the colour from the model, or blue."]);
  ent.push(["busstext", { text: {} }, "Text på bussens sida", "Text on the side of the bus", "Till exempel bolagets förkortning.", "E.g. the operator's initials."]);
  return { pa, ent };
}
