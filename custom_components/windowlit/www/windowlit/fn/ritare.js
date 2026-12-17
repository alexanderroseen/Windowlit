import { isSv } from "./sprak.js";   // HX-3d2: Husritaren på engelska
import { icon } from "./ikoner.js";   // PR3-14: ✕ som ikon
// Husritaren (GENOMGANG #6, delsteg 6a + 6b). Bara admin. Raden "Husritaren" i översikten öppnar en dialog med två flikar:
// - Rummen: namn och HA-område för husets rum. Husmodellen från Python (originalhuset): namnen i sg_namn ("rum:<grupp>",
//   "rumdel:<rum>"), områdena i sg_planritning.omraden. Ritat hus: namn och område sparas i ritningens rum.
// - Rita huset: 2D-rityta (rutnät 10 cm, vinklar snäpper var 15°, mått i meter, ångra/gör om, full tangentbordsstyrning)
//   och en listvy över väggar och rum som alternativ. Ritningen sparas i sg_planritning; "Visa det ritade huset i 3D"
//   byter modellen på alla skärmar (fn/planbygge.js bygger den i webbläsaren). Dörrar, fönster och sensorer: delsteg 6c.
// Koordinater i ritningen: x åt höger (öster), y nedåt (söder) i meter – samma som modellens x och z.
import { esc, number } from "../oversikt.js";
import { ask, closeDialog, atClose, DRAWING_COLOR as RF } from "./stil.js";   // U6a: ersätter webbläsarens bekräftelseruta
import { PLAN_KEY, LIMIT, OPENING_STD, normPlan, surface, isApartment } from "./planbygge.js";
import { doorLik, num } from "./opp-typ.js";
let planForm;   // lagringsformatet (v1/v2): laddas först när ritningen läses eller sparas
const theShape = async () => (planForm ||= (await import("./planbygge-format.js")).planForm);
import { underlayMethods, UL_CSS } from "./underlag.js";
import { vfMethods, VF_CSS } from "./vaggforslag.js";
const latestPkt = (o) => (o.tools === "wall" && o.chain ? o.chain.last : o.tools === "room" && o.roomP ? o.roomP[o.roomP.length - 1] : null);   // ritpunkten som nästa linje utgår från
// PR3-8: vektorimporten (SVG/DXF, ~29 kB) laddas när ritarens dialog ritas första gången, inte när kortet startar
let viCharging = null, viStyle = "";

const NAME_KEY = "sg_namn";
const ICON = '<svg class="ovi" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3h18v18H3zm2 2v14h6v-5h2v5h6v-8h-8V9h8V5h-6v2h-2V5z"/></svg>';
const CELL_OF = 0.1, ANGLE = 15, LAP = 14;   // rutnät (m), vinkelsnäpp (°), fångstavstånd till hörn (px)
const HIST = 100;
const AIM_DIR = (g) => ({ 0: "åt höger", 90: "nedåt", 180: "åt vänster", 270: "uppåt" }[g] || "");
const m2 = (v) => number(v, 2);
const avr = (v) => Math.round(v / CELL_OF) * CELL_OF;
const equal = (a, b) => Math.abs(a[0] - b[0]) < 1e-6 && Math.abs(a[1] - b[1]) < 1e-6;
const circular = (p) => [Math.round(p[0] * 100) / 100, Math.round(p[1] * 100) / 100];

const CSS = `
  .rtdlg{width:min(1180px,calc(100vw - 16px));max-width:none;height:calc(100vh - 16px);height:calc(100dvh - 16px);max-height:none;box-sizing:border-box;margin:auto;padding:0;border:1px solid var(--sg-kant-yta);border-radius:var(--sg-r-stor);background:var(--sg-yta-panel);color:var(--sg-text);font-size:var(--sg-fs);overflow:hidden}
  .rtdlg::backdrop{background:rgba(0,0,0,.6)}
  .rtin{display:flex;flex-direction:column;height:100%;box-sizing:border-box;padding:8px 12px 10px;gap:8px}
  .rthuv{display:flex;align-items:center;gap:8px}
  .rthuv h2{flex:1;margin:0;font-size:var(--sg-fs-l)}.rthuv h2:focus{outline:none}.rthuv h2:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:2px}
  .rtdlg button,.rtdlg select,.rtdlg input,.rtdlg textarea{font:inherit;font-size:var(--sg-fs);color:var(--sg-text)}
  .rtdlg .rtk,.rtdlg .x{border:1px solid var(--sg-kant);border-radius:var(--sg-r);background:var(--sg-kontroll)}
  .rtdlg button[aria-pressed="true"],.rtdlg [role=tab][aria-selected="true"]{background:var(--sg-aktiv);color:var(--sg-aktiv-text);border-color:var(--sg-aktiv)}
  .rtdlg button{min-height:44px;min-width:44px}
  .rtdlg button:disabled{opacity:.55;cursor:default}
  .rtdlg select,.rtdlg input,.rtdlg textarea{min-height:44px;border-radius:var(--sg-r);border:1px solid var(--sg-kant);background:var(--sg-kontroll);padding:0 8px;box-sizing:border-box;max-width:100%}
  .rtdlg textarea{padding:6px 8px;min-height:88px;width:100%}
  .rtdlg input[type=checkbox]{min-height:0;width:24px;height:24px;accent-color:var(--sg-aktiv)}
  .rtdlg :is(select,input,textarea,button):focus-visible,.rtdlg .rtcv:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:2px}
  .rtdlg [aria-invalid="true"]{border-color:var(--sg-fara-kant);box-shadow:0 0 0 2px var(--sg-fara-kant)}
  .rtflik{display:flex;gap:6px;flex-wrap:wrap}
  .rtflik [role=tab]{border:1px solid var(--sg-kant);border-radius:var(--sg-r);background:var(--sg-kontroll)}
  .rtpan{flex:1;min-height:0;overflow:auto}
  .rtpan[hidden]{display:none}
  .rtom{margin:0 0 8px;color:var(--sg-text-3);line-height:1.4;max-width:75ch}
  .rtrum{list-style:none;margin:0;padding:0;display:grid;gap:8px}
  .rtrum>li{border:1px solid var(--sg-kant);border-radius:var(--sg-r);padding:8px 10px;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:6px 12px}
  .rtrum label{display:grid;gap:3px;font-weight:600;color:var(--sg-text-2)}
  .rtrum .rtstd{font-weight:400;font-size:var(--sg-fs-s);color:var(--sg-text-3)}
  .rtrum details{grid-column:1/-1}.rtrum summary{min-height:44px;display:flex;align-items:center;cursor:pointer;color:var(--sg-text-2)}
  .rtrum summary:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:2px}
  .rtdelar{display:grid;gap:6px;grid-template-columns:repeat(auto-fill,minmax(220px,1fr))}
  .rtrad{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
  .rtrad label{display:inline-flex;align-items:center;gap:6px}
  .rtrita{display:grid;grid-template-columns:minmax(0,1fr) 320px;gap:10px;height:100%;min-height:0}
  .rtyta{display:flex;flex-direction:column;gap:6px;min-height:0}
  .rtdlg .rtcv{position:relative;inset:auto;flex:1 1 0;height:0;min-height:260px;width:100%;border-radius:var(--sg-r);border:1px solid var(--sg-kant);background:var(--sg-rityta);touch-action:none;cursor:crosshair;display:block;box-sizing:border-box}
  .rtlage{margin:0;font-size:var(--sg-fs);color:var(--sg-text-2);min-height:1.4em}
  .rtsida{overflow:auto;min-height:0;display:grid;gap:10px;align-content:start}
  .rtsida fieldset{border:1px solid var(--sg-kant);border-radius:var(--sg-r);margin:0;padding:6px 10px 10px;display:grid;gap:6px}
  .rtsida legend{font-weight:700;padding:0 4px}
  .rtsida label{display:grid;gap:3px;font-weight:600;color:var(--sg-text-2)}
  .rtsida .rtrad label{display:inline-flex}
  .rtdlg [hidden]{display:none!important}
  .rtsida{grid-template-columns:minmax(0,1fr)}
  .rtsida fieldset{min-inline-size:0}
  .rtbf>fieldset{margin-top:10px}
  .rtsida :is(input,select,textarea){min-width:0;max-width:100%;box-sizing:border-box}
  .rtvanl{display:inline-flex;align-items:center;gap:6px;font-weight:600;color:var(--sg-text-2)}
  .rtpar{display:grid;grid-template-columns:1fr 1fr;gap:6px}
  .rtsida .rtkort{display:flex;gap:10px;align-items:flex-start;min-height:44px;padding:8px 10px;margin:4px 0;border:1px solid var(--sg-kant);border-radius:var(--sg-r);cursor:pointer}
  .rtsida .rtkort.rtpa{border:2px solid var(--sg-aktiv);background:rgba(255,210,122,.10)}
  .rtkort input{width:20px;height:20px;margin-top:2px;flex:none}.rtkort b{display:block}.rtkort .rthj{display:block;margin:2px 0 0}
  .rtkort:focus-within{outline:3px solid var(--sg-fokus);outline-offset:2px}   /* UX-1: samma fokusfärg som kortets mörka tema (gult = vald) */
  .rthj{margin:0;font-size:var(--sg-fs-s);color:var(--sg-text-3);line-height:1.4}
  .rtlista{list-style:none;margin:0;padding:0;display:grid;gap:4px}
  .rtlista li{display:flex;flex-wrap:wrap;gap:6px;align-items:center;justify-content:space-between;border-bottom:1px solid var(--sg-linje);padding:2px 0}
  .rtlista li[data-vald]{background:rgba(255,210,122,.14)}
  .rtlv summary{min-height:44px;display:flex;align-items:center;cursor:pointer;font-weight:700}.rtlv summary:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:2px}
  .rtfot label{min-height:44px;cursor:pointer;display:inline-flex;align-items:center;gap:8px}
  .rtfot{display:flex;flex-wrap:wrap;gap:8px;align-items:center;border-top:1px solid var(--sg-kant-svag);padding-top:8px}
  .rtfot .rtsp{margin-left:auto}
  .rtpan>.rtfot{position:sticky;bottom:0;z-index:1;background:var(--sg-yta-panel);padding-bottom:2px}
  .rtpan>.rtrita{height:calc(100% - 64px)}
  .rtstatus{margin:0;min-height:1.4em;color:var(--sg-text-2);flex:none}
  .rtfel{color:var(--sg-fara-kant)}
  .rtkrock{flex:none;display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:0 0 8px;padding:8px 12px;border:1px solid var(--sg-aktiv);border-radius:var(--sg-r);color:var(--sg-text)}.rtkrock[hidden]{display:none}.rtkrock p{flex:1 1 16rem;margin:0}
  @media (max-width:860px){.rtrita,.rtpan>.rtrita{grid-template-columns:1fr;height:auto}.rtdlg .rtcv{flex:none;height:min(60vh,520px)}.rtrum>li{grid-template-columns:1fr}}
` + UL_CSS + VF_CSS;

