/* The box where a drawing from an AI assistant is put in: paste it or open its file, see it, read what was put right and what is left, and copy that back.
   There is no AI in Windowlit: the person carries the text both ways. A home that has an AI of its own in Home Assistant can let that read a picture (plan-photo.js) or change a part of the drawing (plan-ask.js), after a yes. */
import { closeDialog, atClose } from "./style.js";
import { swipeAway } from "./sheet-swipe.js";
import { check, told, reply } from "./plan-check.js";
import { KINDS, picture as furnitureIn, readKinds } from "./plan-furniture.js";
import { say } from "./lang.js";
import { storeyNames } from "./storey-name.js";
import { ceilingHere, fillsHere } from "./land-sizes.js";
import { straightPlan } from "./round-wall.js";
import * as photo from "./plan-photo.js";
import * as asking from "./plan-ask.js";

/** What the assistant needs to know. The same text is in HOWTO-DRAWING.md (tests/plan-check.test.mjs compares them). */
export const INSTRUCTIONS = `Draw my home for Windowlit (a 3D card for Home Assistant) from the floor plan or the measurements I give you.
Do it in this order, and do not guess the size of the house:
1. List what you see: the rooms on each floor with their measures, the doors and windows in each wall, and the stairs. Say which measures are written in the floor plan and which you have worked out.
2. Ask me, in one list, about everything that is missing or hard to read. Then wait for my answers. What I do not know you leave out, and you tell me so.
3. When I have answered, write one JSON file and nothing else.

What I know (I fill in what I can; ask me about the lines that are empty):
- a wall I have measured, and its length:
- ceiling height on each floor:
- how thick the outer and the inner walls are:
- the roof: its shape, which way the ridge goes and how steep it is:
- which way north is on the floor plan:
- how high the floor is above the ground outside:
- what the floor plan does not show, or what has been rebuilt:

How the file is written:

- All lengths are in metres. A point is [x, y]: x to the right, y DOWN the page, as on the floor plan.
- walls: a and b are the middle of each end, t is the thickness. Outer walls end where the next one starts.
- rooms: p holds the corners in order around the room. Every room has a name, and area_id when I have an area for it.
- openings: wall is the id of a wall, pos is the distance from a to the MIDDLE of the opening. sill is its height above the floor.
  type: door, window, sliding_door, garage_door, glazing. entity is the sensor on it, if I have one.
- floor: 0 is the ground floor, 1 the one above, -1 a basement. Walls, rooms, lights and furniture have one. bodies[0].floors is how many there are.
- bodies[0].ceiling is the ceiling height. When the floors are not equally high, ceilings lists them from the lowest floor and up, with null where the usual one counts: [2.1, 2.7, null].
- groundLevel: only when I have told you how high the house stands. How far the ground is below the floor, in metres, from 0 to -1.5. Left out it is -0.45.
- roof shape: flat, gable, hip, shed (one slope), gambrel (two slopes on two sides), mansard (two slopes on all four sides), half_hip (a gable with a small hip at the top), none.
  ridge: x or z (z is up and down the page). pitch in degrees.
  gambrel and mansard: pitch is the flat upper slope, lower_pitch the steep one below it, and break how many metres above the walls they meet. half_hip: hip_pitch is the slope at the ends, and break how high the gable goes. Leave out what you do not know.
  wall_height in a sloping roof is how high the walls of the top floor go before the roof begins, in metres, when that is lower than the ceiling (a house with one and a half floors).
- a loft: a room on floor 1 over a part of the room below, with outer walls on both floors. Leave out the room where it is open down; the railing is drawn by itself. Where the room below is open, a window may go on up through both floors: give it its whole height.
- tops on a wall: [height at a, height at b] in metres, when one end is higher than the other and the roof is flat. The ceiling and the other walls follow.
- holes on a room on floor 1 and up: where it is open down to the room below. A list, and each has p with its corners. The railing is drawn by itself.
- north: how many degrees clockwise from the top of the page north is.
- floor_material: parquet, tile, slate, concrete, paint, carpet. facade on outer walls: panel (standing boards), lap (lying boards), brick, plaster, stone.
  floor_color on a room is the colour of its floor, "#rrggbb". inside on a wall is a list of its sides towards rooms, each with room (an id) and color.
  height in a flat roof is how far its top is above the ceiling, usually 0.2. edge in a roof is the board round it: h, out (how far it sticks out) and color. joints on an outer wall are lying lines: step (how far apart), from (metres above the floor), color.
  look on a door: flat, half (glass in the upper half), rim (glass with a rim), full (all glass), round (a round window) or panes (three small windows), with color. frame_color on a door or a window is its frame.
  handle on a door: start when it is at the end nearest a, none for no handle. glass on a wall makes it glass with posts: post (their width), posts (how many between the ends), header (metres of wall above the glass), color, header_color.
- lights: entity, x, y, floor, and height above that floor. Leave them out if you do not know where they are.
- furniture: only what you can see in the floor plan or what I have told you about. Never fill a room on your own. One row for each piece:
  type, x and y (its MIDDLE), floor, facing, and w, d and h if you know them. w goes along its back, d from the back to the front.
  facing: the way its front looks on the page: up, right, down or left. A sofa against the wall at the top looks down. Stairs look the way you come down.
  An outer wall takes half its thickness from the room, so a sofa 0.9 deep at a wall 0.3 thick has its middle 0.6 from the line of the wall.
  Left and Right in a type is the side that reaches out, seen from in front. type, with its usual w x d:
  ${KINDS}
- At most 400 walls, 100 rooms, 4 floors and 300 pieces of furniture.

Changing a part of a home that is drawn already:
- I can give you a text that begins with "This is my home as it is drawn in Windowlit now". Then follow that text: answer with the few changes it describes, never with the whole file.
- If I ask for a change and have not given you that text, ask me for it. I get it with "Copy my home for a change", beside these instructions.


Example:
{
  "v": 2, "name": "Example", "north": 0,
  "bodies": [{ "id": "k1", "floors": 1, "ceiling": 2.4, "roof": { "shape": "gable", "pitch": 27, "ridge": "x" } }],
  "walls": [
    { "id": "north", "a": [0, 0], "b": [8, 0], "t": 0.3, "floor": 0, "facade": "panel" },
    { "id": "east", "a": [8, 0], "b": [8, 5], "t": 0.3, "floor": 0, "facade": "panel" },
    { "id": "south", "a": [8, 5], "b": [0, 5], "t": 0.3, "floor": 0, "facade": "panel" },
    { "id": "west", "a": [0, 5], "b": [0, 0], "t": 0.3, "floor": 0, "facade": "panel" },
    { "id": "inner", "a": [5, 0], "b": [5, 5], "t": 0.1, "floor": 0 }
  ],
  "rooms": [
    { "id": "living", "name": "Living room", "floor": 0, "p": [[0, 0], [5, 0], [5, 5], [0, 5]], "floor_material": "parquet" },
    { "id": "bath", "name": "Bathroom", "floor": 0, "p": [[5, 0], [8, 0], [8, 5], [5, 5]], "floor_material": "tile" }
  ],
  "openings": [
    { "id": "front", "wall": "south", "type": "door", "pos": 5, "width": 1 },
    { "id": "bathdoor", "wall": "inner", "type": "door", "pos": 3, "width": 0.8 },
    { "id": "view", "wall": "north", "type": "window", "pos": 2.5, "width": 1.6, "height": 1.2, "sill": 0.9 }
  ],
  "furniture": [
    { "type": "sofa", "x": 0.6, "y": 2.5, "floor": 0, "facing": "right", "w": 2.1, "d": 0.9 },
    { "type": "coffeeTable", "x": 1.7, "y": 2.5, "floor": 0, "facing": "right" },
    { "type": "toilet", "x": 7.5, "y": 1, "floor": 0, "facing": "left" }
  ]
}`;
/** The instructions with the areas of this home, so that the rooms are linked from the start. The example has the ceiling of the country: an assistant copies what it says. */
export function instructions(areas) {
  const A = Object.values(areas || {}).filter((a) => a && a.area_id), text = fillsHere() ? INSTRUCTIONS.replace('"ceiling": 2.4,', `"ceiling": ${ceilingHere()},`) : INSTRUCTIONS;
  return A.length ? text + "\n\nMy areas in Home Assistant, area_id (name):\n" + A.map((a) => `${a.area_id} (${a.name || a.area_id})`).join("\n") : text;
}

