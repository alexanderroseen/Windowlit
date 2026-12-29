// A drawn room and an area in Home Assistant with the same name belong together, without anybody having to say so.
// Only a sure match counts: one room and one area with that name. An area chosen by hand and "No area" chosen by hand (noArea) are respected.
// The drawing tool saves the area that was found (settleAreas), so that a room keeps it when it gets another name or a double. areaByName has the id of that area:
// a link that was found and not chosen. It gives way when the names say something else for sure, and to whatever somebody chooses.
const plain = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
const namesOf = (a) => [a.name, ...(Array.isArray(a.aliases) ? a.aliases : [])], listOf = (areas) => Object.values(areas || {}).filter((a) => a && a.area_id);

/** Was the area of this room found by its name? Another id in areaByName is an old one: somebody has chosen since. */
export const isByName = (r) => !!(r && r.area_id && r.areaByName === r.area_id);
const isChosen = (r) => !!r.area_id && !isByName(r);

/** The area each room has now: Map(room, area id or null). */
function areasNow(plan, areas) {
  const rooms = (plan && plan.room) || [], A = listOf(areas), alive = new Set(A.map((a) => a.area_id)), byRoom = new Map(), byArea = new Map(), now = new Map(), holder = new Map(), moving = new Map();
  for (const r of rooms) if (isChosen(r)) { now.set(r, r.area_id); holder.set(r.area_id, r); }
  // What was found before is kept, unless the area is gone or somebody has given it to another room. Nothing to compare with (Home Assistant has not answered) changes nothing.
  for (const r of rooms) if (!isChosen(r)) { const a = r.area_id && (!A.length || alive.has(r.area_id)) && !holder.has(r.area_id) ? r.area_id : null; now.set(r, a); if (a) holder.set(a, r); }
  const put = (m, name, v) => { const n = plain(name); if (n) m.set(n, m.has(n) && m.get(n) !== v ? null : v); };
  for (const r of rooms) put(byRoom, r.nameLabel, r);
  for (const a of A) for (const n of namesOf(a)) put(byArea, n, a.area_id);
  const wanted = new Set();
  for (const [n, r] of byRoom) { const a = r && byArea.get(n); if (a && !isChosen(r) && (r.area_id || !r.noArea) && !wanted.has(a)) { wanted.add(a); if (now.get(r) !== a) moving.set(r, a); } }
  // An area that another room has is free only if that room goes to one of its own: two rooms can change names with each other.
  for (let again = true; again;) { again = false; for (const [r, a] of moving) { const h = holder.get(a); if (h && !moving.has(h)) { moving.delete(r); again = true; } } }
  for (const [r, a] of moving) now.set(r, a);
  return now;
}
/** { room id: area id } for the rooms that find another area by name than the one that is saved. areas is hass.areas. */
export function areasByName(plan, areas) {
  const out = {}; for (const [r, a] of areasNow(plan, areas)) if (a && a !== r.area_id) out[r.id] = a; return out;
}
/** The plan with those areas filled in. The saved drawing is never changed. */
export function linkedPlan(plan, areas) {
  if (!plan || !Array.isArray(plan.room)) return plan;
  const now = areasNow(plan, areas), put = (r) => { const a = now.get(r); return a === (r.area_id || null) || (!a && !listOf(areas).some((x) => x.area_id === r.area_id)) ? r : { ...r, area_id: a, areaByName: a }; };
  const room = plan.room.map(put); return room.some((r, i) => r !== plan.room[i]) ? { ...plan, room } : plan;
}

/* ---------- the area that was found is saved with the next change ---------- */
/** How the rooms are linked before a change, for settleAreas. */
export function areasBefore(plan, areas) {
  const now = areasNow(plan, areas); return new Map(((plan && plan.room) || []).map((r) => [r.id, { area: now.get(r), chosen: isChosen(r), name: r.nameLabel, p: JSON.stringify(r.p) }]));
}
/** Writes the areas that are found by name into the drawing after a change, on the rooms themselves. before: areasBefore() of the drawing as it was. A room that had an area keeps it.
 *  Answers with what happened: [{ sort, room, area, other? }]. sort: "kept" (another name, the same area), "found" (an area it did not have), "saved" (as before, now written down)
 *  and "taken" (another room, other, has the area with that name). */
