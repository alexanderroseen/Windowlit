// What a Zigbee device is when its model number is not a known one, how high it sits and a plain shape for it.
// No three.js and no page here: a shape is { p: points in mm, t: [a, b, c, colour], f: colours }, the same as in zb-modeller.json.
// Centred on its middle, y up and the front towards +z. Sizes are those of an ordinary device of the kind, from published data sheets.

const WHITE = "#f2f2ee", OFF = "#e4e2da", GREY = "#a9adb3", DARK = "#4b4f57", BLACK = "#202226", METAL = "#b8bcc2", BLUE = "#3b7bd1", RED = "#c23b2e", GREEN = "#4c8a4a", GLOW = "#ffe7ae", LCD = "#b9ccb4", BRASS = "#c9a14e";

const AXIS = { x: ([x, y, z]) => [y, -x, z], y: (v) => v, z: ([x, y, z]) => [x, -z, y] };   // where the y axis of a turned part ends up
function pen() {
  const p = [], t = [], f = [];
  const put = (list, pose = (v) => v) => { const from = p.length / 3; for (const v of list) p.push(...pose(v).map((n) => Math.round(n * 10) / 10)); return from; };
  const col = (c) => (f.includes(c) ? f.indexOf(c) : f.push(c) - 1);
  const at = ([x, y, z] = [0, 0, 0]) => ([a, b, c]) => [a + x, b + y, c + z];
  // a flat, convex outline [[x, z], …] raised from y0 to y1
  const plate = (c, outline, y0, y1, pose) => {
    const n = outline.length, k = col(c), area = outline.reduce((s, [x, z], i) => { const [u, w] = outline[(i + 1) % n]; return s + x * w - u * z; }, 0);
    const o = area > 0 ? [...outline].reverse() : outline, a = put([...o.map(([x, z]) => [x, y0, z]), ...o.map(([x, z]) => [x, y1, z])], pose);
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; t.push([a + i, a + j, a + n + j, k], [a + i, a + n + j, a + n + i, k]); }
    for (let i = 1; i < n - 1; i++) t.push([a, a + i + 1, a + i, k], [a + n, a + n + i, a + n + i + 1, k]);
  };
  return {
    shape: () => ({ p, t, f }),
    // size [w, h, d], middle, and a turn in degrees about y and then z
    box(c, [w, h, d], mid, { y = 0, z = 0 } = {}) {
      const [cy, sy, cz, sz] = [Math.cos(y * Math.PI / 180), Math.sin(y * Math.PI / 180), Math.cos(z * Math.PI / 180), Math.sin(z * Math.PI / 180)], move = at(mid);
      plate(c, [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]], -h / 2, h / 2, ([a, b, e]) => { const q = a * cz - b * sz, r = a * sz + b * cz; return move([q * cy + e * sy, r, -q * sy + e * cy]); });
    },
    plate: (c, outline, y0, y1, axis = "y", mid) => plate(c, outline, y0, y1, (v) => at(mid)(AXIS[axis](v))),
    // a turned part: [radius, along the axis], from one end to the other
    lathe(c, profile, n = 12, axis = "y", mid) {
      const k = col(c), pose = (v) => at(mid)(AXIS[axis](v)), rings = profile.map(([r, y]) => put(r ? Array.from({ length: n }, (_, i) => { const a = i / n * 2 * Math.PI; return [r * Math.cos(a), y, r * Math.sin(a)]; }) : [[0, y, 0]], pose));
      for (let i = 1; i < rings.length; i++) for (let j = 0; j < n; j++) {
        const m = (j + 1) % n, [a, b, r0, r1] = [rings[i - 1], rings[i], profile[i - 1][0], profile[i][0]];
        if (r1) t.push([a + (r0 && j), b + j, b + m, k]);
        if (r0) t.push([a + j, b + (r1 && m), a + m, k]);
      }
    },
  };
}
const rounded = (w, d, r) => [[w / 2 - r, d / 2 - r, 0], [r - w / 2, d / 2 - r, 90], [r - w / 2, r - d / 2, 180], [w / 2 - r, r - d / 2, 270]].flatMap(([x, z, g]) => [15, 75].map((v) => [x + r * Math.cos((g + v) * Math.PI / 180), z + r * Math.sin((g + v) * Math.PI / 180)]));

const ring = (r, n) => Array.from({ length: n }, (_, i) => [r * Math.cos(i / n * 2 * Math.PI), r * Math.sin(i / n * 2 * Math.PI)]);

