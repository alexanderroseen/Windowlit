
import { esc, number } from "../overview.js";
import { DRAWING_COLOR as RF } from "./style.js";
import { bodyOf, surface, ROOF_COLOUR } from "./planbuild.js";
import { say } from "./lang.js";
import { topCeiling } from "./storey-heights.js";
import { edgeHtml } from "./drawer-edges.js";
import { FLAT_UP } from "./edge-fields.js";
import { BREAK, HIP, LOWER, brokenRoof, isBroken, isSloping, measures } from "./roof-form.js";

const SHAPES = [["flat", "Flat", "M3 10h26v10H3z M2 8h28"], ["gableRoof", "Gable", "M6 13v9h20v-9 M2 15L16 4l14 11"], ["hipRoof", "Hip", "M6 14v8h20v-8 M2 15l8-9h12l8 9z"],
  ["halfHip", "Half-hip", "M6 14v8h20v-8 M2 15L12 6h8l10 9 M12 6l4-3 4 3"], ["gambrel", "Gambrel", "M7 14v8h18v-8 M3 15L8 7l8-4 8 4 5 8"], ["mansard", "Mansard", "M6 15v7h20v-7 M3 15L8 7h16l5 8z M8 7l5-3h6l5 3"],
  ["monoPitch", "Shed roof", "M6 13v9h20V8 M2 13L30 5"], ["none", "None", "M6 9v13h20V9"]];