const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
/** The drawing small, one picture for each floor. title: what a floor is called. */
export function picture(p, furniture = [], title = storeyNames(p)) {
  p = { ...straightPlan(p), room: p.room };
  const storeys = [...new Set([...p.wallList, ...p.room].map((x) => x.storey || 0))].sort(), all = [...p.wallList.flatMap((w) => [w.a, w.b]), ...p.room.flatMap((r) => r.p)]; if (!all.length) return "";
  const xs = all.map((q) => q[0]), zs = all.map((q) => q[1]), x0 = Math.min(...xs) - 0.4, z0 = Math.min(...zs) - 0.4, w = Math.max(...xs) - x0 + 0.4, h = Math.max(...zs) - z0 + 0.4, fs = Math.max(w, h * 1.4) / 26, n2 = (v) => Math.round(v * 100) / 100;
  return storeys.map((s) => {
    const rooms = p.room.filter((r) => (r.storey || 0) === s), walls = p.wallList.filter((v) => (v.storey || 0) === s);
    const holes = p.openings.flatMap((o) => { const v = walls.find((q) => q.id === o.wall); if (!v) return []; const L = Math.hypot(v.b[0] - v.a[0], v.b[1] - v.a[1]), at = (d) => [n2(v.a[0] + (v.b[0] - v.a[0]) * d / L), n2(v.a[1] + (v.b[1] - v.a[1]) * d / L)], a = at(o.pos - o.width / 2), b = at(o.pos + o.width / 2); return [`<line class="${/indow|glaz/.test(o.type) ? "ppf" : "ppd"}" x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke-width="${n2(Math.max(v.t, w / 90) * 1.1)}"/>`]; });
    const name = storeys.length > 1 ? title(s) : "";
    return `<figure><svg viewBox="${n2(x0)} ${n2(z0)} ${n2(w)} ${n2(h)}" role="img" aria-label="${esc((name ? name + ": " : "") + (rooms.map((r) => r.nameLabel || r.id).join(", ") || say("The drawing")))}">${rooms.map((r) => `<polygon class="ppr" points="${r.p.map((q) => q.join(",")).join(" ")}"/>`).join("")}${walls.map((v) => `<line class="ppv" x1="${v.a[0]}" y1="${v.a[1]}" x2="${v.b[0]}" y2="${v.b[1]}" stroke-width="${n2(Math.max(v.t, w / 90))}"/>`).join("")}${holes.join("")}${furnitureIn(furniture, s)}${rooms.map((r) => { const c = [0, 1].map((i) => (Math.min(...r.p.map((q) => q[i])) + Math.max(...r.p.map((q) => q[i]))) / 2), wide = Math.max(...r.p.map((q) => q[0])) - Math.min(...r.p.map((q) => q[0])), t = r.nameLabel, max = Math.floor(wide / (fs * 0.56)); return t && max > 2 ? `<text x="${n2(c[0])}" y="${n2(c[1])}" font-size="${n2(fs)}">${esc(t.length > max ? t.slice(0, max - 1) + "…" : t)}</text>` : ""; }).join("")}</svg>${name ? `<figcaption>${esc(name)}</figcaption>` : ""}</figure>`;
  }).join("");
}

