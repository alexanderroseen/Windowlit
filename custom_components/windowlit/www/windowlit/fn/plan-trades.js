/* Only opened from File. The export has local drawing coordinates, geometry and room labels. */
import { planForm } from "./planbuild-format.js";
import { buildHouseEverything, inside } from "./planbuild.js";
import { drawingItems } from "./drawing-items.js";
import { storeyAt } from "./storey-heights.js";
import { ceilOf } from "./room-at.js";
import { amountsOf } from "./room-amounts.js";
import { dimensionsOf, inFeet } from "./dimensions.js";
import { curveOf, openingAt, on } from "./wall-arc.js";
import { say } from "./lang.js";

const label = (name) => String(name || say("Room")).replace(/[\x00-\x1f\\]/g, " ").replace(/\b[a-z_]+\.[a-z0-9_]+\b/gi, "").trim();
const sides = (p) => p.map((a, i) => [a, p[(i + 1) % p.length]]);
const average = (points) => [0, 1].map((i) => points.reduce((n, p) => n + p[i], 0) / points.length);
const level = (r) => r.storey || 0;
const openingKind = (o) => /^(windowPane|glazing)$/.test(o.type) ? "windows" : o.type === "free" ? null : "doors";
/* Written as the oldest form (R12), which every program reads and which needs no handles. It knows only plain letters, so the others are written by their number. */
const plain = (s) => s.replace(/[^\x20-\x7e]/g, (c) => "\\U+" + c.charCodeAt(0).toString(16).toUpperCase().padStart(4, "0"));
const size = (n) => Number(n.toFixed(6));

export function writeDxf(source, floor, stored = {}) {
  const p = planForm(source), out = [], pair = (code, value) => out.push(code, value);
  const point = (n, [x, z]) => { pair(n, size(x)); pair(n + 10, size(-z)); };
  const entity = (kind, layer) => { pair(0, kind); pair(8, layer); };
  const line = (layer, a, b) => { entity("LINE", layer); point(10, a); point(11, b); };
  const text = (layer, p, value) => { entity("TEXT", layer); point(10, p); pair(40, 0.15); pair(1, plain(value)); };
  const section = (name) => { pair(0, "SECTION"); pair(2, name); };
  section("HEADER"); pair(9, "$ACADVER"); pair(1, "AC1009"); pair(0, "ENDSEC");
  section("TABLES"); pair(0, "TABLE"); pair(2, "LAYER"); pair(70, 5);
  for (const layer of ["Walls", "Openings", "Rooms", "Dimensions", "Furniture"]) {
    pair(0, "LAYER"); pair(2, layer); pair(70, 0); pair(62, 7); pair(6, "CONTINUOUS");
  }
  pair(0, "ENDTAB"); pair(0, "ENDSEC"); section("ENTITIES");
  for (const w of p.wallList.filter((w) => level(w) === floor)) {
    const c = curveOf(w);
    if (!c.turn) line("Walls", w.a, w.b);
    else {
      const angle = ([x, z]) => size((360 + Math.atan2(c.centre[1] - z, x - c.centre[0]) * 180 / Math.PI) % 360);
      entity("ARC", "Walls"); point(10, c.centre); pair(40, size(c.radius));
      // DXF arcs run counterclockwise. The drawing's second axis points down.
      pair(50, angle(c.turn > 0 ? w.b : w.a)); pair(51, angle(c.turn > 0 ? w.a : w.b));
    }
    const mid = on(c, c.length / 2);
    text("Dimensions", mid.p.map((x, i) => x + mid.n[i] * 0.2), c.length.toFixed(3) + " m");
    for (const o of p.openings.filter((o) => o.wall === w.id)) {
      const { a, b } = openingAt(w, o); line("Openings", a, b);
    }
  }
  for (const r of p.room) if (level(r) === floor && r.p.length) text("Rooms", average(r.p), label(r.nameLabel));
  for (const item of [...Object.values(drawingItems(p, stored)), ...(source.furniture || [])]) {
    if (!item?.m || item.hidden || ![item.x, item.z, item.m[0], item.m[1]].every(Number.isFinite)) continue;
    const body = p.bodyList.find((b) => b.id === item.body) || p.bodyList[0];
    if ((item.storey ?? storeyAt(body, item.y ?? body.floor)) !== floor) continue;
    const a = (item.aimDir || 0) * Math.PI / 180, co = Math.cos(a), si = Math.sin(a);
    const corners = [[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j]) => {
      const x = i * item.m[0] / 200, z = j * item.m[1] / 200;
      return [item.x + x * co + z * si, item.z - x * si + z * co];
    });
    for (const [a,b] of sides(corners)) line("Furniture", a, b);
  }
  pair(0, "ENDSEC"); pair(0, "EOF");
  return out.join("\r\n") + "\r\n";
}

