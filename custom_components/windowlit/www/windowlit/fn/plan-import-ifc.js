// IFC2X3 and IFC4 share the product, placement and relationship fields used here.
import { latin } from "./lang.js";
import { step, list, units } from "./plan-import-ifc-step.js";
import { geometry, span, sub, dot, point } from "./plan-import-ifc-geometry.js";
import { SLAB } from "./storey-heights.js";
import { TOPS } from "./wall-top.js";
import { LIMIT, inside } from "./planbuild.js";
import { ceilingHere, fillsHere } from "./land-sizes.js";
import { HOLES, LEAST, floorArea } from "./floor-holes.js";
import { counted } from "./plan-import-sh3d.js";
import { extras } from "./plan-import-ifc-items.js";

const BESIDE = .05, PART = .3;   // metres: a window or a door is this far from the end of its wall, and the shortest part of a wall that bends
const round = x => Math.round(x * 1000) / 1000;
const safe = f => { try { return f(); } catch (e) { if (!(e instanceof RangeError)) throw e; } };
const label = s => typeof s === "string" ? s.trim().slice(0, LIMIT.nameLabel) : "";
function links({ all, args }, rel, children, parent) {
  const links = new Map();
  for (const id of all(rel)) {
    const row = args(id);
    for (const child of [].concat(row[children])) if (child) links.set(child, row[parent]);
  }
  return links;
}

/** Where a wall with one bend is made into two, in metres from a: at the bend, or beside the window or the door that is there, on the side that is nearest and where all of them are under the top. Null when there is no such place. */
function jointOf({ wall, at, tops: [a,peak,b] }, openings) {
  const length = Math.hypot(wall.b[0]-wall.a[0], wall.b[1]-wall.a[1]), bend = at*length, taken = openings.map(o => [o.pos-o.width/2-BESIDE, o.pos+o.width/2+BESIDE]);
  const free = s => s >= PART && s <= length-PART && !taken.some(([l,r]) => s > l+1e-6 && s < r-1e-6);
  const under = s => openings.every(o => [o.pos-o.width/2, o.pos+o.width/2].every(x => (o.sill || 0)+o.height <= (x < s ? a+(peak-a)*x/s : b+(peak-b)*(length-x)/(length-s))+.01));
  if (free(bend)) return { s: bend, moved: 0 };
  const s = taken.flat().filter(q => free(q) && under(q)).sort((p,q) => Math.abs(p-bend)-Math.abs(q-bend))[0];
  return s == null ? null : { s, moved: Math.abs(s-bend) };
}
/** The wall as two that meet where it bends, each with its windows and doors in the same place as before. */
function fold({ wall, tops, joint: { s } }, walls, openings) {
  const length = Math.hypot(wall.b[0]-wall.a[0], wall.b[1]-wall.a[1]), middle = [0,1].map(i => round(wall.a[i]+(wall.b[i]-wall.a[i])*s/length));
  const next = { ...wall, id: "w"+(walls.length+1), a: middle, tops: [tops[1],tops[2]] };
  Object.assign(wall, { b: [...middle], tops: [tops[0],tops[1]] });
  walls.splice(walls.indexOf(wall)+1, 0, next);
  for (const o of openings) if (o.wall === wall.id && o.pos > s) { o.wall = next.id; o.pos = round(o.pos-s); }
}

