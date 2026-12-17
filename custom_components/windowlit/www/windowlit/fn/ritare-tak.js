// Husritarens läge Tak (HB-1, DESIGN-HUSBYGGE-P1 5.3): panelen och takets linjer i ritningen. Del av ritare-kropp.js.
import { esc, number } from "../oversikt.js";
import { DRAWING_COLOR as RF } from "./stil.js";
import { bodyOf, surface } from "./planbygge.js";

const SHAPES = [["flat", "Platt", "M3 10h26v10H3z M2 8h28"], ["gableRoof", "Sadel", "M6 13v9h20v-9 M2 15L16 4l14 11"], ["hipRoof", "Valm", "M6 14v8h20v-8 M2 15l8-9h12l8 9z"],
  ["monoPitch", "Pulpet", "M6 13v9h20V8 M2 13L30 5"], ["none", "Inget", "M6 9v13h20V9"]];
const DELTYP = { chimney: "Skorsten", skylight: "Takfönster", dormer: "Takkupa" };
export const roofMethods = {
  krRoofPanel(el) {
    const pl = this.plan, k = this.krActive(), t = this.krValues(k).roof, tilt = t.form === "gableRoof" || t.form === "hipRoof" || t.form === "monoPitch";
    const room = pl.room.filter((r) => bodyOf(pl, r) === k), box = this.krDrawer(k), peak = Math.max(0, ...room.map((r) => r.storey));
    const floorArea = room.filter((r) => r.storey === peak).reduce((s, r) => s + Math.abs(surface(r.p)), 0);
    const uneven = box && floorArea && tilt && floorArea < 0.85 * (box[2] - box[0] - 0.3) * (box[3] - box[1] - 0.3);
    el.innerHTML = `<legend>Taket på ${esc(this.krName(k).toLowerCase())}</legend>
      ${pl.bodyList.length > 1 ? `<div class="rtrad">${pl.bodyList.map((q) => `<button type="button" class="rtk" data-kr="choose:${esc(q.id)}" aria-pressed="${q === k}">${esc(this.krName(q))}</button>`).join("")}</div>` : ""}
      ${box ? "" : `<p class="rthj">Byggnaden har inga väggar än, så inget tak kan visas.</p>`}
      <div class="rtformer" role="group" aria-label="Taktyp">${SHAPES.map(([f, nameLabel, d]) => `<button type="button" class="rtk" data-kr="form:${f}" aria-pressed="${t.form === f}"><svg viewBox="0 0 32 26" aria-hidden="true"><path d="${d}"/></svg>${nameLabel}</button>`).join("")}</div>
      ${tilt ? `<label for="rtkl">Lutning: ${t.slope}°<input type="range" id="rtkl" data-krf="slope" min="5" max="50" step="1" value="${t.slope}" aria-valuetext="${t.slope} grader"></label>` : ""}
      ${t.form === "gableRoof" || t.form === "hipRoof" ? `<label for="rtkk">Nocken<select id="rtkk" data-krf="ridge"><option value="auto"${t.ridge === "auto" ? " selected" : ""}>Längs långsidan</option><option value="x"${t.ridge === "x" ? " selected" : ""}>Vågrätt i ritningen</option><option value="z"${t.ridge === "z" ? " selected" : ""}>Lodrätt i ritningen</option></select></label>` : ""}
      ${t.form === "monoPitch" ? `<div><span id="rtkft">Taket lutar ned åt</span><div class="rtpilar" role="group" aria-labelledby="rtkft">${[[180, "↑", "uppåt i ritningen"], [90, "←", "vänster"], [270, "→", "höger"], [0, "↓", "nedåt i ritningen"]].map(([g, arrow, n]) => `<button type="button" class="rtk" data-kr="slopeDir:${g}" aria-pressed="${(t.slopeDir || 0) === g}" aria-label="${n}">${arrow}</button>`).join("")}</div></div>` : ""}
      ${t.form !== "none" && t.form !== "flat" ? `<label for="rtku">Takfot (cm)<input id="rtku" data-krf="eaves" inputmode="numeric" value="${Math.round((t.eaves == null ? 0.3 : t.eaves) * 100)}" autocomplete="off"></label>` : ""}
      ${this.krRow(k) || (uneven ? `<p class="rthj">Byggnaden är inte rektangulär, så taket läggs över hela ytterrektangeln. Taket blir bäst om den delas i två byggnader.</p>` : "")}
      ${(tilt || t.form === "flat") && box ? `<div><span id="rtkmer">Mer på taket</span><div class="rtrad" role="group" aria-labelledby="rtkmer">${Object.entries(DELTYP).filter(([x]) => tilt || x === "chimney").map(([x, n]) => `<button type="button" class="rtk" data-kr="part:${x}" aria-pressed="${this.krPart === x}">+ ${n}</button>`).join("")}</div>
      ${this.krPart ? `<p class="rthj">Tryck i ritningen på taket där den ska sitta (tangentbord: flytta markören och tryck Enter).</p>` : ""}
      ${(t.parts || []).map((d, i) => `<div class="rtpar" role="group" aria-label="${esc(DELTYP[d.type] || "Del")} ${i + 1}">${[["b", "width"], ["d", "depth"]].map(([m, n]) => `<label for="rtk${m}${esc(d.id)}">${esc(DELTYP[d.type] || "Del")} ${i + 1}, ${n} (m)<input id="rtk${m}${esc(d.id)}" data-krf="d-${m}-${esc(d.id)}" inputmode="decimal" value="${esc(number(d[m], 2))}" autocomplete="off"></label>`).join("")}</div>
      <button type="button" class="rtk" data-kr="delbort:${esc(d.id)}">Ta bort ${esc((DELTYP[d.type] || "part").toLowerCase())} ${i + 1}</button>`).join("")}</div>` : ""}
      <p class="rthj">Tryck Visa min ritning i 3D och spara för att se taket.</p>`;
  },

  drawKrGround(x) {
    const pl = this.plan, roofMode = this.krMode === "roof";
    if (this.krMode === "plot") return this.outdoorDraw(x);
    if (this.krDrag) {   // rektangeln som dras ut för en ny byggnad
      const [p, q] = this.krDrag.map((v) => this.toSk(v));
      x.strokeStyle = RF.current; x.lineWidth = 2; x.setLineDash([6, 4]); x.strokeRect(p[0], p[1], q[0] - p[0], q[1] - p[1]); x.setLineDash([]);
      x.font = "600 13px system-ui, sans-serif"; x.textAlign = "center"; x.fillStyle = "#fff";
      x.fillText(`${number(Math.abs(this.krDrag[1][0] - this.krDrag[0][0]), 1)} × ${number(Math.abs(this.krDrag[1][1] - this.krDrag[0][1]), 1)} m`, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
    }
    if (!roofMode && pl.bodyList.length < 2) return;
    x.font = "600 13px system-ui, sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.lineCap = "butt";
    for (const k of pl.bodyList) {
      const b = this.krDrawer(k); if (!b) continue;
      const t = this.krValues(k).roof, selected = k === this.krActive(), U = roofMode && t.form !== "none" && t.form !== "flat" ? (t.eaves ?? 0.3) : 0;
      const [a0, b0] = this.toSk([b[0] - U, b[1] - U]), [a1, b1] = this.toSk([b[2] + U, b[3] + U]);
      if (roofMode) {
        x.strokeStyle = selected ? RF.current : "#c9d2ea"; x.lineWidth = selected ? 3 : 1.5; x.strokeRect(a0, b0, a1 - a0, b1 - b0);
        const lx = t.ridge === "x" || (t.ridge !== "z" && b[2] - b[0] >= b[3] - b[1]), cx = (a0 + a1) / 2, cy = (b0 + b1) / 2;
        x.lineWidth = 1.5; x.beginPath();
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
      const txt = this.krName(k) + (roofMode ? ` · ${(SHAPES.find((f) => f[0] === t.form) || SHAPES[0])[1].toLowerCase()}` : "");
      x.lineWidth = 4; x.strokeStyle = RF.bg; x.strokeText(txt, (a0 + a1) / 2, b0 - 11); x.fillStyle = selected ? RF.current : "#fff"; x.fillText(txt, (a0 + a1) / 2, b0 - 11);
    }
  },
};