const DRAW = {
  bulb(s) {
    s.lathe(METAL, [[0, -57.5], [9, -57], [13, -51], [13, -30], [0, -30]], 10);
    s.lathe(WHITE, [[0, -31], [15, -31], [24, -5], [0, -5]], 12);
    s.lathe(GLOW, [[0, -5], [24, -5], [30, 13], [29, 34], [18, 51], [0, 57.5]], 12);
  },
  plug(s) {
    s.lathe(WHITE, [[0, -5], [22, -5], [25.5, 0], [25.5, 38], [21, 42], [0, 42]], 16, "z");
    s.lathe(OFF, [[0, 41], [18, 41], [18, 42.6], [0, 42.6]], 14, "z");
    for (const x of [-9.5, 9.5]) { s.lathe(BLACK, [[0, 42], [2.8, 42], [2.8, 43.2], [0, 43.2]], 6, "z", [x, 0, 0]); s.lathe(METAL, [[0, -42], [2.4, -42], [2.4, -4], [0, -4]], 6, "z", [x, 0, 0]); }
  },
  remote(s) {
    s.plate(OFF, rounded(80, 125, 12), -7.5, 3, "z");
    s.box(WHITE, [64, 52, 5], [0, 27, 4]); s.box(WHITE, [64, 52, 5], [0, -27, 4]);
    s.box(BLUE, [14, 2.4, 1], [0, 44, 6.8]); s.box(BLUE, [2.4, 14, 1], [0, 44, 6.8]); s.box(GREY, [14, 2.4, 1], [0, -44, 6.8]);
  },
  contact(s) {
    s.plate(WHITE, rounded(32, 50.5, 6), -11, 11, "z", [-7, 0, 0]);
    s.plate(OFF, rounded(12, 27, 3), -11, 1.4, "z", [17, 0, 0]);
    s.box(BLUE, [4, 4, 1], [-7, 16, 11.2]); s.box(GREY, [1.2, 20, 1], [5, 0, 11.2]); s.box(GREY, [1.2, 20, 1], [14, 0, 1.6]);
  },
  motion(s) {
    s.plate(WHITE, rounded(44, 65, 10), -22, 5, "z");
    s.lathe(OFF, [[0, 4], [19, 4], [17, 13], [10, 20], [0, 22]], 12, "z", [0, 9, 0]);
    s.box(DARK, [8, 3, 1.2], [0, -21, 5.2]);
  },
  presence(s) {
    s.lathe(WHITE, [[0, 5], [24, 5], [30.5, 10], [30.5, 17], [0, 17]], 14);
    s.lathe(BLUE, [[0, 0], [25, 0], [25, 6], [0, 6]], 12);
    s.lathe(OFF, [[0, -19.5], [10, -17], [18, -10], [22, 1], [0, 1]], 10);
    for (const [c, r, y] of [[BLUE, 22, 17.8], [WHITE, 15, 18.6], [BLUE, 8, 19.5]]) s.plate(c, ring(r, 10), 16, y);   // seen from above, where the eye most often is, the back must say what it is too
  },
  thermometer(s) {
    s.plate(WHITE, rounded(60, 60, 9), -10, 8, "z");
    s.box(LCD, [48, 40, 1.4], [0, 4, 8.4]);
    for (const y of [16, 7, -2]) s.box(BLACK, [10, 2.4, 1], [-9, y, 9.2]);   // 21 degrees
    s.box(BLACK, [2.4, 9, 1], [-5.2, 11.5, 9.2]); s.box(BLACK, [2.4, 9, 1], [-12.8, 2.5, 9.2]); s.box(BLACK, [2.4, 20.4, 1], [4, 7, 9.2]); s.box(BLACK, [4, 4, 1], [12, 14, 9.2]);
  },
  smoke(s) {
    s.plate(OFF, ring(30, 12), 11.5, 19);
    s.plate(DARK, ring(26, 8), 6, 12.5);
    s.lathe(WHITE, [[0, -20], [14, -19], [29, -10], [32.5, 0], [32.5, 7], [0, 7]], 14);
    s.box(RED, [4, 4, 4], [17, -17.6, 0]); s.plate(RED, ring(7.5, 8), 18, 20);
    for (const g of [0, 60, 120]) { const a = g * Math.PI / 180; for (const r of [-20, 20]) s.box(DARK, [3.4, 1.6, 12], [r * Math.cos(a), 19, -r * Math.sin(a)], { y: g }); }
  },
  gas(s) {
    s.plate(WHITE, rounded(68, 79, 12), -15.5, 13, "z");
    for (let i = 0; i < 4; i++) s.box(DARK, [40, 3, 1.4], [0, -8 - i * 7, 13.2]);
    s.plate(BRASS, [[0, 33], [-16, 4], [16, 4]].map(([x, y]) => [x, -y]), 13, 14.6, "z");
    s.box(BLACK, [2.8, 11, 1], [0, 18, 15]); s.box(BLACK, [2.8, 2.8, 1], [0, 9, 15]);
  },
  leak(s) {
    s.lathe(WHITE, [[0, -5], [24, -5], [25, -2], [25, 3], [21, 6], [0, 6]], 20);
    for (const g of [30, 150, 270]) s.lathe(BRASS, [[0, -7.5], [3, -7.5], [3, -4], [0, -4]], 6, "y", [17 * Math.cos(g * Math.PI / 180), 0, 17 * Math.sin(g * Math.PI / 180)]);
    s.plate(BLUE, [[0, -15], ...Array.from({ length: 9 }, (_, i) => { const a = (-30 + i * 30) * Math.PI / 180; return [8.6 * Math.cos(a), 4 + 8.6 * Math.sin(a)]; })], 5, 7.5);
  },
  vibration(s) {
    s.plate(WHITE, rounded(36, 36, 7), -4.5, 3.5, "z");
    for (const [x, h] of [[-11, 7], [-5.5, 16], [0, 24], [5.5, 16], [11, 7]]) s.box(BLUE, [2.4, h, 1.4], [x, 0, 3.8]);
  },
  soil(s) {
    s.plate(WHITE, rounded(25, 84.5, 8), -12.5, 11, "z", [0, 49, 0]);
    s.plate(DARK, [[-9, -9], [9, -9], [9, 78], [0, 91], [-9, 78]], -2, 2, "z");
    s.plate(GREEN, [[0, -13], [7, -4], [6, 6], [0, 12], [-6, 6], [-7, -4]], 11, 12.5, "z", [0, 66, 0]);
  },
  air(s) {
    s.plate(WHITE, rounded(52, 87, 14), -29.5, 28, "z");
    s.lathe(BLACK, [[0, 28], [21, 28], [21, 29], [0, 29]], 18, "z", [0, 16, 0]);
    for (const [x, y, r] of [[-9, 20, 3], [2, 23, 4.5], [9, 14, 4], [-3, 11, 4]]) s.lathe(GREEN, [[0, 28], [r, 28], [r, 29.6], [0, 29.6]], 8, "z", [x, y, 0]);
    for (const y of [-16, -23, -30]) s.box(GREY, [30, 2.4, 1], [0, y, 28.2]);
  },
  light(s) {
    s.lathe(WHITE, [[0, -6], [18, -6], [20, -4], [20, 1], [0, 1]], 16);
    s.lathe(GLOW, [[0, 0], [15, 0], [12, 4], [7, 5.6], [0, 6]], 14);
  },
  thermostat(s) {
    s.lathe(METAL, [[0, -47], [15, -47], [15, -26], [0, -26]], 10, "z");
    s.lathe(WHITE, [[0, -28], [25, -28], [29, -22], [29, 38], [26, 45], [0, 45]], 18, "z");
    s.box(BLACK, [30, 20, 1.6], [0, 3, 45.2]);
    s.box(WHITE, [2, 11, 1], [-5, 3, 46.2]); s.box(WHITE, [2, 11, 1], [3, 3, 46.2]); s.box(RED, [14, 2, 1], [0, -12, 45.4]);
  },
  valve(s) {
    s.lathe(BRASS, [[0, -50], [17, -50], [17, -32], [12, -32], [12, 32], [17, 32], [17, 50], [0, 50]], 10, "x", [0, -59, 0]);
    s.lathe(METAL, [[0, -50], [9, -50], [9, -26], [0, -26]], 8);
    s.plate(WHITE, rounded(76, 46, 12), -28, 66);
    s.box(BLUE, [44, 10, 9], [0, 71, 0]); s.box(BLUE, [30, 4, 1.4], [0, 20, 23]);
  },
  siren(s) {
    s.lathe(WHITE, [[0, -16], [38, -16], [40, -12], [40, 4], [36, 8], [0, 8]], 16, "z");
    s.lathe(DARK, [[0, 7], [31, 7], [31, 9], [0, 9]], 14, "z");
    s.lathe(RED, [[0, 8], [20, 8], [18, 12], [10, 15.4], [0, 16]], 12, "z");
  },
  fan(s) {
    s.lathe(METAL, [[0, 89], [63.5, 89], [50, 146], [0, 146]], 12); s.lathe(METAL, [[0, -90], [9, -90], [9, 90], [0, 90]], 8);
    s.lathe(WHITE, [[0, -146], [38, -142], [70, -118], [76, -98], [60, -76], [0, -76]], 14);
    for (let i = 0; i < 4; i++) { const g = i * 90 + 20, a = g * Math.PI / 180; s.box(OFF, [320, 8, 110], [217 * Math.cos(a), -104, -217 * Math.sin(a)], { y: g }); }
  },
  blind(s) {
    s.box(WHITE, [628, 62, 62], [0, 110, 0]); s.box(GREY, [8, 72, 70], [-317.5, 110, 0]); s.box(GREY, [8, 72, 70], [317.5, 110, 0]);
    for (let i = 0; i < 6; i++) s.box(i % 2 ? OFF : WHITE, [600, 32, 5], [0, 64 - i * 32, 16 + (i % 2)]);
    s.box(METAL, [606, 16, 14], [0, -120, 16]);
  },
  lock(s) {
    s.plate(BLACK, rounded(60, 110, 12), -30, 8, "z");
    s.lathe(METAL, [[0, 7], [24, 7], [24, 24], [21, 28], [0, 28]], 16, "z", [0, -22, 0]); s.box(DARK, [6, 36, 4], [0, -22, 28]);
    s.box(METAL, [22, 16, 1.6], [0, 26, 8.4]); s.box(METAL, [3, 11, 1.6], [-6.5, 39, 8.4]); s.box(METAL, [3, 11, 1.6], [6.5, 39, 8.4]); s.box(METAL, [16, 3, 1.6], [0, 45.5, 8.4]);
  },
};

