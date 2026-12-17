// Husritarens Tomten, del 2 (HB-2, DESIGN-HUSBYGGE-P1 5.4): staket/häck/mur/insynsskydd/ljusslinga, träd och markens höjd.
// Blandas in av ritare-ute.js. Data: plan.linjer = [{ id, sort, p, h, ent }], plan.trad = [{ art, x, z, h, r, namn, ent }], plan.hojd = [{ x, z, h }].
import { esc, number } from "../oversikt.js";
import { DRAWING_COLOR as RF } from "./stil.js";
import { OUTDOOR } from "./planbygge.js";
import { MATERIAL } from "./planbygge-mark.js";

// sort: namn, höjd från början (m), färg i ritningen, streckmönster (färg aldrig ensam bärare)
const LINE = {
  fence: ["Staket", 1.1, MATERIAL.wood.c, [12, 4]], hedge: ["Häck", 1.2, MATERIAL.hedge.c, []], masonry: ["Mur", 0.6, MATERIAL.masonry.c, []],
  privacyScreen: ["Insynsskydd", 1.8, MATERIAL.wood.c, [20, 3]], lightString: ["Ljusslinga", 2.3, "#d9a21b", [2, 7]],
};
// art: namn, höjd från början (m), ikon
const CIRCULAR = '<circle cx="12" cy="9" r="7"/><path d="M11 15h2v7h-2z"/>', TIP = '<path d="M12 2l7 15H5z"/><path d="M11 17h2v5h-2z"/>';
const SPECIES = {
  pine: ["Tall", 12, TIP], spruce: ["Gran", 10, TIP], birch: ["Björk", 12, CIRCULAR], rowan: ["Rönn", 6, CIRCULAR], maple: ["Lönn", 9, CIRCULAR],
  young: ["Ungt träd", 3, CIRCULAR], thuja: ["Tuja", 2, TIP], shrub: ["Buske", 1.2, '<ellipse cx="12" cy="15" rx="9" ry="7"/>'],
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

export const GREENERY_TOOLS = [["tlinje", "Staket och häck"], ["ttrad", "Träd"], ["thojd", "Höjd"]];

export const greeneryMethods = {
  greeneryLine() { return this._lineSort || "fence"; },
  greenerySpecies() { return this._treeSpecies || "birch"; },
  greeneryHa(domain, now) {   // [entitet, namn] för lamporna respektive växtsensorerna i HA
    const s = ((this.k._hassLive || this.k._hass) || {}).states || {};
    const ids = Object.keys(s).filter((id) => id.startsWith(domain + ".") && (domain === "light" || (s[id].attributes || {}).device_class === "moisture" || /soil|jordfukt|vaxt|plant/.test(id)));
    if (now && !ids.includes(now)) ids.push(now);
    return [["", domain === "light" ? "Ingen lampa" : "Ingen sensor"], ...ids.map((id) => [id, ((s[id] && s[id].attributes) || {}).friendly_name || id]).sort((a, b) => a[1].localeCompare(b[1], "sv"))];
  },

  // ---------- panelen ----------
  greeneryPanel(v) {
    const chips = (now, itemList, kr) => itemList.map(([x, n, icon]) => `<button type="button" class="rtk" data-kr="outdoor:${kr}:${x}" aria-pressed="${x === now}">${icon}${n}</button>`).join("");
    if (v === "tlinje") {
      const s = this.greeneryLine();
      return `<div class="rtsorter" role="group" aria-label="Sorts linje">${chips(s, Object.entries(LINE).map(([x, l]) => [x, l[0], `<i style="background:${l[2]}"></i>`]), "line")}</div>
        <p class="rthj">Tryck längs linjen, punkt för punkt. Avsluta med Enter eller ett tryck till på sista punkten.</p>
        ${s === "lightString" ? `<p class="rthj">Välj lampa i listan efteråt. Utan lampa syns slingan inte i 3D.</p>` : ""}`;
    }
    if (v === "ttrad") {
      return `<div class="rtsorter" role="group" aria-label="Trädart">${chips(this.greenerySpecies(), Object.entries(SPECIES).map(([x, a]) => [x, a[0], `<svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true">${a[2]}</svg>`]), "species")}</div>
        <p class="rthj">Tryck där trädet står. Höjd, krona och växtsensor ändrar du i listan.</p>`;
    }
    if (v === "thojd") {
      return `<label for="rtug-h">Marken här ligger (meter över huset)<input id="rtug-h" data-ute="gmark:" inputmode="decimal" value="${esc(number(this._groundH == null ? 0.5 : this._groundH, 2))}" autocomplete="off"></label>
        <p class="rthj">Skriv höjden och tryck sedan på punkten. Lägre mark skrivs med minus.</p>`;
    }
    return "";
  },
  greeneryCount() { const p = this.plan; return `${(p.lines || []).length} linjer, ${(p.tree || []).length} träd, ${(p.height || []).length} höjder`; },
  greeneryList(v) {
    const pl = this.plan;
    const fresh = v === "tlinje" ? `<label for="rtug-ny">Ny linje: punkter (x; y i meter, ett per rad)<textarea id="rtug-ny" rows="3"></textarea></label><button type="button" class="rtk" data-kr="outdoor:fresh">Lägg till ${LINE[this.greeneryLine()][0].toLowerCase()}</button>`
      : v === "ttrad" || v === "thojd" ? `<label for="rtug-ny">${v === "ttrad" ? "Nytt träd" : "Ny höjdpunkt"}: plats (x; y i meter)<input id="rtug-ny" autocomplete="off"></label><button type="button" class="rtk" data-kr="outdoor:fresh">Lägg till ${v === "ttrad" ? SPECIES[this.greenerySpecies()][0].toLowerCase() : "höjdpunkt"}</button>` : "";
    const field = (id, label, outdoor, varde) => `<label for="${id}">${label}<input id="${id}" data-ute="${outdoor}" inputmode="decimal" value="${esc(varde)}" autocomplete="off"></label>`;
    const lines = (pl.lines || []).map((l, i) => {
      const nameLabel = `${(LINE[l.sort] || LINE.fence)[0]} ${i + 1}`;
      return `<div role="group" aria-label="${nameLabel}">${field(`rtug-lh-${i}`, `${nameLabel}: höjd (m)`, `glh:${i}`, number(l.h || LINE[l.sort][1], 2))}
        ${l.sort === "lightString" ? `<label for="rtug-le-${i}">Lampa i HA<select id="rtug-le-${i}" data-ute="gle:${i}">${choice(this.greeneryHa("light", l.ent), l.ent || "")}</select></label>` : ""}
        <label for="rtug-lp-${i}">Punkter<textarea id="rtug-lp-${i}" data-ute="glp:${i}" rows="3">${esc(text(l.p))}</textarea></label><button type="button" class="rtk" data-kr="ute:gbort:linjer.${i}">Ta bort ${nameLabel.toLowerCase()}</button></div>`;
    }).join("");
    const tree = (pl.tree || []).map((t, i) => {
      const nameLabel = `${(SPECIES[t.species] || SPECIES.young)[0]} ${i + 1}`;
      return `<div role="group" aria-label="${nameLabel}"><div class="rtpar">${field(`rtug-th-${i}`, `${nameLabel}: höjd (m)`, `gth:${i}`, number(t.h, 1))}${field(`rtug-tr-${i}`, "Kronbredd (m)", `gtr:${i}`, t.r ? number(t.r * 2, 1) : "")}</div>
        <label for="rtug-te-${i}">Växtsensor<select id="rtug-te-${i}" data-ute="gte:${i}">${choice(this.greeneryHa("sensor", t.ent), t.ent || "")}</select></label>
        ${field(`rtug-tp-${i}`, "Plats (x; y i meter)", `gtp:${i}`, text([[t.x, t.z]]))}<button type="button" class="rtk" data-kr="ute:gbort:trad.${i}">Ta bort ${nameLabel.toLowerCase()}</button></div>`;
    }).join("");
    const height = (pl.height || []).map((h, i) => `<div role="group" aria-label="Höjdpunkt ${i + 1}">${field(`rtug-hh-${i}`, `Höjdpunkt ${i + 1} (${number(h.x, 1)}; ${number(h.z, 1)}): meter över huset`, `ghh:${i}`, number(h.h, 2))}
      <button type="button" class="rtk" data-kr="ute:gbort:hojd.${i}">Ta bort höjdpunkt ${i + 1}</button></div>`).join("");
    return fresh + lines + tree + height;
  },

  // ---------- klick, fält och punkter ----------
  greeneryClick(a, v) {
    const again = (kr) => { this.drawSide(); const b = this.dlg.querySelector(`[data-kr="outdoor:${kr}:${v}"]`); if (b) b.focus(); };
    if (a === "line") { this._lineSort = v; this.roomP = null; again("line"); this.draw(); return true; }
    if (a === "species") { this._treeSpecies = v; again("species"); return true; }
    if (a === "fresh") {
      const f = this.dlg.querySelector("#rtug-ny"), s = f ? f.value : "";
      if (this.tools === "tlinje") { const p = readLine(s); if (!p) this.notify("Skriv minst två punkter, en per rad, som x; y i meter.", true); else this.greeneryAddLine(p); return true; }
      const p = one(s); if (!p) this.notify("Skriv platsen som x; y i meter.", true); else if (this.tools === "ttrad") this.greeneryAddTree(p); else this.greeneryAddHeight(p);
      return true;
    }
    if (a === "gbort") {
      const [itemList, i] = v.split("."), pl = this.plan;
      this.before(); pl[itemList] = (pl[itemList] || []).filter((_, k) => k !== Number(i)); this.outdoorNewItem(); this.notify("Borttagen. Det går att ångra."); return true;
    }
    return false;
  },
  greeneryOthers(a, i, t) {
    const pl = this.plan, error = (s) => { this.notify(s, true); this.drawSide(); return true; };
    if (a === "gmark") { const n = num(t.value); if (!(n >= -10 && n <= 10)) return error("Höjden ska vara mellan −10 och 10 meter."); this._groundH = r2(n); return true; }
    const itemList = a[1] === "l" ? pl.lines : a[1] === "t" ? pl.tree : pl.height, x = (itemList || [])[Number(i)]; if (!x) return true;
    let fresh;
    if (a === "glp") { const p = readLine(t.value); if (!p) return error("Skriv minst två punkter, en per rad, som x; y i meter."); fresh = { p }; }
    else if (a === "glh") { const n = num(t.value); if (!(n >= 0.2 && n <= 3)) return error("Höjden ska vara mellan 0,2 och 3 meter."); fresh = { h: r2(n) }; }
    else if (a === "gle" || a === "gte") fresh = { ent: t.value || null };
    else if (a === "gth") { const n = num(t.value); if (!(n >= 0.5 && n <= 30)) return error("Trädets höjd ska vara mellan 0,5 och 30 meter."); fresh = { h: r2(n) }; }
    else if (a === "gtr") { const n = t.value.trim() ? num(t.value) : 0; if (!(n === 0 || (n >= 0.4 && n <= 20))) return error("Kronbredden ska vara mellan 0,4 och 20 meter, eller tom."); fresh = { r: r2(n / 2) }; }
    else if (a === "gtp") { const p = one(t.value); if (!p) return error("Skriv platsen som x; y i meter."); fresh = { x: p[0], z: p[1] }; }
    else if (a === "ghh") { const n = num(t.value); if (!(n >= -10 && n <= 10)) return error("Höjden ska vara mellan −10 och 10 meter."); fresh = { h: r2(n) }; }
    else return false;
    this.before(); Object.assign(x, fresh); this.outdoorNewItem(); return true;
  },
  greeneryAddLine(p) {
    const pl = this.plan, itemList = pl.lines || [], sort = this.greeneryLine();
    if (itemList.length >= OUTDOOR.lines) { this.modeKey(`Högst ${OUTDOOR.lines} linjer.`, true); return; }
    this.before(); this.roomP = null;
    pl.lines = [...itemList, { id: this.newItemId("l", itemList), sort, p, h: LINE[sort][1], ent: null }];
    const m = p.slice(1).reduce((n, q, i) => n + lengthM(p[i], q), 0);
    this.outdoorNewItem(); this.modeKey(`${LINE[sort][0]}: ${number(m, 1)} m.`, true);
  },
  greeneryAddTree([x, z]) {
    const pl = this.plan, itemList = pl.tree || [], species = this.greenerySpecies();
    if (itemList.length >= OUTDOOR.tree) { this.modeKey(`Högst ${OUTDOOR.tree} träd.`, true); return; }
    this.before(); pl.tree = [...itemList, { species, x, z, h: SPECIES[species][1], r: 0, nameLabel: "", ent: null }];
    this.outdoorNewItem(); this.modeKey(`${SPECIES[species][0]} i ${number(x, 1)}; ${number(z, 1)}.`, true);
  },
  greeneryAddHeight([x, z]) {
    const pl = this.plan, itemList = pl.height || [], h = this._groundH == null ? 0.5 : this._groundH, i = itemList.findIndex((q) => lengthM([q.x, q.z], [x, z]) < 0.5);
    if (i < 0 && itemList.length >= OUTDOOR.height) { this.modeKey(`Högst ${OUTDOOR.height} höjdpunkter.`, true); return; }
    this.before(); pl.height = i < 0 ? [...itemList, { x, z, h }] : itemList.map((q, k) => (k === i ? { ...q, h } : q));
    this.outdoorNewItem(); this.modeKey(`Marken i ${number(x, 1)}; ${number(z, 1)} ligger ${number(h, 2)} m över huset.`, true);
  },
  greeneryPoint(p) {
    if (this.tools === "ttrad") { this.greeneryAddTree(p.map(r2)); return true; }
    if (this.tools === "thojd") { this.greeneryAddHeight(p.map(r2)); return true; }
    const R = this.roomP, q = p.map(r2);
    if (R && R.length >= 2 && lengthM(q, R[R.length - 1]) < 0.15) { this.greeneryAddLine(R); return true; }
    if (R && R.length >= 3 && lengthM(q, R[0]) < 0.15) { this.greeneryAddLine([...R, R[0].slice()]); return true; }   // runt om
    if (R && R.length >= 63) { this.modeKey("Högst 64 punkter.", true); return true; }
    if (R && lengthM(q, R[R.length - 1]) < 0.01) return true;
    (this.roomP ||= []).push(q); this.drawSide(); this.draw();
    this.modeKey(`Punkt ${this.roomP.length}: ${number(q[0], 2)}; ${number(q[1], 2)}.`, true);
    return true;
  },
  greeneryClose() {
    if (!this.roomP || this.roomP.length < 2) { this.modeKey("En linje behöver minst två punkter.", true); return; }
    this.greeneryAddLine(this.roomP);
  },

  // ---------- ritytan ----------
  greeneryDraw(x, label) {
    const pl = this.plan, s = this.view.s;
    for (const l of pl.lines || []) {
      const [nameLabel, , colour, dash] = LINE[l.sort] || LINE.fence;
      x.strokeStyle = colour; x.lineWidth = l.sort === "hedge" ? Math.max(8, 0.6 * s) : l.sort === "masonry" ? 7 : 4; x.setLineDash(dash);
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
