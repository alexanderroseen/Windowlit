// SL-b0 (REGISTER SL-12, design/sl-delar.md): gemensam lista över delar som kan visas på skärmsläckaren (senare snabbkortet).
// Enda sanningen: redigeraren bygger sina fält härifrån, vilan frågar delPa/delEnt. Del utan data visas inte, även om den är på.
// Lat: laddas av redigeraren och av fn/viloinfo.js, aldrig med kortets start.
// rad: [id, namn sv, namn en, hjälp sv, hjälp en, standard, entitetsdomän (eget val) | null]
const R = [
  ["vecka", "Veckonummer", "Week number", "Efter datumet.", "After the date.", false, null],
  ["flaggdag", "Flaggdag", "Flag day", "Flaggdagens namn efter datumet.", "The name of the flag day after the date.", true, "sensor"],
  ["tradgard", "Trädgårdssidan växlar in", "Garden side alternates", "Var 15:e min visas husets baksida när ingen egen vy är sparad.", "Every 15 min the back of the house is shown when no own view is saved.", false, null],
  ["dygn", "Lugn natt", "Quiet night", "22–05 visas bara klockan, larm och det som är viktigt.", "22–05 only the clock, alarms and important things are shown.", true, null],
  ["tradfram", "Träd framför huset", "Trees in front of the house", "Visar även träd som skymmer huset.", "Also shows trees that block the house.", false, null],
  ["flaggstang", "Flaggstång", "Flag pole", "Flaggstång på tomten på flaggdagar.", "A flag pole on the plot on flag days.", true, null],
  ["advent", "Adventsljus", "Advent candles", "Ljusstake under advent.", "During Advent.", true, null],
  ["weather", "Väder", "Weather", "Temperatur och väder i hörnet mitt emot klockan.", "Temperature and weather in the corner opposite the clock.", true, null],
  ["wind", "Vind", "Wind", "Vindstyrkan efter vädret.", "Wind speed after the weather.", false, null],
  ["nederbord", "Snö och regn i bilden", "Snow and rain in the picture", "Snöfall och regn runt huset som ute just nu. Påverkas inte av lagren i 3D-modellen.", "Snowfall and rain around the house as outside right now. Not affected by the layers in the 3D model.", true, null],
  ["sun", "Solen", "Sun", "Solbåge, sol upp eller ner och dagens längd.", "Sunrise or sunset and day length.", false, null],
  ["moon", "Månen", "Moon", "Månens fas i text när det är mörkt och inte mulet.", "The moon phase as text when it is dark and not overcast.", false, null],
  ["skyDome", "Himlen", "Sky", "Sol, måne, moln, stjärnor och norrsken överst i bilden.", "Sun, moon, clouds, stars and northern lights at the top of the picture.", true, null],
  ["norrsken", "Norrsken", "Northern lights", "Grönt skimmer på himlen när sensorn är på.", "A green shimmer in the sky when the sensor is on.", true, "binary_sensor"],
  ["frost", "Frost", "Frost", "Iskristaller i hörnen vid −15 °C eller kallare.", "Ice in the corners at −15 °C or colder.", true, null],
  ["warning", "Varningar", "Warnings", "T.ex. risk för halka. Står under vädret.", "E.g. risk of ice. Shown below the weather.", true, "binary_sensor"],
  ["behover", "Larm", "Alarms", "Rök, gas, vatten och inbrott. Går före allt annat och får ett eget band.", "Smoke, gas, water and burglary. Goes before everything else and gets its own band.", true, null],
  ["larmvad", "Larmet säger vad och var", "Alarm says what and where", "T.ex. Vattenläcka, tvättstugan. Inbrott visas alltid utan detaljer.", "E.g. Water leak, laundry room. Burglary is always shown without details.", true, null],
  ["battery", "Låga batterier", "Low batteries", "När inget viktigare visas.", "When nothing more important is shown.", false, null],
  ["bus", "Bussen", "Bus", "Nästa avgång.", "Next departure.", true, null],
  ["bussbild", "Bussen i bilden", "Bus in the picture", "Bussen syns på gatan när den kommer.", "The bus is seen in the street when it arrives.", true, null],
  ["bussljus", "Tydlig buss i mörker", "Clear bus in the dark", "Tänd kupé och kaross som syns på natten, även i 3D-huset.", "Lit cabin and a body that shows at night, also in the 3D house.", true, null],
  ["camera", "Kameror", "Camera alerts", "Person, fordon eller djur vid kamerans plats, en minut vid ny upptäckt. Ingen bild.", "Person, vehicle or animal at the camera, for a minute on a new detection. No picture.", false, "binary_sensor"],
  ["kameraljus", "Lys upp vid person vid entrén", "Light up for a person at the door", "Nattdämpningen släpper i en minut (gäller Kameror).", "Night dimming lifts for a minute (needs Camera alerts).", true, null],
  ["isOpen", "Öppet och olåst", "Open and unlocked", "Samma lista som Koll. Dölj en sak där så visas den inte här heller. Syns på väggen.", "Same list as Check. Hide an item there and it is hidden here too. Visible on the wall.", false, null],
  ["lugn", "Bock när allt är stängt", "Check mark when all is closed", "Allt är låst och stängt. Gäller när Öppet och olåst är på.", "Everything is locked and closed. Applies when Open and unlocked is on.", true, null],
  ["press", "Tryck visar var i huset", "Tap shows where in the house", "När något är öppet flyger huset dit när du väcker skärmen.", "When something is open the house flies there when you wake the screen.", true, null],
  ["todo", "Att göra", "To-do", "Att göra-listor (antal) eller givare som visas med namn när de är på. Tomt = första listan.", "To-do lists (count) or sensors shown by name when on. Empty = the first list.", true, ["todo", "binary_sensor", "input_boolean", "sensor"]],
  ["atHome", "Hemma", "Home", "Vilka som är hemma. Visar namn på väggen.", "Who is home. Shows names on the wall.", false, null],
  ["el", "Elpriset", "Electricity price", "Priset nu och billigaste tiden som är kvar.", "Price now and the cheapest time left.", true, null],
  ["elgraf", "Elprisets staplar", "Electricity price bars", "Dygnets priser som staplar efter texten.", "The prices of the day as bars after the text.", false, null],
  ["own", "Egen uppgift", "Own value", "Valfria sensorer, t.ex. pooltemperatur. Väljs under Varifrån uppgifterna kommer. En strömbrytare eller på/av-givare visas bara när den är på.", "Any sensors, e.g. pool temperature. Chosen under data sources. An on/off entity is only shown when on.", true, ["sensor", "binary_sensor", "input_boolean", "input_number", "input_select", "input_text", "input_datetime", "switch", "counter", "timer"]],
  ["entry", "Posten", "Post", "Visas när entiteten säger att posten kommer i dag.", "Shown when the entity says post arrives today.", true, ["sensor", "binary_sensor", "calendar"]],
  ["waste", "Sophämtning", "Bin collection", "Visas dagen före och samma dag.", "Shown the day before and on the day.", true, ["sensor", "calendar", "binary_sensor"]],
  ["karl", "Sopkärlet lyser", "Highlight the bin", "Kärlet som ska tömmas markeras från dagen före.", "The bin to be emptied is marked from the day before.", true, null],
  ["robot", "Robotar", "Robots", "Gräsklippare och dammsugare när de kör eller har fastnat.", "Lawn mowers and vacuums while running or stuck.", true, ["lawn_mower", "vacuum"]],
  ["ring", "Ring i 3D vid saken", "Ring in 3D", "Märker dörren, låset eller larmgivaren som raden handlar om.", "Marks the door, lock or alarm sensor the line is about.", true, []],
  ["done", "Tvätt och disk klar", "Laundry and dishes done", "Tvättmaskin, tork eller disk som gått klart de senaste 12 timmarna.", "A washer, dryer or dishwasher that finished in the last 12 hours.", true, ["sensor", "binary_sensor", "input_boolean"]],
  ["since", "Sedan ni gick", "Since you left", "Dörr eller lås som ändrats medan ingen var hemma.", "A door or lock that changed while nobody was home.", true, ["binary_sensor", "lock"]],
  ["guest", "Gäster", "Guests", "Visar ”+ gäster” när gästläget är på.", "Shows “+ guests” when guest mode is on.", true, ["input_boolean", "binary_sensor"]],
  ["windowPane", "Tända fönster", "Lit windows", "Rum med tänt lyser i fönstren.", "Rooms with lights on glow in the windows.", true, null],
  ["night", "Nattdämpning", "Night dimming", "Mörkare 22–06.", "Darker 22–06.", true, null],
  ["robot", "Robotar", "Robots", "Gräsklippare och dammsugare när de kör eller har fastnat.", "Lawn mowers and vacuums while running or stuck.", true, ["lawn_mower", "vacuum"]],
  ["done", "Tvätt och disk klar", "Laundry and dishes done", "Tvättmaskin, tork eller disk som gått klart de senaste 12 timmarna.", "A washer, dryer or dishwasher that finished in the last 12 hours.", true, ["sensor", "binary_sensor", "input_boolean"]],
  ["since", "Sedan ni gick", "Since you left", "Dörr eller lås som ändrats medan ingen var hemma.", "A door or lock that changed while nobody was home.", true, ["binary_sensor", "lock"]],
  ["guest", "Gäster", "Guests", "Visar ”+ gäster” när gästläget är på.", "Shows “+ guests” when guest mode is on.", true, ["input_boolean", "binary_sensor"]],
  ["ring", "Ring i 3D vid saken", "Ring in 3D", "Märker dörren, låset eller larmgivaren som raden handlar om.", "Marks the door, lock or alarm sensor the line is about.", true, []],
];
export const PARTS = R.map(([id, sv, en, hsv, hen, std, dom]) => ({ id, sv, en, hsv, hen, std, dom, surfaces: ["idle"] }));
const D = Object.fromEntries(PARTS.map((d) => [d.id, d]));

