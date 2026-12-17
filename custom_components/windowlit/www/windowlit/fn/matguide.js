// P5d (HB-8): Mätguiden i Husritaren. Listar det som saknas eller är uppskattat i planen ("Det här behöver mätas"), med "Mätt" per rad
// (plan.matt = { "<rad-id>": true }), och tar fasadfärg ur ett foto (lokalt, laddas aldrig upp). Lat: ritare.js laddar den vid behov.
import { esc } from "../oversikt.js";
import { OPENING_STD } from "./opp-typ.js";

const TYPE = { door: "Dörr", windowPane: "Fönster", garageDoor: "Garageport", slidingDoor: "Skjutdörr", glazing: "Glasparti", free: "Öppning" };
// det som behöver mätas: [id, text]. id:n är stabila så att "Mätt" överlever ändringar i ritningen
export function rows(pl) {
  const r = [], vn = (w) => { const i = pl.wallList.indexOf(w); return "Vägg " + (i + 1); };
  if (!pl.plot) r.push(["plot", "Tomtgränsen saknas: mät tomtens hörn (eller ta dem ur tomtkartan)."]);
  if (pl.underlay.length) r.push(["underlay", "Väggarna är ritade över ett underlag: mät några väggar på riktigt och kontrollera skalan."]);
  for (const x of pl.room) if (x.type !== "balcony" && x.ceilHeight == null) r.push(["rum:" + x.id, `Takhöjd i ${x.nameLabel || "rum " + x.id}: mät golv till tak (standard ${String(pl.ceilHeight).replace(".", ",")} m).`]);
  for (const o of pl.openings) { const s = OPENING_STD[o.type], w = pl.wallList.find((q) => q.id === o.wall); if (s && w && o.width === s.width && o.height === s.height) r.push(["opp:" + o.id, `${TYPE[o.type] || "Öppning"} i ${vn(w)}: standardmått (${String(s.width).replace(".", ",")} × ${String(s.height).replace(".", ",")} m). Mät bredd och höjd.`]); }
  for (const k of pl.bodyList || []) if (k.roof && /^(gableRoof|hipRoof|monoPitch)$/.test(k.roof.form) && k.roof.slope === 27) r.push(["tak:" + k.id, `Taklutning${pl.bodyList.length > 1 ? " på " + (k.nameLabel || k.id) : ""}: standard 27°. Mät lutningen (eller ta den ur en bild).`]);
  return r;
}
export const remaining = (pl) => rows(pl).filter(([id]) => !(pl.measure || {})[id]);

export function html(pl) {
  const R = rows(pl), m = pl.measure || {}, remainingN = R.filter(([id]) => !m[id]).length;
  return `<legend>Mätguiden</legend>${R.length ? `<p class="rthj" role="status">${remainingN ? `${remainingN} av ${R.length} behöver mätas.` : "Allt är mätt."}</p><ul class="rtmg">${R.map(([id, t]) => `<li><label><input type="checkbox" data-mg="${esc(id)}"${m[id] ? " checked" : ""}> ${esc(t)}</label></li>`).join("")}</ul>` : `<p class="rthj">Inget att mäta just nu.</p>`}
    <details><summary>Fasadfärg ur ett foto</summary><p class="rthj">Välj en vägg och ett foto, tryck sedan på fasaden i fotot. Fotot stannar i den här enheten.</p>
    <label for="rtmgv">Vägg<select id="rtmgv">${pl.wallList.map((w, i) => `<option value="${esc(w.id)}">Vägg ${i + 1}</option>`).join("")}</select></label>
    <label for="rtmgf">Foto<input id="rtmgf" type="file" accept="image/*"></label><canvas id="rtmgc" hidden style="max-width:100%;touch-action:manipulation" role="img" aria-label="Foto: tryck på fasaden för att välja färg"></canvas></details>`;
}
// medelfärg i en ruta (5×5 bildpunkter) som #rrggbb
export function average(data) {
  let r = 0, g = 0, b = 0, n = data.length / 4;
  for (let i = 0; i < data.length; i += 4) { r += data[i]; g += data[i + 1]; b += data[i + 2]; }
  return "#" + [r, g, b].map((x) => Math.round(x / n).toString(16).padStart(2, "0")).join("");
}
// kopplar fältet till ritaren rt (fore/efter/meddela finns där)
export function draw(rt) {
  const f = rt.dlg.querySelector(".rtmg-f"); if (!f) return;
  const h = html(rt.plan); if (f.dataset.h === h) return; f.dataset.h = h;
  if (f.contains(rt.k.shadowRoot.activeElement)) return;   // rita inte om under pågående inmatning
  f.innerHTML = h;
  f.onchange = (e) => {
    const t = e.target, pl = rt.plan;
    if (t.dataset.mg) { rt.before(); (pl.measure ||= {})[t.dataset.mg] = t.checked || undefined; if (!t.checked) delete pl.measure[t.dataset.mg]; if (!Object.keys(pl.measure).length) delete pl.measure; rt.after(""); rt.notify(t.checked ? "Markerad som mätt." : "Markering borttagen."); draw(rt); }
    if (t.id === "rtmgf" && t.files[0]) photo(rt, f, t.files[0]);
  };
}
function photo(rt, f, fil) {
  const image = new Image(), url = URL.createObjectURL(fil), c = f.querySelector("#rtmgc");
  image.onload = () => {
    const k = Math.min(1, 640 / image.width); c.width = Math.round(image.width * k); c.height = Math.round(image.height * k); c.hidden = false;
    c.getContext("2d").drawImage(image, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
    c.onclick = (e) => {
      const b = c.getBoundingClientRect(), x = Math.round((e.clientX - b.left) * c.width / b.width), y = Math.round((e.clientY - b.top) * c.height / b.height);
      const w = rt.plan.wallList.find((q) => q.id === f.querySelector("#rtmgv").value); if (!w) return;
      const colour = average(c.getContext("2d").getImageData(Math.max(0, x - 2), Math.max(0, y - 2), 5, 5).data);
      rt.before(); w.facade ||= "puts"; w.colour = colour; rt.after(""); rt.drawSide(); rt.draw(); rt.notify(`Fasadfärgen ${colour} är satt på väggen.`);
    };
    rt.notify("Tryck på fasaden i fotot.");
  };
  image.onerror = () => { URL.revokeObjectURL(url); rt.notify("Fotot gick inte att läsa.", true); };
  image.src = url;
}