export async function roomTable(source, h) {
  const p = planForm(source), data = await buildHouseEverything(p), amounts = amountsOf({ _data: data });
  const feet = inFeet(h), unit = feet ? "ft" : "m", scale = feet ? 1 / 0.3048 : 1;
  const rows = [[say("Floor"), say("Room"), say("Floor area") + " (" + unit + "²)", say("Ceiling height") + " (" + unit + ")",
    say("Perimeter") + " (" + unit + ")", say("Wall area") + " (" + unit + "²)", say("Doors"), say("Windows")]];
  const put = (floor, name, a, height, length, wall, doors, windows) => rows.push([floor + 1, name,
    (a * scale ** 2).toFixed(2), height == null ? "" : (height * scale).toFixed(2), (length * scale).toFixed(2),
    (wall * scale ** 2).toFixed(2), doors, windows]);
  for (const floor of new Set(amounts.map((r) => r.storey))) {
    const rooms = dimensionsOf(data, floor).rooms, doors = new Set(), windows = new Set();
    let area = 0, perimeter = 0, walls = 0;
    for (const q of amounts.filter((q) => q.storey === floor)) {
      const r = p.room.find((r) => r.id === q.id), ring = rooms.find((v) => v.id === q.id).ring;
      const length = sides(ring).reduce((n, [a,b]) => n + Math.hypot(a[0]-b[0], a[1]-b[1]), 0);
      const counts = { doors: 0, windows: 0 };
      for (const o of p.openings) {
        const w = p.wallList.find((w) => w.id === o.wall), kind = openingKind(o);
        if (!kind || !w || level(w) !== floor || !r) continue;
        const { p: centre, n } = on(curveOf(w), o.pos);
        const adjacent = [-1,1].map((sign) => inside(centre.map((v,i) => v + sign * n[i] * 0.02), r.p));
        if (adjacent[0] === adjacent[1]) continue;
        counts[kind]++; (kind === "doors" ? doors : windows).add(o);
      }
      put(floor, label(r?.nameLabel), q.floor, ceilOf(data, data.room.find((r) => r.id === q.id)), length, q.wall, counts.doors, counts.windows);
      area += q.floor; perimeter += length; walls += q.wall;
    }
    put(floor, say("Total"), area, null, perimeter, walls, doors.size, windows.size);
  }
  return rows;
}

export const csv = (rows) => rows.map((row) => row.map((field) => {
  const s = String(field).replaceAll('"', '""');
  return '"' + (/^\s*[=+@-]/.test(s) ? "'" : "") + s + '"';
}).join(",")).join("\r\n") + "\r\n";

export async function showFiles(editor, area) {
  const plan = editor.plan, snapshot = JSON.stringify(plan), source = JSON.parse(snapshot);
  const saved = { ...editor.k._fmStorage }, rows = await roomTable(source, editor.k._hassLive || editor.k._hass);
  if (!area.isConnected || editor.plan !== plan || JSON.stringify(plan) !== snapshot) return false;
  const note = document.createElement("p"), table = document.createElement("table"), scroll = document.createElement("div");
  scroll.tabIndex = 0; scroll.style.cssText = "overflow:auto;contain:inline-size;margin:8px 0"; table.style.cssText = "border-collapse:collapse;font-size:var(--sg-fs-s);white-space:nowrap"; scroll.setAttribute("role", "region"); scroll.setAttribute("aria-label", say("Room measurements"));
  note.textContent = say("The DXF has one floor in each file, with the metre as its unit."); scroll.appendChild(table); area.replaceChildren(scroll);
  for (const [index, row] of rows.entries()) {
    const tr = table.insertRow();
    for (const field of row) { const cell = document.createElement(index ? "td" : "th"); if (!index) cell.scope = "col"; cell.textContent = field; cell.style.cssText = `padding:6px 10px 6px 0;text-align:${tr.cells.length > 1 ? "right" : "left"};border-bottom:1px solid var(--sg-linje);font-weight:${!index || row[1] === say("Total") ? 600 : 400}`; tr.appendChild(cell); }
  }
  const action = (name, perform) => {
    const b = document.createElement("button"); b.type = "button"; b.className = "rtk"; b.textContent = name; area.appendChild(b);
    b.onclick = async (e) => {
      e.stopPropagation();
      try { await perform(); } catch { editor.notify("Could not export. Try saving a file instead.", true); }
    };
  };
  const save = (data, name, type) => {
    const a = document.createElement("a"), url = URL.createObjectURL(new Blob([data], { type }));
    a.href = url; a.download = name; area.appendChild(a);
    try { a.click(); } finally { a.remove(); setTimeout(() => URL.revokeObjectURL(url), 5000); }
  };
  action(say("Copy table"), async () => { await navigator.clipboard.writeText(csv(rows)); editor.notify("Table copied."); });
  action(say("Save CSV"), () => save(csv(rows), "rooms.csv", "text/csv;charset=utf-8"));
  const floors = new Set([...source.wallList, ...source.room].map(level));
  for (const floor of [...floors].sort((a,b) => a-b)) action(say("Floor {n} · DXF", { n: floor + 1 }), () => save(writeDxf(source, floor, saved), "floor-" + (floor+1) + ".dxf", "image/vnd.dxf"));
  area.appendChild(note); return true;
}
