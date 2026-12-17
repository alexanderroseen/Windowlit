// P5c (HB-7): fasad per vägg, golv och grupp per rum i Husritarens paneler. Fälten sparas i planen (planbygge.js: FASADER, GOLVMAT).
import { esc } from "../oversikt.js";
import { FACADES, FLOOR_MAT } from "./planbygge-mat.js";

export const matWall = (w) => `<div class="rtpar"><label for="rtvf">Fasad<select id="rtvf" data-vv="facade"><option value="">Vanlig vägg</option>${Object.entries(FACADES).map(([k, [n]]) => `<option value="${k}"${w.facade === k ? " selected" : ""}>${n}</option>`).join("")}</select></label>
  <label for="rtvfc">Egen färg<input id="rtvfc" type="color" data-vv="colour" value="${esc(w.colour || (FACADES[w.facade] || FACADES.puts)[1])}"${w.facade ? "" : " disabled"}></label></div>`;
export const matRoom = (r, room) => { const groups = [...new Set(room.map((q) => q.group).filter(Boolean))]; return `<label for="rtrgr">Hör ihop med (valfritt)<input id="rtrgr" data-rv="group" list="rtrgl" maxlength="60" value="${esc(r.group || "")}" autocomplete="off"></label><datalist id="rtrgl">${groups.map((g) => `<option value="${esc(g)}">`).join("")}</datalist>
  <label for="rtrgm">Golv<select id="rtrgm" data-rv="golvmat">${Object.entries(FLOOR_MAT).map(([k, [n]]) => `<option value="${k}"${(r.floor_mat || "parquet") === k ? " selected" : ""}>${n}</option>`).join("")}</select></label>
  <p class="rthj">Rum med samma namn under "Hör ihop med" blir en knapp i 3D.</p>`; };
// fält i panelen: ändrar planen (fore/efter, rita om) och säger vad som hände
export function matOthers(rt, t, o) {
  const d = t.dataset; let m;
  rt.before();
  if (d.vv === "facade") { if (FACADES[t.value]) o.facade = t.value; else { delete o.facade; delete o.colour; } m = t.value ? `Fasaden är ${FACADES[t.value][0].toLowerCase()}.` : "Vanlig vägg."; }
  else if (d.vv === "colour") { o.colour = t.value; m = "Fasadfärgen är ändrad."; }
  else if (d.rv === "group") { const g = t.value.trim().slice(0, 60); if (g) o.group = g; else delete o.group; m = g ? `Rummet hör ihop med ${g}.` : "Rummet hör inte ihop med något."; }
  else { if (t.value === "parquet") delete o.floor_mat; else o.floor_mat = t.value; m = `Golvet är ${FLOOR_MAT[t.value][0].toLowerCase()}.`; }
  rt.after(""); rt.drawSide(); rt.draw(); rt.notify(m);
}