export function settleAreas(plan, areas, before) {
  const rooms = (plan && plan.room) || [], news = []; if (!before || !listOf(areas).length) return news;
  const was = (r) => { const b = before.get(r.id); return b && (b.name === r.nameLabel || b.p === JSON.stringify(r.p)) ? b : null; };   // an id is used again: another name and another shape is another room
  // A copy of a room does not take the lights with it.
  const had = new Set(rooms.filter((r) => r.area_id && was(r)).map((r) => r.area_id)), seen = new Set();
  for (const r of rooms) if (r.area_id && !was(r)) { if (had.has(r.area_id) || seen.has(r.area_id)) unlink(r); else seen.add(r.area_id); }
  const held = new Set(rooms.map((r) => r.area_id).filter(Boolean)), saved = new Map(rooms.map((r) => [r, r.area_id || null]));
  for (const r of rooms) { const b = was(r); if (b && b.area && !b.chosen && !r.area_id && !r.noArea && !held.has(b.area)) { byName(r, b.area); held.add(b.area); } }
  const now = areasNow(plan, areas), A = listOf(areas);
  for (const [r, a] of now) if (a && !isChosen(r)) byName(r, a); else if (!a && isByName(r) && A.some((x) => x.area_id === r.area_id)) unlink(r);
  for (const r of rooms) {
    const b = was(r), renamed = !b || b.name !== r.nameLabel;
    if (isByName(r)) { if (!b || b.area !== r.area_id) news.push({ sort: "found", room: r, area: r.area_id }); else if (renamed) news.push({ sort: "kept", room: r, area: r.area_id }); else if (saved.get(r) !== r.area_id) news.push({ sort: "saved", room: r, area: r.area_id }); }
    else if (renamed && !r.area_id && !r.noArea && plain(r.nameLabel)) {
      const l = A.filter((a) => namesOf(a).some((n) => plain(n) === plain(r.nameLabel))), other = l.length === 1 && rooms.find((q) => q !== r && q.area_id === l[0].area_id); if (other) news.push({ sort: "taken", room: r, area: l[0].area_id, other });
    }
  }
  return news;
}
function byName(r, area) { r.area_id = r.areaByName = area; delete r.noArea; }
function unlink(r) { r.area_id = null; delete r.areaByName; }
/** What somebody chose by hand for a room or the plot: an area, or none at all. */
export function chooseArea(room, area) { room.area_id = area || null; delete room.areaByName; if (area) delete room.noArea; else room.noArea = true; }

/** Two screens have changed the names and areas of the same rooms. mine: the rooms that are saved now, base: as they were when this screen opened them, theirs: as they are saved.
 *  What somebody chose goes before what was found, and an area ends up in one room only. Answers with new rooms, in the order of mine. */
export function mergeRooms(mine, base, theirs) {
  const at = (l) => new Map((l || []).map((r) => [r.id, r])), B = at(base), T = at(theirs), said = (r) => (r.area_id ? (isByName(r) ? "found:" : "chosen:") + r.area_id : r.noArea ? "none" : ""), score = new Map();
  const out = mine.map((r) => {
    const f = B.get(r.id), h = T.get(r.id), x = { ...r }; score.set(x, 1); if (!f || !h) return x;
    if (r.nameLabel === f.nameLabel) x.nameLabel = h.nameLabel;
    const own = said(r) !== said(f), other = said(h) !== said(f), auto = (q) => isByName(q) || !said(q), take = other && (!own || (auto(r) && (!auto(h) || r.nameLabel === f.nameLabel)));
    if (take) for (const k of ["area_id", "noArea", "areaByName"]) if (k in h) x[k] = h[k]; else delete x[k];
    score.set(x, take ? 1 : own ? 2 : 0); return x;
  });
  const rank = (x) => (isByName(x) ? 0 : 10) + score.get(x), best = new Map();
  if (out.some((x) => score.get(x))) for (const x of out) if (x.area_id && (!best.has(x.area_id) || rank(x) > rank(best.get(x.area_id)))) best.set(x.area_id, x);
  for (const x of out) if (x.area_id && best.size && best.get(x.area_id) !== x && (score.get(x) || score.get(best.get(x.area_id)))) unlink(x);
  return out;
}

