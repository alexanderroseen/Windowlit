
import { esc } from "../overview.js";
import { FACADES, FLOOR_MAT } from "./planbuild-materials.js";
import { say } from "./lang.js";

export const matWall = (w) => `<div class="rtpar"><label for="rtvf">Facade<select id="rtvf" data-vv="facade"><option value="">Regular wall</option>${Object.entries(FACADES).map(([k, [n]]) => `<option value="${k}"${w.facade === k ? " selected" : ""}>${n}</option>`).join("")}</select></label>
  <label for="rtvfc">Custom color<input id="rtvfc" type="color" data-vv="colour" value="${esc(w.colour || (FACADES[w.facade] || FACADES.puts)[1])}"${w.facade ? "" : " disabled"}></label></div>`;
export const matRoom = (r, room) => { const groups = [...new Set(room.map((q) => q.group).filter(Boolean))]; return `<label for="rtrgr">Goes with (optional)<input id="rtrgr" data-rv="group" list="rtrgl" maxlength="60" value="${esc(r.group || "")}" autocomplete="off"></label><datalist id="rtrgl">${groups.map((g) => `<option value="${esc(g)}">`).join("")}</datalist>
  <label for="rtrgm">Floor<select id="rtrgm" data-rv="golvmat">${Object.entries(FLOOR_MAT).map(([k, [n]]) => `<option value="${k}"${(r.floor_mat || "parquet") === k ? " selected" : ""}>${n}</option>`).join("")}</select></label>
  <p class="rthj">Rooms with the same name under "Belongs with" become a button in 3D.</p>`; };

export function matOthers(rt, t, o) {
  const d = t.dataset; let m;
  rt.before();
  if (d.vv === "facade") { if (FACADES[t.value]) o.facade = t.value; else { delete o.facade; delete o.colour; } m = t.value ? say("Facade: {a}.", { a: say(FACADES[t.value][0]) }) : "Regular wall."; }
  else if (d.vv === "colour") { o.colour = t.value; m = "The facade colour was changed."; }
  else if (d.rv === "group") { const g = t.value.trim().slice(0, 60); if (g) o.group = g; else delete o.group; m = g ? say("The room belongs with {a}.", { a: g }) : "The room is not connected to anything."; }
  else { if (t.value === "parquet") delete o.floor_mat; else o.floor_mat = t.value; m = say("Floor: {a}.", { a: say(FLOOR_MAT[t.value][0]) }); }
  rt.after(""); rt.drawSide(); rt.draw(); rt.notify(m);
}