export const CSS = `
  .ppruta{box-sizing:border-box;width:min(760px,calc(100vw - 32px));max-height:calc(100dvh - 32px);overflow:auto;margin:auto;padding:16px;border:1px solid var(--sg-kant);border-radius:var(--sg-r-stor);background:var(--sg-yta-panel);color:var(--sg-text);font-size:var(--sg-fs);line-height:1.4;color-scheme:var(--sg-schema)}
  .ppruta::backdrop{background:rgba(15,13,11,.6)}
  .ppruta h2{margin:0 0 8px;font-size:var(--sg-fs-l)} .ppruta h2:focus{outline:none} .ppruta h3{margin:12px 0 4px;font-size:var(--sg-fs)}
  .ppruta p{margin:0 0 12px;color:var(--sg-text-2);overflow-wrap:anywhere} .ppruta p.pps{color:var(--sg-text);margin:12px 0 8px}
  .ppruta label{display:block;margin:0 0 4px} .ppruta label.ppmed{display:flex;align-items:center;gap:8px;min-height:44px} .ppmed input{width:20px;height:20px;margin:0} .ppmed input:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:2px}
  .ppruta textarea{box-sizing:border-box;width:100%;height:132px;resize:vertical;padding:8px;border:1px solid var(--sg-kant);border-radius:var(--sg-r);background:var(--sg-kontroll);color:var(--sg-text);font:13px/1.4 ui-monospace,Consolas,monospace}
  .pprad{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 12px} .ppslut{position:sticky;bottom:-16px;margin:12px -16px -16px;padding:12px 16px calc(16px + env(safe-area-inset-bottom,0px));justify-content:flex-end;background:linear-gradient(var(--sg-yta-panel),var(--sg-yta-panel)),Canvas;border-top:1px solid var(--sg-kant)}
  .ppruta button{min-height:44px;min-width:44px;padding:6px 16px;border-radius:var(--sg-r);border:1px solid var(--sg-kant);background:var(--sg-kontroll);color:var(--sg-text);font:inherit;cursor:pointer}
  .ppruta button.ppja.ppja[data-pp]{background:var(--sg-aktiv);color:var(--sg-aktiv-text);border-color:var(--sg-aktiv)} .ppruta button[hidden]{display:none}
  .ppruta :is(button,textarea):focus-visible{outline:3px solid var(--sg-fokus);outline-offset:2px}
  .ppruta ul{margin:0 0 8px;padding:0 0 0 20px} .ppruta li{margin:0 0 4px;overflow-wrap:anywhere}
  .ppbild{display:flex;flex-wrap:wrap;gap:12px} .ppbild figure{flex:1 1 240px;margin:0;max-width:100%} .ppbild svg{display:block;width:100%;max-height:300px;background:var(--sg-kontroll);border-radius:var(--sg-r)} .ppbild figcaption{color:var(--sg-text-2);text-align:center}
  .ppr{fill:var(--sg-text);fill-opacity:.07} .ppv{stroke:var(--sg-text);stroke-linecap:square} .ppd{stroke:var(--sg-yta-panel)} .ppf{stroke:var(--sg-info)} .ppm{fill:none;stroke:var(--sg-text-2);stroke-width:.04} .ppbild text{fill:var(--sg-text);text-anchor:middle;dominant-baseline:middle}
  @media (max-width:600px){.ppruta{width:100%;max-width:100%;margin:auto 0 0;border-width:1px 0 0;border-radius:var(--sg-r-stor) var(--sg-r-stor) 0 0}.pprad button{flex:1 1 auto}}`;