const LOOKS = { e27: "bulb", filament: "bulb", e14: "bulb", gu10: "bulb", wallDimmer: "remote", dimmer_hue: "remote", dimmer_hue2: "remote", ikea_of_on: "remote", smokeAlarm: "smoke", gasAlarm: "gas", airSensor: "air", soilSensor: "soil", lightSensor: "light", read: "lock" };
const cache = new Map();
/** The plain shape of a type, or null when the type has none and stays a simple solid. */
export function plainShape(type) {
  const name = LOOKS[type] || (/^(plug|motion|thermo)_/.exec(type) || [])[1] || (type.startsWith("magnet") ? "contact" : type), key = name === "thermo" ? "thermometer" : name;
  if (!Object.hasOwn(DRAW, key)) return null;
  if (!cache.has(key)) { const s = pen(); DRAW[key](s); cache.set(key, s.shape()); }
  return cache.get(key);
}
export const PLAIN_SHAPES = Object.keys(DRAW);

// Things that hang, lie or stand: they keep upright when seen from above, instead of turning their front to the eye.
export const UPRIGHT = ["leak", "presence", "fan", "blind", "valve", "thermostat", "airSensor"];

/* What lamps, trees and a few other things are called in German, Dutch, Danish, Norwegian, Finnish, French, Spanish, Italian and Polish. Swedish and English have their own words in lamp-models.js, zigbee3d.js and tree-shapes.js, and those go first.
   "_" is any word for a lamp at the end of a longer word: "Nachttischlampe". Accents and dots count for nothing, neither here nor in the name. */
