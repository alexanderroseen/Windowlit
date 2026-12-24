

import { esc, number } from "../overview.js";
import { OPENING_STD, num, doorLik, points, cell, formScale } from "./opening-type.js";
import { say } from "./lang.js";
import { inside } from "./planbuild.js";

const m2 = (v) => number(v, 2);
export const OPENING_NAME = { door: "Door", windowPane: "Window", garageDoor: "Garage door", slidingDoor: "Sliding door", glazing: "Glazed section", free: "Custom-shape window" };

export const SHAPES = {
  triangle: ["Triangle", [[0, 0], [1, 0], [0.5, 1]]],
  right: ["Sloped, high on the right", [[0, 0], [1, 0], [1, 1]]],
  left: ["Sloped, high on the left", [[0, 0], [1, 0], [0, 1]]],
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
    return say("{a} {b} in wall {c}: {d} × {e} m", { a: say(OPENING_NAME[o.type]), b: nr || "", c: wi + 1, d: m2(o.width), e: m2(o.height) }) + (!doorLik(o.type) ? say(", {a} m above the floor", { a: m2(o.sill) }) : "") + (o.ent ? say(", with sensor") : "");
  },
  sensorChoice(picked, port) {
    const h = this.k._hassLive || this.k._hass, S = (h && h.states) || {};
    const itemList = Object.keys(S).filter((e) => { const dc = (S[e].attributes || {}).device_class || ""; return e.startsWith("binary_sensor.") ? /^(door|window|opening|garage_door)$/.test(dc) : port && e.startsWith("cover.") && /^(garage|gate|door)$/.test(dc); }).sort();
    if (picked && !itemList.includes(picked)) itemList.unshift(picked);
    return `<option value="">No sensor</option>` + itemList.map((e) => `<option value="${esc(e)}"${e === picked ? " selected" : ""}>${esc(((S[e] || {}).attributes || {}).friendly_name || e)}</option>`).join("");
  },
  // Which room it opens into. Right and left of the wall are only for a wall with the same on both sides.
  openingSides(o, w) {
    const L = this.lengthM(w), ux = (w.b[0] - w.a[0]) / L, uz = (w.b[1] - w.a[1]) / L, s = w.t / 2 + 0.2;
    const at = (d) => { const q = [w.a[0] + ux * o.pos - uz * s * d, w.a[1] + uz * o.pos + ux * s * d], r = this.plan.room.find((x) => (x.storey || 0) === (w.storey || 0) && inside(q, x.p)); return r ? say("Into {a}", { a: r.nameLabel || say("the room") }) : say("Outwards"); };
    const right = at(1), left = at(-1); return right === left ? null : [right, left];
  },
  openingPanel(f, o, ow) {
    const pl = this.plan, into = this.openingSides(o, ow);
      const fo = !doorLik(o.type), thing = say(o.type === "garageDoor" ? "the garage door" : fo ? "the window" : "the door"), wi = pl.wallList.indexOf(ow);
      f.innerHTML = `<legend>${esc(say("Selected: {a}", { a: this.openingText(o).split(":")[0] }))}</legend>
        <div class="rtpar"><label for="rtot">Type<select id="rtot" data-ov="type">${Object.entries(OPENING_NAME).map(([v, t]) => `<option value="${v}"${v === o.type ? " selected" : ""}>${t}</option>`).join("")}</select></label>
        <label for="rtop">Position (m)<input id="rtop" data-ov="pos" inputmode="decimal" value="${esc(m2(o.pos))}" autocomplete="off"></label></div>
        <div class="rtpar"><label for="rtob">Width (m)<input id="rtob" data-ov="width" inputmode="decimal" value="${esc(m2(o.width))}" autocomplete="off"></label>
        <label for="rtoh">Height (m)<input id="rtoh" data-ov="height" inputmode="decimal" value="${esc(m2(o.height))}" autocomplete="off"></label></div>
        ${fo ? `<div class="rtpar"><label for="rtos">Sill (m)<input id="rtos" data-ov="sill" inputmode="decimal" value="${esc(m2(o.sill))}" autocomplete="off"></label></div>` : ""}
        ${o.type === "free" ? `<label for="rtofo">Shape<select id="rtofo" data-ov="form">${Object.entries(SHAPES).map(([v, x]) => `<option value="${v}"${v === formName(o.form) ? " selected" : ""}>${x[0]}</option>`).join("")}${formName(o.form) === "own" ? `<option value="own" selected>Custom shape</option>` : ""}</select></label>` : ""}
        ${o.type === "windowPane" || o.type === "glazing" ? `<div class="rtpar">${["Vertical muntins", "Horizontal muntins"].map((t, i) => `<label for="rtosp${i}">${t}<select id="rtosp${i}" data-ov="muntins${i}">${[0, 1, 2, 3, 4, 5, 6].map((n) => `<option value="${n}"${n === ((o.muntins || [0, 0])[i]) ? " selected" : ""}>${n}</option>`).join("")}</select></label>`).join("")}</div>` : ""}
        ${o.type === "windowPane" ? `<label for="rtog">Hinge<select id="rtog" data-ov="hingeSide"><option value="peak"${o.hingeSide === "peak" ? " selected" : ""}>Top-hung</option><option value="side"${o.hingeSide === "side" ? " selected" : ""}>Side-hung</option></select></label>` : ""}
        <label for="rtou">Opens to<select id="rtou" data-ov="out"><option value="1"${o.out === 1 ? " selected" : ""}>${into ? esc(into[0]) : "Right of the wall"}</option><option value="-1"${o.out === -1 ? " selected" : ""}>${into ? esc(into[1]) : "Left of the wall"}</option></select></label>
        <label for="rtoe">Sensor in HA<select id="rtoe" data-ov="ent">${this.sensorChoice(o.ent, o.type === "garageDoor")}</select></label>
        ${this.rvHtml(ow)}
        <p class="rthj">${esc([say("In wall {n} ({a} m).", { n: wi + 1, a: m2(this.lengthM(ow)) }), say("Position = metres from the start of the wall to the centre of the opening."), say(into ? "The arc in the drawing shows which way {a} opens." : "Right and left are as seen from the start of the wall toward the end; the arc in the drawing shows which way {a} opens.", { a: thing }), say("With a sensor, {a} opens in 3D when the sensor is on.", { a: thing })].join(" "))}</p>
        <button type="button" class="rtk" data-rt="tabort">${esc(say("Remove {a}", { a: thing }))}</button>`;
  },
  openingOthers(t, id) {
      const pl = this.plan, o = pl.openings.find((x) => x.id === id), w = o && pl.wallList.find((x) => x.id === o.wall); if (!o || !w) return;
      const f = t.dataset.ov, fresh = Object.assign({}, o);
      if (f === "type") { delete fresh.muntins; delete fresh.form; if (!OPENING_STD[t.value]) return; Object.assign(fresh, OPENING_STD[t.value], { type: t.value }); if (/^cover\./.test(fresh.ent || "") && t.value !== "garageDoor") fresh.ent = null; }
      else if (f === "form") { if (!SHAPES[t.value]) return; fresh.form = formScale(SHAPES[t.value][1], o.width, o.height, o.sill); }
      else if (f === "muntins0" || f === "muntins1") { fresh.muntins = (o.muntins || [0, 0]).slice(); fresh.muntins[+f.slice(-1)] = Number(t.value); }
      else if (f === "out") fresh.out = Number(t.value) === -1 ? -1 : 1;
      else if (f === "hingeSide") fresh.hingeSide = t.value === "side" ? "side" : "peak";
      else if (f === "ent") fresh.ent = t.value || null;
      else { const x = num(t.value); if (!Number.isFinite(x)) { t.setAttribute("aria-invalid", "true"); return this.notify("Write the size in metres, for example 0.9.", true); } fresh[f] = x; }
      t.removeAttribute("aria-invalid");
      const n = this.normOpening(fresh, w);
      if (!n || this.collision(n)) { this.drawSide(); return this.notify(n ? "The opening would then run into another door or window on the same wall. The measurement is unchanged." : "The wall is too short for that size.", true); }
      const just = ["width", "height", "sill", "pos"].includes(f) && Math.abs(n[f] - fresh[f]) > 0.005;
      this.before(); Object.assign(o, n); this.after("");
      this.notify(this.openingText(o) + "." + (just ? " " + say("The size was adjusted so the opening fits within the wall and below the ceiling.") : ""));
      return;
  },
  openingDraw(x, o, A, B, bw, isIt, RF) {
    const L = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, ux = (B[0] - A[0]) / L, uy = (B[1] - A[1]) / L, nx = -uy * o.out, fresh = ux * o.out, colour = isIt ? RF.current : "#c4cfdc";
      x.lineCap = "butt"; x.strokeStyle = RF.bg; x.lineWidth = bw + 2; x.beginPath(); x.moveTo(A[0], A[1]); x.lineTo(B[0], B[1]); x.stroke();
      x.strokeStyle = colour;
      if (o.type === "garageDoor") {
        x.lineWidth = 4; x.beginPath(); x.moveTo(A[0], A[1]); x.lineTo(B[0], B[1]); x.stroke();
        x.lineWidth = 1.5; x.setLineDash([4, 3]); x.strokeRect(Math.min(A[0], B[0] - nx * 14), Math.min(A[1], B[1] - fresh * 14), Math.abs(B[0] - A[0] - nx * 14), Math.abs(B[1] - A[1] - fresh * 14)); x.setLineDash([]);
      } else if (o.type === "slidingDoor") {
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