/* ---------- the plot around the house ---------- */
/* The words for the garden and the plot, whole names in 24 languages: the only list of them. room-use.js reads it too, so an area that is the plot is never drawn as a room.
   A terrace or a balcony is not here: it can be a room in the drawing with lights of its own (OPEN_AIR in room-use.js). Nor are garden houses, garden rooms and winter gardens. */
export const PLOT_WORDS = {
  en: "garden|the garden|front garden|back garden|side garden|yard|front yard|back yard|side yard|courtyard|grounds|plot|outdoor|outdoors|outdoor area|outside|exterior",
  sv: "trädgård|trädgården|framträdgård|baktomt|tomt|tomten|gård|gården|gårdsplan|gårdsplanen|ute|utomhus|utanför",
  de: "garten|vorgarten|hintergarten|hof|innenhof|grundstück|außen|aussen|außenbereich|aussenbereich|draußen|draussen",
  fr: "jardin|le jardin|jardin avant|jardin arrière|jardin devant|jardin derrière|cour|terrain|extérieur|extérieurs|dehors",
  es: "jardín|el jardín|jardín delantero|jardín trasero|exterior|exteriores|afuera|fuera|parcela",
  nl: "tuin|de tuin|voortuin|achtertuin|zijtuin|erf|buiten|buitenruimte",
  nb: "hage|hagen|forhage|bakhage|gårdsplass|gårdsplassen|tomten|tomta|ute|utendørs|utenfor|uteområde",
  da: "have|haven|forhave|baghave|gårdsplads|gårdspladsen|grund|grunden|ude|udendørs|udenfor|udeområde",
  fi: "puutarha|piha|etupiha|takapiha|sisäpiha|pihamaa|tontti|ulkona|ulko|ulkotila|ulkotilat|ulkoalue",
  it: "giardino|il giardino|giardino anteriore|giardino posteriore|cortile|esterno|esterni|fuori|all'aperto",
  pt: "jardim|o jardim|jardim da frente|jardim das traseiras|quintal|exterior|área externa|lado de fora|fora",
  pl: "ogród|ogródek|podwórko|podwórze|działka|na zewnątrz|zewnątrz|dwór|na dworze",
  cs: "zahrada|zahrádka|předzahrádka|dvůr|dvorek|pozemek|venku|venkovní prostor",
  sk: "záhrada|záhradka|predzáhradka|dvor|pozemok|vonku|exteriér",
  hu: "kert|előkert|hátsó kert|hátsókert|udvar|telek|kint|kültér",
  ro: "grădină|grădina|curte|curtea|exterior|afară",
  tr: "bahçe|ön bahçe|arka bahçe|avlu|dış mekan|dış alan|dışarı|dışarısı",
  ru: "сад|огород|двор|во дворе|участок|улица|на улице|снаружи",
  uk: "сад|город|двір|подвір'я|ділянка|вулиця|на вулиці|надворі|зовні",
  el: "κήπος|ο κήπος|αυλή|πίσω αυλή|οικόπεδο|έξω|εξωτερικός χώρος|εξωτερικά",
  ca: "jardí|el jardí|exterior|fora|a fora|parcel·la",
  hr: "vrt|dvorište|okućnica|vani|vanjski prostor",
  et: "aed|koduaed|õu|hoov|õues|väljas|krunt",
  he: "גינה|הגינה|חצר|החצר|בחוץ|חוץ",
};
const PLOT = new Set(Object.values(PLOT_WORDS).flatMap((l) => l.split("|")).map(plain));
/** Is this the name of the plot around the house, in any of the languages? The whole name has to say it. */
export const isPlotName = (name) => PLOT.has(plain(name));
/** The areas that are the plot around the house: the one chosen for the plot, else those that are called so. A drawn room keeps its area. */
export function outdoorAreas(plan, areas) {
  const plot = (plan && plan.plot) || {}, taken = new Set([...areasNow(plan, areas).values()].filter(Boolean));
  if (plot.area_id) return taken.has(plot.area_id) ? [] : [plot.area_id];
  return plot.noArea ? [] : listOf(areas).filter((a) => !taken.has(a.area_id) && namesOf(a).some(isPlotName)).map((a) => a.area_id);
}