/** är delen påslagen på det här kortet? tomt = standard */
export function partOn(c, id) {
  const v = (c || {})["vila_" + id], d = D[id];
  return v === undefined || v === null || v === "" ? !!(d && d.std) : v !== false;
}

/** eget valt entitets-id (`<id>_ent`, ev. lista) eller null; delen hittar själv sin auto-källa */
export function partEnt(c, id) {
  const v = (c || {})[id + "_ent"];
  return Array.isArray(v) ? (v.length ? v : null) : v || null;
}

/** fält till redigeraren: två hopfällda grupper (visas / datakällor), platta nycklar */
export function partField() {
  const turnedOn = PARTS.map((d) => [`vila_${d.id}`, { boolean: {} }, d.sv, d.en, `${d.hsv} Standard: ${d.std ? "på" : "av"}.`.trim(), `${d.hen} Default: ${d.std ? "on" : "off"}.`.trim(), d.std]);
  const ent = PARTS.filter((d) => d.dom).map((d) => [`${d.id}_ent`, { entity: { domain: d.dom, multiple: ["warning", "camera", "todo", "own"].includes(d.id) } }, d.sv, d.en, "Tomt = automatiskt.", "Empty = automatic."]);
  ent.push(["kamera_styr", { entity: { domain: ["automation", "input_boolean", "switch"] } }, "Kameror: visa bara när denna är på", "Cameras: only when this is on", "Till exempel notisautomationen. Tomt = alltid.", "E.g. the notification automation. Empty = always."]);
  ent.push(["bussfarg", { color_rgb: {} }, "Bussens färg", "Bus colour", "Tomt = modellens färg eller blå.", "Empty = the colour from the model, or blue."]);
  ent.push(["busstext", { text: {} }, "Text på bussens sida", "Text on the side of the bus", "Till exempel bolagets förkortning.", "E.g. the operator's initials."]);
  return { turnedOn, ent };
}