const designer = {
  start(ctx) {
    this.k = ctx.card; this.admin = !!ctx.admin;
    if (!this.admin) return;
    this.buildRow();
  },
  stop() {
    this.stopped = true;
    clearTimeout(this.stm); clearTimeout(this.modeT);
    if (this.ro) this.ro.disconnect();
    this.r3Close();
    if (this.dlg) { try { if (this.dlg.open) this.dlg.close(); } catch (e) {} this.dlg.remove(); this.dlg = null; }
    if (this.admin) this.k._ovTakeAway("designer");
  },

  // ---------- raden ----------
  buildRow() {
    const r = this.k._ovRow("designer");
    r.innerHTML = `${ICON}<span class="ovt"><b>Husritaren</b> – ge rummen namn och HA-områden, eller rita ett eget hus.</span>
      <div class="ovk"><button type="button" data-rt="room" aria-haspopup="dialog">Rummen</button><button type="button" data-rt="draw" aria-haspopup="dialog">Rita huset</button></div>`;
    r.addEventListener("click", (e) => { const b = e.target.closest("button[data-rt]"); if (b) this.openUp(b.dataset.rt, b); });
  },

  // ---------- dialogen ----------
  async openUp(tab, from) {
    const k = this.k;
    this.from = from;
    this._mat ||= await import("./ritare-mat.js");   // P5c: fasad, golv och grupp
    if (!this.dlg) this.buildDialog();
    if (!isSv(k._hassLive || k._hass)) await (this.enP || (this.enP = Promise.all([import("./sprak-en.js"), import("./sprak-en-rit.js")]).then(([s, r]) => s.utoka(r.default, r.M, k.shadowRoot)).catch(() => {})));   // HX-3d2
    this.notify("");
    try { this.plan = (await theShape())(await k._readOut(PLAN_KEY)); }
    catch (e) { k._error("husritningen", e); this.plan = normPlan(k._plan); this.notify("Kunde inte läsa ritningen från HA – visar den senast kända.", true); }
    if (this.stopped) return;
    this.saved = JSON.stringify(this.drawingPart(this.plan)); this.base = this.cannon(this.plan); this.collisionAway();
    this.hist = []; this.forward = []; this.chain = null; this.roomP = null; this.selected = null; this.departure = new Set(); this.suggestion = null; this.storey = 0;
    this.mark = [0, 0]; this.view = null; this.vi = null;
    if (!this.dlg.open) { if (k._mode) k._mode.opens("designer"); this.dlg.showModal(); }   // U6a: ett verktyg i taget
    this.tab(tab);
    this.dlg.querySelector("#rth").focus();
  },
  buildDialog() {
    const d = this.dlg = document.createElement("dialog");
    d.className = "rtdlg"; d.setAttribute("aria-labelledby", "rth");
    d.innerHTML = `<style>${CSS}${viStyle}${dkStyle}${rvStyle}${krStyle}</style><div class="rtin">
      <div class="rthuv"><h2 id="rth" tabindex="-1">Husritaren</h2><button type="button" class="x" data-rt="close" aria-label="Stäng husritaren">${icon("x")}</button></div>
      <div class="rtflik" role="tablist" aria-label="Husritaren">
        <button type="button" role="tab" id="rtf-rum" aria-controls="rtp-rum" data-flik="room">Rummen</button>
        <button type="button" role="tab" id="rtf-rita" aria-controls="rtp-rita" data-flik="draw">Rita huset</button></div>
      <div class="rtpan" role="tabpanel" id="rtp-rum" aria-labelledby="rtf-rum" hidden></div>
      <div class="rtpan" role="tabpanel" id="rtp-rita" aria-labelledby="rtf-rita" hidden></div>
      <p class="rtstatus" role="status" aria-live="polite"></p></div>`;
    this.k.shadowRoot.appendChild(d);
    this.statusEl = d.querySelector(".rtstatus");
    this.collisionEl = document.createElement("div"); this.collisionEl.className = "rtkrock"; this.collisionEl.hidden = true; this.statusEl.after(this.collisionEl);
    d.addEventListener("keydown", (e) => {
      e.stopPropagation();   // kortets egna kortkommandon gäller inte i dialogen
      const z = (e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === "z", y = (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y";
      if (this.activeTab === "draw" && (z || y) && !e.target.closest("input,textarea")) { e.preventDefault(); (y || e.shiftKey) ? this.doAbout() : this.undo(); }
      if (e.target.getAttribute && e.target.getAttribute("role") === "tab" && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
        e.preventDefault(); this.tab(this.activeTab === "room" ? "draw" : "room"); d.querySelector('[role=tab][aria-selected="true"]').focus();
      }
    });
    d.addEventListener("cancel", (e) => { e.preventDefault(); this.close(); });   // Esc: samma som ✕ (frågar om osparat)
    d.addEventListener("click", (e) => this.click(e));
    d.addEventListener("change", (e) => this.others(e));
    d.addEventListener("input", (e) => this.ulInput(e));
    atClose(d, () => { this.dk = null; this.r3Close(); this.ulAtClose(); if (this.from && this.from.isConnected) this.from.focus(); });
  },
  changed() { return !!this.plan && JSON.stringify(this.drawingPart(this.plan)) !== this.saved; },
  async close() {
    if (this.changed() && !(await ask(this.k, { title: "Ritningen är inte sparad", text: "Ändringarna i ritningen försvinner om du stänger.", choice: [{ id: true, text: "Stäng utan att spara", dangerous: true }, { id: false, text: "Fortsätt rita" }], standard: false }))) return;
    if (!this.dlg.open) return;
    closeDialog(this.dlg);   // F2b-1b
  },
  tab(f) {
    this.activeTab = f;
    for (const t of this.dlg.querySelectorAll("[role=tab]")) { const p = t.dataset.flik === f; t.setAttribute("aria-selected", String(p)); t.tabIndex = p ? 0 : -1; }
    this.dlg.querySelector("#rtp-rum").hidden = f !== "room";
    this.dlg.querySelector("#rtp-rita").hidden = f !== "draw";
    if (f === "room") this.drawRoom(); else this.drawDraw();
  },
  notify(t, error) {
    if (!this.statusEl) return;
    clearTimeout(this.stm); this.statusEl.textContent = t || ""; this.statusEl.classList.toggle("rtfel", !!error);
    if (t && !error) this.stm = setTimeout(() => { if (this.statusEl) this.statusEl.textContent = ""; }, 10000);
  },
  regions() {
    const h = this.k._hassLive || this.k._hass, a = (h && h.areas) || {};
    return Object.values(a).map((x) => ({ id: x.area_id, nameLabel: x.name || x.area_id })).filter((x) => x.id).sort((x, y) => x.nameLabel.localeCompare(y.nameLabel, "sv"));
  },
  zoneAreaSelect(id, picked, label, attr) {
    const o = this.regions(), finns = !picked || o.some((x) => x.id === picked);
    return `<label for="${id}">${esc(label)}<select id="${id}" ${attr}><option value="">Inget område</option>
      ${o.map((x) => `<option value="${esc(x.id)}"${x.id === picked ? " selected" : ""}>${esc(x.nameLabel)}</option>`).join("")}
      ${finns ? "" : `<option value="${esc(picked)}" selected>${esc(picked)} (finns inte i HA)</option>`}</select></label>`;
  },

  // ---------- fliken Rummen ----------
  drawRoom() {
    const k = this.k, d = k._data, p = this.dlg.querySelector("#rtp-rum");
    if (!d) { p.innerHTML = `<p class="rtom">Huset är inte laddat än.</p>`; return; }
    const drawn = !!d.drawn, zoneAreaOf = {};
    for (const [a, r] of Object.entries(d.regions || {})) for (const g of d.roomGroups) if (g.room.includes(r) && !zoneAreaOf[g.id]) zoneAreaOf[g.id] = a;
    const partName = Object.fromEntries((d.room || []).map((r) => [r.id, r]));
    const rows = d.roomGroups.map((g, i) => {
      const parts = g.room.length > 1 ? g.room.map((id) => partName[id]).filter(Boolean) : [];
      const std = drawn ? "" : g._std;
      const vn = drawn && (partName[g.id] || {}).storey;
      return `<li data-g="${esc(g.id)}"><label for="rtn${i}">Namn${vn ? ` <span class="rtstd">(våning ${vn + 1})</span>` : ""}${std && std !== g.nameLabel ? ` <span class="rtstd">(modellen: ${esc(std)})</span>` : ""}
          <input id="rtn${i}" data-namn="${esc(g.id)}" maxlength="${LIMIT.nameLabel}" value="${esc(g.nameLabel)}" autocomplete="off"></label>
        ${this.zoneAreaSelect("rto" + i, zoneAreaOf[g.id] || "", "Område i HA", `data-omr="${esc(g.id)}"`)}
        ${parts.length ? `<details><summary>Delar av rummet (${parts.length})</summary><div class="rtdelar">${parts.map((r, j) => `<label for="rtd${i}_${j}">${esc(r._std || r.id)}
          <input id="rtd${i}_${j}" data-del="${esc(r.id)}" maxlength="${LIMIT.nameLabel}" value="${esc(r.nameLabel)}" autocomplete="off"></label>`).join("")}</div></details>` : ""}</li>`;
    }).join("");
    p.innerHTML = `<p class="rtom">${drawn ? "Rummen i det ritade huset." : "Rummen i husmodellen."} Namnet syns i rumsknapparna, Hitta, God natt och överallt i kortet, på alla skärmar.
      Området kopplar rummet till ett område i HA, så att lampor och givare i området hamnar i rätt rum. Ett tomt namn ger ${drawn ? "Rum 1, Rum 2 …" : "modellens namn"}.</p>
      ${d.roomGroups.length ? `<ul class="rtrum">${rows}</ul>` : `<p class="rtom">Huset har inga rum än. Rita rum under fliken Rita huset.</p>`}
      <div class="rtfot"><button type="button" class="rtk" data-rt="rumspara">Spara rummen</button>
      ${drawn ? "" : `<button type="button" class="rtk" data-rt="rumater">Återställ modellens namn och områden</button>`}</div>`;
  },
  async roomSave(back) {
    const k = this.k, d = k._data, p = this.dlg.querySelector("#rtp-rum"), button = p.querySelector('[data-rt="rumspara"]');
    // bara fält som ändrats sedan fliken ritades sparas, så att ändringar från en annan skärm inte skrivs över
    const rent = (v) => v.replace(/[\u0000-\u001f]/g, "").trim().slice(0, LIMIT.nameLabel);
    const start = (s) => { const o = [...s.options].find((x) => x.defaultSelected); return o ? o.value : ""; };
    const nameLabel = {}, part = {}, zoneArea = {};
    if (!back) {
      for (const i of p.querySelectorAll("[data-namn]")) if (i.value !== i.defaultValue) nameLabel[i.dataset.namn] = rent(i.value);
      for (const i of p.querySelectorAll("[data-del]")) if (i.value !== i.defaultValue) part[i.dataset.del] = rent(i.value);
      // samma område på två rum går inte: lampor och givare kan bara hamna i ett rum
      const usr = {};
      for (const s of p.querySelectorAll("[data-omr]")) {
        s.removeAttribute("aria-invalid");
        if (s.value !== start(s)) zoneArea[s.dataset.omr] = { from: start(s), to: s.value };
        if (s.value) (usr[s.value] ||= []).push(s);
      }
      const double = Object.values(usr).find((l) => l.length > 1);
      if (double) {
        for (const s of double) s.setAttribute("aria-invalid", "true");
        const nm = double.map((s) => (d.roomGroups.find((g) => g.id === s.dataset.omr) || {}).nameLabel).join(" och ");
        this.notify(`Samma område är valt för ${nm}. Välj ett område per rum.`, true); double[0].focus(); return;
      }
      if (!Object.keys(nameLabel).length && !Object.keys(part).length && !Object.keys(zoneArea).length) { this.notify("Inget är ändrat."); return; }
    } else if (!(await ask(this.k, { title: "Återställa alla rum?", text: "Alla rum får tillbaka modellens namn och områden, på alla skärmar.", ja: "Återställ rummen", dangerous: true }))) return;
    button.disabled = true; button.setAttribute("aria-busy", "true");
    try {
      if (d.drawn) {
        const assign = (r) => { if (r.id in nameLabel) r.nameLabel = nameLabel[r.id]; if (r.id in zoneArea) r.area_id = zoneArea[r.id].to || null; };
        await theShape();
        let v = await k._others(PLAN_KEY, (w) => { for (const r of w.room) { assign(r); if (r.id in zoneArea && r.area_id) for (const q of w.room) if (q !== r && q.area_id === r.area_id) q.area_id = null; } }, planForm);
        v = k._plan = planForm(v);
        // ritfliken: samma ändring i den öppna ritningen och i dess sparade läge (osparade ritändringar förblir osparade)
        if (this.plan) { for (const r of this.plan.room) assign(r); const sp = JSON.parse(this.saved); for (const r of sp.room || []) assign(r); this.saved = JSON.stringify(sp); }
        d.regions = {};
        v.room.forEach((r, i) => {
          const nm = r.nameLabel || `Rum ${i + 1}`, g = d.roomGroups.find((q) => q.id === r.id), rr = d.room.find((q) => q.id === r.id);
          if (g) g.nameLabel = nm; if (rr) rr.nameLabel = nm; if (r.area_id) d.regions[r.area_id] = r.id;
        });
      } else {
        // områdena först (från HA:s senaste läge): bara ändrade rum, övriga områden i ett rum med flera områden lämnas kvar
        const std = d._stdRegions || {}; let o = null;
        await theShape();
        k._plan = await k._others(PLAN_KEY, (v) => {
        if (!back) {
          o = Object.assign({}, v.regions || std);
          for (const [gid, x] of Object.entries(zoneArea)) {
            const g = d.roomGroups.find((q) => q.id === gid); if (!g) continue;
            const room = (x.from && g.room.includes(o[x.from]) && o[x.from]) || g.room[0];
            if (x.from && g.room.includes(o[x.from])) delete o[x.from];
            if (x.to) o[x.to] = room;
          }
          if (Object.keys(o).length === Object.keys(std).length && Object.entries(o).every(([a, r]) => std[a] === r)) o = null;
        }
        v.regions = o;
        }, planForm);
        k._plan = planForm(k._plan);
        if (this.plan) this.plan.regions = o;
        await k._others(NAME_KEY, (N) => {
        for (const g of d.roomGroups) {
          if (back) delete N["rum:" + g.id]; else if (g.id in nameLabel) { const n = nameLabel[g.id]; if (!n || n === g._std) delete N["rum:" + g.id]; else N["rum:" + g.id] = n; }
          for (const id of g.room) {
            const r = d.room.find((q) => q.id === id);
            if (back) delete N["rumdel:" + id]; else if (id in part) { const x = part[id]; if (!r || !x || x === r._std) delete N["rumdel:" + id]; else N["rumdel:" + id] = x; }
          }
        }
        });
        await k._nameRead(true);
      }
      k._roomNameUpd();
      this.drawRoom();
      this.notify(back ? "Modellens namn och områden är tillbaka, på alla skärmar." : "Rummen är sparade och gäller alla skärmar.");
      this.dlg.querySelector('#rtp-rum [data-rt="rumspara"]').focus();
    } catch (e) {
      k._error("husritaren (rummen)", e);
      button.disabled = false; button.removeAttribute("aria-busy");
      this.notify(`Kunde inte spara allt (${e && e.message ? e.message : "fel"}). Stäng och öppna Rummen igen för att se vad som sparades, och försök igen.`, true);
    }
  },

  // ---------- fliken Rita huset ----------
  // krockvakten (U3): ritningen utan rummens namn och områden (de slås ihop för sig när man sparar). bas = så såg den ut i HA när den öppnades här
  cannon(p) { const d = this.drawingPart(p); return JSON.stringify(Object.assign(d, { room: d.room.map((r) => Object.assign({}, r, { nameLabel: 0, area_id: 0 })) })); },
  collisionAway() { this.other = null; if (this.collisionEl) { this.collisionEl.hidden = true; this.collisionEl.innerHTML = ""; } },
  collisionShow(now) {
    this.other = now; this.notify(""); this.collisionEl.hidden = false;
    this.collisionEl.innerHTML = '<p role="alert">Inte sparat. Ritningen har ändrats på en annan skärm sedan du öppnade den här. Sparar du din försvinner den andra skärmens ändringar.</p><button type="button" class="rtk" data-rt="krockhamta">Visa den andra</button><button type="button" class="rtk" data-rt="krockspara">Spara min ändå</button>';
    this.collisionEl.querySelector("button").focus();
  },
  collisionRetrieve() {   // Ångra tar tillbaka den egna
    const now = this.other; if (!now) return; this.collisionAway(); this.before(); this.restore(JSON.stringify(this.drawingPart(now))); this.plan.regions = now.regions;
    this.saved = JSON.stringify(this.drawingPart(this.plan)); this.base = this.cannon(now); this.storey = Math.min(this.storey, (this.plan.storeys || 1) - 1);
    this.after("Den andra skärmens ritning visas. Ångra tar tillbaka din."); this.dlg.querySelector("#rth").focus();
  },
  drawingPart(p) { return { nameLabel: p.nameLabel, use: p.use, north: p.north, roof: p.roof, roofPitch: p.roofPitch, ridge: p.ridge, ceilHeight: p.ceilHeight, storeys: p.storeys || 1, bodyList: p.bodyList, wallList: p.wallList, room: p.room, openings: p.openings || [], underlay: p.underlay || [], plot: p.plot || null, mark: p.mark || [], deck: p.deck || [], lines: p.lines || [], tree: p.tree || [], height: p.height || [], beds: p.beds || [], building: p.building || { type: "villa", tr: 0 } }; },
  drawDraw() {
    const p = this.dlg.querySelector("#rtp-rita"), pl = this.plan, lgh = isApartment(pl);
    if (!this.tools) this.tools = "wall";
    p.innerHTML = `<div class="rtrita"><div class="rtyta">
        <div class="rtrad" role="toolbar" aria-label="Ritverktyg" aria-controls="rtcv">
          <button type="button" class="rtk" data-vk="wall">Vägg</button><button type="button" class="rtk" data-vk="room">Rum</button><button type="button" class="rtk" data-vk="door">Dörr</button><button type="button" class="rtk" data-vk="windowPane">Fönster</button><button type="button" class="rtk" data-vk="choose">Välj och flytta</button>
          <button type="button" class="rtk" data-rt="undo">Ångra</button><button type="button" class="rtk" data-rt="gorom">Gör om</button>
          <button type="button" class="rtk" data-rt="zut" aria-label="Zooma ut">−</button><button type="button" class="rtk" data-rt="zin" aria-label="Zooma in">+</button><button type="button" class="rtk" data-rt="adapt">Hela ritningen</button><button type="button" class="rtk" data-rt="r3" aria-pressed="false" aria-controls="r3vy">3D bredvid</button>
          <label class="rtvanl" for="rtvan">Våning<select id="rtvan"></select></label></div>
        <canvas class="rtcv" id="rtcv" tabindex="0" role="application" aria-roledescription="rityta" aria-label="Ritytan" aria-describedby="rthjalp rtlage"></canvas><div class="r3vy" id="r3vy" hidden></div>
        <p class="rtlage" id="rtlage" aria-live="polite"></p>
        <p class="rthj" id="rthjalp">Tryck på rutnätet för att sätta punkter; dra för att flytta vyn, scrolla för att zooma. Dra en dörr eller ett fönster längs väggen för att flytta den. När väggar sluter en yta föreslås ett rum i sidopanelen. Tangentbord: piltangenterna flyttar markören 10 cm (med Skift 1 m), Enter sätter en punkt, Esc avslutar, Delete tar bort det valda, Ctrl+Z ångrar, Page Up/Page Down byter våning. <span class="rthus">1 = Vägg, 2 = Rum, 3 = Välj, 4 = Dörr, 5 = Fönster.</span><span class="rttomt">1 = Tomtgräns, 2 = Markyta, 3 = Däck, 4 = Staket och häck, 5 = Träd, 6 = Höjd.</span></p>
      </div><div class="rtsida">
        <fieldset class="rthus-f"></fieldset>
        <fieldset class="rtbyg"><legend>Vad ritar du?</legend>
          <label class="rtkort${lgh ? "" : " rtpa"}" for="rtbv"><input type="radio" id="rtbv" name="rtbyg" data-hus="building" value="villa"${lgh ? "" : " checked"}><span><b>Villa eller radhus</b><span class="rthj">Med tak och tomt runt huset.</span></span></label>
          <label class="rtkort${lgh ? " rtpa" : ""}" for="rtbl"><input type="radio" id="rtbl" name="rtbyg" data-hus="building" value="apartment"${lgh ? " checked" : ""}><span><b>Lägenhet</b><span class="rthj">Bara bostaden: inget tak, ingen tomt. Balkong och väggar mot grannar går att markera.</span></span></label>
          ${lgh ? `<label for="rttr">Trappor upp<input id="rttr" data-hus="tr" inputmode="numeric" value="${esc(String(pl.building.tr))}" autocomplete="off" aria-describedby="rttrh"></label><p class="rthj" id="rttrh">0 = bottenvåningen. Syns i tvillingfilen.</p>` : ""}</fieldset>
        <fieldset class="rtforslag" hidden><legend>Förslag på rum</legend></fieldset>
        <fieldset class="rtval"><legend>Valt</legend></fieldset>
        <fieldset class="rtmg-f"></fieldset>
        <fieldset><legend>${lgh ? "Plan" : "Våningar"}</legend><p class="rthj">${lgh ? "En etagelägenhet ritas ett plan i taget; planet under syns streckat att rita efter. Med sänkta väggar i 3D syns det nedre planet." : "Rita en våning i taget; våningen under syns streckad att rita efter. Inomhus i 3D visar bottenvåningen."}</p>
          <div class="rtrad"><button type="button" class="rtk" data-rt="vankopia">${lgh ? "Nytt plan med samma väggar" : "Ny våning med samma väggar"}</button><button type="button" class="rtk" data-rt="vanny">${lgh ? "Nytt tomt plan" : "Ny tom våning"}</button>
          <button type="button" class="rtk" data-rt="vanbort">${lgh ? "Ta bort översta planet" : "Ta bort översta våningen"}</button></div></fieldset>
        <details class="rtlv rtbf"${pl.wallList.length || pl.room.length ? "" : " open"}><summary>Börja från …</summary>
        <fieldset class="rtul"><legend>Underlag att rita av</legend></fieldset>
        <fieldset class="rtvf" hidden><legend>Väggar ur bilden</legend></fieldset>
        <fieldset class="rtdk" hidden><legend>Rum ur dammsugarkartan</legend></fieldset>
        <fieldset class="rtvi"><legend>Väggar ur en ritningsfil</legend></fieldset>
        <fieldset><legend>Börja med en rektangel</legend><p class="rthj">Fyra väggar och ett rum på en gång. Mått i meter.</p>
          <div class="rtpar"><label for="rtrb">Bredd<input id="rtrb" inputmode="decimal" value="10" autocomplete="off"></label><label for="rtrd">Djup<input id="rtrd" inputmode="decimal" value="8" autocomplete="off"></label></div>
          <button type="button" class="rtk" data-rt="rekt">Lägg till rektangeln</button></fieldset></details>
        <fieldset><legend>${lgh ? "Lägenheten" : "Huset"}</legend>
          <label for="rthn">Namn<input id="rthn" data-hus="nameLabel" maxlength="${LIMIT.nameLabel}" value="${esc(pl.nameLabel)}" placeholder="${lgh ? "Mitt hem" : "Mitt hus"}" autocomplete="off"></label>
          <div class="rtpar"><label for="rtth">Takhöjd (m)<input id="rtth" data-hus="ceilHeight" inputmode="decimal" value="${esc(number(pl.ceilHeight, 2))}" autocomplete="off"></label></div>
          <label for="rtnorr">Norr på ritningen<select id="rtnorr" data-hus="north">${Array.from({ length: 24 }, (_, i) => i * 15).map((g) => `<option value="${g}"${g === Math.round(pl.north / 15) * 15 % 360 ? " selected" : ""}>${g === 0 ? "Uppåt (0°)" : g === 90 ? "Åt höger (90°)" : g === 180 ? "Nedåt (180°)" : g === 270 ? "Åt vänster (270°)" : g + "° medurs"}</option>`).join("")}</select></label>
          <p class="rthj">${lgh ? "Norr styr var solen står i 3D och när den lyser in genom fönstren. Väggar mot granne eller trapphus och balkongen väljer du på väggen eller rummet (Välj och flytta)." : "Norr styr var solen står i 3D. Taket väljer du i läget Tak överst."}</p>
          <div class="rtrad"><button type="button" class="rtk" data-rt="export">Spara som fil</button><button type="button" class="rtk" data-rt="import">Öppna fil</button><input type="file" id="rtfil" accept=".json,application/json" hidden><input type="file" id="rtulk" accept="image/*" capture="environment" hidden><input type="file" id="rtulv" accept="image/*" hidden></div>
          <p class="rthj">Filen (JSON) innehåller ritningen: väggar, rum, dörrar, fönster, ${lgh ? "balkong, grannväggar" : "tak"} och underlagsbilderna. Dela den med någon annan, eller spara en kopia innan du ändrar mycket.</p></fieldset>
        <details class="rtlv"><summary>Lista över väggar, rum, dörrar och fönster</summary><div class="rtlistor"></div></details>
      </div></div>
      <div class="rtfot"><label class="rtrad" for="rtanv"><input type="checkbox" id="rtanv" data-hus="use"${pl.use ? " checked" : ""}> Visa min ritning i 3D (på alla skärmar)</label>
        <button type="button" class="rtk" data-rt="clear">Töm ritningen</button><button type="button" class="rtk rtsp" data-rt="save">Spara ritningen</button></div>`;
    this.cv = p.querySelector("#rtcv"); this.modeEl = p.querySelector("#rtlage");
    this.listenCanvas();
    if (this.ro) this.ro.disconnect();
    this.ro = new ResizeObserver(() => this.draw());
    this.ro.observe(this.cv);
    if (!this.view) this.adapt();
    this.tallySuggestion(); this.updTools(); this.updStorey(); this.drawSide(); this.draw(); this.r3Init();
  },
  // ---------- våningar ----------
  turnedOn(x) { return (x.storey || 0) === this.storey; },
  vg() { return this.plan.wallList.filter((w) => this.turnedOn(w)); },
  rm() { return this.plan.room.filter((r) => this.turnedOn(r)); },
  op() { const ids = new Set(this.vg().map((w) => w.id)); return this.plan.openings.filter((o) => ids.has(o.wall)); },
  storeyName(i) { return `Våning ${i + 1}${i === 0 ? " (botten)" : ""}`; },
  updStorey() {
    const n = Math.max(this.plan.storeys || 1, ...(this.plan.bodyList || []).slice(1).map((k) => k.storeys)); if (this.storey > n - 1) this.storey = n - 1;
    const s = this.dlg.querySelector("#rtvan"); if (s) s.innerHTML = Array.from({ length: n }, (_, i) => `<option value="${i}"${i === this.storey ? " selected" : ""}>${this.storeyName(i)}</option>`).join("");
    const b = this.dlg.querySelector('[data-rt="vanbort"]'); if (b) b.disabled = n < 2;
    for (const x of this.dlg.querySelectorAll('[data-rt="vanny"],[data-rt="vankopia"]')) x.disabled = n >= LIMIT.storeys;
  },
  swapStorey(i) {
    const n = this.plan.storeys || 1; i = Math.max(0, Math.min(n - 1, i)); if (i === this.storey) return;
    this.storey = i; this.selected = null; this.chain = null; this.roomP = null; this.ulCancel();
    this.tallySuggestion(); this.updStorey(); this.drawSide(); this.draw();
    const v = this.vg().length, r = this.rm().length;
    this.modeKey(`${this.storeyName(i)}: ${v} väggar, ${r} rum.${i > 0 ? " Våningen under syns streckad." : ""}`, true);
  },
  newStorey(copyOf) {
    const pl = this.plan, n = pl.storeys || 1; if (n >= LIMIT.storeys) return this.notify(`Högst ${LIMIT.storeys} våningar.`, true);
    const from = pl.wallList.filter((w) => (w.storey || 0) === n - 1 && !w.body);
    if (copyOf && !from.length) return this.notify("Översta våningen har inga väggar att kopiera. Välj Ny tom våning.", true);
    if (copyOf && pl.wallList.length + from.length > LIMIT.wallList) return this.notify(`Högst ${LIMIT.wallList} väggar.`, true);
    this.before(); pl.storeys = n + 1; this.storey = n;
    if (copyOf) for (const w of from) pl.wallList.push({ id: this.newItemId("v", pl.wallList), a: w.a.slice(), b: w.b.slice(), t: w.t, storey: n });
    this.selected = null; this.chain = null; this.roomP = null;
    this.after(""); this.updStorey();
    this.notify(`${this.storeyName(n)} tillagd${copyOf ? ` med ${from.length} väggar kopierade från våningen under` : ""}.${copyOf ? " Gör ytorna till rum under Förslag på rum." : " Rita väggar efter den streckade våningen under."}`);
  },
  async takeAwayStorey() {
    const pl = this.plan, n = pl.storeys || 1; if (n < 2) return;
    const top = n - 1, v = pl.wallList.filter((w) => w.storey === top && !w.body), r = pl.room.filter((q) => q.storey === top && !q.body);
    if ((v.length || r.length) && !(await ask(this.k, { title: `Ta bort ${this.storeyName(top)}?`, text: `${v.length} väggar och ${r.length} rum tas bort. Det går att ångra tills du stänger.`, ja: "Ta bort våningen", dangerous: true }))) return;
    this.before(); const ids = new Set(v.map((w) => w.id));
    pl.wallList = pl.wallList.filter((w) => !v.includes(w)); pl.room = pl.room.filter((q) => !r.includes(q)); pl.openings = pl.openings.filter((o) => !ids.has(o.wall));
    pl.underlay = (pl.underlay || []).filter((u) => u.storey !== top); this.ulCancel();
    pl.storeys = n - 1; if (this.storey >= n - 1) this.storey = n - 2; this.selected = null; this.chain = null; this.roomP = null;
    this.after(`${this.storeyName(top)} borttagen.`); this.updStorey();
  },
  updTools() {
    for (const b of this.dlg.querySelectorAll("[data-vk]")) b.setAttribute("aria-pressed", String(b.dataset.vk === this.tools));
    const a = this.dlg.querySelector('[data-rt="undo"]'), g = this.dlg.querySelector('[data-rt="gorom"]');
    if (a) a.disabled = !this.hist.length; if (g) g.disabled = !this.forward.length;
  },
  // ---------- ritningen: ändringar med ångra ----------
  before() { this.hist.push(JSON.stringify(this.drawingPart(this.plan))); if (this.hist.length > HIST) this.hist.shift(); this.forward = []; },
  restore(s) { const x = JSON.parse(s); Object.assign(this.plan, x); this.selected = null; this.chain = null; this.roomP = null; if (!this.ul()) this.ulCancel(); },
  undo() { if (!this.hist.length) return this.notify("Inget att ångra."); this.forward.push(JSON.stringify(this.drawingPart(this.plan))); this.restore(this.hist.pop()); this.after("Ångrat."); },
  doAbout() { if (!this.forward.length) return this.notify("Inget att göra om."); this.hist.push(JSON.stringify(this.drawingPart(this.plan))); this.restore(this.forward.pop()); this.after("Gjort om."); },
  after(t) { this.plan.openings = normPlan({ ceilHeight: this.plan.ceilHeight, storeys: this.plan.storeys, bodyList: this.plan.bodyList, wallList: this.plan.wallList, openings: this.plan.openings }).openings; this.tallySuggestion(); this.updStorey(); this.updTools(); this.updHouse(); this.drawSide(); this.draw(); if (t) this.notify(t); },
  // slutna ytor mellan väggarna som inte redan är ett rum (och som inte avfärdats med Inte nu)
  tallySuggestion() {
    const room = this.rm(), indoor = (f) => room.some((r) => inside(middle(f), r.p) && inside(middle(r.p), f)), nk = (f) => this.storey + ":" + ytKey(f);
    const before = new Set((this.suggestion || []).map(nk));
    const alla = closedSurfaces(this.vg()), surfaces = alla.filter((f) => !indoor(f));
    // ett rum som väggar delar i flera ytor: föreslå att rummet delas (i stället för ett nytt rum ovanpå det gamla)
    this.sharing = [];
    for (const r of room) {
      const i = alla.filter((f) => inside(middle(f), r.p) && Math.abs(surface(f)) < Math.abs(surface(r.p)) * 0.98);
      if (i.length >= 2 && !(this.departure || new Set()).has(this.storey + ":dela:" + r.id)) this.sharing.push({ r, surfaces: i });
    }
    const shared = new Set(this.sharing.flatMap((d) => d.surfaces));
    this.suggestion = surfaces.filter((f) => !shared.has(f) && !(this.departure || new Set()).has(nk(f))).slice(0, 12);
    return this.suggestion.filter((f) => !before.has(nk(f)));   // nya sedan förra gången
  },
  suggestionRoom(itemList) {
    if (!itemList.length) return;
    this.before(); let last = null;
    for (const f of itemList) { const r = this.addRoom(f); if (!r) break; last = r; }
    if (!last) { this.hist.pop(); return; }
    this.selected = { type: "room", id: last.id };
    this.after(itemList.length > 1 ? `${itemList.length} rum skapade. Ge dem namn under Valt eller i fliken Rummen.` : `${last.nameLabel} skapat, ${m2(Math.abs(surface(last.p)))} m². Ge det ett namn under Valt.`);
    const f = this.dlg.querySelector("#rtrn"); if (f) f.focus();
  },
  shareRoom(i) {   // största ytan behåller rummets id, namn och område; övriga blir nya rum
    const d = (this.sharing || [])[i]; if (!d) return;
    const pl = this.plan, surfaces = d.surfaces.slice().sort((a, b) => Math.abs(surface(b)) - Math.abs(surface(a)));
    if (pl.room.length - 1 + surfaces.length > LIMIT.room) return this.notify(`Högst ${LIMIT.room} rum.`, true);
    this.before(); const r = pl.room.find((q) => q.id === d.r.id); if (!r) { this.hist.pop(); return; }
    r.p = surfaces[0].map(circular); const freshOnes = surfaces.slice(1).map((f) => this.addRoom(f)).filter(Boolean);
    this.selected = { type: "room", id: r.id };
    this.after(`${r.nameLabel || "Rummet"} är delat i ${freshOnes.length + 1} rum: ${r.nameLabel || "rummet"} (${m2(Math.abs(surface(r.p)))} m², behåller namn och område)${freshOnes.map((q) => `, ${q.nameLabel} (${m2(Math.abs(surface(q.p)))} m²)`).join("")}. Ge de nya rummen namn under Valt eller i fliken Rummen.`);
  },
  updHouse() {   // Huset-fälten visar planen (efter ångra/gör om)
    const d = this.dlg, pl = this.plan, s = (id, v) => { const e = d.querySelector(id); if (e && e !== this.k.shadowRoot.activeElement) e.value = v; };
    s("#rthn", pl.nameLabel); s("#rtth", number(pl.ceilHeight, 2)); s("#rtnorr", String(Math.round(pl.north / 15) * 15 % 360));
  },
  newItemId(pre, itemList) { let i = itemList.length + 1; while (itemList.some((x) => x.id === pre + i)) i++; return pre + i; },
  addWall(a, b, t) {
    if (this.plan.wallList.length >= LIMIT.wallList) { this.notify(`Högst ${LIMIT.wallList} väggar.`, true); return null; }
    const w = { id: this.newItemId("v", this.plan.wallList), a: circular(a), b: circular(b), t: t || this.thickness(), storey: this.storey };
    this.iBody(w); this.plan.wallList.push(w); return w;
  },
  vacantName() { const taken = new Set(this.plan.room.map((r) => r.nameLabel)); let i = 1; while (taken.has(`Rum ${i}`)) i++; return `Rum ${i}`; },
  addRoom(pp, nameLabel) {
    if (this.plan.room.length >= LIMIT.room) { this.notify(`Högst ${LIMIT.room} rum.`, true); return null; }
    const r = { id: this.newItemId("r", this.plan.room), nameLabel: nameLabel || this.vacantName(), area_id: null, p: pp.map(circular), storey: this.storey };
    this.iBody(r); this.plan.room.push(r); return r;
  },
  iBody(x) {   // HB-1: det nya hör till vald byggnad; ritas det högre upp än byggnaden har våningar får den fler
    const k = (this.plan.bodyList || []).find((q) => q.id === this.kr); if (!k || k.id === "k1") return;
    x.body = k.id; if (x.storey >= k.storeys) k.storeys = x.storey + 1;
  },
  thickness() { const i = this.dlg.querySelector("#rtvt"); const v = i ? num(i.value) / 100 : NaN; return Number.isFinite(v) && v >= 0.05 && v <= 1 ? v : (this.laterT || 0.15); },
  lengthM(w) { return Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]); },
  angle(w) { return Math.round(((Math.atan2(w.b[1] - w.a[1], w.b[0] - w.a[0]) * 180 / Math.PI) + 360) % 360); },
  wallText(w, i) { const g = this.angle(w); return `Vägg ${i + 1}: ${m2(this.lengthM(w))} m, ${g}°${AIM_DIR(g) ? " " + AIM_DIR(g) : ""}, från ${m2(w.a[0])}; ${m2(w.a[1])}`; },
  roomText(r) { return `${r.nameLabel || r.id}, ${m2(Math.abs(surface(r.p)))} m²`; },
  // flytta ett hörn: alla väggändar och rumshörn i samma punkt följer med (hörnen hänger ihop)
  relocatePoint(from, to) {
    for (const w of this.vg()) { if (equal(w.a, from)) w.a = circular(to); if (equal(w.b, from)) w.b = circular(to); }
    for (const r of this.rm()) r.p = r.p.map((q) => (equal(q, from) ? circular(to) : q));
    this.plan.wallList = this.plan.wallList.filter((w) => this.lengthM(w) >= 0.05);
    for (const r of this.plan.room) r.p = r.p.filter((q, i, a) => !equal(q, a[(i + 1) % a.length]));   // hörn som slogs ihop
    this.plan.room = this.plan.room.filter((r) => r.p.length >= 3);
  },
  // ---------- dörrar och fönster ----------
  normOpening(o, w) { const x = normPlan({ ceilHeight: this.plan.ceilHeight, storeys: this.plan.storeys, bodyList: this.plan.bodyList, wallList: [w], openings: [o] }).openings[0]; return x ? Object.assign(x, { id: o.id }) : null; },
  collision(o) { return this.plan.openings.some((x) => x.id !== o.id && x.wall === o.wall && Math.abs(x.pos - o.pos) < (x.width + o.width) / 2 + 0.05); },
  nearWall(p) {   // närmaste vägg inom fångstavståndet: { w, s = meter längs väggen från a }
    let bestOf = null, bd = Infinity;
    for (const w of this.vg()) {
      const L = this.lengthM(w), ux = (w.b[0] - w.a[0]) / L, uz = (w.b[1] - w.a[1]) / L, s = (p[0] - w.a[0]) * ux + (p[1] - w.a[1]) * uz;
      if (s < 0 || s > L) continue;
      const d = Math.abs((p[0] - w.a[0]) * -uz + (p[1] - w.a[1]) * ux);
      if (d < Math.max(LAP / this.view.s, w.t / 2 + 0.05) && d < bd) { bd = d; bestOf = { w, s }; }
    }
    return bestOf;
  },
  addOpening(type, w, s) {
    const pl = this.plan, L = this.lengthM(w), std = OPENING_STD[type];
    if (pl.openings.length >= LIMIT.openings) { this.notify(`Högst ${LIMIT.openings} dörrar och fönster.`, true); return; }
    const width = Math.min(std.width, avr(L - 0.1));
    if (width < 0.3) { this.modeKey("Väggen är för kort för en öppning (minst 0,4 m).", true); return; }
    const o = this.normOpening({ id: this.newItemId("o", pl.openings), wall: w.id, type, pos: avr(s), width, height: std.height, sill: std.sill, hingeSide: std.hingeSide, out: 1, ent: null }, w);
    if (!o || this.collision(o)) { this.modeKey(`Det finns redan en dörr eller ett fönster där. Tryck på ett annat ställe på väggen för att sätta ${type === "door" ? "en dörr" : "ett fönster"}.`, true); return; }
    this.before(); pl.openings.push(o); this.selected = { type: "opening", id: o.id };
    this.after(""); this.modeKey(`${this.openingText(o)} tillagd${type === "door" ? "" : "t"}. Ändra mått, öppningsriktning och sensor under Valt.`, true);
  },
  pickedText(t) {
    const pl = this.plan;
    if (!t) return "Inget här.";
    if (t.type === "wall") return this.wallText(pl.wallList.find((w) => w.id === t.id), pl.wallList.findIndex((w) => w.id === t.id)) + " vald.";
    if (t.type === "opening") return this.openingText(pl.openings.find((o) => o.id === t.id)) + " vald.";
    return this.roomText(pl.room.find((r) => r.id === t.id)) + " valt.";
  },
  takeAway() {
    const v = this.selected; if (!v) return this.notify("Inget är valt. Välj en vägg, ett rum, en dörr eller ett fönster först.");
    this.before();
    if (v.type === "opening") { const o = this.plan.openings.find((x) => x.id === v.id), t = o ? this.openingText(o).split(":")[0] : "Öppningen"; this.plan.openings = this.plan.openings.filter((x) => x.id !== v.id); this.selected = null; this.after(`${t} borttagen.`); }
    else if (v.type === "wall") { const i = this.plan.wallList.findIndex((w) => w.id === v.id), n = this.plan.openings.filter((o) => o.wall === v.id).length; this.plan.wallList.splice(i, 1); this.plan.openings = this.plan.openings.filter((o) => o.wall !== v.id); this.selected = null; this.after(`Vägg ${i + 1} borttagen${n ? ` med ${n === 1 ? "sin dörr eller sitt fönster" : `${n} dörrar och fönster`}` : ""}.`); }
    else { const r = this.plan.room.find((q) => q.id === v.id); this.plan.room = this.plan.room.filter((q) => q.id !== v.id); this.selected = null; this.after(`${r ? r.nameLabel : "Rummet"} borttaget.`); }
    if (this.cv) this.cv.focus();
  },

  // ---------- sidopanelen: valt objekt + listvyn ----------
  drawSide() {
    const f = this.dlg.querySelector(".rtval"); if (!f) return;
    const fok = this.k.shadowRoot.activeElement, fokId = fok && this.dlg.contains(fok) && fok.id && !fok.closest(".rtyta") ? fok.id : null;
    try { this.drawSide_(f); this.rvConnect(f); import("./matguide.js").then((m) => m.draw(this)); import("./flerahus.js").then((m) => m.draw(this)); } finally { const n = fokId && this.dlg.querySelector("#" + fokId); if (n && n !== this.k.shadowRoot.activeElement) n.focus({ preventScroll: true }); }
  },
  drawSide_(f) {
    const v = this.selected, pl = this.plan;
    const w = v && v.type === "wall" && pl.wallList.find((x) => x.id === v.id), r = v && v.type === "room" && pl.room.find((x) => x.id === v.id);
    const o = v && v.type === "opening" && pl.openings.find((x) => x.id === v.id), ow = o && pl.wallList.find((x) => x.id === o.wall);
    if (o && ow) {
      this.openingPanel(f, o, ow);
    } else if (w) {
      const i = pl.wallList.indexOf(w), g = this.angle(w);
      f.innerHTML = `<legend>Valt: vägg ${i + 1}</legend>
        <div class="rtpar"><label for="rtvl">Längd (m)<input id="rtvl" data-vv="lengthM" inputmode="decimal" value="${esc(m2(this.lengthM(w)))}" autocomplete="off"></label>
        <label for="rtvr">Riktning<select id="rtvr" data-vv="aimDir">${Array.from({ length: 24 }, (_, j) => j * 15).map((x) => `<option value="${x}"${x === Math.round(g / 15) * 15 % 360 ? " selected" : ""}>${x}°${AIM_DIR(x) ? " " + AIM_DIR(x) : ""}</option>`).join("")}</select></label></div>
        <label for="rtvt">Tjocklek (cm)<input id="rtvt" data-vv="t" inputmode="decimal" value="${esc(number(w.t * 100, 0))}" autocomplete="off"></label>
        <label for="rtvs">Väggen står mot<select id="rtvs" data-vv="side" aria-describedby="rtvsh">${[["auto", "Bestäms av ritningen"], ["outdoor", "Ute (yttervägg med fönster)"], ["neighbour", "Granne eller trapphus"], ["indoor", "Ett annat rum (innervägg)"]].map(([x, t]) => `<option value="${x}"${(w.side || "auto") === x ? " selected" : ""}>${t}</option>`).join("")}</select></label>
        ${this._mat.matWall(w)}
        <p class="rthj" id="rtvsh">${w.side === "neighbour" ? (pl.openings.some((o) => o.wall === w.id && !doorLik(o.type)) ? "⚠ Väggen står mot granne eller trapphus men har fönster. Fönstren visas inte i 3D; ta bort dem eller välj Ute." : "Mot granne eller trapphus: inga fönster, mörkare yta i 3D och streckad här.") : "Mot granne eller trapphus ger en vägg utan fönster (streckad här)."}</p>
        ${this.rvHtml(w)}
        <p class="rthj">Från ${m2(w.a[0])}; ${m2(w.a[1])} till ${m2(w.b[0])}; ${m2(w.b[1])} (x; y i meter). Längd och riktning flyttar slutpunkten.</p>
        <button type="button" class="rtk" data-rt="tabort">Ta bort väggen</button>`;
    } else if (r) {
      f.innerHTML = `<legend>Valt: ${esc(r.nameLabel || "room")}</legend>
        <label for="rtrn">Namn<input id="rtrn" data-rv="nameLabel" maxlength="${LIMIT.nameLabel}" value="${esc(r.nameLabel)}" autocomplete="off"></label>
        ${this.zoneAreaSelect("rtro", r.area_id || "", "Område i HA", 'data-rv="area"')}
        <label for="rtrt">Typ<select id="rtrt" data-rv="type"><option value="room"${r.type === "balcony" ? "" : " selected"}>Rum</option><option value="balcony"${r.type === "balcony" ? " selected" : ""}>Balkong (ute, räcke där ingen vägg står)</option></select></label>
        ${this._mat.matRoom(r, pl.room)}
        <label for="rtrh">Hörn (x; y i meter, ett per rad)<textarea id="rtrh" data-rv="corner" rows="4">${esc(r.p.map((q) => `${m2(q[0])}; ${m2(q[1])}`).join("\n"))}</textarea></label>
        <p class="rthj">${m2(Math.abs(surface(r.p)))} m². Ändrade hörn gäller när du lämnar fältet.</p>
        <details${r.ceilHeight != null || r.floor ? " open" : ""}><summary>Mer: takhöjd och halvplan</summary><div class="rtpar"><label for="rtrth">Egen takhöjd (m)<input id="rtrth" data-rv="ceilHeight" inputmode="decimal" value="${r.ceilHeight != null ? esc(number(r.ceilHeight, 2)) : ""}" placeholder="${esc(number(pl.ceilHeight, 2))}" autocomplete="off"></label>
        <label for="rtrg">Golvnivå (m)<input id="rtrg" data-rv="floor" inputmode="decimal" value="${esc(number(r.floor || 0, 2))}" autocomplete="off"></label></div><p class="rthj">Tom takhöjd = byggnadens. Golvnivå räknas från byggnadens golv (halvplan).</p></details>
        <button type="button" class="rtk" data-rt="tabort">Ta bort rummet</button>`;
    } else {
      f.innerHTML = `<legend>Valt</legend><p class="rthj">${pl.wallList.length || pl.room.length ? "Inget valt. Välj och flytta → tryck på en vägg, ett rum, en dörr eller ett fönster, eller välj i listan." : "Ritningen är tom. Börja från en rektangel eller ett underlag nedan, eller välj Vägg och tryck på två punkter i rutnätet."}</p>
        <label for="rtvt">Tjocklek för nya väggar (cm)<input id="rtvt" inputmode="decimal" value="${esc(number((this.laterT || 0.15) * 100, 0))}" autocomplete="off"></label>`;
    }
    const fs = this.dlg.querySelector(".rtforslag"), F = this.suggestion || [], DL = this.sharing || [];
    if (fs) {
      fs.hidden = !F.length && !DL.length;
      fs.innerHTML = `<legend>Förslag på rum</legend>${F.length ? `<p class="rthj">Väggarna sluter ${F.length === 1 ? "en yta" : F.length + " ytor"} som inte är ${F.length === 1 ? "ett rum" : "rum"} än (streckade i ritningen).</p>
        <ul class="rtlista">${F.map((f, i) => `<li><span>Yta ${i + 1}: ${m2(Math.abs(surface(f)))} m²</span><button type="button" class="rtk" data-forslag="${i}">Gör till rum</button></li>`).join("")}</ul>` : ""}
        ${DL.map((d, i) => `<p class="rthj">Väggarna delar ${esc(d.r.nameLabel || "ett rum")} (${m2(Math.abs(surface(d.r.p)))} m²) i ${d.surfaces.length} ytor (${d.surfaces.map((f) => m2(Math.abs(surface(f))) + " m²").join(", ")}). Den största delen behåller namnet och området.</p>
          <div class="rtrad"><button type="button" class="rtk" data-dela="${i}">Dela ${esc(d.r.nameLabel || "rummet")} i ${d.surfaces.length} rum</button></div>`).join("")}
        <div class="rtrad">${F.length > 1 ? `<button type="button" class="rtk" data-rt="forslagalla">Gör alla till rum</button>` : ""}<button type="button" class="rtk" data-rt="forslagnej">Inte nu</button></div>`;
    }
    this.drawLists(); this.drawUl(); this.drawVf(); this.drawDk(); this.drawVi(); this.krDraw();
  },
  drawLists() {
    const el = this.dlg.querySelector(".rtlistor"); if (!el) return;
    const pl = this.plan, v = this.selected;
    el.innerHTML = `<h3 class="rthj">Väggar på ${this.storeyName(this.storey).toLowerCase()} (${this.vg().length})</h3><ul class="rtlista">${pl.wallList.map((w, i) => !this.turnedOn(w) ? "" : `<li${v && v.id === w.id ? " data-vald" : ""}><span>${esc(this.wallText(w, i))}</span>
        <button type="button" class="rtk" data-valj="wall:${esc(w.id)}" aria-pressed="${!!(v && v.id === w.id)}">Välj</button></li>`).join("")}</ul>
      <fieldset><legend>Lägg till vägg</legend><div class="rtpar">
        <label for="rtnx">Från x (m)<input id="rtnx" inputmode="decimal" value="${esc(m2(this.mark[0]))}" autocomplete="off"></label>
        <label for="rtny">Från y (m)<input id="rtny" inputmode="decimal" value="${esc(m2(this.mark[1]))}" autocomplete="off"></label>
        <label for="rtnl">Längd (m)<input id="rtnl" inputmode="decimal" value="4" autocomplete="off"></label>
        <label for="rtnr">Riktning<select id="rtnr">${Array.from({ length: 24 }, (_, j) => j * 15).map((x) => `<option value="${x}">${x}°${AIM_DIR(x) ? " " + AIM_DIR(x) : ""}</option>`).join("")}</select></label></div>
        <button type="button" class="rtk" data-rt="nyvagg">Lägg till väggen</button></fieldset>
      <h3 class="rthj">Dörrar och fönster (${this.op().length})</h3><ul class="rtlista">${this.op().map((o) => `<li${v && v.id === o.id ? " data-vald" : ""}><span>${esc(this.openingText(o))}</span>
        <button type="button" class="rtk" data-valj="opening:${esc(o.id)}" aria-pressed="${!!(v && v.id === o.id)}">Välj</button></li>`).join("")}</ul>
      <p class="rthj">Lägg till: välj Dörr eller Fönster i verktygsraden och tryck på en vägg (eller flytta markören till väggen och tryck Enter).</p>
      <h3 class="rthj">Rum (${this.rm().length})</h3><ul class="rtlista">${this.rm().map((r) => `<li${v && v.id === r.id ? " data-vald" : ""}><span>${esc(this.roomText(r))}</span>
        <button type="button" class="rtk" data-valj="room:${esc(r.id)}" aria-pressed="${!!(v && v.id === r.id)}">Välj</button></li>`).join("")}</ul>
      <fieldset><legend>Lägg till rum</legend>
        <label for="rtnrn">Namn<input id="rtnrn" maxlength="${LIMIT.nameLabel}" autocomplete="off"></label>
        <label for="rtnrh">Hörn (x; y i meter, ett per rad, minst tre)<textarea id="rtnrh" rows="4" placeholder="0; 0&#10;4; 0&#10;4; 3&#10;0; 3"></textarea></label>
        <button type="button" class="rtk" data-rt="nyrum">Lägg till rummet</button></fieldset>`;
  },
  readCorner(t) {
    const pp = [];
    for (const rad of String(t || "").split("\n").map((x) => x.trim()).filter(Boolean)) {
      const d = rad.split(";"); if (d.length !== 2) return null;
      const q = [num(d[0]), num(d[1])]; if (!q.every(Number.isFinite) || !d.every((x) => x.trim())) return null;
      pp.push(q);
    }
    if (pp.length < 3) return null;
    if (pp.length > LIMIT.corner || pp.some((q) => Math.abs(q[0]) > LIMIT.coord || Math.abs(q[1]) > LIMIT.coord) || Math.abs(surface(pp)) < 0.25) return null;
    return pp;
  },

  // ---------- klick och fält ----------
  async click(e) {
    const b = e.target.closest("button"); if (!b || !this.dlg.contains(b)) return;
    if (b.dataset.kr) { this.krClick(b); return; }
    if (b.dataset.flik) { this.tab(b.dataset.flik); b.focus(); return; }
    if (b.dataset.vk) { this.chooseTools(b.dataset.vk); return; }
    if (b.dataset.valj) {
      const [type, id] = b.dataset.valj.split(":"); this.selected = { type, id }; this.tools = "choose"; this.updTools(); this.drawSide(); this.draw();
      const f = this.dlg.querySelector(".rtval input, .rtval select"); if (f) f.focus();
      return;
    }
    if (b.dataset.dela) { this.shareRoom(Number(b.dataset.dela)); return; }
    if (b.dataset.forslag) { const f = (this.suggestion || [])[Number(b.dataset.forslag)]; if (f) this.suggestionRoom([f]); return; }
    const a = b.dataset.rt; if (!a) return;
    if (this.ulClick(a) || this.vfClick(a) || this.dkClick(a, b) || this.viClick(a, b)) return;
    if (a === "vanny" || a === "vankopia") return this.newStorey(a === "vankopia");
    if (a === "vanbort") return this.takeAwayStorey();
    if (a === "forslagalla") return this.suggestionRoom((this.suggestion || []).slice());
    if (a === "forslagnej") {
      this.departure ||= new Set(); for (const f of this.suggestion || []) this.departure.add(this.storey + ":" + ytKey(f)); for (const d of this.sharing || []) this.departure.add(this.storey + ":dela:" + d.r.id);
      this.sharing = [];
      this.suggestion = []; this.drawSide(); this.draw(); this.notify("Förslagen är dolda. Rita rum med verktyget Rum när du vill."); if (this.cv) this.cv.focus(); return;
    }
    if (a === "close") return this.close();
    if (a === "rumspara") return this.roomSave(false);
    if (a === "rumater") return this.roomSave(true);
    if (a === "undo") return this.undo();
    if (a === "gorom") return this.doAbout();
    if (a === "zin" || a === "zut") { this.zoomTo(a === "zin" ? 1.4 : 1 / 1.4); return; }
    if (a === "adapt") { this.adapt(); this.draw(); return; }
    if (a === "r3") return this.r3Toggle();   // N15-22
    if (a === "tabort") return this.takeAway();
    if (a === "rekt") {
      const B = num(this.dlg.querySelector("#rtrb").value), D = num(this.dlg.querySelector("#rtrd").value);
      if (!(B >= 1 && B <= 100 && D >= 1 && D <= 100)) { this.notify("Bredd och djup ska vara mellan 1 och 100 meter.", true); this.dlg.querySelector("#rtrb").focus(); return; }
      const x0 = avr(this.mark[0]), z0 = avr(this.mark[1]), x1 = avr(x0 + B), z1 = avr(z0 + D);
      this.before();
      const hrn = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
      for (let i = 0; i < 4; i++) this.addWall(hrn[i], hrn[(i + 1) % 4]);
      const r = this.addRoom(hrn);
      this.selected = r ? { type: "room", id: r.id } : null; this.adapt();
      this.after(`Rektangel ${m2(B)} × ${m2(D)} m tillagd med fyra väggar och ${r ? r.nameLabel : "ett rum"}. Byt namn på rummet under Valt.`);
      return;
    }
    if (a === "nyvagg") {
      const empty = ["#rtnx", "#rtny"].some((id) => !this.dlg.querySelector(id).value.trim()), x = empty ? NaN : num(this.dlg.querySelector("#rtnx").value), z = empty ? NaN : num(this.dlg.querySelector("#rtny").value), L = num(this.dlg.querySelector("#rtnl").value), g = num(this.dlg.querySelector("#rtnr").value);
      if (![x, z].every((q) => Number.isFinite(q) && Math.abs(q) <= LIMIT.coord) || !(L >= 0.1 && L <= 100)) { this.notify("Ange från-punkten i meter och en längd mellan 0,1 och 100 m.", true); return; }
      const v = g * Math.PI / 180, end = [x + Math.cos(v) * L, z + Math.sin(v) * L];
      this.before(); const w = this.addWall([x, z], end); if (!w) return;
      this.mark = circular(end); this.selected = { type: "wall", id: w.id };
      this.after(`Vägg ${this.plan.wallList.length} tillagd, ${m2(L)} m. Nästa vägg börjar där den slutade.`);
      const f = this.dlg.querySelector("#rtnl"); if (f) f.focus();
      return;
    }
    if (a === "nyrum") {
      const pp = this.readCorner(this.dlg.querySelector("#rtnrh").value);
      if (!pp) { this.notify("Skriv minst tre hörn som x; y i meter, ett per rad (rummet måste vara minst 0,25 m²).", true); this.dlg.querySelector("#rtnrh").focus(); return; }
      this.before(); const r = this.addRoom(pp, this.dlg.querySelector("#rtnrn").value.trim().slice(0, LIMIT.nameLabel)); if (!r) return;
      this.selected = { type: "room", id: r.id }; this.after(`${r.nameLabel} tillagt, ${m2(Math.abs(surface(pp)))} m².`);
      return;
    }
    if (a === "clear") {
      if (!this.plan.wallList.length && !this.plan.room.length && !this.plan.openings.length && !this.plan.plot && !(this.plan.mark || []).length && !(this.plan.deck || []).length) return this.notify("Ritningen är redan tom.");
      if (!(await ask(this.k, { title: "Tömma ritningen?", text: "Alla väggar, rum, dörrar, fönster och tomten tas bort. Det går att ångra tills du stänger.", ja: "Töm ritningen", dangerous: true }))) return;
      this.before(); this.plan.wallList = []; this.plan.room = []; this.plan.openings = []; delete this.plan.plot; this.plan.mark = []; this.plan.deck = []; this.plan.lines = []; this.plan.tree = []; this.plan.height = []; this.selected = null; this.chain = null; this.roomP = null;
      this.after("Ritningen är tömd. Spara för att ta bort den i HA också.");
      return;
    }
    if (a === "save") return this.save(b);
    if (a === "krockspara") return this.save(b, true);
    if (a === "krockhamta") return this.collisionRetrieve();
    if (a === "export") return this.exportAll();
    if (a === "import") { const f = this.dlg.querySelector("#rtfil"); if (f) { f.value = ""; f.click(); } return; }
  },
  // spara till och läsa in från fil: lat (fn/ritare-fil.js)
  async exportAll() { return (await import("./ritare-fil.js")).filMethods.exportAll.call(this); },
  async importAll(inp) { return (await import("./ritare-fil.js")).filMethods.importAll.call(this, inp); },
  others(e) {
    const t = e.target, pl = this.plan; if (!pl) return;
    if (t.id === "rtfil") return this.importAll(t);
    if (this.ulOthers(t) || this.vfOthers(t) || this.dkOthers(t) || this.viOthers(t) || this.krOthers(t)) return;
    if (t.id === "rtvan") return this.swapStorey(Number(t.value) || 0);
    if (t.dataset.hus) {
      const f = t.dataset.hus;
      if (f === "use") return;   // gäller när ritningen sparas
      this.before();
      if (f === "building") {   // LG-5: byte gör om panelen (lägenhet döljer tak, taklutning och nock; taket sparas och kommer tillbaka)
        const fresh = t.value === "apartment" ? "apartment" : "villa"; if (pl.building.type === fresh) { this.hist.pop(); return; }
        pl.building = { type: fresh, tr: pl.building.tr || 0 }; this.drawDraw();
        const r = this.dlg.querySelector(fresh === "apartment" ? "#rtbl" : "#rtbv"); if (r) r.focus();
        return this.notify(fresh === "apartment" ? "Lägenhet: tomten och taket visas inte i 3D. Taket du valt sparas om du byter tillbaka." : "Villa eller radhus: tak och tomt visas i 3D.");
      }
      if (f === "tr") { const v = num(t.value); if (v >= 0 && v <= 60) pl.building.tr = Math.round(v); else { this.hist.pop(); t.value = String(pl.building.tr); return this.notify("Trappor upp ska vara mellan 0 och 60.", true); } }
      if (f === "nameLabel") pl.nameLabel = t.value.trim().slice(0, LIMIT.nameLabel);
      if (f === "north") pl.north = Number(t.value) || 0;
      if (f === "ceilHeight") { const v = num(t.value); if (v >= 2 && v <= 5) pl.ceilHeight = v; else { this.hist.pop(); t.value = number(pl.ceilHeight, 2); return this.notify("Takhöjden ska vara mellan 2 och 5 meter.", true); } }
      this.updTools(); this.r3Upd(); return;   // N15-28b: tak, takhöjd m.m. syns direkt i 3D bredvid
    }
    if (t.id === "rtvt" && !t.dataset.vv) { const v = num(t.value) / 100; if (v >= 0.05 && v <= 1) this.laterT = v; else { t.value = number((this.laterT || 0.15) * 100, 0); this.notify("Tjockleken ska vara mellan 5 och 100 cm.", true); } return; }
    const v = this.selected;
    if (t.dataset.vv && v && v.type === "wall") {
      const w = pl.wallList.find((x) => x.id === v.id); if (!w) return;
      if (/^(facade|colour)$/.test(t.dataset.vv)) return this._mat.matOthers(this, t, w);
      if (t.dataset.vv === "side") { this.before(); if (!["outdoor", "neighbour", "indoor"].includes(t.value)) delete w.side; else w.side = t.value; this.after(""); this.drawSide(); this.draw();
        const fon = w.side === "neighbour" && pl.openings.some((o) => o.wall === w.id && !doorLik(o.type));
        return this.notify(fon ? "Väggen står mot granne eller trapphus men har fönster – de visas inte i 3D." : `Väggen står mot ${({ outdoor: "outdoor", neighbour: "granne eller trapphus", indoor: "ett annat rum" })[w.side] || "det ritningen ger"}.`, fon); }
      if (t.dataset.vv === "t") { const x = num(t.value) / 100; if (!(x >= 0.05 && x <= 1)) { t.value = number(w.t * 100, 0); return this.notify("Tjockleken ska vara mellan 5 och 100 cm.", true); } this.before(); w.t = x; this.laterT = x; }
      else {
        const L = t.dataset.vv === "lengthM" ? num(t.value) : this.lengthM(w), g = t.dataset.vv === "aimDir" ? Number(t.value) : this.angle(w);
        if (!(L >= 0.1 && L <= 100)) { t.value = m2(this.lengthM(w)); return this.notify("Längden ska vara mellan 0,1 och 100 meter.", true); }
        this.before(); const r = g * Math.PI / 180; this.relocatePoint(w.b.slice(), [w.a[0] + Math.cos(r) * L, w.a[1] + Math.sin(r) * L]);
      }
      const i = pl.wallList.indexOf(w); this.after(i >= 0 ? this.wallText(w, i) + "." : "");
      return;
    }
    if (t.dataset.ov && v && v.type === "opening") { this.openingOthers(t, v.id); return; }
    if (t.dataset.rv && v && v.type === "room") {
      const r = pl.room.find((x) => x.id === v.id); if (!r) return;
      if (t.dataset.rv === "type") { this.before(); if (t.value === "balcony") r.type = "balcony"; else delete r.type; this.after(""); this.draw(); return this.notify(r.type ? `${r.nameLabel || "Rummet"} är en balkong: inget tak, räcke där ingen vägg står.` : `${r.nameLabel || "Rummet"} är ett vanligt rum.`); }
      if (/^(group|golvmat)$/.test(t.dataset.rv)) return this._mat.matOthers(this, t, r);
      if (t.dataset.rv === "nameLabel") { this.before(); r.nameLabel = t.value.trim().slice(0, LIMIT.nameLabel); this.after(""); this.notify(`Rummet heter ${r.nameLabel || "Rum"}.`); }
      if (t.dataset.rv === "area") {
        const other = t.value && pl.room.find((q) => q !== r && q.area_id === t.value);
        if (other) { t.value = r.area_id || ""; t.setAttribute("aria-invalid", "true"); return this.notify(`Området är redan kopplat till ${other.nameLabel || "ett annat rum"}. Välj ett område per rum.`, true); }
        t.removeAttribute("aria-invalid"); this.before(); r.area_id = t.value || null; this.updTools();
      }
      if (t.dataset.rv === "ceilHeight" || t.dataset.rv === "floor") {
        const th = t.dataset.rv === "ceilHeight", n = num(t.value), empty = !t.value.trim();
        if (!empty && !(th ? n >= 2 && n <= 5 : n >= -1.5 && n <= 1.5)) { t.setAttribute("aria-invalid", "true"); return this.notify(th ? "Takhöjden ska vara mellan 2 och 5 meter." : "Golvnivån ska vara mellan −1,5 och 1,5 meter.", true); }
        t.removeAttribute("aria-invalid"); this.before(); if (empty || (!th && !n)) delete r[t.dataset.rv]; else r[t.dataset.rv] = n; this.after("");
      }
      if (t.dataset.rv === "corner") { const pp = this.readCorner(t.value); if (!pp) { t.setAttribute("aria-invalid", "true"); return this.notify("Hörnen gick inte att läsa: minst tre rader med x; y i meter.", true); } this.before(); r.p = pp.map(circular); this.after(`${r.nameLabel}: ${m2(Math.abs(surface(r.p)))} m².`); }
    }
  },
  async save(b, tail = false) {   // anda: skriv över den andra skärmens ritning
    const k = this.k, pl = this.plan, usr = this.dlg.querySelector("#rtanv"), want = !!(usr && usr.checked);
    if (want && !pl.wallList.length) { this.notify("Rita minst en vägg innan huset kan visas i 3D.", true); usr.focus(); return; }
    const earlier = !!(k._data && k._data.drawn);
    if (want && !earlier && !(await ask(this.k, { title: "Visa det ritade huset på alla skärmar?", text: "Alla skärmar visar då det ritade huset i stället för husmodellen. Lampor, växter, grannskapet och bildläget följer inte med.", ja: "Visa det ritade huset" }))) return;
    b.disabled = true; b.setAttribute("aria-busy", "true"); this.notify("Sparar …");
    try {
      const { Collision } = await import(new URL("../datakalla.js" + new URL(import.meta.url).search, import.meta.url).href);
      let beforeUl = null, before3d = null;
      await theShape();
      const fresh = await k._others(PLAN_KEY, (v) => {   // läs om: områdeskopplingen kan ha ändrats på en annan skärm
      const iHA = this.cannon(v); if (iHA !== this.base && !(tail && this.other && iHA === this.cannon(this.other))) throw new Collision(v);   // ändrad igen efter frågan: fråga igen
      const before = JSON.parse(this.saved), haRoom = Object.fromEntries(v.room.map((r) => [r.id, r])), beforeRoom = Object.fromEntries((before.room || []).map((r) => [r.id, r]));
      const part = this.drawingPart(pl);
      part.room = pl.room.map((r) => {   // namn och område ändrade på en annan skärm (och inte här) behålls
        const h = haRoom[r.id], f = beforeRoom[r.id]; if (!h || !f) return r;
        return Object.assign({}, r, { nameLabel: r.nameLabel === f.nameLabel ? h.nameLabel : r.nameLabel, area_id: r.area_id === f.area_id ? h.area_id : r.area_id });
      });
      beforeUl = v.underlay; before3d = v.use ? JSON.parse(JSON.stringify(v)) : null;
      Object.assign(v, part, { use: want });
      return { write: normPlan(v) };
      }, planForm);
      this.base = this.cannon(planForm(fresh)); this.collisionAway();
      this.ulAfterSave(beforeUl, planForm(fresh).underlay);
      pl.use = want; this.saved = JSON.stringify(this.drawingPart(pl)); k._plan = planForm(fresh);
      if (earlier && want && before3d) {   // ramen ändrad (tomt, väggar): Zigbee-lägena räknas om
        const M = await import(new URL("./planbygge-mark.js" + new URL(import.meta.url).search, import.meta.url).href);
        const fr = M.frameIPlan(before3d), er = M.frameIPlan(planForm(fresh));
        await k._others("sg_zigbee_pos", (v) => (M.zbRecalc(v, fr, er) ? null : { write: null }));
      }
      b.disabled = false; b.removeAttribute("aria-busy");
      if (want || earlier) {   // 3D byggs om (modulen startas om, dialogen stängs)
        closeDialog(this.dlg);
        await k._buildAbout();
        const f = k.shadowRoot && k.shadowRoot.querySelector('.ovrad[data-fn="designer"] [data-rt="draw"]'); if (f) f.focus(); else if (k._canvas) k._canvas.focus();
        k._message(want ? "Det ritade huset visas nu i 3D." : "Husmodellen visas igen."); setTimeout(() => k._message(""), 5000);
        return;
      }
      this.notify("Ritningen är sparad i HA. Kryssa i Visa min ritning i 3D när den ska användas.");
    } catch (e) {
      b.disabled = false; b.removeAttribute("aria-busy"); if (e && e.collision) return this.collisionShow(e.now);
      k._error("husritaren (spara)", e);
      this.notify(`Kunde inte spara (${e && e.message ? e.message : "fel"}). Ritningen finns kvar här – försök igen.`, true);
    }
  },
  chooseTools(vk) {
    this.tools = vk; this.chain = null; this.roomP = null; if (this.ulMode) { this.ulCancel(); this.drawUl(); }
    this.updTools(); this.draw();
    if (vk[0] === "t") { this.drawSide(); return this.notify({ tgrans: "Tomtgräns: tryck på tomtens hörn.", tmark: "Markyta: välj sort och tryck på ytans hörn.", tdack: "Däck: tryck på däckets hörn.", tbed: "Rabatt: tryck på rabattens hörn och stäng på det första." }[vk]); }
    this.notify({ wall: "Vägg: tryck där väggen börjar och sedan där den slutar. Nästa vägg fortsätter från slutet. Esc avslutar.", room: "Rum: tryck på rummets hörn ett i taget. Tryck på första hörnet (eller Enter) för att stänga rummet.", choose: "Välj och flytta: tryck på en vägg, ett rum, en dörr eller ett fönster. Dra ett hörn för att flytta det, eller en dörr eller ett fönster längs väggen.", door: "Dörr: tryck på en vägg där dörren ska sitta (0,9 × 2,1 m). Dra en befintlig dörr längs väggen för att flytta den. Mått, öppningsriktning och sensor ändrar du under Valt.", windowPane: "Fönster: tryck på en vägg där fönstret ska sitta (1,2 × 1,2 m, bröstning 0,9 m). Dra ett befintligt fönster längs väggen för att flytta det. Mått och sensor ändrar du under Valt." }[vk]);
  },

  // ---------- ritytan ----------
  size() { const c = this.cv, r = c.getBoundingClientRect(), d = window.devicePixelRatio || 1; return { w: r.width, h: r.height, d }; },
  adapt() {
    const pl = this.plan, u = this.ul(), alla = [...pl.wallList.flatMap((w) => [w.a, w.b]), ...pl.room.flatMap((r) => r.p), ...(u && u.isVisible ? this.ulCorner(u) : [])];
    const s = this.cv ? this.size() : { w: 800, h: 500 }, xs = alla.map((q) => q[0]), zs = alla.map((q) => q[1]);
    const b = alla.length ? [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)] : [-1, -1, 11, 9];
    const bw = Math.max(4, b[2] - b[0]) + 2, bh = Math.max(4, b[3] - b[1]) + 2;
    this.view = { s: Math.max(8, Math.min(400, Math.min(s.w / bw, s.h / bh))), cx: (b[0] + b[2]) / 2, cz: (b[1] + b[3]) / 2 };
  },
  toSk(q) { const s = this.size(), v = this.view; return [s.w / 2 + (q[0] - v.cx) * v.s, s.h / 2 + (q[1] - v.cz) * v.s]; },
  toV(x, y) { const s = this.size(), v = this.view; return [v.cx + (x - s.w / 2) / v.s, v.cz + (y - s.h / 2) / v.s]; },
  zoomTo(f, x, y) {
    const s = this.size(); if (x == null) { x = s.w / 2; y = s.h / 2; }
    const before = this.toV(x, y); this.view.s = Math.max(8, Math.min(400, this.view.s * f));
    const after = this.toV(x, y); this.view.cx += before[0] - after[0]; this.view.cz += before[1] - after[1]; this.draw();
  },
  corner(ghost) {   // hörnen på aktiv våning (+ våningen under att snäppa till)
    const out = [], including = (x) => this.turnedOn(x) || (ghost && (x.storey || 0) === this.storey - 1);
    for (const w of this.plan.wallList) if (including(w)) out.push(w.a, w.b); for (const r of this.plan.room) if (including(r)) out.push(...r.p); return out;
  },
  whenCorner(sx, sy, except, custom) {
    let bestOf = null, bd = LAP;
    for (const q of this.corner(!custom)) { if (except && equal(q, except)) continue; const [x, y] = this.toSk(q), d = Math.hypot(x - sx, y - sy); if (d < bd) { bd = d; bestOf = q; } }
    return bestOf;
  },
  // snäpp: befintligt hörn > vinkel (15°) och längd (10 cm) från förra punkten > rutnätet (10 cm)
  snap(sx, sy, from) {
    const h = this.whenCorner(sx, sy); if (h) return { p: h.slice(), corner: true };
    const p = this.toV(sx, sy);
    if (from) {
      const dx = p[0] - from[0], dz = p[1] - from[1], L = avr(Math.hypot(dx, dz)), g = Math.round(Math.atan2(dz, dx) * 180 / Math.PI / ANGLE) * ANGLE * Math.PI / 180;
      return { p: circular([from[0] + Math.cos(g) * L, from[1] + Math.sin(g) * L]) };
    }
    return { p: circular([avr(p[0]), avr(p[1])]) };
  },
  hit(sx, sy) {   // vad som ligger under en punkt: vägg (nära linjen) före rum (inuti)
    const p = this.toV(sx, sy);
    let bestOf = null, bd = Infinity;
    for (const o of this.op()) {   // dörrar och fönster före väggen de sitter i
      const w = this.plan.wallList.find((x) => x.id === o.wall); if (!w) continue;
      const [A, B] = this.openingSk(o, w), vx = B[0] - A[0], view = B[1] - A[1], l2 = vx * vx + view * view || 1, t = ((sx - A[0]) * vx + (sy - A[1]) * view) / l2;
      if (t < 0 || t > 1) continue;
      const d = Math.hypot(sx - A[0] - t * vx, sy - A[1] - t * view);
      if (d < Math.max(LAP, w.t * this.view.s / 2 + 4) && d < bd) { bd = d; bestOf = { type: "opening", id: o.id }; }
    }
    if (bestOf) return bestOf;
    this.vg().forEach((w) => {
      const [ax, ay] = this.toSk(w.a), [bx, by] = this.toSk(w.b), vx = bx - ax, view = by - ay, l2 = vx * vx + view * view || 1;
      const t = Math.max(0, Math.min(1, ((sx - ax) * vx + (sy - ay) * view) / l2)), d = Math.hypot(sx - ax - t * vx, sy - ay - t * view);
      if (d < Math.max(LAP, w.t * this.view.s / 2 + 4) && d < bd) { bd = d; bestOf = { type: "wall", id: w.id }; }
    });
    if (bestOf) return bestOf;
    const room = this.rm(); for (let i = room.length - 1; i >= 0; i--) if (inside(p, room[i].p)) return { type: "room", id: room[i].id };
    return null;
  },
  // en punkt satt (tryck eller Enter): vad den gör beror på verktyget
  point(sn, sx, sy) {
    const p = sn.p, pl = this.plan;
    if (this.krPoint(p)) return;
    if (this.tools === "wall") {
      if (!this.chain) { this.chain = { start: p, last: p }; this.modeKey(`Vägg börjar i ${m2(p[0])}; ${m2(p[1])}. Sätt nästa punkt.`, true); this.draw(); return; }
      const from = this.chain.last;
      if (equal(from, p)) { this.chain = null; this.draw(); this.modeKey("Väggen avslutad.", true); return; }
      this.before(); const w = this.addWall(from, p); if (!w) return;
      const closed = equal(p, this.chain.start);
      this.chain = closed ? null : { start: this.chain.start, last: p };
      const freshOnes = this.tallySuggestion(); this.after("");
      const fy = freshOnes.length ? ` Väggarna sluter en yta på ${m2(Math.abs(surface(freshOnes[0])))} m² – Gör till rum finns under Förslag på rum.` : (this.sharing || []).length ? ` Väggarna delar ${this.sharing[0].r.nameLabel || "ett rum"} – Dela rummet finns under Förslag på rum.` : closed ? " Väggarna är slutna." : "";
      this.modeKey(`Vägg ${pl.wallList.length}: ${m2(this.lengthM(w))} m, ${this.angle(w)}°.${fy}${closed ? "" : " Fortsätt, eller Esc för att sluta."}`, true);
      return;
    }
    if (this.tools === "room") {
      if (this.roomP && this.roomP.length >= 3 && equal(p, this.roomP[0])) return this.closeRoom();
      if (this.roomP && this.roomP.some((q) => equal(q, p))) { this.modeKey("Det hörnet finns redan i rummet.", true); return; }
      (this.roomP ||= []).push(p); this.draw();
      this.modeKey(`Hörn ${this.roomP.length}: ${m2(p[0])}; ${m2(p[1])}.${this.roomP.length >= 3 ? " Tryck på första hörnet eller Enter för att stänga rummet." : ""}`, true);
      return;
    }
    if (this.tools === "door" || this.tools === "windowPane") {
      const tr = sx != null ? this.hit(sx, sy) : this.hitPoint(p);
      if (tr && tr.type === "opening") { this.selected = tr; this.drawSide(); this.draw(); this.modeKey(this.pickedText(tr) + " Dra den längs väggen för att flytta den.", true); return; }
      const nv = this.nearWall(sx != null ? this.toV(sx, sy) : p);
      if (!nv) { this.modeKey(`Tryck på en vägg för att sätta ${this.tools === "door" ? "en dörr" : "ett fönster"} där.`, true); return; }
      return this.addOpening(this.tools, nv.w, nv.s);
    }
    // välj
    const t = sx != null ? this.hit(sx, sy) : this.hitPoint(p);
    this.selected = t; this.drawSide(); this.draw();
    this.modeKey(this.pickedText(t), true);
  },
  pullOpening(id, sx, sy) {   // dörr/fönster följer pekaren längs sin vägg (10 cm-steg, stannar vid väggände och grannöppning)
    const o = this.plan.openings.find((q) => q.id === id), w = o && this.plan.wallList.find((q) => q.id === o.wall); if (!w) return;
    const p = this.toV(sx, sy), L = this.lengthM(w), s = ((p[0] - w.a[0]) * (w.b[0] - w.a[0]) + (p[1] - w.a[1]) * (w.b[1] - w.a[1])) / L;
    const n = this.normOpening(Object.assign({}, o, { pos: avr(Math.max(0, Math.min(L, s))) }), w);
    if (n && !this.collision(n) && Math.abs(n.pos - o.pos) > 0.001) o.pos = n.pos;
    this.cv.style.cursor = "grabbing"; this.draw(); this.modeKey(`${this.openingText(o).split(":")[0]}: ${m2(o.pos)} m från väggens början.`);
  },
  openingSk(o, w) {   // öppningens ändar på skärmen
    const L = this.lengthM(w), ux = (w.b[0] - w.a[0]) / L, uz = (w.b[1] - w.a[1]) / L, s0 = o.pos - o.width / 2, s1 = o.pos + o.width / 2;
    return [this.toSk([w.a[0] + ux * s0, w.a[1] + uz * s0]), this.toSk([w.a[0] + ux * s1, w.a[1] + uz * s1])];
  },
  hitPoint(p) { const [x, y] = this.toSk(p); return this.hit(x, y); },
  closeRoom() {
    if (this.krMode === "plot") return this.outdoorClose();
    if (!this.roomP || this.roomP.length < 3) { this.modeKey("Ett rum behöver minst tre hörn.", true); return; }
    if (Math.abs(surface(this.roomP)) < 0.25) { this.modeKey("Rummet blir för litet (under 0,25 m²). Sätt hörnen längre isär.", true); return; }
    this.before(); const r = this.addRoom(this.roomP); this.roomP = null; if (!r) return;
    this.selected = { type: "room", id: r.id };
    this.after(""); this.modeKey(`${r.nameLabel} skapat, ${m2(Math.abs(surface(r.p)))} m². Ge det ett namn under Valt.`, true);
  },
  modeKey(t, important) {   // rad under ritytan: läget för markören (lugnt) eller vad som just hände (direkt)
    if (!this.modeEl) return;
    clearTimeout(this.modeT);
    if (important) { this.modeEl.textContent = t; this.calm = performance.now() + 2500; return; }
    if (performance.now() < (this.calm || 0)) return;
    this.modeT = setTimeout(() => { if (this.modeEl) this.modeEl.textContent = t; }, 350);
  },
  groundMode() {
    const m = this.mark, from = this.tools === "wall" && this.chain ? this.chain.last : this.roomP && this.roomP[this.roomP.length - 1];
    let t = `Markören: x ${m2(m[0])} m, y ${m2(m[1])} m.`;
    if (from) { const L = Math.hypot(m[0] - from[0], m[1] - from[1]), g = Math.round(((Math.atan2(m[1] - from[1], m[0] - from[0]) * 180 / Math.PI) + 360) % 360); if (L > 0) t += ` ${m2(L)} m från förra punkten, ${g}°.`; }
    const h = this.corner().find((q) => equal(q, m)); if (h) t += " På ett hörn.";
    if (this.tools === "door" || this.tools === "windowPane") { const nv = this.nearWall(m); t += nv ? ` På vägg ${this.plan.wallList.indexOf(nv.w) + 1}, ${m2(nv.s)} m från början. Enter sätter ${this.tools === "door" ? "en dörr" : "ett fönster"}.` : " Inte på någon vägg."; }
    return t;
  },
  listenCanvas() {
    const c = this.cv; let down = null, drag = null;
    c.addEventListener("pointerdown", (e) => {
      if (e.button !== 0 && e.pointerType === "mouse") return;
      c.focus({ preventScroll: true }); c.setPointerCapture(e.pointerId);
      const r = c.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      down = { x, y, cx: this.view.cx, cz: this.view.cz, move: false };
      if (this.ulMode === "relocate" && this.ul()) { const u = this.ul(); down.ul = [u.x, u.z]; return; }
      if (this.ulMode === "scale") return;
      if (this.tools === "choose") { const h = this.whenCorner(x, y, null, true); if (h) down.corner = h.slice(); }
      if (!down.corner && ["choose", "door", "windowPane"].includes(this.tools)) { const t = this.hit(x, y); if (t && t.type === "opening") down.opening = t.id; }
    });
    c.addEventListener("pointermove", (e) => {
      const r = c.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      if (down) {
        if (!down.move && Math.hypot(x - down.x, y - down.y) > 8 && down.ul) { down.move = true; this.before(); }
        if (down.ul && down.move) { const u = this.ul(); if (u) { u.x = Math.round((down.ul[0] + (x - down.x) / this.view.s) * 100) / 100; u.z = Math.round((down.ul[1] + (y - down.y) / this.view.s) * 100) / 100; this.draw(); } return; }
        if (!down.move && Math.hypot(x - down.x, y - down.y) > 8) { down.move = true; if (down.corner) { this.before(); drag = down.corner; } if (down.opening) { this.before(); down.openingStart = (this.plan.openings.find((o) => o.id === down.opening) || {}).pos; this.selected = { type: "opening", id: down.opening }; } }
        if (down.move) {
          if (down.opening) { this.pullOpening(down.opening, x, y); return; }
          if (drag) { const sn = this.snap(x, y); const h = this.whenCorner(x, y, drag); const to = h ? h.slice() : sn.p; this.relocatePoint(drag, to); drag = to; this.mark = to; this.draw(); this.modeKey(`Hörnet: ${m2(to[0])}; ${m2(to[1])}.`); }
          else { this.view.cx = down.cx - (x - down.x) / this.view.s; this.view.cz = down.cz - (y - down.y) / this.view.s; this.draw(); }
          return;
        }
      }
      const from = latestPkt(this);
      this.mark = this.snap(x, y, from).p; this.draw(); this.modeKey(this.groundMode());
      const vk = this.tools, tr = ["choose", "door", "windowPane"].includes(vk) && !(vk === "choose" && this.whenCorner(x, y)) ? this.hit(x, y) : null;
      c.style.cursor = vk === "choose" && this.whenCorner(x, y) ? "move" : tr && tr.type === "opening" ? "grab" : "";
    });
    const end = (e) => {
      if (!down) return;
      const r = c.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, var_ = down; down = null;
      if (drag) { drag = null; this.after(""); this.modeKey("Hörnet flyttat.", true); return; }
      if (var_.ul) { if (var_.move) { this.after(""); const u = this.ul(); this.modeKey(`Bilden flyttad${u ? ` (mitten ${m2(u.x)}; ${m2(u.z)})` : ""}.`, true); } return; }
      if (this.ulMode === "scale" && !var_.move && e.type !== "pointercancel") { this.mark = this.toV(x, y); this.ulShellPoint(this.mark); return; }
      if (var_.opening && var_.move) {
        const o = this.plan.openings.find((q) => q.id === var_.opening);
        if (!o || Math.abs(o.pos - var_.openingStart) < 0.005) { this.hist.pop(); this.updTools(); this.drawSide(); this.draw(); return; }
        this.after(""); this.modeKey(`${this.openingText(o).split(":")[0]} flyttad till ${m2(o.pos)} m från väggens början.`, true); return;
      }
      if (var_.move || e.type === "pointercancel") return;
      const from = latestPkt(this);
      const sn = this.snap(x, y, from); this.mark = sn.p; this.point(sn, x, y);
    };
    c.addEventListener("pointerup", end); c.addEventListener("pointercancel", end);
    c.addEventListener("dblclick", (e) => { e.preventDefault(); if (this.chain) { this.chain = null; this.draw(); this.modeKey("Väggen avslutad.", true); } else if (this.roomP && this.roomP.length >= 3) this.closeRoom(); });
    c.addEventListener("wheel", (e) => { e.preventDefault(); const r = c.getBoundingClientRect(); this.zoomTo(e.deltaY < 0 ? 1.15 : 1 / 1.15, e.clientX - r.left, e.clientY - r.top); }, { passive: false });
    c.addEventListener("keydown", (e) => this.tangent(e));
    c.addEventListener("focus", () => { this.draw(); this.modeKey(this.groundMode(), true); });
  },
  tangent(e) {
    const K = e.key, step = e.shiftKey ? 1 : CELL_OF;
    const arrow = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[K];
    if (arrow && !e.ctrlKey && !e.altKey && !e.metaKey) {
      e.preventDefault();
      if (this.ulMode === "relocate" && this.ul()) { if (!e.repeat) this.before(); this.ulRelocate(arrow[0], arrow[1]); this.updTools(); const u = this.ul(); this.modeKey(`Bilden: mitten ${m2(u.x)}; ${m2(u.z)}.`); return; }
      this.mark = circular([avr(this.mark[0] + arrow[0]), avr(this.mark[1] + arrow[1])]);
      const [x, y] = this.toSk(this.mark), s = this.size();   // markören utanför bild: vyn följer med
      if (x < 20 || y < 20 || x > s.w - 20 || y > s.h - 20) { this.view.cx = this.mark[0]; this.view.cz = this.mark[1]; }
      this.draw(); this.modeKey(this.groundMode()); return;
    }
    if (K === "Enter" || K === " ") {
      e.preventDefault();
      if (this.ulMode === "scale") return this.ulShellPoint(this.mark.slice());
      if (this.ulMode === "relocate") return this.ulModeAssign("relocate");
      if (K === "Enter" && this.tools === "room" && this.roomP && this.roomP.length >= 3 && !equal(this.mark, this.roomP[this.roomP.length - 1])) { this.point({ p: this.mark.slice() }); return; }
      if (K === "Enter" && this.tools === "room" && this.roomP && this.roomP.length >= 3) return this.closeRoom();
      this.point({ p: this.mark.slice() }); return;
    }
    if (K === "Escape") {
      if (this.ulMode) { e.preventDefault(); e.stopPropagation(); this.ulModeAssign(this.ulMode); return; }
      if (this.chain || this.roomP || this.selected) {
        e.preventDefault(); e.stopPropagation();
        const t = this.chain ? "Väggen avslutad." : this.roomP ? "Rummet avbrutet." : "Inget valt.";
        this.chain = null; this.roomP = null; this.selected = null; this.drawSide(); this.draw(); this.modeKey(t, true);
      }
      return;
    }
    if (K === "PageUp" || K === "PageDown") { e.preventDefault(); return this.swapStorey(this.storey + (K === "PageUp" ? 1 : -1)); }
    if (K === "Delete" || K === "Backspace") { e.preventDefault(); return this.takeAway(); }
    if (K === "+" || K === "=") { e.preventDefault(); return this.zoomTo(1.4); }
    if (K === "-") { e.preventDefault(); return this.zoomTo(1 / 1.4); }
    if (/^[1-7]$/.test(K)) { e.preventDefault(); this.chooseTools((this.krMode === "plot" ? ["tgrans", "tmark", "tdack", "tlinje", "ttrad", "thojd", "tbed"] : ["wall", "room", "choose", "door", "windowPane"])[Number(K) - 1] || this.tools); }
  },
  draw() {
    this.r3Upd();   // N15-22: 3D bredvid följer ritningen (bygger bara om när något ändrats)
    const c = this.cv; if (!c || !c.isConnected || !this.view) return;
    const s = this.size(); if (!s.w || !s.h) return;
    if (c.width !== Math.round(s.w * s.d) || c.height !== Math.round(s.h * s.d)) { c.width = Math.round(s.w * s.d); c.height = Math.round(s.h * s.d); }
    const x = c.getContext("2d"), v = this.view, pl = this.plan, selected = this.selected;
    x.setTransform(s.d, 0, 0, s.d, 0, 0);
    x.fillStyle = RF.bg; x.fillRect(0, 0, s.w, s.h);
    this.drawUnderlay(x);
    // rutnätet: 10 cm (bara när det syns), 1 m, 5 m
    const [x0, z0] = this.toV(0, 0), [x1, z1] = this.toV(s.w, s.h);
    const lines = (d, colour, b) => {
      x.strokeStyle = colour; x.lineWidth = b; x.beginPath();
      for (let g = Math.ceil(x0 / d) * d; g <= x1; g += d) { const sx = Math.round(this.toSk([g, 0])[0]) + 0.5; x.moveTo(sx, 0); x.lineTo(sx, s.h); }
      for (let g = Math.ceil(z0 / d) * d; g <= z1; g += d) { const sy = Math.round(this.toSk([0, g])[1]) + 0.5; x.moveTo(0, sy); x.lineTo(s.w, sy); }
      x.stroke();
    };
    if (v.s >= 60) lines(CELL_OF, "rgba(255,255,255,.07)", 1);
    lines(1, "rgba(255,255,255,.18)", 1);
    lines(5, "rgba(255,255,255,.32)", 1);
    // våningen under: streckade väggar att rita efter
    if (this.storey > 0) {
      x.setLineDash([6, 5]); x.strokeStyle = "rgba(201,210,234,.55)"; x.lineWidth = 2; x.beginPath();
      for (const w of pl.wallList) if ((w.storey || 0) === this.storey - 1) { const [ax, ay] = this.toSk(w.a), [bx, by] = this.toSk(w.b); x.moveTo(ax, ay); x.lineTo(bx, by); }
      x.stroke(); x.setLineDash([]);
    }
    // rummen
    x.font = "600 13px system-ui, sans-serif"; x.textAlign = "center"; x.textBaseline = "middle";
    const ROOM = this.rm(), VG = this.vg();
    for (const r of ROOM) {
      const isIt = selected && selected.id === r.id;
      x.beginPath(); r.p.forEach((q, i) => { const [a, b] = this.toSk(q); i ? x.lineTo(a, b) : x.moveTo(a, b); }); x.closePath();
      x.fillStyle = isIt ? "rgba(255,210,122,.28)" : "rgba(141,155,196,.16)"; x.fill();
      if (isIt) { x.setLineDash([6, 4]); x.strokeStyle = RF.current; x.lineWidth = 2; x.stroke(); x.setLineDash([]); }
    }
    // förslag på rum: streckad grön kant + text (formen och texten bär betydelsen, inte bara färgen)
    for (const f of [...(this.suggestion || []), ...(this.sharing || []).flatMap((d) => d.surfaces)]) {
      x.beginPath(); f.forEach((q, i) => { const [a, b] = this.toSk(q); i ? x.lineTo(a, b) : x.moveTo(a, b); }); x.closePath();
      x.fillStyle = "rgba(126,226,168,.10)"; x.fill(); x.setLineDash([10, 6]); x.strokeStyle = RF.green; x.lineWidth = 2; x.stroke(); x.setLineDash([]);
    }
    // väggarna
    x.lineCap = "square";
    for (const w of VG) {
      const isIt = selected && selected.id === w.id, [ax, ay] = this.toSk(w.a), [bx, by] = this.toSk(w.b);
      x.strokeStyle = isIt ? RF.current : "#e8ecf7"; x.lineWidth = Math.max(3, w.t * v.s);
      x.beginPath(); x.moveTo(ax, ay); x.lineTo(bx, by); x.stroke();
      if (w.side === "neighbour" && !isIt) { x.strokeStyle = RF.dark; x.lineWidth = Math.max(1.5, w.t * v.s * 0.35); x.setLineDash([3, 4]); x.beginPath(); x.moveTo(ax, ay); x.lineTo(bx, by); x.stroke(); x.setLineDash([]); }   // grannvägg: streckad (form, inte bara färg)
      if (isIt) { x.strokeStyle = RF.dark; x.lineWidth = 1.5; x.setLineDash([5, 4]); x.beginPath(); x.moveTo(ax, ay); x.lineTo(bx, by); x.stroke(); x.setLineDash([]); }
    }
    // dörrar och fönster: hål i väggen, dörrblad med svängbåge, fönster som dubbel linje; sensor = liten ring bredvid
    for (const o of this.op()) {
      const w = pl.wallList.find((q) => q.id === o.wall); if (!w) continue;
      const isIt = selected && selected.id === o.id, [A, B] = this.openingSk(o, w), bw = Math.max(3, w.t * v.s), L = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1;
      const ux = (B[0] - A[0]) / L, uy = (B[1] - A[1]) / L, nx = -uy * o.out, fresh = ux * o.out, colour = isIt ? RF.current : "#9fd3ff";
      this.openingDraw(x, o, A, B, bw, isIt, RF);
      if (isIt) { x.lineWidth = 1.5; x.setLineDash([3, 3]); x.strokeRect(Math.min(A[0], B[0]) - bw, Math.min(A[1], B[1]) - bw, Math.abs(B[0] - A[0]) + 2 * bw, Math.abs(B[1] - A[1]) + 2 * bw); x.setLineDash([]); }
    }
    x.lineCap = "square";
    // mått på vald vägg och etiketter i rummen (etiketterna sist, ovanpå väggarna)
    const label = (t, a, b, colour) => { x.lineWidth = 4; x.strokeStyle = RF.bg; x.strokeText(t, a, b); x.fillStyle = colour || "#fff"; x.fillText(t, a, b); };
    for (const r of ROOM) {
      const [cx, cy] = this.toSk(middle(r.p));
      label(r.nameLabel || "Rum", cx, cy - 8); label(`${m2(Math.abs(surface(r.p)))} m²`, cx, cy + 9, RF.text);
    }
    (this.suggestion || []).forEach((f, i) => { const [cx, cy] = this.toSk(middle(f)); label(`Yta ${i + 1} – rum?`, cx, cy, RF.green); });
    for (const d of this.sharing || []) d.surfaces.forEach((f, i) => { const [cx, cy] = this.toSk(middle(f)); label(`Del ${i + 1} – dela?`, cx, cy + 26, RF.green); });
    for (const w of VG) {
      if (!(selected && selected.id === w.id) && v.s < 30) continue;
      const [ax, ay] = this.toSk(w.a), [bx, by] = this.toSk(w.b), L = Math.hypot(bx - ax, by - ay); if (L < 50 && !(selected && selected.id === w.id)) continue;
      const nx = -(by - ay) / (L || 1), fresh = (bx - ax) / (L || 1), off = Math.max(3, w.t * v.s) / 2 + 11;
      label(`${m2(this.lengthM(w))} m`, (ax + bx) / 2 + nx * off, (ay + by) / 2 + fresh * off, selected && selected.id === w.id ? RF.current : RF.text);
    }
    // hörnen (handtag i Välj)
    if (this.tools === "choose") for (const q of this.corner(false)) { const [a, b] = this.toSk(q); x.fillStyle = RF.dark; x.strokeStyle = RF.current; x.lineWidth = 2; x.beginPath(); x.rect(a - 5, b - 5, 10, 10); x.fill(); x.stroke(); }
    // pågående vägg/rum
    const from = this.tools === "wall" && this.chain ? this.chain.last : null;
    if (this.roomP && this.roomP.length) {
      x.setLineDash([6, 4]); x.strokeStyle = RF.current; x.lineWidth = 2; x.beginPath();
      [...this.roomP, this.mark].forEach((q, i) => { const [a, b] = this.toSk(q); i ? x.lineTo(a, b) : x.moveTo(a, b); }); x.stroke(); x.setLineDash([]);
      for (const q of this.roomP) { const [a, b] = this.toSk(q); x.fillStyle = RF.current; x.beginPath(); x.arc(a, b, 5, 0, 7); x.fill(); }
    }
    if (from) {
      const [ax, ay] = this.toSk(from), [bx, by] = this.toSk(this.mark);
      x.setLineDash([8, 5]); x.strokeStyle = RF.current; x.lineWidth = Math.max(3, this.thickness() * v.s); x.beginPath(); x.moveTo(ax, ay); x.lineTo(bx, by); x.stroke(); x.setLineDash([]);
      const L = Math.hypot(this.mark[0] - from[0], this.mark[1] - from[1]), g = Math.round(((Math.atan2(this.mark[1] - from[1], this.mark[0] - from[0]) * 180 / Math.PI) + 360) % 360);
      if (L > 0) label(`${m2(L)} m · ${g}°`, (ax + bx) / 2, (ay + by) / 2 - 16, RF.current);
    }
    // markören: kors + ring (syns för tangentbord och mus)
    this.drawDkGround(x, label);
    this.drawViGround(x, label);
    this.drawVfGround(x, label);
    this.drawUlGround(x, label);
    this.drawKrGround(x);
    if (document.activeElement === this.k || this.k.shadowRoot.activeElement === c || from || this.roomP || this.tools !== "choose" || this.ulMode === "scale") {
      const [a, b] = this.toSk(this.mark);
      x.strokeStyle = "#ffb020"; x.lineWidth = 2; x.beginPath(); x.moveTo(a - 12, b); x.lineTo(a + 12, b); x.moveTo(a, b - 12); x.lineTo(a, b + 12); x.stroke();
      x.beginPath(); x.arc(a, b, 6, 0, 7); x.stroke();
    }
    // skala och norr
    const sk = v.s >= 40 ? 1 : 5, sl = sk * v.s;
    x.fillStyle = "rgba(11,15,28,.8)"; x.fillRect(8, s.h - 34, sl + 60, 26);
    x.strokeStyle = "#fff"; x.lineWidth = 2; x.beginPath(); x.moveTo(14, s.h - 16); x.lineTo(14 + sl, s.h - 16); x.moveTo(14, s.h - 21); x.lineTo(14, s.h - 11); x.moveTo(14 + sl, s.h - 21); x.lineTo(14 + sl, s.h - 11); x.stroke();
    x.textAlign = "left"; label(`${sk} m`, 20 + sl, s.h - 16);
    const nr = pl.north * Math.PI / 180, nx = s.w - 30, fresh = 32;
    x.save(); x.translate(nx, fresh); x.rotate(nr); x.fillStyle = "#fff"; x.beginPath(); x.moveTo(0, -16); x.lineTo(7, 8); x.lineTo(0, 3); x.lineTo(-7, 8); x.closePath(); x.fill(); x.restore();
    x.textAlign = "center"; label("N", nx - Math.sin(nr) * 26, fresh - 0 - Math.cos(nr) * 26 + 0);
  },
};
const viStubble = {   // ersätts av viMetoder när modulen har laddats; tills dess finns inga förslag att rita eller hantera
  viLoad() {
    if (viCharging) return viCharging;
    viCharging = import(new URL("./vektorimport.js" + new URL(import.meta.url).search, import.meta.url).href).then((m) => {
      viStyle = m.VI_CSS; Object.assign(designer, m.viMethods);
      const st = this.dlg && this.dlg.querySelector("style"); if (st) st.textContent += m.VI_CSS;
      this.drawVi();
    }).catch((e) => { viCharging = null; console.error("sg-hus-3d: vektorimporten kunde inte laddas", e); });
    return viCharging;
  },
  drawVi() { this.viLoad(); }, viClick() { return false; }, viOthers() { return false; }, drawViGround() {},
};
let dkCharging = null, dkStyle = "";
const dkStubble = {   // I48: dammsugarkartan (~16 kB) laddas när ritarens sida ritas första gången, som vektorimporten
  drawDk() {
    dkCharging ||= import(new URL("./dammkarta.js" + new URL(import.meta.url).search, import.meta.url).href).then((m) => {
      dkStyle = m.DK_CSS; Object.assign(designer, m.dkMethods); const st = this.dlg && this.dlg.querySelector("style"); if (st) st.textContent += m.DK_CSS; this.drawDk();
    }).catch((e) => { dkCharging = null; console.error("sg-hus-3d: dammsugarkartan kunde inte laddas", e); });
  },
  dkClick() { return false; }, dkOthers() { return false; }, drawDkGround() {},
};
let rvCharging = null, rvStyle = "";
const rvStubble = {   // N15-19: väggvyn (fn/ritvagg.js, ~6 kB) laddas första gången en vägg, dörr eller ett fönster väljs
  rvHtml() {
    rvCharging ||= import(new URL("./ritvagg.js" + new URL(import.meta.url).search, import.meta.url).href).then((m) => {
      rvStyle = m.RV_CSS; Object.assign(designer, m.rvMethods); const st = this.dlg && this.dlg.querySelector("style"); if (st) st.textContent += m.RV_CSS; this.drawSide();
    }).catch((e) => { rvCharging = null; console.error("sg-hus-3d: väggvyn kunde inte laddas", e); });
    return "";
  },
  rvConnect() {},
};
let krCharging = null, krStyle = "";
const krStubble = {   // HB-1: byggnader och takläget (fn/ritare-kropp.js) laddas när ritsidan visas första gången
  krDraw() {
    krCharging ||= Promise.all(["./ritare-kropp.js", "./ritare-opp.js"].map((f) => import(new URL(f + new URL(import.meta.url).search, import.meta.url).href))).then(([m, op]) => {
      krStyle = m.KR_CSS; Object.assign(designer, m.krMethods, op.openingMethods); const st = this.dlg && this.dlg.querySelector("style"); if (st) st.textContent += m.KR_CSS; this.drawSide(); this.draw();
    }).catch((e) => { krCharging = null; console.error("sg-hus-3d: byggnaderna kunde inte laddas", e); });
  },
  krClick() { return false; }, krOthers() { return false; }, krPoint() { return false; }, drawKrGround() {},
  openingText() { return "Öppningen"; }, openingPanel() {}, openingOthers() {}, openingDraw() {},   // fn/ritare-opp.js
};
let r3Charging = null;
const r3Stubble = {   // N15-22: 3D bredvid ritningen (fn/rit3d.js, ~12 kB) laddas när knappen trycks eller valet minns sedan förra gången
  r3Load(since) {
    r3Charging ||= import(new URL("./rit3d.js" + new URL(import.meta.url).search, import.meta.url).href).then((m) => {
      Object.assign(designer, m.r3Methods); const st = this.dlg && this.dlg.querySelector("style"); if (st) st.textContent += m.R3_CSS;
    }).catch((e) => { r3Charging = null; console.error("sg-hus-3d: 3D bredvid kunde inte laddas", e); this.notify("3D bredvid kunde inte laddas. Försök igen.", true); });
    r3Charging.then(() => { if (this.r3Init !== r3Stubble.r3Init) since(); });
  },
  r3Init() { let turnedOn = false; try { turnedOn = localStorage.getItem("sg_r3_bredvid") === "1"; } catch (e) {} if (turnedOn) this.r3Load(() => this.r3Init()); },
  r3Toggle() { this.r3Load(() => this.r3Toggle()); },
  r3Upd() {}, r3Close() {},
};
Object.assign(designer, underlayMethods, vfMethods, rvStubble, dkStubble, viStubble, r3Stubble, krStubble);
export default designer;

