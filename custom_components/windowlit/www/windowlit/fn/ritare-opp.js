// P2f: Husritarens panel, ritsymboler och ändringar för en vald öppning. Lat: laddas med byggnaderna
// (fn/ritare-kropp.js) när ritsidan visas, så att kortets startvikt inte växer. Metoder på ritaren (this).
import { esc, number } from "../oversikt.js";
import { OPENING_STD, num, doorLik, points, cell, formScale } from "./opp-typ.js";

const m2 = (v) => number(v, 2);
export const OPENING_NAME = { door: "Dörr", windowPane: "Fönster", garageDoor: "Garageport", slidingDoor: "Skjutdörr", glazing: "Glasparti", free: "Fönster med fri form" };
// Former att välja i ritaren. Punkterna är [u, v] i andelar av öppningens bredd och höjd.
export const SHAPES = {
  triangle: ["Triangel", [[0, 0], [1, 0], [0.5, 1]]],
  right: ["Sned, hög till höger", [[0, 0], [1, 0], [1, 1]]],
  left: ["Sned, hög till vänster", [[0, 0], [1, 0], [0, 1]]],
};
export function formName(form) {
  const P = points(form); if (P.length < 3) return "triangle";
  const r = cell(P), n = JSON.stringify(formScale(P, 1, 1, 0));
  const k = Object.keys(SHAPES).find((x) => JSON.stringify(formScale(SHAPES[x][1], 1, 1, 0)) === n);
  return r && k ? k : "own";
}
export const openingMethods = {
  openingText(o) {
    const pl = this.plan, wi = pl.wallList.findIndex((w) => w.id === o.wall), nr = pl.openings.filter((x) => x.type === o.type).findIndex((x) => x.id === o.id) + 1;
    return `${OPENING_NAME[o.type]} ${nr || ""} i vägg ${wi + 1}: ${m2(o.width)} × ${m2(o.height)} m${!doorLik(o.type) ? `, bröstning ${m2(o.sill)} m` : ""}${o.ent ? ", med sensor" : ""}`;
  },
  sensorChoice(picked, port) {   // magnetsensorer i HA (dörr, fönster, öppning); en port kan även styras av sin cover
    const h = this.k._hassLive || this.k._hass, S = (h && h.states) || {};
    const itemList = Object.keys(S).filter((e) => { const dc = (S[e].attributes || {}).device_class || ""; return e.startsWith("binary_sensor.") ? /^(door|window|opening|garage_door)$/.test(dc) : port && e.startsWith("cover.") && /^(garage|gate|door)$/.test(dc); }).sort();
    if (picked && !itemList.includes(picked)) itemList.unshift(picked);
    return `<option value="">Ingen sensor</option>` + itemList.map((e) => `<option value="${esc(e)}"${e === picked ? " selected" : ""}>${esc(((S[e] || {}).attributes || {}).friendly_name || e)}</option>`).join("");
  },
  openingPanel(f, o, ow) {
    const pl = this.plan;
      const fo = !doorLik(o.type), thing = o.type === "garageDoor" ? "porten" : fo ? "fönstret" : "dörren", wi = pl.wallList.indexOf(ow);
      f.innerHTML = `<legend>Valt: ${esc(this.openingText(o).split(":")[0])}</legend>
        <div class="rtpar"><label for="rtot">Typ<select id="rtot" data-ov="type">${Object.entries(OPENING_NAME).map(([v, t]) => `<option value="${v}"${v === o.type ? " selected" : ""}>${t}</option>`).join("")}</select></label>
        <label for="rtop">Läge (m)<input id="rtop" data-ov="pos" inputmode="decimal" value="${esc(m2(o.pos))}" autocomplete="off"></label></div>
        <div class="rtpar"><label for="rtob">Bredd (m)<input id="rtob" data-ov="width" inputmode="decimal" value="${esc(m2(o.width))}" autocomplete="off"></label>
        <label for="rtoh">Höjd (m)<input id="rtoh" data-ov="height" inputmode="decimal" value="${esc(m2(o.height))}" autocomplete="off"></label></div>
        ${fo ? `<div class="rtpar"><label for="rtos">Bröstning (m)<input id="rtos" data-ov="sill" inputmode="decimal" value="${esc(m2(o.sill))}" autocomplete="off"></label></div>` : ""}
        ${o.type === "free" ? `<label for="rtofo">Form<select id="rtofo" data-ov="form">${Object.entries(SHAPES).map(([v, x]) => `<option value="${v}"${v === formName(o.form) ? " selected" : ""}>${x[0]}</option>`).join("")}${formName(o.form) === "own" ? `<option value="own" selected>Egen form</option>` : ""}</select></label>` : ""}
        ${o.type === "windowPane" || o.type === "glazing" ? `<div class="rtpar">${["Spröjs lodrätt", "Spröjs vågrätt"].map((t, i) => `<label for="rtosp${i}">${t}<select id="rtosp${i}" data-ov="muntins${i}">${[0, 1, 2, 3, 4, 5, 6].map((n) => `<option value="${n}"${n === ((o.muntins || [0, 0])[i]) ? " selected" : ""}>${n}</option>`).join("")}</select></label>`).join("")}</div>` : ""}
        ${o.type === "windowPane" ? `<label for="rtog">Hängning<select id="rtog" data-ov="hingeSide"><option value="peak"${o.hingeSide === "peak" ? " selected" : ""}>Överkantshängt</option><option value="side"${o.hingeSide === "side" ? " selected" : ""}>Sidohängt</option></select></label>` : ""}
        <label for="rtou">Öppnas åt<select id="rtou" data-ov="out"><option value="1"${o.out === 1 ? " selected" : ""}>Höger om väggen</option><option value="-1"${o.out === -1 ? " selected" : ""}>Vänster om väggen</option></select></label>
        <label for="rtoe">Sensor i HA<select id="rtoe" data-ov="ent">${this.sensorChoice(o.ent, o.type === "garageDoor")}</select></label>
        ${this.rvHtml(ow)}
        <p class="rthj">I vägg ${wi + 1} (${m2(this.lengthM(ow))} m). Läge = meter från väggens början till mitten av öppningen. Höger och vänster gäller sett från väggens början mot slutet; bågen i ritningen visar åt vilket håll ${thing} öppnas. Med en sensor öppnas ${thing} i 3D när sensorn är på.</p>
        <button type="button" class="rtk" data-rt="tabort">Ta bort ${thing}</button>`;
  },
  openingOthers(t, id) {
      const pl = this.plan, o = pl.openings.find((x) => x.id === id), w = o && pl.wallList.find((x) => x.id === o.wall); if (!o || !w) return;
      const f = t.dataset.ov, fresh = Object.assign({}, o);
      if (f === "type") { delete fresh.muntins; delete fresh.form; if (!OPENING_STD[t.value]) return; Object.assign(fresh, OPENING_STD[t.value], { type: t.value }); if (/^cover\./.test(fresh.ent || "") && t.value !== "garageDoor") fresh.ent = null; }
      else if (f === "form") { if (!SHAPES[t.value]) return; fresh.form = formScale(SHAPES[t.value][1], o.width, o.height, o.sill); }
      else if (f === "sprojs0" || f === "sprojs1") { fresh.muntins = (o.muntins || [0, 0]).slice(); fresh.muntins[+f.slice(-1)] = Number(t.value); }
      else if (f === "out") fresh.out = Number(t.value) === -1 ? -1 : 1;
      else if (f === "hingeSide") fresh.hingeSide = t.value === "side" ? "side" : "peak";
      else if (f === "ent") fresh.ent = t.value || null;
      else { const x = num(t.value); if (!Number.isFinite(x)) { t.setAttribute("aria-invalid", "true"); return this.notify("Skriv måttet i meter, till exempel 0,9.", true); } fresh[f] = x; }
      t.removeAttribute("aria-invalid");
      const n = this.normOpening(fresh, w);
      if (!n || this.collision(n)) { this.drawSide(); return this.notify(n ? "Då skulle öppningen gå in i en annan dörr eller ett annat fönster på samma vägg. Måttet är oförändrat." : "Väggen är för kort för det måttet.", true); }
      const just = ["width", "height", "sill", "pos"].includes(f) && Math.abs(n[f] - fresh[f]) > 0.005;
      this.before(); Object.assign(o, n); this.after("");
      this.notify(this.openingText(o) + "." + (just ? " Måttet justerades så att öppningen ryms i väggen och under taket." : ""));
      return;
  },
  openingDraw(x, o, A, B, bw, isIt, RF) {
    const L = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, ux = (B[0] - A[0]) / L, uy = (B[1] - A[1]) / L, nx = -uy * o.out, fresh = ux * o.out, colour = isIt ? RF.current : "#9fd3ff";
      x.lineCap = "butt"; x.strokeStyle = RF.bg; x.lineWidth = bw + 2; x.beginPath(); x.moveTo(A[0], A[1]); x.lineTo(B[0], B[1]); x.stroke();
      x.strokeStyle = colour;
      if (o.type === "garageDoor") {   // porten: tjock linje med streckad bana inåt
        x.lineWidth = 4; x.beginPath(); x.moveTo(A[0], A[1]); x.lineTo(B[0], B[1]); x.stroke();
        x.lineWidth = 1.5; x.setLineDash([4, 3]); x.strokeRect(Math.min(A[0], B[0] - nx * 14), Math.min(A[1], B[1] - fresh * 14), Math.abs(B[0] - A[0] - nx * 14), Math.abs(B[1] - A[1] - fresh * 14)); x.setLineDash([]);
      } else if (o.type === "slidingDoor") {   // två skivor som går omlott
        const M = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2];
        x.lineWidth = 2.5; x.beginPath(); x.moveTo(A[0], A[1]); x.lineTo(M[0] + ux * 4, M[1] + uy * 4); x.moveTo(M[0] - ux * 4 + nx * 5, M[1] - uy * 4 + fresh * 5); x.lineTo(B[0] + nx * 5, B[1] + fresh * 5); x.stroke();
      } else if (o.type === "door") {
        x.lineWidth = 3; x.beginPath(); x.moveTo(A[0], A[1]); x.lineTo(A[0] + nx * L, A[1] + fresh * L); x.stroke();
        const a0 = Math.atan2(uy, ux), a1 = Math.atan2(fresh, nx), d = ((a1 - a0 + 3 * Math.PI) % (2 * Math.PI)) - Math.PI;
        x.lineWidth = 1.5; x.setLineDash([4, 3]); x.beginPath(); x.arc(A[0], A[1], L, a0, a1, d < 0); x.stroke(); x.setLineDash([]);
      } else {
        const k = Math.max(2, bw / 2 - 1);
        x.lineWidth = 2; x.beginPath(); for (const sd of [1, -1]) { x.moveTo(A[0] - uy * k * sd, A[1] + ux * k * sd); x.lineTo(B[0] - uy * k * sd, B[1] + ux * k * sd); } x.stroke();
        x.lineWidth = 1.5; x.beginPath(); x.moveTo(A[0], A[1]); x.lineTo(B[0], B[1]); x.stroke();
      }
      if (o.ent) { const c = [(A[0] + B[0]) / 2 + nx * 12, (A[1] + B[1]) / 2 + fresh * 12]; x.fillStyle = RF.bg; x.lineWidth = 2; x.beginPath(); x.arc(c[0], c[1], 4.5, 0, 7); x.fill(); x.stroke(); }
  },
};
