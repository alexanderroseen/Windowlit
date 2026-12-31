

import { esc, number } from "../overview.js";
import { ask } from "./style.js";
import { num } from "./drawer-green.js";
import { LIMIT, bodyOf, isApartment, normBody } from "./planbuild.js";
import { roofMethods } from "./drawer-roof.js";
import { shareMethods } from "./drawer-split.js";
import { edgeChange } from "./drawer-edges.js";
import { outdoorMethods, OUTDOOR_CSS } from "./drawer-outdoor.js";
import { say } from "./lang.js";
import { arcOf } from "./wall-arc.js";
import { ceilingHtml } from "./drawer-told.js";
import { BREAK, WALL, isSloping, measures, usualSlope } from "./roof-form.js";
import { ceilingOf, floorOf, normCeilings, riseOf, topCeiling, withCeiling } from "./storey-heights.js";
import { nearestGround, plainName, planLevel } from "./storey-name.js";

const r2 = (x) => Math.round(x * 100) / 100;

const TYPES = {
  garage: ["Garage", 2.4, "gableRoof", 20, false, 6, 6], shed: ["Shed", 2.2, "monoPitch", 10, false, 3, 2],
  extension: ["Extension", 2.4, "flat", 27, false, 4, 4], carport: ["Carport", 2.3, "monoPitch", 5, true, 3.5, 6],
  patioRoof: ["Patio roof", 2.4, "monoPitch", 5, true, 4, 3],
};
const PARTS = { chimney: ["Chimney", 0.6, 0.6], skylight: ["Roof window", 0.8, 1.2], dormer: ["Dormer", 1.5, 1.2] };
const PART_TAP = { chimney: "Tap the roof where the chimney should be placed.", skylight: "Tap the roof where the roof window should be placed.", dormer: "Tap the roof where the dormer should be placed." };
const FLOOR = [["0", "At ground level"], ["kallare", "Below ground (basement)"], ["half", "Half below ground"], ["eget", "Custom value"]];

/** Which way a shed roof falls on a building that stands against others: away from them, so that water and snow do not gather at a wall. box = [x0, z0, x1, z1] of the building and walls = those
 *  of the other buildings. A wall within a metre counts. With a wall on several sides the roof falls to the side with the least of it, and then away from the one with the most. 0 when it stands by itself. */
export function fallAway([x0, z0, x1, z1], walls) {
  const beside = (nx, nz) => {   // how much of a side has a wall outside it: seven looks straight out
    let n = 0; for (let i = 0; i < 7; i++) {
      const t = (i + 0.5) / 7, x = nx ? (nx > 0 ? x1 : x0) : x0 + (x1 - x0) * t, z = nz ? (nz > 0 ? z1 : z0) : z0 + (z1 - z0) * t;
      if (walls.some(({ a, b }) => {
        const [p, q, f, g] = nx ? [a[1] - z, b[1] - z, (a[0] - x) * nx, (b[0] - x) * nx] : [a[0] - x, b[0] - x, (a[1] - z) * nz, (b[1] - z) * nz]; if (p * q > 0 || p === q) return false;
        const far = f + (g - f) * p / (p - q); return far > -0.35 && far < 1;
      })) n++;
    }
    return n;
  };
  const down = beside(0, 1), left = beside(-1, 0), up = beside(0, -1), right = beside(1, 0);
  return [[0, down, up], [90, left, right], [180, up, down], [270, right, left]].sort((p, q) => p[1] - q[1] || q[2] - p[2] || p[0] - q[0])[0][0];
}

export const KR_CSS = `
  .rtsida[data-lage="roof"]>:not(.rttak):not(.rtvanl){display:none!important}
  .rtformer{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,5.25rem),1fr));gap:6px}
  .rtformer button{display:grid;justify-items:center;gap:2px;padding:6px 4px;min-height:44px}
  .rtformer svg{width:32px;height:26px;fill:none;stroke:currentColor;stroke-width:2;stroke-linejoin:round}
  .rtsida input[type=range]{width:100%;padding:0}
  .rtpilar{display:flex;gap:6px}
  .rtdela{display:grid;gap:6px}
  .rtvanh{display:grid;gap:6px;border:0;margin:0;padding:0;min-width:0}
` + OUTDOOR_CSS;

