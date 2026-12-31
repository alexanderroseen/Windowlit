/* A home from Sweet Home 3D. The file is a zip; Home.xml in it (from version 5.3) holds the levels, walls, rooms, doors, windows and furniture in centimetres,
   x to the right and y down the page. It becomes a drawing in the form that plan-check.js reads, so it is looked through like every other drawing.
   Only the end of the file and Home.xml are read: the 3D models and pictures beside it can be hundreds of megabytes. */
import { stems } from "./catalogue-search.js";
import { closed } from "./glb-house.js";
import { LIMIT, inside } from "./planbuild.js";
import { KINDS } from "./plan-furniture.js";
import { curveOf, halves, nearest, reach, straightPlan, toFile } from "./round-wall.js";
import { say } from "./lang.js";
import { topsFrom } from "./wall-top.js";

const { abs, hypot, min, max, round, PI, cos, sin } = Math;
export const LIMITS = { file: 500 * 1048576, xml: 40 * 1048576 };
export const OLD = "it was saved by an older Sweet Home 3D. Open it in version 5.3 or later, save it again and choose the new file";
const DAMAGED = "the file is damaged. Open it in Sweet Home 3D, save it again and choose the new file", LOCKED = "the file is locked with a password. Save it without one", LARGE = "the file is larger than {n} MB";
const fail = (s, v) => { throw new Error(v ? say(s, v) : s); };

// ---- the zip
const bytes = async (blob, from, to) => new DataView(await blob.slice(from, to).arrayBuffer());
/** The names in a zip and where they are: Map name -> { at, packed, size, method, locked }. */
async function entries(blob) {
  const from = max(0, blob.size - 65557), tail = await bytes(blob, from, blob.size); let e = tail.byteLength - 22;
  while (e >= 0 && tail.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) fail(DAMAGED);
  const size = tail.getUint32(e + 12, true), start = tail.getUint32(e + 16, true); if (start + size > blob.size || size > 64 * 1048576) fail(DAMAGED);
  const d = await bytes(blob, start, start + size), out = new Map(), text = new TextDecoder();
  for (let i = 0; i + 46 <= d.byteLength;) {
    if (d.getUint32(i, true) !== 0x02014b50) fail(DAMAGED);
    const n = d.getUint16(i + 28, true), name = text.decode(new Uint8Array(d.buffer, i + 46, min(n, d.byteLength - i - 46)));
    out.set(name, { at: d.getUint32(i + 42, true), packed: d.getUint32(i + 20, true), size: d.getUint32(i + 24, true), method: d.getUint16(i + 10, true), locked: !!(d.getUint16(i + 8, true) & 1) });
    i += 46 + n + d.getUint16(i + 30, true) + d.getUint16(i + 32, true);
  }
  return out;
}
/** One file in the zip as text. What it says about its own size is not believed: the reading stops at the limit. */
async function unpack(blob, e, most) {
  if (e.locked) fail(LOCKED); if (e.size > most) fail(LARGE, { n: round(most / 1048576) });
  const h = await bytes(blob, e.at, e.at + 30); if (h.byteLength < 30 || h.getUint32(0, true) !== 0x04034b50 || (e.method !== 0 && e.method !== 8)) fail(DAMAGED);
  const from = e.at + 30 + h.getUint16(26, true) + h.getUint16(28, true), body = blob.slice(from, from + e.packed); if (body.size < e.packed) fail(DAMAGED);
  if (e.method === 8 && typeof DecompressionStream === "undefined") fail("this browser is too old to unpack the file. Update it, or open Windowlit on a computer");
  const reader = (e.method === 8 ? body.stream().pipeThrough(new DecompressionStream("deflate-raw")) : body.stream()).getReader(), text = new TextDecoder(); let out = "", n = 0;
  for (;;) {
    const r = await reader.read().catch(() => fail(DAMAGED)); if (r.done) break;
    n += r.value.byteLength; if (n > most) { reader.cancel().catch(() => {}); fail(LARGE, { n: round(most / 1048576) }); }
    out += text.decode(r.value, { stream: true });
  }
  if (n !== e.size) fail(DAMAGED); return out + text.decode();
}
/** Home.xml out of the file, or an error that says what to do. */
export async function homeXml(blob, limits = LIMITS) {
  if (!blob.size) fail("the file is empty"); if (blob.size > limits.file) fail(LARGE, { n: round(limits.file / 1048576) });
  const z = await entries(blob), xml = z.get("Home.xml"); if (xml) return unpack(blob, xml, limits.xml);
  fail(z.has("Home") ? OLD : "there is no Sweet Home 3D home in it");
}