const WORDS = {
  lamp: {
    floorLamp: "(?:steh|vloer|gulv|stander|stå|jalka|lattia)_|staande lamp|deckenfluter|lampadaire|sur pied|(?:lámpara|luz) de pie|da terra|piantana|lampa (?:podłog|stoj)",
    tableLamp: "(?:tisch|tafel|bureau|bords?|senge|pöytä)_|nachtlampje|yölamp|lampe de (?:table|chevet|bureau)|lámpara de (?:mesa|noche|escritorio)|da (?:tavolo|comodino|scrivania)|abat-?jour|lamp?k?a (?:nocn|stołow|biurk)",
    wallLamp: "(?:wand|muur|væg|vegg|seinä)_|\\bapplique|\\baplique|lampe murale|de pared|da parete|kinkiet|lampa ścien",
    lightBulb: "(?:decken|hänge?|pendel|plafond|tak|lofts?|katto|riippu)_|plafon|suspension|\\blustre|de techo|colgante|lampadari|soffitto|sospensione|żyrandol|lampa (?:sufit|wisz)|kronleuchter|kroonluchter|lysekrone",
    list: "led[ -]?(?:streifen|band\\b|bånd|leiste|nauha)|lichtleiste|valonauha|(?:ruban|bandeau|tira|striscia|taśma|pasek) led",
    lightString: "lichterkette|lichtslinger|lyskæde|lyslenke|valosarja|valoketju|guirlande|guirnalda|gh?irlanda|catena luminosa|lampki choink",
    outdoorSpot: "(?:spot|\\bstrahler|farett|\\bfoco|reflektor|kohdeval).* (?:garten|tuin|jardin|giardino|ogród|puutarha)|(?:garten|tuin|have|hage)(?:strahler|spot)|\\bfluter|flutlicht|schijnwerper|projecteur|proyector|proiettore|valonheitin|lyskaster",
    spot: "\\b(?:einbau|decken)?strahler|farett|foco empotrad|kohdeval|spotti",
    outdoorLamp: "(?:außen|buiten|udendørs|\\bute|ulko)_|laterne|lantaarn|lantern[ea]|lyhty|\\bfarola?\\b|latarni|(?:lampe|éclairage) (?:d )?extérieur|(?:lámpara|luz) (?:de )?exterior|da esterno|lampa (?:zewn|ogrod)",
  },
  place: {   // no word for the lamp itself, only where it is
    wallLamp: "an der wand|aan de (?:wand|muur)|på veggen|seinällä|au mur|en la pared|sulla parete|na ścianie",
    tableLamp: "nachttisch|schreibtisch|nachtkastje|table de chevet|mesita|mesilla|comodino|scrivania",
  },
  tree: {
    birch: "birke\\b|\\bbirk\\b|birketræ|\\bberk\\b|bjørk|koivu|bouleau|abedul|betulla|brzoza",
    rowan: "eberesche|vogelbeer|lijsterbes|pihlaja|sorbier|jarzębina",
    maple: "ahorn|esdoorn|lønn|vaahtera|érable|\\barce\\b|\\bacero\\b|\\bklon\\b",
    thuja: "lebensbaum|levensboom|livstræ|\\btu[iy]a\\b",
    spruce: "fichte|tanne\\b|(?:fijn|zilver)spar\\b|kuusi|épicéa|\\bsapin|\\babet[eo]\\b|świerk|jodła",
    pine: "kiefer\\b|grove den|fyrretræ|furutre|\\bmänty|\\bpino?\\b(?! (?:oak|cherry))|sosna",
  },
  is: {
    wall: "\\bwand(?![ea])|\\bmuur(?!i)|\\bvægt|\\bvegg|seinä|\\bmural|au mur|\\bpared\\b|\\bparete\\b|ścien",
    floorHeating: "fußboden|vloerverwarm|gulvvarme|lattialämm|plancher chauff|suelo radiante|a pavimento|podłogow",
    purifier: "luftreinig|luchtreinig|luftrens|ilmanpuhd|purific|oczyszcz",
    valve: "\\bklep|\\bkraan|venttiili|vanne\\b|válvula|valvola|zawór",
    rain: "regen(?!er)|sadean|\\bpluie|lluvia|pioggia|deszcz",
    presence: "anwesen|präsenz|aanwezig|tilstede|läsnäolo|presencia|presenza|obecność",
  },
};
const LAMP = "(?:lamp(?![ao])|leuchte|licht|beleucht|verlicht|lys|valais|valo)";   // not "lampa": that is Swedish
const LETTERS = { ß: "ss", ø: "o", æ: "a", ł: "l", ae: "a", oe: "o", ue: "u" };   // an id in Home Assistant has "vaeglampe" for "Væglampe"
const plain = (s) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ß|ø|æ|ł|[aou]e/g, (c) => LETTERS[c]);
const read = new Map();   // a list becomes a pattern the first time it is asked for
/** What a name says in one of the nine languages, or null. list = lamp, place, tree or is. The word that comes first in the name decides: "Stehlampe neben der Wandleuchte" is a floor lamp. */
export function wordOf(list, name, only) {
  if (!read.has(list)) read.set(list, Object.entries(WORDS[list]).map(([k, s]) => [k, new RegExp(plain(s).replace(/_/g, LAMP))]));
  const text = plain(String(name || "")).replace(/[_.'’]+/g, " "); let hit = null, first = Infinity;
  for (const [k, re] of read.get(list)) { if (only && k !== only) continue; const at = text.search(re); if (at >= 0 && at < first) { hit = k; first = at; } }
  return hit;
}

// Zigbee2MQTT gives some kinds the same class: rain and leaks, and motion and presence. There the entity id tells them apart.
const says = (re, word) => ({ test: (s) => re.test(s) || !!wordOf("is", s, word) });
const RAIN = says(/rain|regn/i, "rain"), PRESENCE = says(/presence|närvaro|narvaro/i, "presence"), VALVE = says(/valve|ventil(?!at)/i, "valve");
const WALL = says(/vägg|golvvärme|wall|floor ?heat|underfloor/, "wall"), UNDERFLOOR = says(/^$/, "floorHeating"), PURIFIER = says(/luftrenare|purifier/, "purifier");
// The most telling thing first: a leak sensor that also measures the temperature is a leak sensor.
const KINDS = [   // "domain class", with a space: a dot would read as somebody's own entity
  ["valve", (h) => h("valve") || (h("switch") && (h("sensor volume_flow_rate") || h("sensor water") || h("valve state")) && !h("climate"))],
  ["smokeAlarm", (h) => h("binary_sensor smoke")],
  ["gasAlarm", (h) => h("binary_sensor gas") || h("binary_sensor carbon_monoxide") || h("sensor carbon_monoxide")],
  ["leak", (h) => h("binary_sensor moisture")],
  ["read", (h) => h("lock")],
  ["thermostat", (h) => h("climate")],
  ["fan", (h) => h("fan")],
  ["module", (h) => ["garage", "gate", "door", "window", "damper"].some((c) => h("cover " + c))],   // the box that drives a door, not a blind
  ["blind", (h) => h("cover")],
  ["siren", (h) => h("siren")],
  ["e27", (h) => h("light")],
  ["plug_circular", (h) => h("switch outlet") || (h("switch") && (h("sensor power") || h("sensor energy")))],
  ["presence", (h) => h("binary_sensor presence") || (h("binary_sensor occupancy") && (h("presence") || h("sensor distance")))],
  ["motion_pir", (h) => h("binary_sensor motion") || h("binary_sensor occupancy")],
  ["magnet_large", (h) => ["door", "window", "opening", "garage_door"].some((c) => h("binary_sensor " + c))],
  ["vibration", (h) => h("binary_sensor vibration")],
  ["plug_circular", (h) => h("switch")],
  ["soilSensor", (h) => h("sensor moisture")],
  ["airSensor", (h) => ["carbon_dioxide", "pm25", "pm10", "pm1", "volatile_organic_compounds", "volatile_organic_compounds_parts", "aqi"].some((c) => h("sensor " + c))],
  ["thermo_sonoff", (h) => h("sensor temperature") || h("sensor humidity")],
  ["lightSensor", (h) => h("sensor illuminance")],
  ["button_xiaomi", (h) => h("event")],
];
/** What a device is, from everything it shows: [{ ent, dc }] with entity id and device class. "unknown" when nothing says. */
export function kindOf(shows) {
  const has = new Set();
  for (const { ent, dc } of shows) {
    const domain = ent.split(".")[0];
    if (dc === "moisture" && domain === "binary_sensor" && RAIN.test(ent)) continue;
    if (dc === "opening" && domain === "binary_sensor" && VALVE.test(ent)) { has.add("valve state"); continue; }
    if (dc === "occupancy" && PRESENCE.test(ent)) has.add("presence");
    has.add(domain); if (dc) has.add(domain + " " + dc);
  }
  const hit = KINDS.find(([, is]) => is((k) => has.has(k)));
  return hit ? hit[0] : "unknown";
}

/** Metres above the floor for a kind this file added, or null for the others. The name decides when it says where the device is. */
export function kindHeight(type, nameLabel = "") {
  const n = nameLabel.toLowerCase();
  if (type === "thermostat") return WALL.test(n) || UNDERFLOOR.test(n) ? 1.4 : 0.5;
  if (type === "fan") return PURIFIER.test(n) ? 0.3 : 2.25;
  return { leak: 0.01, presence: 2.38, blind: 2.15, gasAlarm: 1.5, siren: 2.1, valve: 0.4, vibration: 0.9, airSensor: 1.1 }[type] ?? null;
}