function inside(p, pp) {
  let in_ = false;
  for (let i = 0, j = pp.length - 1; i < pp.length; j = i++) {
    const [xi, zi] = pp[i], [xj, zj] = pp[j];
    if ((zi > p[1]) !== (zj > p[1]) && p[0] < (xj - xi) * (p[1] - zi) / (zj - zi) + xi) in_ = !in_;
  }
  return in_;
}
function middle(pp) {   // tyngdpunkt (faller tillbaka på medelvärdet för nästan platta polygoner)
  const A = surface(pp); let cx = 0, cz = 0;
  if (Math.abs(A) < 1e-6) { for (const q of pp) { cx += q[0]; cz += q[1]; } return [cx / pp.length, cz / pp.length]; }
  for (let i = 0; i < pp.length; i++) { const [x1, z1] = pp[i], [x2, z2] = pp[(i + 1) % pp.length], f = x1 * z2 - x2 * z1; cx += (x1 + x2) * f; cz += (z1 + z2) * f; }
  const c = [cx / (6 * A), cz / (6 * A)];
  return inside(c, pp) ? c : [pp.reduce((s, q) => s + q[0], 0) / pp.length, pp.reduce((s, q) => s + q[1], 0) / pp.length];
}

// ---------- slutna ytor mellan väggarna (förslag på rum) ----------
// Väggarnas mittlinjer blir en plan graf; väggar delas där en annan väggs ände ligger på dem (T-anslutning).
// Varje yta följs genom att ta närmaste kant medurs i varje hörn; den yttre ytan har motsatt riktning och hoppas över.
// Korsande väggar utan gemensam punkt ger ingen yta (rita dem som två väggar som möts i en punkt).
const ytK = (p) => Math.round(p[0] * 100) + "," + Math.round(p[1] * 100);
function ytKey(f) { return f.map(ytK).sort().join(" "); }
function closedSurfaces(wallList) {
  const nod = new Map(), adj = new Map(), edges = new Set(), changes = wallList.flatMap((w) => [w.a, w.b]);
  const add = (a, b) => {
    const ka = ytK(a), kb = ytK(b); if (ka === kb) return;
    const e = ka < kb ? ka + "|" + kb : kb + "|" + ka; if (edges.has(e)) return; edges.add(e);
    nod.set(ka, a); nod.set(kb, b); for (const [x, y] of [[ka, kb], [kb, ka]]) { if (!adj.has(x)) adj.set(x, []); adj.get(x).push(y); }
  };
  for (const w of wallList) {
    const L = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]); if (L < 0.05) continue;
    const ux = (w.b[0] - w.a[0]) / L, uz = (w.b[1] - w.a[1]) / L, pkt = [[0, w.a], [L, w.b]];
    for (const q of changes) { const s = (q[0] - w.a[0]) * ux + (q[1] - w.a[1]) * uz, d = Math.abs((q[0] - w.a[0]) * -uz + (q[1] - w.a[1]) * ux); if (s > 0.01 && s < L - 0.01 && d < 0.02) pkt.push([s, q]); }
    pkt.sort((x, y) => x[0] - y[0]); for (let i = 1; i < pkt.length; i++) add(pkt[i - 1][1], pkt[i][1]);
  }
  const angle = (a, b) => Math.atan2(nod.get(b)[1] - nod.get(a)[1], nod.get(b)[0] - nod.get(a)[0]);
  for (const [k, l] of adj) l.sort((x, y) => angle(k, x) - angle(k, y));
  const sett = new Set(), out = [];
  for (const [u, l0] of adj) for (const v0 of l0) {
    if (sett.has(u + ">" + v0)) continue;
    const f = []; let a = u, b = v0, ok = false;
    for (let n = 0; n < 2000; n++) {
      sett.add(a + ">" + b); f.push(a);
      const l = adj.get(b), c = l[(l.indexOf(a) - 1 + l.length) % l.length];
      a = b; b = c; if (a === u && b === v0) { ok = true; break; }
    }
    if (!ok) continue;
    // ta bort återvändsgränder (a-b-a) och punkter mitt på raka sträckor
    const k = f.slice(); let changeOf = true;
    while (changeOf && k.length >= 3) {
      changeOf = false;
      for (let i = 0; i < k.length; i++) {
        const j = (i + 1) % k.length, h = (i + 2) % k.length;
        if (k[i] === k[j]) { k.splice(j, 1); changeOf = true; break; }
        if (k[i] === k[h]) { for (const r of [j, h].sort((x, y) => y - x)) k.splice(r, 1); changeOf = true; break; }
      }
    }
    let pp = k.map((x) => nod.get(x));
    pp = pp.filter((q, i) => { const p = pp[(i - 1 + pp.length) % pp.length], n = pp[(i + 1) % pp.length]; return Math.abs((q[0] - p[0]) * (n[1] - q[1]) - (q[1] - p[1]) * (n[0] - q[0])) > 1e-4; });
    if (pp.length < 3 || new Set(pp.map(ytK)).size !== pp.length || pp.length > LIMIT.corner) continue;
    if (surface(pp) <= 0 || surface(pp) < 1) continue;   // den yttre ytan (motsatt riktning) och smala skrymslen under 1 m²
    out.push(pp);
  }
  return out;
}
