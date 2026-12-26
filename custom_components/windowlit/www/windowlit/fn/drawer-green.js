

import { esc, number } from "../overview.js";
import { DRAWING_COLOR as RF } from "./style.js";
import { OUTDOOR } from "./planbuild.js";
import { MATERIAL } from "./planbuild-ground.js";
import { say, byName } from "./lang.js";
import { KERB_LINE, kerbChange, kerbHtml, newKerb } from "./drawer-edges.js";

const LINE = {
  fence: ["Fence", 1.1, MATERIAL.wood.c, [12, 4]], hedge: ["Hedge", 1.2, MATERIAL.hedge.c, []], masonry: ["Wall", 0.6, MATERIAL.masonry.c, []],
  privacyScreen: ["Privacy screen", 1.8, MATERIAL.wood.c, [20, 3]], lightString: ["Light string", 2.3, "#d9a21b", [2, 7]],
  kerb: KERB_LINE,
};

const CIRCULAR = '<circle cx="12" cy="9" r="7"/><path d="M11 15h2v7h-2z"/>', TIP = '<path d="M12 2l7 15H5z"/><path d="M11 17h2v5h-2z"/>';
const SPECIES = {
  pine: ["Pine", 12, TIP], spruce: ["Spruce", 10, TIP], birch: ["Birch", 12, CIRCULAR], rowan: ["Rowan", 6, CIRCULAR], maple: ["Maple", 9, CIRCULAR],
  young: ["Young tree", 3, CIRCULAR], thuja: ["Thuja", 2, TIP], shrub: ["Shrub", 1.2, '<ellipse cx="12" cy="15" rx="9" ry="7"/>'],
};
export const num = (v) => { const s = String(v == null ? "" : v).replace(",", ".").replace("−", "-").trim(), n = Number(s); return s && Number.isFinite(n) ? n : NaN; };
export const r2 = (x) => Math.round(x * 100) / 100;
export const lengthM = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const points = (s) => String(s).split("\n").filter((r) => r.trim()).map((r) => r.split(";").map(num));
const valid = (p, n) => (p.length === n && p.every((v) => Math.abs(v) <= 200) ? p.map(r2) : null);
export const readLine = (s, min = 2) => { const p = points(s).map((q) => valid(q, 2)); return p.length >= min && p.length <= 64 && p.every(Boolean) ? p : null; };
const one = (s) => { const p = points(s); return p.length === 1 ? valid(p[0], 2) : null; };
export const text = (p) => p.map((q) => `${number(q[0], 2)}; ${number(q[1], 2)}`).join("\n");
export const choice = (itemList, now) => itemList.map(([x, n]) => `<option value="${esc(x)}"${x === now ? " selected" : ""}>${esc(n)}</option>`).join("");

const TREE_LAMPS = 8;   // as many as planbuild-ground.js keeps
export const GREENERY_TOOLS = [["tlinje", "Fence and hedge"], ["ttrad", "Tree"], ["thojd", "Height"]];