export async function read(file, { areas, kinds, home = {} } = {}) {
  const db = await step(file), { all, args, type } = db, g = geometry(db);
  const buildings = all("BUILDING"), own = args(all("PROJECT")[0])[2] === "Windowlit";
  if (buildings.length > (own ? LIMIT.bodyList : 1)) throw new Error("The IFC file contains several buildings. Export one building at a time");
  const wallIds = [...all("WALL"), ...all("WALLSTANDARDCASE"), ...all("WALLELEMENTEDCASE")];
  const empty = "No walls or rooms could be read. Include walls or spaces in the IFC export";
  if (!own && !wallIds.length && !all("SPACE").length) throw new Error(empty);
  const scale = units(db, ".LENGTHUNIT.");
  if (!scale) throw new Error("The IFC length unit is missing or unsupported. Export in metres or millimetres");
  const metres = n => round(n * scale), xy = p => [metres(p[0]), metres(-p[1])];
  const parent = links(db, "RELAGGREGATES", 5, 4), container = links(db, "RELCONTAINEDINSPATIALSTRUCTURE", 4, 5);
  const material = links(db, "RELASSOCIATESMATERIAL", 4, 5);
  const hosts = links(db, "RELVOIDSELEMENT", 5, 4), holes = links(db, "RELFILLSELEMENT", 5, 4);
  const floors = all("BUILDINGSTOREY").map(id => {
    const a = args(id);
    const z = Number.isFinite(a[9]) ? a[9] : a[5] ? safe(() => g.placement(a[5])[0][2]) : undefined;
    return { id, place: a[5], name: label(a[2] || a[7]), z: z ?? 0, missing: z == null, height: 0 };
  }).sort((a,b) => a.z - b.z);
  if (!floors.length) floors.push({ z: 0, name: "", height: 0 });
  const byId = new Map(), byPlace = new Map();
  floors.forEach(({ id, place }, i) => { if (id) byId.set(id,i); if (place) byPlace.set(place,i); });
  const estimated = new Set(), defaults = new Set();
  function floorOf(id, z) {
    const product = id;
    let place = args(id)[5];
    for (let i = 0; i < 64 && (id || place); i++) {
      if (byId.has(id)) return byId.get(id);
      if (byPlace.has(place)) return byPlace.get(place);
      id = container.get(id) || parent.get(id);
      place = args(place)[0];
    }
    const index = Math.max(0, floors.findLastIndex(f => f.z <= z + .01 / scale));
    if (floors.length > 1) estimated.add(product + " → " + (floors[index].name || floors[index].id));
    return index;
  }
  function thickness(id) {
    let m = material.get(id);
    if (type(m) === "MATERIALLAYERSETUSAGE") m = args(m)[0];
    if (type(m) === "MATERIALLAYERSET") return list(args(m)[0]).reduce((sum, layer) => sum + args(layer)[1], 0);
    if (type(m) === "MATERIALLAYER") return args(m)[1];
  }
  const bodies = buildings.map((id,i) => ({ id: "k"+(i+1), name: label(args(id)[2]), levels: floors.filter(f=>parent.get(f.id)===id) }));
  const address = floor => {
    const b = own && bodies.find(x=>x.levels.includes(floors[floor]));
    return b ? { body:b.id, floor:b.levels.indexOf(floors[floor]) } : { floor };
  };
  const told = own ? links(db, "RELDEFINESBYPROPERTIES", 4, 5) : new Map();   // what plan-export-ifc.js says of a round wall
  const ownWords = id => { const set = args(told.get(id)); return set[2] === "Windowlit" ? Object.fromEntries(list(set[4]).map(p => [args(p)[0], type(p) === "PROPERTYLISTVALUE" ? list(args(p)[2]).flat() : list(args(p)[2])[0]])) : {}; };
  for (const f of floors) { const { ceiling } = f.id ? ownWords(f.id) : {}; if (ceiling > 0) f.ceiling = round(ceiling); }
  const walls = [], rooms = [], openings = [], wallById = new Map(), notes = [], left = [], skipped = [], uneven = [], bends = [];
  /** How high the top of a wall is at its two ends over the floor, when it goes straight from one height to another; null for a level one. With one bend on the way, as in a gable: { at, tops }, where it bends (0 to 1) and how high it is at a, there and at b. False when it bends more than that. */
  function topsOf({ body, cuts }, line, z) {
    if (!body.top && !cuts) return null;
    const high = body.p[0][2] + body.rise[2], to = n => metres(n-z), near = (n,m) => Math.abs(n-m) * scale <= .01;
    const top = s => { const q = line[0].map((n,i) => n + (line[1][i]-n)*s); return Math.min(body.top?.(q) ?? high, ...(cuts || []).map(c => c(q))); };
    const [a,m,b] = [.02,.5,.98].map(top), slope = (b-a)/.96;
    if ([.25,.5,.75].every(s => near(top(s), a+slope*(s-.02)))) return Math.abs(slope) * scale > .01 && m > z ? [to(a-slope*.02), to(b+slope*.02)] : null;
    const side = (s,t) => { const k = (top(t)-top(s))/(t-s); return [top(s)-k*s, k]; }, [p,k] = side(.03,.06), [q,l] = side(.97,.94), at = (q-p)/(k-l), tops = [p,p+k*at,q+l].map(to);
    if (!(at > .06 && at < .94 && tops.every(h => h >= TOPS[0] && h <= TOPS[1]))) return false;
    for (let s = .02; s < .99; s += .02) if (!near(top(s), s < at ? p+k*s : q+l*s)) return false;
    return { at, tops };
  }
  /** A storey is as high as its walls. One whose top leans says it with its low end: the rest of it is under the roof. */
  function reaches(floor, tops, rise) { const low = Math.min(...(tops || [])); floors[floor].height = Math.max(floors[floor].height, tops && low >= 2 ? Math.min(low, rise) : rise); }
  for (const id of wallIds.sort((a,b) => Number(a.slice(1)) - Number(b.slice(1)))) {
    const shape = safe(() => g.shape(id));
    if (!shape) { skipped.push(id); continue; }
    const { body, axis } = shape, box = body && span(body.p, axis), line = axis || box?.axis;
    if (!line || !line.flat().every(Number.isFinite) || Math.hypot(...sub(...line).slice(0,2)) * scale < .05) { skipped.push(id); continue; }
    const floor = floorOf(id, line[0][2]), t = metres(box?.depth || thickness(id));
    const wall = { id: "w" + (walls.length+1), a: xy(line[0]), b: xy(line[1]), ...address(floor) };
    if (t > 0) wall.t = t;
    const bent = ownWords(id), tops = !own && body ? topsOf(shape, line, floors[floor].z) : null;
    if ([bent.top_a,bent.top_b].every(Number.isFinite)) wall.tops = [bent.top_a,bent.top_b].map(round);
    else if (tops?.tops) bends.push({ wall, floor, ...tops, name: label(args(id)[2]) || id, rise: metres(Math.abs(body.rise[2])) });
    else if (tops) wall.tops = tops; else if (tops === false) uneven.push(label(args(id)[2]) || id);
    if (["ax","ay","bx","by","t","arc"].every(k => Number.isFinite(bent[k]))) Object.assign(wall, { a: [bent.ax,bent.ay].map(round), b: [bent.bx,bent.by].map(round), t: round(bent.t), arc: bent.arc });
    if (body && !tops?.tops) reaches(floor, wall.tops, metres(Math.abs(body.rise[2])));
    walls.push(wall);
    wallById.set(id, { wall, line, z: shape.m[0][2] });
  }
  const groups = new Map(), candidates = new Map();
  function group(map, key, value) {
    if (!key) return;
    if (!map.has(key)) map.set(key,[]);
    map.get(key).push(value);
  }
  for (const a of Object.values(areas || {})) if (a?.area_id)
    group(candidates,String(a.name || a.area_id).trim().toLowerCase(),a.area_id);
  for (const id of all("SPACE")) {
    const shape = safe(() => g.shape(id)), body = shape?.body || shape?.foot || (shape?.outline && { p:shape.outline }), p = own && shape?.outline || body?.p;
    if (!body) { skipped.push(id); continue; }
    const name = label(args(id)[7] || args(id)[2]);
    const level = floorOf(id,p[0][2]), words = own ? ownWords(id) : {}, ceiling = shape.body ? metres(body.rise[2]) : words.ceiling;
    const open = Object.keys(words).filter(k=>/^hole_\d+$/.test(k)).map(k=>({p:words[k].map(round)})).map(h=>({p:h.p.flatMap((x,i)=>i%2 ? [] : [[x,h.p[i+1]]])}));
    rooms.push({ ...(own ? {base:metres(p[0][2]-floors[level].z),...(ceiling ? {ceiling} : {})} : {}), id: "r" + (rooms.length+1), name, p: p.map(xy), ...(open.length ? {holes:open} : {}), ...address(level) });
    group(groups,name.toLowerCase(),{room:rooms.at(-1),id,level});
  }
  const warnings = [], cut = new Set();
  if (!own) floorHoles();
  /** Where a floor is open to the one below: an opening in a slab, or a slab made with a hole in it. A hole belongs to each room it lies in. */
  function floorHoles() {
    const rings = [];
    for (const id of [...all("SLAB"), ...all("SLABSTANDARDCASE")]) {
      if (args(id)[8] === ".ROOF." || type(parent.get(id)) === "ROOF") continue;
      const body = safe(() => g.shape(id))?.body, mine = [...hosts].filter(([,slab])=>slab===id).map(([hole])=>hole);
      if (!mine.length && !body?.voids) continue;
      // the storey whose floor it is: a program may keep it with the walls under it
      const top = body ? Math.max(body.p[0][2],body.p[0][2]+body.rise[2]) : null;
      const near = top == null ? floorOf(id,0) : floors.reduce((best,f,i)=>Math.abs(f.z-top) < Math.abs(floors[best].z-top) ? i : best,0);
      if (near < 1 || top != null && Math.abs(floors[near].z-top)*scale > .5) continue;
      for (const hole of mine) { const s = safe(() => g.shape(hole)), b = s?.body || s?.foot; if (b && Math.hypot(...b.rise.slice(0,2)) < .01*Math.abs(b.rise[2])) rings.push([near,b.p,hole]); }
      for (const p of body?.voids || []) rings.push([near,p]);
    }
    for (const [level,ring,hole] of rings) {
      const p = ring.map(xy);
      if (p.length > 1 && Math.hypot(...sub(p[0],p.at(-1))) < .001) p.pop();
      const X = p.map(q=>q[0]), Y = p.map(q=>q[1]), box = [Math.min(...X),Math.max(...X),Math.min(...Y),Math.max(...Y)], grid = [];
      for (let i=0; i<24; i++) for (let j=0; j<24; j++) { const q = [box[0]+(box[1]-box[0])*(i+.5)/24,box[2]+(box[3]-box[2])*(j+.5)/24]; if (inside(q,p)) grid.push(q); }
      const each = (box[1]-box[0])*(box[3]-box[2])/576;
      for (const r of rooms) if ((r.floor ?? 0) === level) {
        const part = grid.filter(q=>inside(q,r.p)).length*each;
        if (part < LEAST || part > .95*floorArea({p:r.p}) || (r.holes?.length ?? 0) >= HOLES) continue;
        (r.holes ||= []).push({p}); cut.add(hole);
      }
    }
  }
  for (const [key, entries] of groups) {
    const ids = candidates.get(key) || [];
    if (!ids.length && entries.length === 1) continue;
    const a = entries[0].room.name;
    // Keep the existing single link on separate levels, independent of file order.
    // On the same level or with several matching areas there is no tie breaker.
    const distinct = new Set(entries.map(e=>e.level)).size === entries.length;
    const ordered = entries.slice().sort((x,y)=>x.level-y.level);
    const first = ordered[0];
    const link = ids.length === 1 && (entries.length === 1 || distinct &&
      ordered.every(({level},i)=> !floors[level].missing && (!i || floors[level].z > floors[ordered[i-1].level].z)));
    for (const e of entries) {
      if (link && e === first) e.room.area_id = ids[0];
      else e.room.noArea = true;
    }
    if (!link) warnings.push(["No unique area match for {a}. These rooms were left unlinked: {b}.",
      { a, b:entries.map(e=>e.id).join(", ") }]);
    else if (entries.length > 1) warnings.push(["Several floors have a room called {a}. Only {b} was linked to area {c}.",
      { a, b:first.id+" ("+(floors[first.level].name || floors[first.level].id)+")", c:ids[0] }]);
  }
  if (!own && !walls.length) {
    const reason = wallIds.length
      ? "No usable wall geometry. Export walls with axes or extruded profiles instead of triangles"
      : "Only rooms were imported. Draw the walls or include them in the IFC export";
    if (!rooms.length) throw new Error(wallIds.length ? reason : empty);
    left.push([reason]);
  }
  for (const id of [...all("DOOR"), ...all("WINDOW"), ...all("DOORSTANDARDCASE"), ...all("WINDOWSTANDARDCASE")]) {
    const hole = holes.get(id), host = wallById.get(hosts.get(hole));
    if (!host) { skipped.push(id); continue; }
    const { wall, line, z } = host, delta = sub(line[1], line[0]), length = Math.hypot(...delta);
    const cut = safe(() => g.shape(hole)), fill = safe(() => g.shape(id)), solid = cut?.body || fill?.body;
    const box = solid && span(solid.p, line), height = args(id)[8] ?? Math.abs(solid?.rise[2]), width = args(id)[9] ?? box?.width;
    const frame = args(id)[5] ? fill?.m : cut?.m;
    if (!frame || !(height > 0 && width > 0)) { skipped.push(id); continue; }
    const center = box?.center || point(frame, [width/2, 0]), pos = metres(dot(sub(center, line[0]), delta) / length);
    const window = type(id).startsWith("WINDOW");
    openings.push({ id: "o" + (openings.length+1), wall: wall.id, type: (own && ({garageDoor:"garage_door",slidingDoor:"sliding_door",glazing:"glazing"})[args(id)[4]]) || (window ? "window" : "door"),
      pos: ownWords(hole).pos ?? pos, width: metres(width), height: metres(height), ...(window ? { sill: Math.max(0, metres(center[2] - z)) } : {}) });
  }
  for (const b of bends) { b.joint = jointOf(b, openings.filter(o => o.wall === b.wall.id)); if (!b.joint) uneven.push(b.name); reaches(b.floor, b.joint && b.tops, b.rise); }
  const filled = new Set(holes.values());
  const emptyHoles = all("OPENINGELEMENT").filter(id=>!filled.has(id) && !cut.has(id));
  if (emptyHoles.length) warnings.push(["Openings without a door or window were left out: {a}.",
    {a:emptyHoles.map(id=>label(args(id)[2]) || id).join(", ")}]);
  const unclear = floors.filter((f,i)=>f.missing || !own && i>0 && f.z===floors[i-1].z);
  if (unclear.length) warnings.push(["Missing or unclear floor levels. Check the floor order and heights: {a}.",
    {a:unclear.map(f=>f.name || f.id).join(", ")}]);
  const usual = fillsHere(home) ? ceilingHere(home) : 2.5;   // where the file has no height
  const dimensions = levels => levels.map((f,i) => {
    if (f.ceiling) return f.ceiling;
    const rise = (levels[i+1]?.z - f.z) * scale - SLAB;
    if (rise >= 2 && rise <= 5) return round(rise);
    if (!f.height) defaults.add(f.name || f.id || String(i+1));
    return f.height || usual;
  });
  const ceilings = dimensions(floors);
  const building = { id: "k1", floors: floors.length, ceiling: ceilings[0], ceilings };
  const drawing = { v: 2, bodies: [building], walls, rooms, openings };
  if (own && bodies.length && bodies.every(b=>b.levels.length)) {
    drawing.bodies = bodies.map(({id,name,levels}) => ({
      id,name,base:metres(levels[0].z),floors:levels.length,ceiling:dimensions(levels)[0],ceilings:dimensions(levels)
    }));
  }
  // a room has a ceiling of its own only when it is another than that of its storey
  if (own) for (const r of rooms) { const b = drawing.bodies.find(k=>k.id===r.body), h = (b?.ceilings || ceilings)[r.floor]; if (Math.abs(r.ceiling-h) < .002) delete r.ceiling; }
  const north = new Set(all("GEOMETRICREPRESENTATIONCONTEXT").map(id=>args(id)[5]).filter(Boolean).map(id=>{
    const dir = safe(()=>g.xyz(id));
    if (dir && (dir[0] || dir[1])) return (Math.round(Math.atan2(dir[0],dir[1])*180/Math.PI)+360)%360;
  }));
  if (north.size === 1 && !north.has(undefined)) drawing.north = [...north][0];
  else if (north.size) warnings.push(["The north directions are missing data or disagree. North was not imported."]);
  extras({ db, shape: id => safe(() => g.shape(id)), metres, floorOf, parent, roofIndex: own ? id => bodies.findIndex(b=>b.levels.some(f=>f.id===container.get(id))) : null }, drawing, kinds, left, skipped);
  if (!own && drawing.bodies.some(b=>b.roof && b.roof.shape !== "flat")) { for (const w of walls) delete w.tops; uneven.length = bends.length = 0; }   // the slope of the roof decides how high they go
  if (defaults.size && fillsHere(home)) for (const b of drawing.bodies) b.ceiling_from = "guess";
  if (defaults.size) warnings.push(fillsHere(home) ? ["No ceiling height was found for {a}. {b} m was used, which is a guess: measure it.",{a:[...defaults].join(", "),b:usual.toLocaleString(latin(home.locale?.language || home.language || "en"),{minimumFractionDigits:1,maximumFractionDigits:2})}] : ["No ceiling height was found. Used 2.5 m for {a}.",{a:[...defaults].join(", ")}]);
  if (estimated.size) warnings.push(["The floor was estimated from the elevation for {a}.",{a:[...estimated].join(", ")}]);
  const folded = bends.filter(b => b.joint), aside = folded.filter(b => b.joint.moved > .05);
  for (const b of folded) fold(b, walls, openings);
  if (aside.length) warnings.push(["Walls where the ridge was moved to the side of a window or a door ({n}): {a}.",{n:aside.length,a:aside.map(b=>b.name+" ("+Math.round(b.joint.moved*100)+" cm)").join(", ")}]);
  if (uneven.length) warnings.push(["Walls with a top that bends were drawn with a level top ({n}): {a}.",{n:uneven.length,a:counted(uneven)}]);
  for (const warning of warnings) left.push(warning);
  return { drawing, passages: [], notes, left, unfit: [], names: floors.map(f => f.name) };
}