// ---- the XML
const ENTITY = { lt: "<", gt: ">", amp: "&", quot: '"', apos: "'" };
const plain = (s) => s.replace(/&(?:#x([0-9a-f]{1,6})|#(\d{1,7})|(\w+));/gi, (m, h, d, w) => { if (w) return ENTITY[w] ?? m; const n = h ? parseInt(h, 16) : Number(d); return n > 0 && n < 0x110000 ? String.fromCodePoint(n) : ""; });
/** The elements as { tag, a: attributes, kids }. No text and no DTD: the format has everything in attributes. */
export function parseXml(text) {
  const root = { tag: "", a: {}, kids: [] }, open = [root], re = /<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<!\[CDATA\[[\s\S]*?\]\]>|<!DOCTYPE[^>[]*(?:\[[\s\S]*?\])?[^>]*>|<(\/?)([\w:.-]+)((?:\s+[\w:.-]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>/g; let m;
  while ((m = re.exec(text))) {
    if (!m[2]) continue;
    if (m[1]) { if (open.length < 2 || open.pop().tag !== m[2]) fail(DAMAGED); continue; }
    const el = { tag: m[2], a: Object.create(null), kids: [] }; for (const q of m[3].matchAll(/([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) el.a[q[1]] = plain(q[2] ?? q[3]);
    open[open.length - 1].kids.push(el); if (!m[4]) open.push(el);
  }
  if (open.length !== 1 || root.kids.length !== 1 || root.kids[0].tag !== "home") fail(DAMAGED);
  return root.kids[0];
}

// ---- the home
const num = (v, std = 0) => { const n = parseFloat(v); return Number.isFinite(n) ? n : std; }, m2 = (v) => round(v * 100) / 100, m3 = (v) => round(v * 1000) / 1000;
const key = (s) => String(s).normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
const LOW = 1.5;   // metres: a wall under this is a railing or a foundation, and would become a whole wall
const NEAR = 1;    // levels closer than this are the same floor: Sweet Home 3D users put layers on top of each other
const PIECE = 20;  // millimetres: how far a straight piece may be from the round wall it stands for
const GARAGE = /garage|sectional/, SLIDING = /slid|coulissant|skjut|schiebe|corredera|scorrevol/, FRAME = /door ?frame|embrasure|archway|passage|serviceho/, WINDOW = /window|fenetre|fonster|fenster|ventana|finestra|janela|vitrine|hatch|velux|hublot/, DOOR = /door|porte|dorr|tur\b|puerta|porta\b/;

/** The outline of a room with at most as many corners as a room may have: along a round wall Sweet Home 3D can have more. Those that change the least go first. */
export function thin(p, most = LIMIT.corner) {
  const P = [...p], size = (i) => { const a = P[(i + P.length - 1) % P.length], b = P[i], c = P[(i + 1) % P.length]; return abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])); };
  while (P.length > most) { let k = 0; for (let i = 1; i < P.length; i++) if (size(i) < size(k)) k = i; P.splice(k, 1); }
  return P;
}
/** Walls, doors and rooms with straight pieces instead of round walls (round-wall.js), by the names of the file. */
function straight(walls, openings = [], rooms = []) {
  const to = ({ floor, ...x }) => ({ ...x, storey: floor }), back = ({ storey, of, from, ...x }) => ({ ...x, floor: storey }), v = straightPlan({ wallList: walls.map(to), openings, room: rooms.map(to) }, { mm: PIECE });
  return { walls: v.wallList.map((w) => ({ ...back(w), a: w.a.map(m3), b: w.b.map(m3) })), openings: v.openings.map((o) => ({ ...o, pos: m3(o.pos) })), rooms: v.room.map((r) => ({ ...back(r), p: thin(r.p.map((q) => q.map(m3))) })) };
}

/** The middle and the width of the hole that a door or window makes in its wall. The leaf may stand out from it: an open door is as deep as it is wide. */
function hole(a) {
  const w = num(a.width), d = num(a.depth), t = num(a.angle), part = min(1, max(0.05, num(a.wallWidth, 1))), left = a.modelMirrored === "true" ? 1 - num(a.wallLeft) - part : num(a.wallLeft);
  const lx = (left + part / 2 - 0.5) * w, ly = (num(a.wallDistance) + num(a.wallThickness, 1) / 2 - 0.5) * d;
  return { x: (num(a.x) + lx * cos(t) - ly * sin(t)) / 100, y: (num(a.y) + lx * sin(t) + ly * cos(t)) / 100, width: part * w / 100, turn: t, deep: d / 100 };
}
const kindOfHole = (a, sill, high, wide) => {
  const s = key(`${a.catalogId || ""} ${a.name || ""}`);
  if (GARAGE.test(s)) return "garage_door"; if (FRAME.test(s)) return "passage";
  if (sill >= 0.2) return "window"; if (WINDOW.test(s) && !DOOR.test(s)) return high >= 1.8 ? "glazing" : "window";
  return SLIDING.test(s) && wide >= 1.2 ? "sliding_door" : "door";
};

/** What stands in the home, groups opened up. Hidden things stay behind. */
function pieces(list, level) { return list.flatMap((q) => (q.a.visible === "false" ? [] : q.tag === "furnitureGroup" ? pieces(q.kids, q.a.level ?? level) : ["pieceOfFurniture", "light", "shelfUnit"].includes(q.tag) ? [{ a: { level, ...q.a } }] : [])); }

/* The furniture of Sweet Home 3D has names in the language of whoever drew the home. These are the English words the catalogue is searched with. */
const FOREIGN = new Map(`bed:lit bett cama letto|sofa:canape divano|armchair:fauteuil sessel sillon poltrona|chair:chaise stuhl silla sedia|barstool:tabouret barhocker taburete sgabello|table:tisch mesa tavolo|coffee table:couchtisch basse|desk:bureau schreibtisch escritorio scrivania
|wardrobe:armoire penderie kleiderschrank armario armadio|dresser:commode kommode comoda|bookcase:bibliotheque etagere regal bucherregal estanteria libreria|nightstand:chevet nuit nachttisch mesilla comodino|cabinet:placard meuble schrank mobile|rug:tapis teppich alfombra tappeto|toilet:wc toilette inodoro
|bathtub:baignoire badewanne banera vasca|shower:douche dusche ducha doccia|washbasin:lavabo evier waschbecken fregadero lavandino|fridge:refrigerateur frigo kuhlschrank frigorifico nevera frigorifero|stove:cuisiniere herd cocina fornello|dishwasher:geschirrspuler lavavajillas lavastoviglie|washer:waschmaschine lavadora lavatrice
|stairs:escalier treppe escalera scala|fireplace:cheminee kamin chimenea camino|mirror:miroir spiegel espejo specchio|curtain:rideau vorhang cortina tenda|car:voiture suv auto coche|kitchen island:ilot kucheninsel|tv:fernseher televiseur television`.replace(/\n/g, "").split("|").flatMap((row) => { const [en, all] = row.split(":"); return all.split(" ").map((w) => [w, en]); }));
const MATERIAL = /^(glass|wood|wooden|metal|steel|marble|leather|white|black|gr[ae]y|brown|dark|light|big|large|small|mini|modern|classic|soft|flat|double|single|box|boite|cube|cylinder|sphere|grande?|classique|moderne|pot)$/;
const english = (name) => { const w = key(name).split(/[^a-z]+/).filter((q) => FOREIGN.has(q)), q = w.find((x) => FOREIGN.get(x) !== "table") || w[0]; return q ? FOREIGN.get(q) : ""; };

/** Finds a thing in the catalogue by its name, and takes it only when it has about the size of what is asked for. The last word says what it is, as in a dining
    chair, or the first one alone, as in Wardrobe white: books are not a bookshelf speaker. size: [w, d, h] and how high it hangs, in metres. Gives { id, h } or null. */
export function matcher({ types }) {
  const words = (s) => key(s).split(/[^\p{L}\p{N}]+/u).filter((w) => w && !MATERIAL.test(w)), heads = new Map(), wholes = new Map(), own = new Map(), put = (m, k, id) => (m.get(k) || m.set(k, new Set()).get(k)).add(id);
  for (const [id, t] of Object.entries(types)) {
    if (!t.shelf || !t.m || !t.f || t.shelf === "doorsWindows") continue;
    const names = [t.nameLabel, say(t.nameLabel), id.replace(/([a-z])([A-Z])/g, "$1 $2")].map(words), more = (t.search || []).map(words);
    for (const p of [...names, ...more]) if (p.length) { for (const x of stems(p[p.length - 1])) put(heads, x, id); for (const x of stems(p.join(""))) put(wholes, x, id); }
    own.set(id, { first: new Set(names.flat().flatMap(stems)), more: new Set(more.flat().flatMap(stems)), long: names[0].length });
  }
  const off = (p, q) => abs(Math.log(max(p, 0.15) / max(q, 0.15)));
  return (names, [w, d, h], up = 0) => {
    for (const s of names) {
      const q = words(s.replace(/\s(with|for|and|&|med|mit)\s.*$/i, "")).filter((x, i, l) => l.length === 1 || !/^\d+$/.test(x)); if (!q.length) continue;
      const found = [...new Set([[heads, q[q.length - 1]], [wholes, q[0]], [wholes, q.join("")]].flatMap(([m, x]) => stems(x).flatMap((y) => [...(m.get(y) || [])])))].map((id) => {
        const [a, b, c] = types[id].m.map((v) => v / 100), o = own.get(id), flat = max(off(w, a), off(d, b)), high = off(h, c), hung = off(h + up, c), n = q.reduce((sum, x) => sum + (stems(x).some((y) => o.first.has(y)) ? 3 : stems(x).some((y) => o.more.has(y)) ? 2 : 0), 0);
        return { id, h: hung < high ? c : h, ok: flat < (n < 3 ? 0.5 : 0.8) && min(high, hung) < 1.1, cost: 2 * flat + min(high, hung) - n + o.long / 2 - (COMMON.has(id) ? 1 : 0) };
      }).filter((x) => x.ok).sort((x, y) => x.cost - y.cost)[0];
      if (found) return found;
    }
    return null;
  };
}
/** eTeks#bed140x190 -> bed: the maker's word in English, also when the name is in another language. */
const COMMON = new Set(KINDS.split(",").map((s) => s.trim().split(" ")[0]));   // a plain table is a dining table before it is a billiard table
const idWords = (id) => { const s = String(id || ""); if (!/[#-]/.test(s) || /^[A-Za-z0-9]{20}$/.test(s)) return ""; return s.replace(/^[^#-]*[#-]/, "").replace(/\d+x\d+.*$/, "").replace(/([a-z])([A-Z])/g, "$1 $2").replace(/[_\d-]+/g, " ").trim(); };

/**
 * The home as a drawing. home: { areas } from Home Assistant, kinds: { types, shelves } the catalogue, or null. round: a curved wall is one wall with arc, for a drawing that knows it; otherwise it is made of straight pieces.
 * Gives { drawing, passages: ids of openings without a door, notes: what was done, left: what did not come along, unfit: [[name, how many]] }.
 */
export function toDrawing(root, { areas = null, kinds = null, round: asRound = false } = {}) {
  const notes = [], left = [], of = (tag) => root.kids.filter((q) => q.tag === tag), std = num(root.a.wallHeight, 250) / 100, all = of("wall"), high = (w) => max(num(w.a.height, std * 100), num(w.a.heightAtEnd, 0)) / 100;
  // ---- which levels are floors
  const L = of("level").map((q) => ({ id: q.a.id, name: q.a.name || "", y: num(q.a.elevation) / 100, h: num(q.a.height, std * 100) / 100 })).sort((a, b) => a.y - b.y); if (!L.length) L.push({ id: undefined, name: "", y: 0, h: std });
  const on = (q, l) => q.a.level === l.id || (q.a.level == null && l === L[0]);
  let floors = [];
  for (const l of L) {
    const walls = all.filter((q) => on(q, l)), rooms = of("room").filter((q) => on(q, l)); if (!walls.length && !rooms.length) continue;
    const top = walls.length ? max(...walls.map(high)) : l.h; if (top < LOW && L.length > 1) { left.push(["Floor {a}: its walls are only {b} m high.", { a: l.name || "?", b: m2(top) }]); continue; }
    const last = floors[floors.length - 1]; if (last && l.y - last.y < NEAR) { last.ids.push(l); notes.push(["{a} and {b} are on the same height and became one floor.", { a: last.name || "?", b: l.name || "?" }]); } else floors.push({ ids: [l], name: l.name, y: l.y, h: l.h });
  }
  if (!floors.length) fail("the home has no walls and no rooms");
  if (floors.length > LIMIT.storeys) { for (const f of floors.slice(LIMIT.storeys)) left.push(["Floor {a}: Windowlit shows at most {b} floors.", { a: f.name || "?", b: LIMIT.storeys }]); floors = floors.slice(0, LIMIT.storeys); }
  const floorOf = (q) => floors.findIndex((f) => f.ids.some((l) => on(q, l)));

  // ---- walls
  let walls = [], low = 0, bent = 0; const reaches = new Map();   // how high a straight wall is at its ends, on a floor where any of them leans
  // A wall with another height at its end leans (tops, wall-top.js), and the roof stays flat over it. The others there follow it. A level wall on the highest floor that is not the usual height and meets no end as high as itself, as a low wall inside, says so.
  const ends = (q) => { const f = floors[floorOf(q)], up = f ? (num(L.find((l) => on(q, l))?.y) - f.y) : 0, a = num(q.a.height, std * 100) / 100; return [a, q.a.heightAtEnd == null ? a : num(q.a.heightAtEnd, a * 100) / 100].map((h) => h + up); }, leans = (q) => { const [a, b] = ends(q); return abs(a - b) > 0.01; };
  const slant = all.some((q) => floorOf(q) === floors.length - 1 && leans(q)), usual = min(5, max(2, floors[max(0, floors.findIndex((f) => f.y > -1))].ids[0].h));
  const tip = (q, end) => (end ? [num(q.a.xEnd), num(q.a.yEnd)] : [num(q.a.xStart), num(q.a.yStart)]), meets = (q) => all.some((w) => floorOf(w) === floorOf(q) && leans(w) && [0, 1].some((e) => abs(ends(w)[e] - ends(q)[0]) < 0.05 && [0, 1].some((f) => hypot(tip(w, e)[0] - tip(q, f)[0], tip(w, e)[1] - tip(q, f)[1]) < 30)));
  const tops = (q) => (leans(q) || (slant && floorOf(q) === floors.length - 1 && !num(q.a.arcExtent) && abs(ends(q)[0] - usual) > 0.01 && !meets(q)) ? ends(q) : null);
  for (const q of all) {
    const floor = floorOf(q); if (floor < 0) continue; if (high(q) < LOW) { low++; continue; }
    const P = halves([num(q.a.xStart) / 100, num(q.a.yStart) / 100], [num(q.a.xEnd) / 100, num(q.a.yEnd) / 100], num(q.a.arcExtent) * 180 / PI); if (P[0].arc) bent++; const T = !P[0].arc || asRound ? tops(q) : null, part = (i) => T[0] + (T[1] - T[0]) * i / P.length;   // above 0 is clockwise on the plan, as in round-wall.js
    if (!P[0].arc && all.some((w) => floorOf(w) === floor && leans(w))) reaches.set("w" + (walls.length + 1), ends(q));
    for (const [i, { a, b, arc }] of P.entries()) if (hypot(b[0] - a[0], b[1] - a[1]) >= 0.05) walls.push({ id: "w" + (walls.length + 1), a: a.map(m3), b: b.map(m3), ...(arc ? { arc } : {}), t: min(1, max(0.05, num(q.a.thickness, 10) / 100)), floor, ...(T ? { tops: topsFrom([part(i), part(i + 1)]) } : {}) });
  }
  if (low) left.push(["Walls lower than {a} m: {n}.", { a: LOW, n: low }]); if (bent && !asRound) notes.push(["Curved walls were made of straight pieces: {n}.", { n: bent }]);

  // ---- rooms, with the area of the same name
  const free = new Map(Object.values(areas || {}).filter(Boolean).map((x) => [key(x.name || x.area_id), x.area_id])), rooms = [];
  const room = (name, corners, floor) => { const p = thin(corners), area = free.get(key(name)); free.delete(key(name)); rooms.push({ id: "r" + (rooms.length + 1), ...(name ? { name } : {}), ...(area ? { area_id: area } : {}), p, floor }); };
  for (const q of of("room")) { const floor = floorOf(q); if (floor >= 0) room(String(q.a.name || "").trim().slice(0, LIMIT.nameLabel), q.kids.filter((x) => x.tag === "point").map((x) => [m3(num(x.a.x) / 100), m3(num(x.a.y) / 100)]), floor); }
  floors.forEach((f, floor) => {   // nobody has drawn the rooms: what the walls close in
    if (rooms.some((r) => r.floor === floor)) return;
    const found = closed(straight(walls.filter((w) => w.floor === floor)).walls.flatMap((w) => { const l = hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]), x = -(w.b[1] - w.a[1]) / l * w.t / 2, y = (w.b[0] - w.a[0]) / l * w.t / 2, c = [[w.a[0] + x, w.a[1] + y], [w.b[0] + x, w.b[1] + y], [w.b[0] - x, w.b[1] - y], [w.a[0] - x, w.a[1] - y]]; return c.map((p, i) => [...p, ...c[(i + 1) % 4]]); }));
    for (const r of found) room("", r.p, floor); if (found.length) notes.push(["No rooms were drawn on floor {a}. {n} were found between its walls.", { a: f.name || floor, n: found.length }]);
  });

  const ground = max(0, floors.findIndex((f) => f.y > -1)), roof = min(5, max(2, m2(floors[ground].ids[0].h)));   // one height for the whole house
  // ---- doors and windows, each on the wall it stands in
  let cut = 0;
  let openings = []; const passages = [], loose = [], shut = (list) => list.flatMap((q) => (q.tag === "doorOrWindow" ? [q] : q.tag === "furnitureGroup" ? shut(q.kids.map((k) => ({ ...k, a: { level: q.a.level, ...k.a } }))) : []));
  for (const q of shut(root.kids)) {
    const floor = floorOf(q); if (floor < 0 || q.a.visible === "false") continue; const h = hole(q.a), name = String(q.a.name || "").trim(); let best = null;
    for (const w of walls) {
      if (w.floor !== floor) continue; const { s: u, u: [ux, uy], off, past } = nearest(w, [h.x, h.y]); if (abs(cos(h.turn) * uy - sin(h.turn) * ux) > 0.2) continue;
      const out = abs(off), far = out + past; if (out > w.t / 2 + 0.12 || past > h.width / 2) continue; if (!best || far < best.far - 1e-6) best = { w, l: curveOf(w).chord, u, far };
    }
    if (!best || best.l < 0.45) { loose.push(name || "?"); continue; }
    const width = max(0.3, min(h.width, best.l - 0.1)), sill = max(0, num(q.a.elevation) / 100 + num(q.a.wallTop) * num(q.a.height) / 100), tall = max(0.3, num(q.a.height) * min(1, num(q.a.wallHeight, 1)) / 100), H = reaches.get(best.w.id), over = H ? [-1, 1].map((e) => H[0] + (H[1] - H[0]) * min(1, max(0, (best.u + e * width / 2) / best.l))) : [], room = max(roof, over.length ? min(...over) : 0) - 0.05 - sill, height = tall > room && room >= 0.3 ? room : tall, kind = kindOfHole(q.a, sill, height, width), id = "o" + (openings.length + 1), [least, most] = (best.w.arc && reach(best.w, width - 1e-6)) || [width / 2, best.l - width / 2];
    if (height < tall - 0.005) cut++; if (kind === "passage") passages.push(id);
    openings.push({ id, wall: best.w.id, type: kind === "passage" ? "door" : kind, pos: m3(min(most, max(least, best.u))), width: m3(width), height: m3(min(5, height)), ...(kind === "window" ? { sill: m3(min(4, sill)) } : {}) });
  }
  if (bent && !asRound) { const v = straight(walls, openings, rooms); walls = v.walls; openings = v.openings; rooms.splice(0, rooms.length, ...v.rooms); }
  if (asRound) openings = toFile({ wallList: walls, openings }).openings;
  if (cut) notes.push(["Doors and windows made lower to go under the ceiling: {n}.", { n: cut }]);
  if (loose.length) left.push(["Doors and windows that stand in no wall ({n}): {a}.", { n: loose.length, a: counted(loose) }]);

  // ---- furniture: only what the catalogue has, by name and size
  const things = pieces(root.kids).filter((q) => floorOf(q) >= 0), furniture = [], unfit = [], match = kinds && matcher(kinds); let outside = 0;
  if (match) for (const { a } of things.sort((p, q) => num(q.a.width) * num(q.a.depth) - num(p.a.width) * num(p.a.depth))) {
    const name = String(a.name || "").trim().slice(0, 60), size = [a.width, a.depth, a.height].map((v) => m3(num(v) / 100)), hit = match([idWords(a.catalogId), english(name), name].filter(Boolean), size, max(0, num(a.elevation) / 100)), type = hit && hit.id, floor = floorOf({ a }), at = [num(a.x) / 100, num(a.y) / 100];
    if (!type) { unfit.push(name || "?"); continue; } if (!rooms.some((r) => r.floor === floor && inside(at, r.p)) && kinds.types[type].group !== "Outdoor") { outside++; continue; }
    furniture.push({ type, ...(name ? { name } : {}), x: m3(at[0]), y: m3(at[1]), floor, facing: ((round(180 + num(a.angle) * 180 / PI) % 360) + 360) % 360, w: size[0], d: size[1], h: m3(hit.h) });
  }
  if (outside) left.push(["Furniture that stands in no room: {n}.", { n: outside }]); if (furniture.length > 300) left.push(["Furniture: the {a} largest of {b} came along.", { a: 300, b: furniture.length }]);

  const north = of("compass")[0], deg = north ? round(num(north.a.northDirection) * 180 / PI) : 0;
  const drawing = { v: 2, ...(deg ? { north: ((deg % 360) + 360) % 360 } : {}), bodies: [{ id: "k1", floors: floors.length, ceiling: roof, ...(floors[0].y < -1 ? { base: max(-3, m2(floors[0].y)) } : {}) }], walls, rooms, openings, ...(kinds ? { furniture: furniture.slice(0, 300) } : {}) };
  return { drawing, passages, notes, left, unfit: tally(unfit), names: floors.map((f) => f.name) };
}
const tally = (l) => [...l.reduce((m, s) => m.set(s, (m.get(s) || 0) + 1), new Map())].sort((a, b) => b[1] - a[1]);
/** The names once each, with how many. */
export const counted = (l) => (Array.isArray(l[0]) ? l : tally(l)).map(([s, n]) => (n > 1 ? `${s} ×${n}` : s)).join(", ");

/** A .sh3d file -> what toDrawing gives. */
export async function read(file, home = {}, limits = LIMITS) { return toDrawing(parseXml(await homeXml(file, limits)), home); }