export const krMethods = {
  ...roofMethods,
  ...shareMethods,
  ...outdoorMethods,

  krActive() { const k = this.plan.bodyList || []; return k.find((x) => x.id === this.kr) || k[0]; },
  krName(k) { return k.nameLabel ? say(k.nameLabel) : (k.id === "k1" ? say("The house itself") : say((TYPES[k.type] || ["Building"])[0])); },
  krValues(k) {
    if (k.id !== "k1") return k;
    const p = this.plan; return { ...k, storeys: p.storeys || 1, ceilHeight: p.ceilHeight, roof: { ...k.roof, form: p.roof, slope: p.roofPitch, ridge: p.ridge } };
  },
  krAssign(k, field, v) {
    const p = this.plan; k[field] = v; if (field === "ceilHeight") delete k.ceiling_from;
    if (k.id === "k1" && (field === "storeys" || field === "ceilHeight")) p[field] = v;
  },
  krAssignRoof(k, field, v) {
    k.roof = { ...this.krValues(k).roof, [field]: v };
    if (k.id !== "k1") return;
    const p = this.plan; if (field === "form") p.roof = v; if (field === "slope") p.roofPitch = v; if (field === "ridge") p.ridge = v;
  },
  /** Another kind of roof. One that becomes a shed roof falls away from the building beside it, until somebody has chosen a way for it. A slope that nobody has chosen becomes the usual one for the new shape. */
  krForm(k, form) {
    const was = this.krValues(k).roof, box = this.krDrawer(k); this.krAssignRoof(k, "form", form);
    if (was.slope === usualSlope(was.form) && usualSlope(form) !== was.slope) this.krAssignRoof(k, "slope", usualSlope(form));
    if (form === "monoPitch" && was.form !== form && !was.slopeDir && k.id !== "k1" && box) this.krAssignRoof(k, "slopeDir", fallAway(box, this.plan.wallList.filter((w) => bodyOf(this.plan, w) !== k)));
  },
  /** The ceiling over the top storey that has walls: the roof lies on it. */
  krTop(k) { return topCeiling(this.krValues(k), this.krMin(k)); },
  /** One field for each storey of a building, for a ceiling that is higher or lower than in the rest of it. */
  krCeilings(k) {
    const x = this.krValues(k), n = x.storeys || 1; if (n < 2) return "";
    const name = (s) => (k.id === "k1" ? this.storeyName(s) : plainName(s, say, this.k._hassLive || this.k._hass));
    return `<legend>${esc(say("Ceiling height on each floor (m)"))}</legend><p class="rthj" id="rtvh-${esc(k.id)}">${esc(say("An empty field is {n} m, as in the rest of the building.", { n: number(x.ceilHeight, 2) }))}</p>
      <div class="rtpar">${Array.from({ length: n }, (_, s) => `<label for="rtvh-${esc(k.id)}-${s}">${esc(name(s))}<input id="rtvh-${esc(k.id)}-${s}" data-krf="storeyceil" data-storey="${s}" data-body="${esc(k.id)}" inputmode="decimal" value="${Number.isFinite(k.ceilings?.[s]) ? esc(number(k.ceilings[s], 2)) : ""}" placeholder="${esc(number(x.ceilHeight, 2))}" aria-describedby="rtvh-${esc(k.id)}" autocomplete="off"></label>`).join("")}</div>`;
  },
  /** The same fields for the house itself, under Floors. */
  krStoreys(side) {
    const by = side.querySelector('[data-rt="vankopia"]')?.closest(".rtrad"), k = this.plan.bodyList[0]; if (!by) return;
    const n = this.krValues(k).storeys; if (k.ceilings?.length > n) { const left = normCeilings(k.ceilings, n); if (left) k.ceilings = left; else delete k.ceilings; }   // the top floor was taken away
    let el = side.querySelector(".rtvanh.rthus"); if (!el) { el = document.createElement("fieldset"); el.className = "rtvanh rthus"; by.after(el); }
    const html = this.krCeilings(k); el.hidden = !html; if (el._html !== html) el.innerHTML = el._html = html;
  },
  /** Another ceiling on storey s, null for that of the building. The floor at the ground stays where it is, so a basement gets deeper. Gives false when that is too deep. */
  krCeiling(k, s, v) {
    const x = this.krValues(k), all = Array.from({ length: x.storeys || 1 }, (_, i) => i), ground = nearestGround(all.map((i) => floorOf(x, i)), planLevel(this.plan));
    const ceilings = withCeiling(k, s, v), next = { ...x, ceilings }, floor = s < ground ? r2(floorOf(x, ground) - riseOf(next, ground)) : k.floor || 0; if (floor < -3) return false;
    this.before(); if (ceilings) k.ceilings = ceilings; else delete k.ceilings; k.floor = floor; return true;
  },
  krMin(k) { return this.plan.wallList.filter((w) => bodyOf(this.plan, w) === k); },
  krDrawer(k) {
    const alla = this.krMin(k); if (!alla.length) return null;
    const peak = Math.max(...alla.map((w) => w.storey)), V = alla.filter((w) => w.storey === peak), h = Math.max(...V.map((w) => w.t)) / 2, P = V.flatMap((w) => [w.a, w.b]);
    const x = P.map((q) => q[0]), z = P.map((q) => q[1]);
    return [Math.min(...x) - h, Math.min(...z) - h, Math.max(...x) + h, Math.max(...z) + h];
  },

  krDraw() {
    const side = this.dlg.querySelector(".rtsida"); if (!side) return;
    const pl = this.plan, lgh = isApartment(pl);
    if (lgh) this.krMode = null;

    const v = this.selected, mark = v && (v.type === "wall" ? pl.wallList : v.type === "room" ? pl.room : []).find((x) => x.id === v.id);
    if (mark && this.krLast !== v.id) this.kr = bodyOf(pl, mark).id;
    this.krLast = v ? v.id : null;
    if (!pl.bodyList.some((k) => k.id === this.kr)) this.kr = "k1";
    const fok = this.k.shadowRoot.activeElement, fokSel = fok && side.contains(fok) && fok.closest(".rtkropp,.rttak,.rtute,.rtvanh,.rtgrann") ? (fok.id ? "#" + fok.id : fok.dataset.kr ? `[data-kr="${fok.dataset.kr}"]` : null) : null;
    const bld = side.querySelector(".rtkropp"); let roof = side.querySelector(".rttak");
    if (!roof) {
      const outdoor = document.createElement("div"); outdoor.className = "rtute"; roof = document.createElement("fieldset"); roof.className = "rttak";
      side.querySelector(":scope > .rtvh").after(roof, outdoor);   // straight in the side: the rule for each step hides everything else there
    }
    const roofMode = this.krMode === "roof", plotMode = this.krMode === "plot", outdoor = side.querySelector(".rtute");
    this.outdoorTools(); outdoor.hidden = !plotMode;
    side.querySelector(".rtkr").hidden = lgh; roof.hidden = !roofMode;
    side.dataset.lage = this.krMode || ""; side.parentElement.dataset.lage = side.dataset.lage;
    this.updSteps(); this.krStoreys(side);
    if (lgh) { this.flatNeighbourhood(side.querySelector(".rtgrann")); if (fokSel) side.querySelector(fokSel)?.focus({ preventScroll: true }); return; }
    this.krConnect();
    this.krBuildPanel(bld);
    if (roofMode) this.krRoofPanel(roof);
    if (plotMode) this.outdoorPanel(outdoor);
    if (fokSel) { const n = side.querySelector(fokSel); if (n) n.focus({ preventScroll: true }); }
  },
  krBuildPanel(el) {
    const pl = this.plan, k = this.krActive(), x = this.krValues(k), several = pl.bodyList.length > 1;
    const vh = riseOf(x, 1), g = x.floor || 0, gv = !g ? "0" : Math.abs(g + ceilingOf(x, 0)) < 0.01 ? "kallare" : Math.abs(g + vh / 2) < 0.01 ? "half" : "eget";
    const fresh = this.krNew;
    { const s = el.parentElement.querySelector("summary"), n = several ? "Buildings" : "More buildings"; if (s && s.dataset.n !== n) { s.dataset.n = n; s.textContent = n; } }
    el.innerHTML = `<legend>${several ? "Buildings" : "More buildings"}</legend>${this.krRow(k)}
      ${several ? `<label for="rtkr">Drawing in<select id="rtkr">${pl.bodyList.map((q) => `<option value="${esc(q.id)}"${q === k ? " selected" : ""}>${esc(this.krName(q))}</option>`).join("")}</select></label>` : ""}
      ${k.id !== "k1" ? `<label for="rtkn">Name<input id="rtkn" data-krf="nameLabel" maxlength="${LIMIT.nameLabel}" value="${esc(k.nameLabel || "")}" placeholder="${esc(this.krName({ ...k, nameLabel: "" }))}" autocomplete="off"></label>
      <div class="rtpar"><label for="rtkv">Floors<select id="rtkv" data-krf="storeys">${[1, 2, 3, 4].map((n) => `<option${n === x.storeys ? " selected" : ""}>${n}</option>`).join("")}</select></label>
      <label for="rtkh">Ceiling height (m)<input id="rtkh" data-krf="ceilHeight" inputmode="decimal" value="${esc(number(x.ceilHeight, 2))}" autocomplete="off"></label></div>${ceilingHtml(k)}${x.storeys > 1 ? `<fieldset class="rtvanh">${this.krCeilings(k)}</fieldset>` : ""}` : ""}
      <div class="rtpar"><label for="rtkg">The floor is<select id="rtkg" data-krf="golvval">${FLOOR.map(([v, t]) => `<option value="${v}"${v === gv ? " selected" : ""}>${t}</option>`).join("")}</select></label>
      <label for="rtkm">Floor above ground (m)<input id="rtkm" data-krf="floor" inputmode="decimal" value="${esc(number(g, 2))}" autocomplete="off"></label></div>
      ${k.id !== "k1" ? `<button type="button" class="rtk" data-kr="away">${esc(say("Remove {a}", { a: this.krName(k).toLowerCase() }))}</button>` : ""}
      <button type="button" class="rtk" data-kr="fresh" aria-expanded="${!!fresh}">+ Building</button>
      ${!fresh ? "" : fresh.type == null ? `<div class="rtrad">${Object.entries(TYPES).map(([t, v]) => `<button type="button" class="rtk" data-kr="type:${t}">${v[0]}</button>`).join("")}</div>`
        : `<div class="rtpar"><label for="rtkb">Width (m)<input id="rtkb" inputmode="decimal" value="${esc(number(TYPES[fresh.type][5], 1))}" autocomplete="off"></label>
        <label for="rtkd">Depth (m)<input id="rtkd" inputmode="decimal" value="${esc(number(TYPES[fresh.type][6], 1))}" autocomplete="off"></label></div>
        <p class="rthj">Drag a rectangle in the drawing, or tap where the upper left corner should be (keyboard: move the cursor and press Enter).</p>
        <button type="button" class="rtk" data-kr="fresh">Cancel</button>`}`;
  },

  krSwap(modeKey) {
    const previously = this.krMode; this.krMode = modeKey; this.krPart = null; this.krNew = null; this.chain = null; this.roomP = null;
    if ((previously === "plot") !== (modeKey === "plot")) this.outdoorSwap(modeKey === "plot");
    this.drawSide(); this.draw();
    this.notify(modeKey === "roof" ? "Roof mode: tap a building in the drawing or pick it in the list." : "");
  },
  krClick(b) {
    const [a, v] = (b.dataset.kr || "").split(":"); if (!a) return false;
    const k = this.krActive();
    if (a === "outdoor") return this.outdoorClick(v, b.dataset.kr.split(":")[2]);
    if (a === "modeKey") { this.krSwap(v || null); this.stepTab(v || "").focus(); return true; }
    if (a === "fresh") { this.krNew = this.krNew ? null : { type: null }; this.drawSide(); return true; }
    if (a === "type") {
      if (this.plan.bodyList.length >= LIMIT.bodyList) { this.notify(say("At most {n} buildings.", { n: LIMIT.bodyList }), true); return true; }
      this.krNew = { type: v }; this.drawSide(); const i = this.dlg.querySelector("#rtkb"); if (i) i.focus(); return true;
    }
    if (a === "choose") { this.kr = v; this.drawSide(); this.draw(); return true; }
    if (a === "form") { const own = !!k.roof.panels; this.before(); if (own) { const { panels, ...roof } = k.roof; k.roof = roof; } this.krForm(k, v); this.after(own ? "The roof from the file is replaced. Undo brings it back." : ""); return true; }
    if (a === "slopeDir") { this.before(); this.krAssignRoof(k, "slopeDir", Number(v)); this.after(""); return true; }
    if (a === "away") { this.krTakeAway(k); return true; }
    if (a === "share") { this.krShare(k); return true; }
    if (a === "inte") { this.krNot = k.id; this.drawSide(); return true; }
    if (a === "part") { this.krPart = this.krPart === v ? null : v; this.drawSide(); if (this.krPart) this.notify(PART_TAP[v]); return true; }
    if (a === "delbort") { this.before(); this.krAssignRoof(k, "parts", (k.roof.parts || []).filter((d) => d.id !== v)); this.after("Removed."); return true; }
    return true;
  },
  async krTakeAway(k) {
    const pl = this.plan, nameLabel = this.krName(k), w = this.krMin(k), r = pl.room.filter((q) => bodyOf(pl, q) === k);
    if ((w.length || r.length) && !(await ask(this.k, { title: say("Remove {a}?", { a: nameLabel.toLowerCase() }), text: say("{a} walls and {b} rooms will be removed. You can undo until you close.", { a: w.length, b: r.length }), ja: "Remove", dangerous: true }))) return;
    this.before(); const ids = new Set(w.map((q) => q.id));
    pl.wallList = pl.wallList.filter((q) => !ids.has(q.id)); pl.room = pl.room.filter((q) => !r.includes(q)); pl.openings = pl.openings.filter((o) => !ids.has(o.wall));
    pl.bodyList = pl.bodyList.filter((q) => q.id !== k.id); this.kr = "k1"; this.selected = null;
    this.after(say("{a} removed.", { a: nameLabel })); this.updStorey();
  },
  krOthers(t) {
    if (t.dataset.ute) return this.outdoorOthers(t);
    if (t.id === "rtkr") { this.kr = t.value; this.selected = null; this.drawSide(); this.draw(); return true; }
    const f = t.dataset.krf; if (!f) return false;
    const k = this.krActive(), x = this.krValues(k);
    const error = (text, v) => { t.setAttribute("aria-invalid", "true"); t.value = v; this.notify(text, true); return true; };
    if (f.startsWith("d-")) {
      const [, m, id] = f.split("-"), n = num(t.value), d = (k.roof.parts || []).find((q) => q.id === id); if (!d) return true;
      if (!(n >= 0.3 && n <= 4)) return error("The size must be between 0.3 and 4 metres.", number(d[m], 2));
      this.before(); this.krAssignRoof(k, "parts", k.roof.parts.map((q) => (q.id === id ? { ...q, [m]: r2(n) } : q))); this.after(""); return true;
    }
    if (f === "nameLabel") { this.before(); k.nameLabel = t.value.trim().slice(0, LIMIT.nameLabel); }
    else if (f === "storeys") {
      const n = Number(t.value); if (this.krMin(k).some((w) => w.storey >= n) || this.plan.room.some((r) => bodyOf(this.plan, r) === k && r.storey >= n)) return error("Remove the walls and rooms on that floor first.", String(x.storeys));
      this.before(); this.krAssign(k, "storeys", n); if (k.ceilings) { const left = normCeilings(k.ceilings, n); if (left) k.ceilings = left; else delete k.ceilings; } this.updStorey();
    } else if (f === "ceilHeight") { const n = num(t.value); if (!(n >= 2 && n <= 5)) return error("The ceiling height must be between 2 and 5 metres.", number(x.ceilHeight, 2)); this.before(); this.krAssign(k, "ceilHeight", n); }
    else if (f === "storeyceil") {
      const b = this.plan.bodyList.find((q) => q.id === t.dataset.body), s = Number(t.dataset.storey); if (!b) return true;
      const own = b.ceilings?.[s] ?? null, n = String(t.value).trim() ? num(t.value) : null, was = own == null ? "" : number(own, 2); if (n === own) return true;
      if (n != null && !(n >= 2 && n <= 5)) return error("The ceiling height must be between 2 and 5 metres.", was);
      if (!this.krCeiling(b, s, n == null ? null : r2(n))) return error("The basement would be more than 3 metres below the ground.", was);
      this.after(say("What stands on the floors goes with them when you save.")); return true;
    }
    else if (f === "golvval") {
      if (t.value === "eget") { const i = this.dlg.querySelector("#rtkm"); if (i) i.focus(); return true; }
      this.before(); k.floor = t.value === "kallare" ? r2(-ceilingOf(x, 0)) : t.value === "half" ? r2(-riseOf(x, 1) / 2) : 0;
    } else if (f === "floor") { const n = num(t.value); if (!(n >= -3 && n <= 3)) return error("The floor must be between −3 and 3 metres from the ground.", number(k.floor || 0, 2)); this.before(); k.floor = r2(n); }
    else if (f === "slope" || f === "lower" || f === "hip") { this.before(); this.krAssignRoof(k, f, Number(t.value)); }
    else if (f === "breakAt") { const n = num(t.value), [lo, hi] = BREAK.map((v) => v * 100); if (!(n >= lo && n <= hi)) return error(say("The height must be between {a} and {b} cm.", { a: lo, b: hi }), String(Math.round(measures(x.roof, this.krDrawer(k)).breakAt * 100))); this.before(); this.krAssignRoof(k, "breakAt", r2(n / 100)); }
    else if (f === "ridge" || f === "cover" || f === "colour") { this.before(); this.krAssignRoof(k, f, t.value); }
    else if (f === "eaves") { const n = num(t.value); if (!(n >= 0 && n <= 100)) return error("The eaves must be between 0 and 100 cm.", String(Math.round((x.roof.eaves ?? 0.3) * 100))); this.before(); this.krAssignRoof(k, "eaves", r2(n / 100)); }
    else if (f === "knee") {
      const n = num(t.value), CH = this.krTop(k), top = Math.round(CH * 100), lo = WALL[0] * 100; if (!(n >= lo && n <= top)) return error(say("The height must be between {a} and {b} cm.", { a: lo, b: top }), String(Math.round(Math.min(x.roof.knee ?? 9, CH) * 100)));
      const { knee, ...roof } = x.roof; this.before(); if (n < top) this.krAssignRoof(k, "knee", r2(n / 100)); else k.roof = roof;
    }
    else if (f === "up") { const n = num(t.value); if (!(n >= 10 && n <= 200)) return error("The top of the roof must be between 10 and 200 cm above the ceiling.", String(Math.round((x.roof.up || 0.2) * 100))); this.before(); this.krAssignRoof(k, "up", r2(n / 100)); }
    else if (f.startsWith("edge-")) {
      const r = edgeChange(x.roof.edge || null, f.slice(5), t.value); if (r.error) { t.setAttribute("aria-invalid", "true"); this.notify(r.error, true); return true; }
      const { edge, ...roof } = this.krValues(k).roof; this.before(); if (r.edge) this.krAssignRoof(k, "edge", r.edge); else k.roof = roof;
      this.after(""); this.drawSide(); this.dlg?.querySelector?.("#" + t.id)?.focus({ preventScroll: true }); this.notify(r.edge ? say("The edge of the roof is changed.") : say("The roof has no edge.")); return true;
    }
    this.after(""); return true;
  },

  krPoint(p) {
    if (this.krMode === "plot") return this.outdoorPoint(p);
    if (this.krNew && this.krNew.type) { this.krPutAt(p); return true; }
    if (this.krMode !== "roof") return false;
    const k = this.plan.bodyList.slice().reverse().find((q) => { const b = this.krDrawer(q); return b && p[0] >= b[0] && p[0] <= b[2] && p[1] >= b[1] && p[1] <= b[3]; });
    if (this.krPart) { this.krAddPart(k, p); return true; }
    if (k) { this.kr = k.id; this.drawSide(); this.draw(); this.modeKey(say("{a} selected.", { a: this.krName(k) }), true); }
    return true;
  },
  krAddPart(k, p) {
    const type = this.krPart, [nameLabel, b, d] = PARTS[type];
    if (!k) return this.notify("Tap inside a roof.", true);
    if (!isSloping(this.krValues(k).roof.form)) return this.notify("Choose a roof that slopes first.", true);
    const now = k.roof.parts || []; if (now.length >= 12) return this.notify("At most 12 parts on a roof.", true);
    this.before(); this.kr = k.id; this.krPart = null;
    this.krAssignRoof(k, "parts", [...now, { id: this.newItemId("d", now), type, x: r2(p[0]), z: r2(p[1]), b, d }]); this.after(say("{a} added.", { a: nameLabel }));
  },
  krPutAt(p) {
    const type = this.krNew.type, [nameLabel, th, form, slope, open, B0, D0] = TYPES[type], pl = this.plan;
    const fB = num((this.dlg.querySelector("#rtkb") || {}).value), fD = num((this.dlg.querySelector("#rtkd") || {}).value), B = Number.isFinite(fB) ? fB : B0, D = Number.isFinite(fD) ? fD : D0;
    if (!(B >= 1 && B <= 100 && D >= 1 && D <= 100)) return this.notify("Width and depth must be between 1 and 100 metres.", true);
    if (pl.wallList.length + 4 > LIMIT.wallList) return this.notify(say("At most {n} walls.", { n: LIMIT.wallList }), true);
    this.before();
    const id = this.newItemId("k", pl.bodyList), x0 = r2(p[0]), z0 = r2(p[1]), x1 = r2(x0 + B), z1 = r2(z0 + D);
    const k = normBody({ type, ceilHeight: th, open, roof: { form, slope, slopeDir: form === "monoPitch" ? fallAway([x0, z0, x1, z1], pl.wallList) : 0 } }, id);
    pl.bodyList = [...pl.bodyList, k]; this.kr = id; this.krNew = null;
    const hrn = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
    const before = pl.wallList.filter((w) => (w.storey || 0) === this.storey && !arcOf(w));   // a straight side cannot share a round wall
    let shared = 0;
    for (let i = 0; i < 4; i++) {
      const a = hrn[i], b = hrn[(i + 1) % 4], l = Math.abs(a[1] - b[1]) < 1e-6 ? 0 : 1, c = 1 - l;
      let pieces = [[Math.min(a[l], b[l]), Math.max(a[l], b[l])]];
      for (const w of before) {
        if (Math.abs(w.a[c] - w.b[c]) > 0.05 || Math.abs(w.a[c] - a[c]) > 0.26) continue;
        const s = Math.min(w.a[l], w.b[l]), e = Math.max(w.a[l], w.b[l]);
        pieces = pieces.flatMap(([p0, p1]) => { const o = Math.min(p1, e) - Math.max(p0, s); if (o <= 0.05) return [[p0, p1]]; shared += o; return [[p0, s], [e, p1]].filter(([u, v]) => v - u > 0.3); });
      }
      for (const [p0, p1] of pieces) { const q = l === 0 ? [[p0, a[1]], [p1, a[1]]] : [[a[0], p0], [a[0], p1]]; this.addWall(q[0], q[1]); }
    }
    let room = null;
    if (!open) { const taken = new Set(pl.room.map((r) => r.nameLabel)); let n = nameLabel, i = 2; while (taken.has(n)) n = `${nameLabel} ${i++}`; room = this.addRoom(hrn, n); }
    this.selected = room ? { type: "room", id: room.id } : null; this.krLast = room ? room.id : null; this.adapt();
    this.after(shared > 0.05 ? say("{a} is connected to an existing wall along {b} m.", { a: nameLabel, b: number(shared, 1) }) : say("{a} added, {b} × {c} m.", { a: nameLabel, b: number(B, 1), c: number(D, 1) }));
  },
};