export const greeneryMethods = {
  greeneryLine() { return this._lineSort || "fence"; },
  greenerySpecies() { return this._treeSpecies || "birch"; },
  greeneryHa(domain, now) {
    const s = ((this.k._hassLive || this.k._hass) || {}).states || {};
    const ids = Object.keys(s).filter((id) => id.startsWith(domain + ".") && (domain === "light" || (s[id].attributes || {}).device_class === "moisture" || /soil|jordfukt|vaxt|plant/.test(id)));
    if (now && !ids.includes(now)) ids.push(now);
    return [["", domain === "light" ? "No lamp" : "No sensor"], ...ids.map((id) => [id, ((s[id] && s[id].attributes) || {}).friendly_name || id]).sort((a, b) => byName(a[1], b[1]))];
  },

  greeneryPanel(v) {
    const chips = (now, itemList, kr) => itemList.map(([x, n, icon]) => `<button type="button" class="rtk" data-kr="outdoor:${kr}:${x}" aria-pressed="${x === now}">${icon}${n}</button>`).join("");
    if (v === "tlinje") {
      const s = this.greeneryLine();
      return `<div class="rtsorter" role="group" aria-label="Kind of line">${chips(s, Object.entries(LINE).map(([x, l]) => [x, l[0], `<i style="background:${l[2]}"></i>`]), "line")}</div>
        <p class="rthj">Tap along the line, point by point. Finish with Enter or tap the last point again.</p>
        ${s === "lightString" ? `<p class="rthj">Pick the lamp in the list afterwards. Without a lamp the string is not shown in 3D.</p>` : ""}`;
    }
    if (v === "ttrad") {
      return `<div class="rtsorter" role="group" aria-label="Tree species">${chips(this.greenerySpecies(), Object.entries(SPECIES).map(([x, a]) => [x, a[0], `<svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true">${a[2]}</svg>`]), "species")}</div>
        <p class="rthj">Tap where the tree stands. Change height, crown and plant sensor in the list.</p>`;
    }
    if (v === "thojd") {
      return `<label for="rtug-h">The ground here is (metres above the house)<input id="rtug-h" data-ute="gmark:" inputmode="decimal" value="${esc(number(this._groundH == null ? 0.5 : this._groundH, 2))}" autocomplete="off"></label>
        <p class="rthj">Type the height, then tap the point. Lower ground is written with minus.</p>`;
    }
    return "";
  },
  greeneryCount() { const p = this.plan; return say("{a} lines, {b} trees, {c} heights", { a: (p.lines || []).length, b: (p.tree || []).length, c: (p.height || []).length }); },
  greeneryList(v) {
    const pl = this.plan;
    const fresh = v === "tlinje" ? `<label for="rtug-ny">New line: points (x; y in metres, one per line)<textarea id="rtug-ny" rows="3"></textarea></label><button type="button" class="rtk" data-kr="outdoor:fresh">${esc(say("Add {a}", { a: say(LINE[this.greeneryLine()][0]).toLowerCase() }))}</button>`
      : v === "ttrad" || v === "thojd" ? `<label for="rtug-ny">${esc(say(v === "ttrad" ? "New tree: place (x; y in metres)" : "New height point: place (x; y in metres)"))}<input id="rtug-ny" autocomplete="off"></label><button type="button" class="rtk" data-kr="outdoor:fresh">${esc(say("Add {a}", { a: say(v === "ttrad" ? SPECIES[this.greenerySpecies()][0] : "Height point").toLowerCase() }))}</button>` : "";
    const field = (id, label, outdoor, varde) => `<label for="${id}">${label}<input id="${id}" data-ute="${outdoor}" inputmode="decimal" value="${esc(varde)}" autocomplete="off"></label>`;
    const lines = (pl.lines || []).map((l, i) => {
      const nameLabel = `${say((LINE[l.sort] || LINE.fence)[0])} ${i + 1}`;
      return `<div class="rtpost" role="group" aria-label="${nameLabel}">${field(`rtug-lh-${i}`, esc(say("{a}: height (m)", { a: nameLabel })), `glh:${i}`, number(l.h || LINE[l.sort][1], 2))}
        ${l.sort === "lightString" ? `<label for="rtug-le-${i}">Lamp in HA<select id="rtug-le-${i}" data-ute="gle:${i}">${choice(this.greeneryHa("light", l.ent), l.ent || "")}</select></label>` : ""}
        ${l.sort === "kerb" ? kerbHtml(l, i, nameLabel) : ""}
        <details class="rthorn"${this.fold(`p-${l.id}`)}><summary>Points</summary><textarea id="rtug-lp-${i}" aria-label="${esc(say("{a}: points", { a: nameLabel }))}" data-ute="glp:${i}" rows="3">${esc(text(l.p))}</textarea></details><button type="button" class="rtk" data-kr="outdoor:gbort:lines.${i}">${esc(say("Remove {a}", { a: nameLabel.toLowerCase() }))}</button></div>`;
    }).join("");
    const tree = (pl.tree || []).map((t, i) => {
      const nameLabel = `${say((SPECIES[t.species] || SPECIES.young)[0])} ${i + 1}`;
      return `<div class="rtpost" role="group" aria-label="${nameLabel}"><div class="rtpar">${field(`rtug-th-${i}`, esc(say("{a}: height (m)", { a: nameLabel })), `gth:${i}`, number(t.h, 1))}${field(`rtug-tr-${i}`, "Crown width (m)", `gtr:${i}`, t.r ? number(t.r * 2, 1) : "")}</div>
        <label for="rtug-tn-${i}">Name (optional)<input id="rtug-tn-${i}" data-ute="gtn:${i}" maxlength="60" value="${esc(t.nameLabel || "")}" autocomplete="off"></label>
        ${this.treeLamps(t, i)}
        ${this.treePlant(t, i)}
        ${field(`rtug-tp-${i}`, "Place (x; y in metres)", `gtp:${i}`, text([[t.x, t.z]]))}<button type="button" class="rtk" data-kr="outdoor:gbort:tree.${i}">${esc(say("Remove {a}", { a: nameLabel.toLowerCase() }))}</button></div>`;
    }).join("");
    const height = (pl.height || []).map((h, i) => `<div class="rtpost" role="group" aria-label="${esc(say("Height point {n}", { n: i + 1 }))}">${field(`rtug-hh-${i}`, esc(say("Height point {n} ({a}): metres above the house", { n: i + 1, a: `${number(h.x, 1)}; ${number(h.z, 1)}` })), `ghh:${i}`, number(h.h, 2))}
      <button type="button" class="rtk" data-kr="outdoor:gbort:height.${i}">${esc(say("Remove height point {n}", { n: i + 1 }))}</button></div>`).join("");
    return fresh + lines + tree + height;
  },

  /** What a tree is in the plant list: one of the home's own plants that no other tree is, or a sensor in its soil. */
  treePlant(t, i) {
    const own = this.k?._alwaysReg?.plants || [], taken = new Set((this.plan.tree || []).filter((x) => x !== t).map((x) => x.ent)), mine = own.some((v) => v.id === t.ent);
    const plants = own.filter((v) => !taken.has(v.id)).map((v) => [v.id, [v.type, v.nameLabel].filter(Boolean).join(" ") || v.id]).sort((a, b) => byName(a[1], b[1]));
    const sensors = this.greeneryHa("sensor", mine ? null : t.ent), l = plants.length ? [["", say("Not chosen")], ...plants, ...sensors.slice(1)] : sensors;
    return `<label for="rtug-te-${i}">${esc(say(plants.length ? "The plant, or a sensor in the soil" : "Plant sensor"))}<select id="rtug-te-${i}" data-ute="gte:${i}">${choice(l, t.ent || "")}</select></label>`;
  },
  /** The lamps that light a tree: each one by name with a button that takes it away, and a list to add from. */
  treeLamps(t, i) {
    const own = t.lamps || [], all = this.greeneryHa("light", null), name = (id) => (all.find(([x]) => x === id) || [])[1] || id, left = all.filter(([x]) => !own.includes(x)).map(([x, n]) => [x, x ? n : say("Choose a lamp")]);
    return own.map((id, k) => `<button type="button" class="rtk" data-kr="outdoor:gtlbort:${i}.${k}">${esc(say("Remove {a}", { a: name(id) }))}</button>`).join("")
      + (own.length < TREE_LAMPS && left.length > 1 ? `<label for="rtug-tl-${i}">${own.length ? "One more lamp at the tree" : "Lamp at the tree"}<select id="rtug-tl-${i}" data-ute="gtl:${i}">${choice(left, "")}</select></label>` : "");
  },
  greeneryClick(a, v) {
    const again = (kr) => { this.drawSide(); const b = this.dlg.querySelector(`[data-kr="outdoor:${kr}:${v}"]`); if (b) b.focus(); };
    if (a === "line") { this._lineSort = v; this.roomP = null; again("line"); this.draw(); return true; }
    if (a === "species") { this._treeSpecies = v; again("species"); return true; }
    if (a === "fresh") {
      const f = this.dlg.querySelector("#rtug-ny"), s = f ? f.value : "";
      if (this.tools === "tlinje") { const p = readLine(s); if (!p) this.notify("Enter at least two points, one per line, as x; y in metres.", true); else this.greeneryAddLine(p); return true; }
      const p = one(s); if (!p) this.notify("Enter the position as x; y in metres.", true); else if (this.tools === "ttrad") this.greeneryAddTree(p); else this.greeneryAddHeight(p);
      return true;
    }
    if (a === "gtlbort") {
      const [i, k] = v.split(".").map(Number), t = (this.plan.tree || [])[i]; if (!t || !(t.lamps || [])[k]) return true;
      this.before(); t.lamps = t.lamps.filter((_, n) => n !== k); this.outdoorNewItem(); this.notify("Removed. You can undo it."); const f = this.dlg?.querySelector(`#rtug-tl-${i}`); if (f) f.focus({ preventScroll: true }); return true;
    }
    if (a === "gbort") {
      const [itemList, i] = v.split("."), pl = this.plan;
      this.before(); pl[itemList] = (pl[itemList] || []).filter((_, k) => k !== Number(i)); this.outdoorNewItem(); this.notify("Removed. You can undo it."); return true;
    }
    return false;
  },
  greeneryOthers(a, i, t) {
    const pl = this.plan, error = (s) => { this.notify(s, true); this.drawSide(); return true; };
    if (a === "gmark") { const n = num(t.value); if (!(n >= -10 && n <= 10)) return error("The height must be between −10 and 10 metres."); this._groundH = r2(n); return true; }
    const itemList = a[1] === "l" ? pl.lines : a[1] === "t" ? pl.tree : pl.height, x = (itemList || [])[Number(i)]; if (!x) return true;
    let fresh;
    if (a === "glp") { const p = readLine(t.value); if (!p) return error("Enter at least two points, one per line, as x; y in metres."); fresh = { p }; }
    else if (/^gl[hwcs]$/.test(a) && x.sort === "kerb") { const r = kerbChange(a, t.value); if (r.error) return error(r.error); fresh = r.fresh; }
    else if (a === "glh") { const n = num(t.value); if (!(n >= 0.2 && n <= 3)) return error("The height must be between 0.2 and 3 metres."); fresh = { h: r2(n) }; }
    else if (a === "gle" || a === "gte") fresh = { ent: t.value || null };
    else if (a === "gtl") { const own = x.lamps || []; if (!t.value || own.includes(t.value) || own.length >= TREE_LAMPS) return true; fresh = { lamps: [...own, t.value] }; }
    else if (a === "gtn") fresh = { nameLabel: t.value.trim().slice(0, 60) };
    else if (a === "gth") { const n = num(t.value); if (!(n >= 0.5 && n <= 30)) return error("The tree height must be between 0.5 and 30 metres."); fresh = { h: r2(n) }; }
    else if (a === "gtr") { const n = t.value.trim() ? num(t.value) : 0; if (!(n === 0 || (n >= 0.4 && n <= 20))) return error("The crown width must be between 0.4 and 20 metres, or empty."); fresh = { r: r2(n / 2) }; }
    else if (a === "gtp") { const p = one(t.value); if (!p) return error("Enter the position as x; y in metres."); fresh = { x: p[0], z: p[1] }; }
    else if (a === "ghh") { const n = num(t.value); if (!(n >= -10 && n <= 10)) return error("The height must be between −10 and 10 metres."); fresh = { h: r2(n) }; }
    else return false;
    this.before(); Object.assign(x, fresh); this.outdoorNewItem(); return true;
  },
  greeneryAddLine(p) {
    const pl = this.plan, itemList = pl.lines || [], sort = this.greeneryLine();
    if (itemList.length >= OUTDOOR.lines) { this.modeKey(say("At most {n} lines.", { n: OUTDOOR.lines }), true); return; }
    this.before(); this.roomP = null;
    pl.lines = [...itemList, { id: this.newItemId("l", itemList), sort, p, h: LINE[sort][1], ent: null, ...(sort === "kerb" ? newKerb() : {}) }];
    const m = p.slice(1).reduce((n, q, i) => n + lengthM(p[i], q), 0);
    this.outdoorNewItem(); this.modeKey(`${say(LINE[sort][0])}: ${number(m, 1)} m.`, true);
  },
  greeneryAddTree([x, z]) {
    const pl = this.plan, itemList = pl.tree || [], species = this.greenerySpecies();
    if (itemList.length >= OUTDOOR.tree) { this.modeKey(say("At most {n} trees.", { n: OUTDOOR.tree }), true); return; }
    this.before(); pl.tree = [...itemList, { species, x, z, h: SPECIES[species][1], r: 0, nameLabel: "", ent: null }];
    this.outdoorNewItem(); this.modeKey(say("{a} at {b}.", { a: say(SPECIES[species][0]), b: `${number(x, 1)}; ${number(z, 1)}` }), true);
  },
  greeneryAddHeight([x, z]) {
    const pl = this.plan, itemList = pl.height || [], h = this._groundH == null ? 0.5 : this._groundH, i = itemList.findIndex((q) => lengthM([q.x, q.z], [x, z]) < 0.5);
    if (i < 0 && itemList.length >= OUTDOOR.height) { this.modeKey(say("At most {n} heights.", { n: OUTDOOR.height }), true); return; }
    this.before(); pl.height = i < 0 ? [...itemList, { x, z, h }] : itemList.map((q, k) => (k === i ? { ...q, h } : q));
    this.outdoorNewItem(); this.modeKey(say("The ground at {a} lies {b} m above the house.", { a: `${number(x, 1)}; ${number(z, 1)}`, b: number(h, 2) }), true);
  },
  greeneryPoint(p) {
    if (this.tools === "ttrad") { this.greeneryAddTree(p.map(r2)); return true; }
    if (this.tools === "thojd") { this.greeneryAddHeight(p.map(r2)); return true; }
    const R = this.roomP, q = p.map(r2);
    if (R && R.length >= 2 && lengthM(q, R[R.length - 1]) < 0.15) { this.greeneryAddLine(R); return true; }
    if (R && R.length >= 3 && lengthM(q, R[0]) < 0.15) { this.greeneryAddLine([...R, R[0].slice()]); return true; }
    if (R && R.length >= 63) { this.modeKey("At most 64 points.", true); return true; }
    if (R && lengthM(q, R[R.length - 1]) < 0.01) return true;
    (this.roomP ||= []).push(q); this.drawSide(); this.draw();
    this.modeKey(say("Point {n}: {a}.", { n: this.roomP.length, a: `${number(q[0], 2)}; ${number(q[1], 2)}` }), true);
    return true;
  },
  greeneryClose() {
    if (!this.roomP || this.roomP.length < 2) { this.modeKey("A line needs at least two points.", true); return; }
    this.greeneryAddLine(this.roomP);
  },

  greeneryDraw(x, label) {
    const pl = this.plan, s = this.view.s;
    for (const l of pl.lines || []) {
      const [nameLabel, , colour, dash] = LINE[l.sort] || LINE.fence;
      x.strokeStyle = colour; x.lineWidth = l.sort === "hedge" ? Math.max(8, 0.6 * s) : l.sort === "masonry" ? 7 : l.sort === "kerb" ? Math.max(3, (l.w || 0.12) * s) : 4; x.setLineDash(dash); if (l.colour) x.strokeStyle = l.colour;
      x.beginPath(); l.p.forEach((q, i) => { const [a, b] = this.toSk(q); i ? x.lineTo(a, b) : x.moveTo(a, b); }); x.stroke(); x.setLineDash([]);
      label(nameLabel, l.p.slice(0, 2));
    }
    for (const t of pl.tree || []) {
      const species = SPECIES[t.species] || SPECIES.young, [a, b] = this.toSk([t.x, t.z]), r = Math.max(7, (t.r || Math.min(3, t.h * 0.22)) * s);
      x.globalAlpha = 0.7; x.fillStyle = MATERIAL.hedge.c; x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); x.globalAlpha = 1;
      x.strokeStyle = RF.text; x.lineWidth = 1.5; x.beginPath(); x.arc(a, b, r, 0, 7); x.stroke(); x.beginPath(); x.arc(a, b, 2, 0, 7); x.stroke();
      if (r > 14) label(species[0], [[t.x, t.z]]);
    }
    for (const h of pl.height || []) {
      const [a, b] = this.toSk([h.x, h.z]);
      x.strokeStyle = RF.text; x.lineWidth = 2; x.beginPath(); x.moveTo(a - 6, b); x.lineTo(a + 6, b); x.moveTo(a, b - 6); x.lineTo(a, b + 6); x.stroke();
      label(`${h.h > 0 ? "+" : ""}${number(h.h, 1)} m`, [[h.x, h.z + 16 / s]]);
    }
  },
};