/** Opens the box. o: { root, home, text, name, replaces, own }, own = how many pieces of furniture the home has, plan = the drawing as it is, to change a part of it, with nameOf and kindOf in home (plan-edit-view.js), hass = Home Assistant, to let its AI read a picture. The catalogue is read when there is furniture in the answer. Resolves to what check() gave when the drawing is to be used, or to { edit, text, storey } for a change of it, else null. */
export function paste({ root, home = {}, text = "", replaces = false, own = 0, plan = null, hass = null }) {
  const before = root.getRootNode().activeElement, d = document.createElement("dialog"); const list = photo.readers(hass); let P = null, A = null, fromPhoto = false, landed = null, result = null, used = null, timer = 0, kinds, withThem = true, E = null; const drawn = !!plan && !!(plan.wallList.length || plan.room.length), part = () => import("./plan-edit-view.js").then((m) => (E = m)); if (drawn) part().catch(() => {}); const minds = drawn ? asking.thinkers(hass) : [];   // before the button is pressed: the clipboard does not wait
  d.className = "ppruta"; d.setAttribute("aria-labelledby", "pp-h");
  d.innerHTML = `<style>${CSS}${list.length ? photo.CSS : ""}${minds.length ? asking.CSS : ""}</style><h2 id="pp-h" tabindex="-1">${esc(say("A drawing from an AI assistant"))}</h2>
    <p>${esc(say(list.length || minds.length ? "Give the instructions and your floor plan to an assistant, such as Claude or ChatGPT. Cover your name and address in the picture first. The assistant lists what it sees and asks about the rest. When you have answered, paste the drawing here, or open its file. The names of your areas are in the instructions." : "Give the instructions and your floor plan to an assistant, such as Claude or ChatGPT. Cover your name and address in the picture first. The assistant lists what it sees and asks about the rest. When you have answered, paste the drawing here, or open its file. The names of your areas are in the instructions. Windowlit sends nothing."))}</p>
    <div class="pprad"><button type="button" data-pp="how">${esc(say("Copy the instructions"))}</button><button type="button" data-pp="file">${esc(say("Open file"))}</button><input type="file" accept=".json,.txt,.md,application/json,text/plain" aria-label="${esc(say("Open file"))}" hidden></div>${photo.html(list)}
    ${drawn && minds.length ? `<h3>${esc(say("Change a part of your drawing"))}</h3>${asking.html(minds)}` : ""}
    ${drawn ? `<p>${esc(say(minds.length ? "Or use another assistant. Copy your home as it is drawn, give it to the assistant and say what you want. The names of your rooms come along, but no lights, locks, sensors or addresses." : "Is something in your drawing to be another way? Copy your home as it is drawn, give it to the assistant and say what you want, such as a kitchen that is 30 cm wider. The names of your rooms come along, but no lights, locks, sensors or addresses."))}</p><div class="pprad"><button type="button" data-pp="home">${esc(say("Copy my home for a change"))}</button></div>` : ""}
    <label for="pp-t">${esc(say("The answer from the assistant"))}</label><textarea id="pp-t" spellcheck="false" autocomplete="off" aria-describedby="pp-s"></textarea>
    <p class="pps" id="pp-s" role="status"></p><div class="pput"></div>
    <div class="pprad ppslut"><button type="button" data-pp="faults" hidden>${esc(say("Copy what is wrong"))}</button><button type="button" data-pp="no">${esc(say("Cancel"))}</button><button type="button" class="ppja sg-knapp primar" data-pp="use" hidden>${esc(say(replaces ? "Replace the drawing" : "Use the drawing"))}</button></div>`;
  const q = (s) => d.querySelector(s), area = q("#pp-t"), status = q("#pp-s"), out = q(".pput"), file = q("input"), button = (n) => q(`[data-pp="${n}"]`);
  const rows = (title, notes) => (notes.length ? `<h3>${esc(title)}</h3><ul>${told(notes, say).map((s) => `<li>${esc(s)}</li>`).join("")}</ul>` : "");
  const show = () => {
    clearTimeout(timer); result = null; out.innerHTML = ""; const s = area.value.trim();
    button("use").textContent = say(replaces ? "Replace the drawing" : "Use the drawing");
    if (plan && /"(changes|drawing)"\s*:/.test(s)) {
      if (!E) { button("use").hidden = button("faults").hidden = true; status.textContent = say("Reading …"); part().then(() => { if (d.isConnected) show(); }, () => { if (d.isConnected) status.textContent = say("The drawing could not be read."); }); return; }
      const x = E.look(plan, s, home); if (x) { result = { ...x, error: !x.edit.ok, wrong: [] }; status.textContent = x.status; out.innerHTML = x.html; button("use").textContent = say("Make the change"); button("use").hidden = !x.edit.ok; button("faults").hidden = x.edit.ok; return; }
    }
    if (kinds === undefined && /"(furniture|items)"/.test(s)) {
      button("use").hidden = button("faults").hidden = true; status.textContent = say("Reading the furniture catalogue …");
      readKinds(home).catch(() => null).then((v) => { kinds = v; if (d.isConnected) show(); if (!v) kinds = undefined; }); return;   // read again the next time, if it could not be
    }
    if (!s) status.textContent = "";
    else {
      try { result = check(s, { ...home, kinds }); } catch (e) { result = { error: ["The drawing could not be read."], wrong: [], fixed: [] }; }
      if (fromPhoto && result.plan) result.plan = photo.guesses(result.plan);
      const { count: c, wrong, fixed } = result;
      status.textContent = result.error ? say(...result.error) : say("{a} walls, {b} rooms, {c} doors and windows.", { a: c.walls, b: c.rooms, c: c.openings }) + " " + (result.furniture ? say("Pieces of furniture: {n}.", { n: result.furniture.length }) + " " : "") + (wrong.length ? say("Not right yet: {n}.", { n: wrong.length }) : say("Everything could be used."));
      if (!result.error) out.innerHTML = `${rows(say("Not right yet ({n})", { n: wrong.length }), wrong)}<div class="ppbild">${picture(result.plan, result.furniture)}</div>${result.furniture && result.furniture.length ? `<label class="ppmed"><input type="checkbox" data-med${withThem ? " checked" : ""}>${esc(say("Place the furniture too"))}</label>${own ? `<p>${esc(say("The home already has furniture ({n}). All of it stays where it is, and a new piece that would stand in it is left out.", { n: own }))}</p>` : ""}` : ""}<p>${esc(say("Compare with your floor plan. If the house is a mirror image, ask the assistant to let y grow down the page."))}</p>${rows(say("Put right by Windowlit ({n})", { n: fixed.length }), fixed)}${replaces ? `<p>${esc(say("Your walls, rooms, doors and windows are replaced. You can undo until you close."))}</p>` : ""}`;
    }
    button("use").hidden = !result || !!result.error; button("faults").hidden = !result || !(result.error || result.wrong.length); const f = landed; landed = null; f?.();   // the catalogue may have been read first: now the answer is there to be seen
  };
  const copy = async (b, s) => {
    const label = b.dataset.label ||= b.textContent;
    try { await navigator.clipboard.writeText(s); b.textContent = say("Copied ✓"); setTimeout(() => { b.textContent = label; }, 2500); }
    catch (e) { // http, or an app that does not allow it: the text is shown, marked, to be copied by hand
      let t = q(".ppkopia"); if (!t) { t = document.createElement("textarea"); t.className = "ppkopia"; t.readOnly = true; t.setAttribute("aria-label", say("Text to copy")); } b.parentElement.before(t); t.value = s; t.focus(); t.select(); status.textContent = say("Copy the marked text.");
    }
  };
  root.appendChild(d);
  if (list.length) {
    P = new photo.Photo({ root, q, h: hass, text: () => instructions(home.areas), say: (s) => { q(".ppfs").textContent = s; }, busy: (on) => { for (const n of ["send", "nophoto", "photo"]) button(n).disabled = on; button("send").setAttribute("aria-busy", String(on)); },
      got: (r) => { fromPhoto = true; q(".ppfs").textContent = ""; area.value = r.text; landed = () => { if (r.left) status.textContent += " " + say("The picture is still in Home Assistant: it could not be removed."); landedIn(); }; show(); } });
    photo.preferredFirst(hass, list).then((l) => { if (l[0] !== list[0]) q("#pp-ai").value = l[0].id; });
  }
  const landedIn = () => { status.tabIndex = -1; status.focus({ preventScroll: true }); status.scrollIntoView({ block: "start" }); };
  if (minds.length) {
    A = new asking.Asker({ q, h: hass, list: minds, text: async () => { await part(); return E.homeText(plan); }, look: (s) => E.look(plan, s, home), reply: (r) => E.replyEdit(r, plan), got: (s) => { fromPhoto = false; area.value = s; show(); landedIn(); } });
    photo.preferredFirst(hass, minds).then((l) => { const e = q("#pp-who"); if (e) e.value = l[0].id; });
  }
  return new Promise((done) => {
    area.addEventListener("input", () => { clearTimeout(timer); timer = setTimeout(show, 350); });
    file.addEventListener("change", async () => { const f = file.files[0]; if (!f) return; fromPhoto = false; if (f.size > 25e6) { status.textContent = say("the file is larger than 25 MB"); return; } area.value = await f.text(); show(); });
    if (P) q("[data-photo]").addEventListener("change", (e) => P.chosen(e.target.files[0]));
    d.addEventListener("click", (e) => {
      const b = e.target.closest("button[data-pp]"); if (!b) return; const a = b.dataset.pp;
      if (a === "how") copy(b, instructions(home.areas)); else if (a === "home") (E ? Promise.resolve() : part()).then(() => copy(b, E.homeText(plan)), () => { status.textContent = say("The drawing could not be read."); }); else if (a === "faults") copy(b, result.edit ? E.replyEdit(result.edit, plan) : reply(result)); else if (a === "file") { file.value = ""; file.click(); }
      else if (a === "photo") P.choose(); else if (a === "nophoto") { P.forget(); button("photo").focus(); } else if (a === "send") P.send(); else if (a === "ask") A.send();
      else { if (a === "use") used = withThem || result.edit ? result : { ...result, furniture: undefined }; closeDialog(d); }
    });
    out.addEventListener("change", (e) => { if (e.target.matches("[data-med]")) withThem = e.target.checked; });
    d.addEventListener("cancel", (e) => { if (e.target !== d) return; e.preventDefault(); closeDialog(d); });
    d.addEventListener("keydown", (e) => e.stopPropagation());
    for (const t of ["input", "change", "click"]) d.addEventListener(t, (e) => e.stopPropagation());   // the drawing tool under it listens to the same things
    swipeAway(d, { box: () => d, shut: () => closeDialog(d), head: "h2" });
    atClose(d, () => { clearTimeout(timer); P?.end(); A?.end(); if (!d.isConnected) return; d.remove(); if (before && before.isConnected && before.focus) before.focus({ preventScroll: true }); done(used); });
    d.showModal(); q("h2").focus(); if (text) { area.value = text; show(); }
  });
}