// val med flera lägen (första = standard): [nyckel, namn sv, en, hjälp sv, en, [[värde, sv, en]…]]
export const CHOICE = [
  ["vila_mangd", "Hur mycket som visas till höger", "How much is shown on the right", "Det mest aktuella av buss, sopor, att göra, egen uppgift, post och elpris.", "The most relevant of bus, bins, to-do, own value, post and electricity.",
    [["1", "En sak", "One thing"], ["2", "Två saker", "Two things"], ["3", "Tre saker", "Three things"]]],
  ["vila_forst", "Visa först till höger", "Show first on the right", "Automatiskt väljer det som är mest bråttom.", "Automatic picks the most urgent.",
    [["auto", "Automatiskt", "Automatic"], ["bus", "Bussen", "Bus"], ["robot", "Robotar", "Robots"], ["done", "Tvätt och disk klar", "Appliances done"], ["since", "Sedan ni gick", "Since you left"], ["waste", "Sophämtning", "Bin collection"], ["todo", "Att göra", "To-do"], ["own", "Egen uppgift", "Own value"], ["el", "Elpriset", "Electricity price"]]],
  ["vila_text", "Textstorlek", "Text size", "Raden och vädret. Klockan ändras inte.", "The row and the weather. The clock does not change.",
    [["normal", "Normal", "Normal"], ["large", "Stor", "Large"], ["largest", "Störst", "Largest"]]],
  ["vila_grannskap", "Grannskapet", "Neighbourhood", "Gator, grannhus och skog runt tomten. Tomt = svagt.", "Streets, neighbouring houses and forest around the plot. Empty = faint.",
    [["svagt", "Svagt", "Faint"], ["dolt", "Dolt – bara den egna marken", "Hidden – only your own ground"], ["fullt", "Fullt synligt", "Fully visible"]]],
  ["vila_omrade", "Område som visas", "Area shown", "Vad som räknas som din mark. Utan klippkarta visas tomten. Tomt = gården.", "What counts as your ground. Without a mowing map the plot is shown. Empty = the yard.",
    [["gard", "Gården (tomten och gräset som klipps)", "The yard (plot and mowed grass)"], ["plot", "Tomten (tomtgränsen)", "The plot (property line)"]]],
  ["vila_bild", "Bilden i vila", "Picture when resting", "Stillbild sparar kraft på äldre plattor. Automatiskt byter när plattan inte hinner med. Tomt = automatiskt.", "A still picture saves power on older tablets. Automatic switches when the tablet cannot keep up. Empty = automatic.",
    [["auto", "Automatiskt", "Automatic"], ["live", "Levande 3D", "Live 3D"], ["stillbild", "Stillbild", "Still picture"]]],
  ["vila_rorelse", "Kamerarörelse", "Camera movement", "Små hopp skyddar ändå skärmen mot inbränning, det gör inte Av. Tomt = pendlar.", "Small jumps still protect the screen from burn-in, Off does not. Empty = swings.",
    [["pendant", "Pendlar lugnt fram och tillbaka", "Swings gently back and forth"], ["varv", "Hela varv", "Full turns"], ["stilla", "Stilla, små hopp", "Still, small jumps"], ["of", "Av, helt stilla", "Off, completely still"]]],
];