const COVERS = [["tiles", "Roof tiles"], ["sheet", "Sheet metal with seams"], ["felt", "Roofing felt"]];
const DELTYP = { chimney: "Chimney", skylight: "Roof window", dormer: "Dormer" };
export const roofMethods = {
  krRoofPanel(el) {
    const pl = this.plan, k = this.krActive(), t = this.krValues(k).roof, own = t.panels, tilt = !own && isSloping(t.form), CH = topCeiling(this.krValues(k), pl.wallList.filter((w) => bodyOf(pl, w) === k));
    const room = pl.room.filter((r) => bodyOf(pl, r) === k), box = this.krDrawer(k), peak = Math.max(0, ...room.map((r) => r.storey));
    const floorArea = room.filter((r) => r.storey === peak).reduce((s, r) => s + Math.abs(surface(r.p)), 0);
    const M = tilt && isBroken(t.form) && box ? measures(t, box) : null, slider = (id, field, text, v, [lo, hi]) => `<label for="${id}">${esc(say(text, { n: v }))}<input type="range" id="${id}" data-krf="${field}" min="${lo}" max="${hi}" step="1" value="${v}" aria-valuetext="${esc(say("{n} degrees", { n: v }))}"></label>`;
    const row = (id, title, now, inner) => `<details class="rtlv"${this.fold ? this.fold(id) : ""}><summary><span>${esc(say(title))}</span>${now ? `<small>${esc(now)}</small>` : ""}</summary><div class="rtfas">${inner}</div></details>`;
    const uneven = box && floorArea && tilt && floorArea < 0.85 * (box[2] - box[0] - 0.3) * (box[3] - box[1] - 0.3);
    el.innerHTML = `<legend>${esc(k.id === "k1" && !k.nameLabel ? say("The roof of the house") : say("Roof: {a}", { a: this.krName(k).toLowerCase() }))}</legend>
      ${pl.bodyList.length > 1 ? `<div class="rtrad">${pl.bodyList.map((q) => `<button type="button" class="rtk" data-kr="choose:${esc(q.id)}" aria-pressed="${q === k}">${esc(this.krName(q))}</button>`).join("")}</div>` : ""}
      ${box ? "" : `<p class="rthj">The building has no walls yet, so no roof can be shown.</p>`}
      <div class="rtformer" role="group" aria-label="Roof type">${SHAPES.map(([f, nameLabel, d]) => `<button type="button" class="rtk" data-kr="form:${f}" aria-pressed="${!own && t.form === f}"><svg viewBox="0 0 32 26" aria-hidden="true"><path d="${d}"/></svg>${nameLabel}</button>`).join("")}</div>
      ${this.krRow(k) || (uneven ? `<p class="rthj">The building is not rectangular, so the roof is laid over the whole outer rectangle. The roof works best if it is split into two buildings.</p>` : "")}
      ${own ? `<p class="rthj">${esc(say("This roof has a shape of its own from the file, {n} surfaces, and stays as it is when you move walls. Choose a shape above to draw a new roof in its place.", { n: own.length }))}</p>` : ""}
      ${tilt ? slider("rtkl", "slope", M && t.form !== "halfHip" ? "Slope above the break: {n}°" : "Slope: {n}°", t.slope, [5, 50]) : ""}
      ${!M ? "" : `${t.form === "halfHip" ? slider("rtkhip", "hip", "Slope at the ends: {n}°", M.hip, HIP) : slider("rtklower", "lower", "Slope below the break: {n}°", M.lower, LOWER)}
      <label for="rtkbreak">${esc(say(t.form === "halfHip" ? "The gables go up (cm)" : "The break is above the walls (cm)"))}<input id="rtkbreak" data-krf="breakAt" inputmode="numeric" value="${Math.round(M.breakAt * 100)}" aria-describedby="rtkridge" autocomplete="off"></label>
      <p class="rthj" id="rtkridge">${esc(say("The ridge is {a} m above the walls.", { a: number(M.ridge, 2) }) + (M.breakAt >= M.ridge - 0.01 ? " " + say(t.form === "halfHip" ? "The gables go all the way up, so there is no hip. Choose a lower number." : "The steep sides meet before the break. Choose a lower number.") : ""))}</p>`}
      ${tilt && t.form !== "monoPitch" ? `<label for="rtkk">Ridge<select id="rtkk" data-krf="ridge"><option value="auto"${t.ridge === "auto" ? " selected" : ""}>Along the long side</option><option value="x"${t.ridge === "x" ? " selected" : ""}>Horizontal in the drawing</option><option value="z"${t.ridge === "z" ? " selected" : ""}>Vertical in the drawing</option></select></label>` : ""}
      ${tilt && t.form === "monoPitch" ? `<div><span id="rtkft">The roof slopes down towards</span><div class="rtpilar" role="group" aria-labelledby="rtkft">${[[180, "↑", "up in the drawing"], [90, "←", "left"], [270, "→", "right"], [0, "↓", "down in the drawing"]].map(([g, arrow, n]) => `<button type="button" class="rtk" data-kr="slopeDir:${g}" aria-pressed="${(t.slopeDir || 0) === g}" aria-label="${n}">${arrow}</button>`).join("")}</div></div>` : ""}
      ${tilt ? `<label for="rtku">Eaves (cm)<input id="rtku" data-krf="eaves" inputmode="numeric" value="${Math.round((t.eaves == null ? 0.3 : t.eaves) * 100)}" autocomplete="off"></label>` : ""}
      ${t.form === "flat" && !own ? `<label for="rtkup">Top of the roof above the ceiling (cm)<input id="rtkup" data-krf="up" inputmode="numeric" value="${Math.round((t.up || FLAT_UP) * 100)}" autocomplete="off"></label>` : ""}
      ${t.form !== "none" ? row("roofcover", "Covering and colour", say((COVERS.find(([v]) => v === (t.cover || "tiles")) || COVERS[0])[1]), `<label for="rtkcover">Covering<select id="rtkcover" data-krf="cover">${COVERS.map(([v, n]) => `<option value="${v}"${(t.cover || "tiles") === v ? " selected" : ""}>${n}</option>`).join("")}</select></label>
      <label for="rtkcol">Roof colour<input type="color" style="min-height:44px" id="rtkcol" data-krf="colour" value="${esc(t.colour || ROOF_COLOUR)}"></label>`) : ""}
      ${tilt ? row("roofknee", "Walls under the roof", t.knee == null ? "" : `${Math.round(Math.min(t.knee, CH) * 100)} cm`, `<label for="rtkw">${esc(say("Walls under the roof (cm)"))}<input id="rtkw" data-krf="knee" inputmode="numeric" value="${Math.round(Math.min(t.knee ?? 9, CH) * 100)}" aria-describedby="rtkwh" autocomplete="off"></label>
      <p class="rthj" id="rtkwh">${esc(say("Lower than the ceiling ({n} cm) gives sloping ceilings on the top floor, as in a house with one and a half floors.", { n: Math.round(CH * 100) }))}</p>`) : ""}
      ${t.form !== "none" ? row("roofedge", "Edge round the roof", t.edge ? `${Math.round(t.edge.h * 100)} cm` : "", edgeHtml(t)) : ""}
      ${(tilt || (t.form === "flat" && !own)) && box ? `<div><span id="rtkmer">More on the roof</span><div class="rtrad" role="group" aria-labelledby="rtkmer">${Object.entries(DELTYP).filter(([x]) => tilt || x !== "dormer").map(([x, n]) => `<button type="button" class="rtk" data-kr="part:${x}" aria-pressed="${this.krPart === x}">+ ${esc(say(n))}</button>`).join("")}</div>
      ${this.krPart ? `<p class="rthj">Tap the roof in the drawing where it should go (keyboard: move the cursor and press Enter).</p>` : ""}
      ${(t.parts || []).map((d, i) => `<div class="rtpar" role="group" aria-label="${esc(say(DELTYP[d.type] || "Part"))} ${i + 1}">${[["b", "{a}, width (m)"], ["d", "{a}, depth (m)"]].map(([m, n]) => `<label for="rtk${m}${esc(d.id)}">${esc(say(n, { a: `${say(DELTYP[d.type] || "Part")} ${i + 1}` }))}<input id="rtk${m}${esc(d.id)}" data-krf="d-${m}-${esc(d.id)}" inputmode="decimal" value="${esc(number(d[m], 2))}" autocomplete="off"></label>`).join("")}</div>
      <button type="button" class="rtk" data-kr="delbort:${esc(d.id)}">${esc(say("Remove {a}", { a: `${say(DELTYP[d.type] || "Part").toLowerCase()} ${i + 1}` }))}</button>`).join("")}</div>` : ""}
      ${this.shown ? "" : `<p class="rthj">Tick Show my drawing in 3D and save to see the roof.</p>`}`;
  },

  drawKrGround(x) {
    const pl = this.plan, roofMode = this.krMode === "roof";
    if (this.krMode === "plot") return this.outdoorDraw(x);
    if (this.krDrag) {
      const [p, q] = this.krDrag.map((v) => this.toSk(v));
      x.strokeStyle = RF.current; x.lineWidth = 2; x.setLineDash([6, 4]); x.strokeRect(p[0], p[1], q[0] - p[0], q[1] - p[1]); x.setLineDash([]);
      x.font = "600 13px system-ui, sans-serif"; x.textAlign = "center"; x.fillStyle = "#fff";
      x.fillText(`${number(Math.abs(this.krDrag[1][0] - this.krDrag[0][0]), 1)} × ${number(Math.abs(this.krDrag[1][1] - this.krDrag[0][1]), 1)} m`, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
    }
    if (!roofMode && pl.bodyList.length < 2) return;
    x.font = "600 13px system-ui, sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.lineCap = "butt";
    for (const k of pl.bodyList) {
      const b = this.krDrawer(k); if (!b) continue;
      const t = this.krValues(k).roof, selected = k === this.krActive(), U = roofMode && t.form !== "none" && t.form !== "flat" ? (t.eaves ?? 0.3) : 0, broken = roofMode && isBroken(t.form) && !t.panels ? brokenRoof(t, b) : null, V = broken ? broken.out : [U, U, U, U];
      const [a0, b0] = this.toSk([b[0] - V[0], b[1] - V[1]]), [a1, b1] = this.toSk([b[2] + V[2], b[3] + V[3]]);
      if (roofMode) {
        x.strokeStyle = selected ? RF.current : RF.text; x.lineWidth = selected ? 3 : 1.5; x.strokeRect(a0, b0, a1 - a0, b1 - b0);
        const lx = t.ridge === "x" || (t.ridge !== "z" && b[2] - b[0] >= b[3] - b[1]), cx = (a0 + a1) / 2, cy = (b0 + b1) / 2;
        x.lineWidth = 1.5; x.beginPath();
        if (broken) for (const f of broken.faces) { f.ring.forEach((p, i) => (i ? x.lineTo(...this.toSk(p)) : x.moveTo(...this.toSk(p)))); x.closePath(); x.stroke(); x.beginPath(); }
        if (t.form === "gableRoof" || t.form === "hipRoof") {
          const hb = (lx ? b1 - b0 : a1 - a0) / 2, in_ = t.form === "hipRoof" ? Math.min(hb, (lx ? a1 - a0 : b1 - b0) / 2) : 0;
          const n0 = lx ? [a0 + in_, cy] : [cx, b0 + in_], n1 = lx ? [a1 - in_, cy] : [cx, b1 - in_];
          x.setLineDash([8, 5]); x.moveTo(...n0); x.lineTo(...n1); x.stroke(); x.setLineDash([]); x.beginPath();
          if (t.form === "hipRoof") { for (const [q, n] of [[[a0, b0], n0], [[a1, b0], lx ? n1 : n0], [[a1, b1], n1], [[a0, b1], lx ? n0 : n1]]) { x.moveTo(...q); x.lineTo(...n); } x.stroke(); }
        } else if (t.form === "monoPitch") {
          const [dx, dy] = { 0: [0, 1], 90: [-1, 0], 180: [0, -1], 270: [1, 0] }[t.slopeDir || 0], L = Math.min(a1 - a0, b1 - b0) * 0.3;
          x.moveTo(cx - dx * L, cy - dy * L); x.lineTo(cx + dx * L, cy + dy * L); x.lineTo(cx + dx * L - (dx + dy) * 7, cy + dy * L - (dy - dx) * 7);
          x.moveTo(cx + dx * L, cy + dy * L); x.lineTo(cx + dx * L - (dx - dy) * 7, cy + dy * L - (dy + dx) * 7); x.stroke();
        }
      }
      if (roofMode) for (const d of t.parts || []) {
        const [sx, sy] = this.toSk([d.x, d.z]), w = Math.max(16, d.b * this.view.s), h = Math.max(16, d.d * this.view.s);
        x.lineWidth = 2; x.strokeStyle = "#fff"; x.strokeRect(sx - w / 2, sy - h / 2, w, h); x.fillStyle = "#fff"; x.fillText({ chimney: "S", skylight: "F", dormer: "K" }[d.type] || "?", sx, sy);
      }
      if (!roofMode && this.rm().some((r) => bodyOf(pl, r) === k && r.nameLabel && say(r.nameLabel) === this.krName(k))) continue;   // the room says it already
      const up = !roofMode && this.outside?.over.has(k.id) ? 42 : 11;   // above the line with the measure
      const txt = this.krName(k) + (roofMode ? ` · ${say((SHAPES.find((f) => f[0] === t.form) || SHAPES[0])[1]).toLowerCase()}` : "");
      x.lineWidth = 4; x.strokeStyle = RF.bg; const wide = x.canvas.clientWidth, half = x.measureText(txt).width / 2 + 6, mid = (a0 + a1) / 2, cx = mid > 0 && mid < wide && wide > 2 * half ? Math.min(wide - half, Math.max(half, mid)) : mid;
      x.strokeText(txt, cx, b0 - up); x.fillStyle = selected ? RF.current : "#fff"; x.fillText(txt, cx, b0 - up);
    }
  },
};
