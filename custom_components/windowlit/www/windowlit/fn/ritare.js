import { arSv } from "./sprak.js";   // HX-3d2: Husritaren på engelska
import { ikon } from "./ikoner.js";   // PR3-14: ✕ som ikon
// Husritaren (GENOMGANG #6, delsteg 6a + 6b). Bara admin. Raden "Husritaren" i översikten öppnar en dialog med två flikar:
// - Rummen: namn och HA-område för husets rum. Husmodellen från Python (originalhuset): namnen i sg_namn ("rum:<grupp>",
//   "rumdel:<rum>"), områdena i sg_planritning.omraden. Ritat hus: namn och område sparas i ritningens rum.
// - Rita huset: 2D-rityta (rutnät 10 cm, vinklar snäpper var 15°, mått i meter, ångra/gör om, full tangentbordsstyrning)
//   och en listvy över väggar och rum som alternativ. Ritningen sparas i sg_planritning; "Visa det ritade huset i 3D"
//   byter modellen på alla skärmar (fn/planbygge.js bygger den i webbläsaren). Dörrar, fönster och sensorer: delsteg 6c.
// Koordinater i ritningen: x åt höger (öster), y nedåt (söder) i meter – samma som modellens x och z.
import { esc, tal } from "../oversikt.js";
import { fraga, stangDialog, vidStang, RIT_FARG as RF } from "./stil.js";   // U6a: ersätter webbläsarens bekräftelseruta
import { PLAN_NYCKEL, GRANS, OPP_STD, normPlan, yta, arLagenhet } from "./planbygge.js";
import { underlagMetoder, UL_CSS } from "./underlag.js";
import { vfMetoder, VF_CSS } from "./vaggforslag.js";
// PR3-8: vektorimporten (SVG/DXF, ~29 kB) laddas när ritarens dialog ritas första gången, inte när kortet startar
let viLaddning = null, viStil = "";

const NAMN_KEY = "sg_namn";
const IKON = '<svg class="ovi" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3h18v18H3zm2 2v14h6v-5h2v5h6v-8h-8V9h8V5h-6v2h-2V5z"/></svg>';
const RUT = 0.1, VINKEL = 15, FANG = 14;   // rutnät (m), vinkelsnäpp (°), fångstavstånd till hörn (px)
const HIST = 100;
const RIKT = (g) => ({ 0: "åt höger", 90: "nedåt", 180: "åt vänster", 270: "uppåt" }[g] || "");
const num = (v) => { const n = Number(String(v == null ? "" : v).replace(",", ".").replace("−", "-").trim()); return Number.isFinite(n) ? n : NaN; };
const m2 = (v) => tal(v, 2);
const avr = (v) => Math.round(v / RUT) * RUT;
const lika = (a, b) => Math.abs(a[0] - b[0]) < 1e-6 && Math.abs(a[1] - b[1]) < 1e-6;
const rund = (p) => [Math.round(p[0] * 100) / 100, Math.round(p[1] * 100) / 100];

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

const ritare = {
  start(ctx) {
    this.k = ctx.kort; this.admin = !!ctx.admin;
    if (!this.admin) return;
    this.byggRad();
  },
  stopp() {
    this.stoppad = true;
    clearTimeout(this.stm); clearTimeout(this.lageT);
    if (this.ro) this.ro.disconnect();
    this.r3Stang();
    if (this.dlg) { try { if (this.dlg.open) this.dlg.close(); } catch (e) {} this.dlg.remove(); this.dlg = null; }
    if (this.admin) this.k._ovTaBort("ritare");
  },

  // ---------- raden ----------
  byggRad() {
    const r = this.k._ovRad("ritare");
    r.innerHTML = `${IKON}<span class="ovt"><b>Husritaren</b> – ge rummen namn och HA-områden, eller rita ett eget hus.</span>
      <div class="ovk"><button type="button" data-rt="rum" aria-haspopup="dialog">Rummen</button><button type="button" data-rt="rita" aria-haspopup="dialog">Rita huset</button></div>`;
    r.addEventListener("click", (e) => { const b = e.target.closest("button[data-rt]"); if (b) this.oppna(b.dataset.rt, b); });
  },

  // ---------- dialogen ----------
  async oppna(flik, fran) {
    const k = this.k;
    this.fran = fran;
    if (!this.dlg) this.byggDialog();
    if (!arSv(k._hassLive || k._hass)) await (this.enP || (this.enP = Promise.all([import("./sprak-en.js"), import("./sprak-en-rit.js")]).then(([s, r]) => s.utoka(r.default, r.M, k.shadowRoot)).catch(() => {})));   // HX-3d2
    this.meddela("");
    try { this.plan = normPlan(await k._lasa(PLAN_NYCKEL)); }
    catch (e) { k._fel("husritningen", e); this.plan = normPlan(k._plan); this.meddela("Kunde inte läsa ritningen från HA – visar den senast kända.", true); }
    if (this.stoppad) return;
    this.sparad = JSON.stringify(this.ritDel(this.plan)); this.bas = this.kanon(this.plan); this.krockBort();
    this.hist = []; this.fram = []; this.kedja = null; this.rumP = null; this.vald = null; this.avfard = new Set(); this.forslag = null; this.van = 0;
    this.mark = [0, 0]; this.vy = null; this.vi = null;
    if (!this.dlg.open) { if (k._lage) k._lage.oppnar("ritare"); this.dlg.showModal(); }   // U6a: ett verktyg i taget
    this.flik(flik);
    this.dlg.querySelector("#rth").focus();
  },
  byggDialog() {
    const d = this.dlg = document.createElement("dialog");
    d.className = "rtdlg"; d.setAttribute("aria-labelledby", "rth");
    d.innerHTML = `<style>${CSS}${viStil}${dkStil}${rvStil}</style><div class="rtin">
      <div class="rthuv"><h2 id="rth" tabindex="-1">Husritaren</h2><button type="button" class="x" data-rt="stang" aria-label="Stäng husritaren">${ikon("x")}</button></div>
      <div class="rtflik" role="tablist" aria-label="Husritaren">
        <button type="button" role="tab" id="rtf-rum" aria-controls="rtp-rum" data-flik="rum">Rummen</button>
        <button type="button" role="tab" id="rtf-rita" aria-controls="rtp-rita" data-flik="rita">Rita huset</button></div>
      <div class="rtpan" role="tabpanel" id="rtp-rum" aria-labelledby="rtf-rum" hidden></div>
      <div class="rtpan" role="tabpanel" id="rtp-rita" aria-labelledby="rtf-rita" hidden></div>
      <p class="rtstatus" role="status" aria-live="polite"></p></div>`;
    this.k.shadowRoot.appendChild(d);
    this.statusEl = d.querySelector(".rtstatus");
    this.krockEl = document.createElement("div"); this.krockEl.className = "rtkrock"; this.krockEl.hidden = true; this.statusEl.after(this.krockEl);
    d.addEventListener("keydown", (e) => {
      e.stopPropagation();   // kortets egna kortkommandon gäller inte i dialogen
      const z = (e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === "z", y = (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y";
      if (this.aktivFlik === "rita" && (z || y) && !e.target.closest("input,textarea")) { e.preventDefault(); (y || e.shiftKey) ? this.gorOm() : this.angra(); }
      if (e.target.getAttribute && e.target.getAttribute("role") === "tab" && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
        e.preventDefault(); this.flik(this.aktivFlik === "rum" ? "rita" : "rum"); d.querySelector('[role=tab][aria-selected="true"]').focus();
      }
    });
    d.addEventListener("cancel", (e) => { e.preventDefault(); this.stang(); });   // Esc: samma som ✕ (frågar om osparat)
    d.addEventListener("click", (e) => this.klick(e));
    d.addEventListener("change", (e) => this.andra(e));
    d.addEventListener("input", (e) => this.ulInput(e));
    vidStang(d, () => { this.dk = null; this.r3Stang(); this.ulVidStang(); if (this.fran && this.fran.isConnected) this.fran.focus(); });
  },
  andrad() { return !!this.plan && JSON.stringify(this.ritDel(this.plan)) !== this.sparad; },
  async stang() {
    if (this.andrad() && !(await fraga(this.k, { titel: "Ritningen är inte sparad", text: "Ändringarna i ritningen försvinner om du stänger.", val: [{ id: true, text: "Stäng utan att spara", farlig: true }, { id: false, text: "Fortsätt rita" }], standard: false }))) return;
    if (!this.dlg.open) return;
    stangDialog(this.dlg);   // F2b-1b
  },
  flik(f) {
    this.aktivFlik = f;
    for (const t of this.dlg.querySelectorAll("[role=tab]")) { const p = t.dataset.flik === f; t.setAttribute("aria-selected", String(p)); t.tabIndex = p ? 0 : -1; }
    this.dlg.querySelector("#rtp-rum").hidden = f !== "rum";
    this.dlg.querySelector("#rtp-rita").hidden = f !== "rita";
    if (f === "rum") this.ritaRum(); else this.ritaRita();
  },
  meddela(t, fel) {
    if (!this.statusEl) return;
    clearTimeout(this.stm); this.statusEl.textContent = t || ""; this.statusEl.classList.toggle("rtfel", !!fel);
    if (t && !fel) this.stm = setTimeout(() => { if (this.statusEl) this.statusEl.textContent = ""; }, 10000);
  },
  omraden() {
    const h = this.k._hassLive || this.k._hass, a = (h && h.areas) || {};
    return Object.values(a).map((x) => ({ id: x.area_id, namn: x.name || x.area_id })).filter((x) => x.id).sort((x, y) => x.namn.localeCompare(y.namn, "sv"));
  },
  omrSelect(id, valt, etikett, attr) {
    const o = this.omraden(), finns = !valt || o.some((x) => x.id === valt);
    return `<label for="${id}">${esc(etikett)}<select id="${id}" ${attr}><option value="">Inget område</option>
      ${o.map((x) => `<option value="${esc(x.id)}"${x.id === valt ? " selected" : ""}>${esc(x.namn)}</option>`).join("")}
      ${finns ? "" : `<option value="${esc(valt)}" selected>${esc(valt)} (finns inte i HA)</option>`}</select></label>`;
  },

  // ---------- fliken Rummen ----------
  ritaRum() {
    const k = this.k, d = k._data, p = this.dlg.querySelector("#rtp-rum");
    if (!d) { p.innerHTML = `<p class="rtom">Huset är inte laddat än.</p>`; return; }
    const ritad = !!d.ritad, omrAv = {};
    for (const [a, r] of Object.entries(d.omraden || {})) for (const g of d.rumgrupper) if (g.rum.includes(r) && !omrAv[g.id]) omrAv[g.id] = a;
    const delNamn = Object.fromEntries((d.rum || []).map((r) => [r.id, r]));
    const rader = d.rumgrupper.map((g, i) => {
      const delar = g.rum.length > 1 ? g.rum.map((id) => delNamn[id]).filter(Boolean) : [];
      const std = ritad ? "" : g._std;
      const vn = ritad && (delNamn[g.id] || {}).van;
      return `<li data-g="${esc(g.id)}"><label for="rtn${i}">Namn${vn ? ` <span class="rtstd">(våning ${vn + 1})</span>` : ""}${std && std !== g.namn ? ` <span class="rtstd">(modellen: ${esc(std)})</span>` : ""}
          <input id="rtn${i}" data-namn="${esc(g.id)}" maxlength="${GRANS.namn}" value="${esc(g.namn)}" autocomplete="off"></label>
        ${this.omrSelect("rto" + i, omrAv[g.id] || "", "Område i HA", `data-omr="${esc(g.id)}"`)}
        ${delar.length ? `<details><summary>Delar av rummet (${delar.length})</summary><div class="rtdelar">${delar.map((r, j) => `<label for="rtd${i}_${j}">${esc(r._std || r.id)}
          <input id="rtd${i}_${j}" data-del="${esc(r.id)}" maxlength="${GRANS.namn}" value="${esc(r.namn)}" autocomplete="off"></label>`).join("")}</div></details>` : ""}</li>`;
    }).join("");
    p.innerHTML = `<p class="rtom">${ritad ? "Rummen i det ritade huset." : "Rummen i husmodellen."} Namnet syns i rumsknapparna, Hitta, God natt och överallt i kortet, på alla skärmar.
      Området kopplar rummet till ett område i HA, så att lampor och givare i området hamnar i rätt rum. Ett tomt namn ger ${ritad ? "Rum 1, Rum 2 …" : "modellens namn"}.</p>
      ${d.rumgrupper.length ? `<ul class="rtrum">${rader}</ul>` : `<p class="rtom">Huset har inga rum än. Rita rum under fliken Rita huset.</p>`}
      <div class="rtfot"><button type="button" class="rtk" data-rt="rumspara">Spara rummen</button>
      ${ritad ? "" : `<button type="button" class="rtk" data-rt="rumater">Återställ modellens namn och områden</button>`}</div>`;
  },
  async rumSpara(ater) {
    const k = this.k, d = k._data, p = this.dlg.querySelector("#rtp-rum"), knapp = p.querySelector('[data-rt="rumspara"]');
    // bara fält som ändrats sedan fliken ritades sparas, så att ändringar från en annan skärm inte skrivs över
    const rent = (v) => v.replace(/[\u0000-\u001f]/g, "").trim().slice(0, GRANS.namn);
    const start = (s) => { const o = [...s.options].find((x) => x.defaultSelected); return o ? o.value : ""; };
    const namn = {}, del = {}, omr = {};
    if (!ater) {
      for (const i of p.querySelectorAll("[data-namn]")) if (i.value !== i.defaultValue) namn[i.dataset.namn] = rent(i.value);
      for (const i of p.querySelectorAll("[data-del]")) if (i.value !== i.defaultValue) del[i.dataset.del] = rent(i.value);
      // samma område på två rum går inte: lampor och givare kan bara hamna i ett rum
      const anv = {};
      for (const s of p.querySelectorAll("[data-omr]")) {
        s.removeAttribute("aria-invalid");
        if (s.value !== start(s)) omr[s.dataset.omr] = { fran: start(s), till: s.value };
        if (s.value) (anv[s.value] ||= []).push(s);
      }
      const dubbel = Object.values(anv).find((l) => l.length > 1);
      if (dubbel) {
        for (const s of dubbel) s.setAttribute("aria-invalid", "true");
        const nm = dubbel.map((s) => (d.rumgrupper.find((g) => g.id === s.dataset.omr) || {}).namn).join(" och ");
        this.meddela(`Samma område är valt för ${nm}. Välj ett område per rum.`, true); dubbel[0].focus(); return;
      }
      if (!Object.keys(namn).length && !Object.keys(del).length && !Object.keys(omr).length) { this.meddela("Inget är ändrat."); return; }
    } else if (!(await fraga(this.k, { titel: "Återställa alla rum?", text: "Alla rum får tillbaka modellens namn och områden, på alla skärmar.", ja: "Återställ rummen", farlig: true }))) return;
    knapp.disabled = true; knapp.setAttribute("aria-busy", "true");
    try {
      if (d.ritad) {
        const satt = (r) => { if (r.id in namn) r.namn = namn[r.id]; if (r.id in omr) r.area_id = omr[r.id].till || null; };
        const v = k._plan = await k._andra(PLAN_NYCKEL, (w) => { for (const r of w.rum) { satt(r); if (r.id in omr && r.area_id) for (const q of w.rum) if (q !== r && q.area_id === r.area_id) q.area_id = null; } }, normPlan);
        // ritfliken: samma ändring i den öppna ritningen och i dess sparade läge (osparade ritändringar förblir osparade)
        if (this.plan) { for (const r of this.plan.rum) satt(r); const sp = JSON.parse(this.sparad); for (const r of sp.rum || []) satt(r); this.sparad = JSON.stringify(sp); }
        d.omraden = {};
        v.rum.forEach((r, i) => {
          const nm = r.namn || `Rum ${i + 1}`, g = d.rumgrupper.find((q) => q.id === r.id), rr = d.rum.find((q) => q.id === r.id);
          if (g) g.namn = nm; if (rr) rr.namn = nm; if (r.area_id) d.omraden[r.area_id] = r.id;
        });
      } else {
        // områdena först (från HA:s senaste läge): bara ändrade rum, övriga områden i ett rum med flera områden lämnas kvar
        const std = d._stdOmraden || {}; let o = null;
        k._plan = await k._andra(PLAN_NYCKEL, (v) => {
        if (!ater) {
          o = Object.assign({}, v.omraden || std);
          for (const [gid, x] of Object.entries(omr)) {
            const g = d.rumgrupper.find((q) => q.id === gid); if (!g) continue;
            const rum = (x.fran && g.rum.includes(o[x.fran]) && o[x.fran]) || g.rum[0];
            if (x.fran && g.rum.includes(o[x.fran])) delete o[x.fran];
            if (x.till) o[x.till] = rum;
          }
          if (Object.keys(o).length === Object.keys(std).length && Object.entries(o).every(([a, r]) => std[a] === r)) o = null;
        }
        v.omraden = o;
        }, normPlan);
        if (this.plan) this.plan.omraden = o;
        await k._andra(NAMN_KEY, (N) => {
        for (const g of d.rumgrupper) {
          if (ater) delete N["rum:" + g.id]; else if (g.id in namn) { const n = namn[g.id]; if (!n || n === g._std) delete N["rum:" + g.id]; else N["rum:" + g.id] = n; }
          for (const id of g.rum) {
            const r = d.rum.find((q) => q.id === id);
            if (ater) delete N["rumdel:" + id]; else if (id in del) { const x = del[id]; if (!r || !x || x === r._std) delete N["rumdel:" + id]; else N["rumdel:" + id] = x; }
          }
        }
        });
        await k._namnLas(true);
      }
      k._rumNamnUppd();
      this.ritaRum();
      this.meddela(ater ? "Modellens namn och områden är tillbaka, på alla skärmar." : "Rummen är sparade och gäller alla skärmar.");
      this.dlg.querySelector('#rtp-rum [data-rt="rumspara"]').focus();
    } catch (e) {
      k._fel("husritaren (rummen)", e);
      knapp.disabled = false; knapp.removeAttribute("aria-busy");
      this.meddela(`Kunde inte spara allt (${e && e.message ? e.message : "fel"}). Stäng och öppna Rummen igen för att se vad som sparades, och försök igen.`, true);
    }
  },

  // ---------- fliken Rita huset ----------
  // krockvakten (U3): ritningen utan rummens namn och områden (de slås ihop för sig när man sparar). bas = så såg den ut i HA när den öppnades här
  kanon(p) { const d = this.ritDel(p); return JSON.stringify(Object.assign(d, { rum: d.rum.map((r) => Object.assign({}, r, { namn: 0, area_id: 0 })) })); },
  krockBort() { this.annan = null; if (this.krockEl) { this.krockEl.hidden = true; this.krockEl.innerHTML = ""; } },
  krockVisa(nu) {
    this.annan = nu; this.meddela(""); this.krockEl.hidden = false;
    this.krockEl.innerHTML = '<p role="alert">Inte sparat. Ritningen har ändrats på en annan skärm sedan du öppnade den här. Sparar du din försvinner den andra skärmens ändringar.</p><button type="button" class="rtk" data-rt="krockhamta">Visa den andra</button><button type="button" class="rtk" data-rt="krockspara">Spara min ändå</button>';
    this.krockEl.querySelector("button").focus();
  },
  krockHamta() {   // Ångra tar tillbaka den egna
    const nu = this.annan; if (!nu) return; this.krockBort(); this.fore(); this.aterstall(JSON.stringify(this.ritDel(nu))); this.plan.omraden = nu.omraden;
    this.sparad = JSON.stringify(this.ritDel(this.plan)); this.bas = this.kanon(nu); this.van = Math.min(this.van, (this.plan.vaningar || 1) - 1);
    this.efter("Den andra skärmens ritning visas. Ångra tar tillbaka din."); this.dlg.querySelector("#rth").focus();
  },
  ritDel(p) { return { namn: p.namn, anvand: p.anvand, norr: p.norr, tak: p.tak, taklutning: p.taklutning, nock: p.nock, takhojd: p.takhojd, vaningar: p.vaningar || 1, vaggar: p.vaggar, rum: p.rum, oppningar: p.oppningar || [], underlag: p.underlag || [], byggnad: p.byggnad || { typ: "villa", tr: 0 } }; },
  ritaRita() {
    const p = this.dlg.querySelector("#rtp-rita"), pl = this.plan, lgh = arLagenhet(pl);
    if (!this.verktyg) this.verktyg = "vagg";
    p.innerHTML = `<div class="rtrita"><div class="rtyta">
        <div class="rtrad" role="toolbar" aria-label="Ritverktyg" aria-controls="rtcv">
          <button type="button" class="rtk" data-vk="vagg">Vägg</button><button type="button" class="rtk" data-vk="rum">Rum</button><button type="button" class="rtk" data-vk="dorr">Dörr</button><button type="button" class="rtk" data-vk="fonster">Fönster</button><button type="button" class="rtk" data-vk="valj">Välj och flytta</button>
          <button type="button" class="rtk" data-rt="angra">Ångra</button><button type="button" class="rtk" data-rt="gorom">Gör om</button>
          <button type="button" class="rtk" data-rt="zut" aria-label="Zooma ut">−</button><button type="button" class="rtk" data-rt="zin" aria-label="Zooma in">+</button><button type="button" class="rtk" data-rt="anpassa">Hela ritningen</button><button type="button" class="rtk" data-rt="r3" aria-pressed="false" aria-controls="r3vy">3D bredvid</button>
          <label class="rtvanl" for="rtvan">Våning<select id="rtvan"></select></label></div>
        <canvas class="rtcv" id="rtcv" tabindex="0" role="application" aria-roledescription="rityta" aria-label="Ritytan" aria-describedby="rthjalp rtlage"></canvas><div class="r3vy" id="r3vy" hidden></div>
        <p class="rtlage" id="rtlage" aria-live="polite"></p>
        <p class="rthj" id="rthjalp">Tryck på rutnätet för att sätta punkter; dra för att flytta vyn, scrolla för att zooma. Dra en dörr eller ett fönster längs väggen för att flytta den. När väggar sluter en yta föreslås ett rum i sidopanelen. Tangentbord: piltangenterna flyttar markören 10 cm (med Skift 1 m), Enter sätter en punkt, Esc avslutar, Delete tar bort det valda, Ctrl+Z ångrar, Page Up/Page Down byter våning. 1 = Vägg, 2 = Rum, 3 = Välj, 4 = Dörr, 5 = Fönster.</p>
      </div><div class="rtsida">
        <fieldset class="rtbyg"><legend>Vad ritar du?</legend>
          <label class="rtkort${lgh ? "" : " rtpa"}" for="rtbv"><input type="radio" id="rtbv" name="rtbyg" data-hus="byggnad" value="villa"${lgh ? "" : " checked"}><span><b>Villa eller radhus</b><span class="rthj">Med tak och tomt runt huset.</span></span></label>
          <label class="rtkort${lgh ? " rtpa" : ""}" for="rtbl"><input type="radio" id="rtbl" name="rtbyg" data-hus="byggnad" value="lagenhet"${lgh ? " checked" : ""}><span><b>Lägenhet</b><span class="rthj">Bara bostaden: inget tak, ingen tomt. Balkong och väggar mot grannar går att markera.</span></span></label>
          ${lgh ? `<label for="rttr">Trappor upp<input id="rttr" data-hus="tr" inputmode="numeric" value="${esc(String(pl.byggnad.tr))}" autocomplete="off" aria-describedby="rttrh"></label><p class="rthj" id="rttrh">0 = bottenvåningen. Syns i tvillingfilen.</p>` : ""}</fieldset>
        <fieldset class="rtforslag" hidden><legend>Förslag på rum</legend></fieldset>
        <fieldset class="rtval"><legend>Valt</legend></fieldset>
        <fieldset><legend>${lgh ? "Plan" : "Våningar"}</legend><p class="rthj">${lgh ? "En etagelägenhet ritas ett plan i taget; planet under syns streckat att rita efter. Med sänkta väggar i 3D syns det nedre planet." : "Rita en våning i taget; våningen under syns streckad att rita efter. Inomhus i 3D visar bottenvåningen."}</p>
          <div class="rtrad"><button type="button" class="rtk" data-rt="vankopia">${lgh ? "Nytt plan med samma väggar" : "Ny våning med samma väggar"}</button><button type="button" class="rtk" data-rt="vanny">${lgh ? "Nytt tomt plan" : "Ny tom våning"}</button>
          <button type="button" class="rtk" data-rt="vanbort">${lgh ? "Ta bort översta planet" : "Ta bort översta våningen"}</button></div></fieldset>
        <details class="rtlv rtbf"${pl.vaggar.length || pl.rum.length ? "" : " open"}><summary>Börja från …</summary>
        <fieldset class="rtul"><legend>Underlag att rita av</legend></fieldset>
        <fieldset class="rtvf" hidden><legend>Väggar ur bilden</legend></fieldset>
        <fieldset class="rtdk" hidden><legend>Rum ur dammsugarkartan</legend></fieldset>
        <fieldset class="rtvi"><legend>Väggar ur en ritningsfil</legend></fieldset>
        <fieldset><legend>Börja med en rektangel</legend><p class="rthj">Fyra väggar och ett rum på en gång. Mått i meter.</p>
          <div class="rtpar"><label for="rtrb">Bredd<input id="rtrb" inputmode="decimal" value="10" autocomplete="off"></label><label for="rtrd">Djup<input id="rtrd" inputmode="decimal" value="8" autocomplete="off"></label></div>
          <button type="button" class="rtk" data-rt="rekt">Lägg till rektangeln</button></fieldset></details>
        <fieldset><legend>${lgh ? "Lägenheten" : "Huset"}</legend>
          <label for="rthn">Namn<input id="rthn" data-hus="namn" maxlength="${GRANS.namn}" value="${esc(pl.namn)}" placeholder="${lgh ? "Mitt hem" : "Mitt hus"}" autocomplete="off"></label>
          <div class="rtpar"><label for="rtth">Takhöjd (m)<input id="rtth" data-hus="takhojd" inputmode="decimal" value="${esc(tal(pl.takhojd, 2))}" autocomplete="off"></label>
          ${lgh ? "" : `<label for="rttak">Tak<select id="rttak" data-hus="tak"><option value="platt"${pl.tak === "platt" ? " selected" : ""}>Platt</option><option value="sadel"${pl.tak === "sadel" ? " selected" : ""}>Sadeltak</option><option value="inget"${pl.tak === "inget" ? " selected" : ""}>Inget tak</option></select></label>`}</div>
          ${lgh ? "" : `<div class="rtpar rtsadel"${pl.tak === "sadel" ? "" : " hidden"}><label for="rttl">Taklutning (°)<input id="rttl" data-hus="taklutning" inputmode="numeric" value="${esc(String(pl.taklutning))}" autocomplete="off"></label>
          <label for="rtnock">Nocken<select id="rtnock" data-hus="nock"><option value="auto"${pl.nock === "auto" ? " selected" : ""}>Längs långsidan</option><option value="x"${pl.nock === "x" ? " selected" : ""}>Vågrätt i ritningen</option><option value="z"${pl.nock === "z" ? " selected" : ""}>Lodrätt i ritningen</option></select></label></div>`}
          <label for="rtnorr">Norr på ritningen<select id="rtnorr" data-hus="norr">${Array.from({ length: 24 }, (_, i) => i * 15).map((g) => `<option value="${g}"${g === Math.round(pl.norr / 15) * 15 % 360 ? " selected" : ""}>${g === 0 ? "Uppåt (0°)" : g === 90 ? "Åt höger (90°)" : g === 180 ? "Nedåt (180°)" : g === 270 ? "Åt vänster (270°)" : g + "° medurs"}</option>`).join("")}</select></label>
          <p class="rthj">${lgh ? "Norr styr var solen står i 3D och när den lyser in genom fönstren. Väggar mot granne eller trapphus och balkongen väljer du på väggen eller rummet (Välj och flytta)." : "Norr styr var solen står i 3D. Sadeltaket läggs över husets yttre rektangel, med gavlar i nockens ändar."}</p>
          <div class="rtrad"><button type="button" class="rtk" data-rt="export">Spara som fil</button><button type="button" class="rtk" data-rt="import">Öppna fil</button><input type="file" id="rtfil" accept=".json,application/json" hidden><input type="file" id="rtulk" accept="image/*" capture="environment" hidden><input type="file" id="rtulv" accept="image/*" hidden></div>
          <p class="rthj">Filen (JSON) innehåller ritningen: väggar, rum, dörrar, fönster, ${lgh ? "balkong, grannväggar" : "tak"} och underlagsbilderna. Dela den med någon annan, eller spara en kopia innan du ändrar mycket.</p></fieldset>
        <details class="rtlv"><summary>Lista över väggar, rum, dörrar och fönster</summary><div class="rtlistor"></div></details>
      </div></div>
      <div class="rtfot"><label class="rtrad" for="rtanv"><input type="checkbox" id="rtanv" data-hus="anvand"${pl.anvand ? " checked" : ""}> Visa min ritning i 3D (på alla skärmar)</label>
        <button type="button" class="rtk" data-rt="rensa">Töm ritningen</button><button type="button" class="rtk rtsp" data-rt="spara">Spara ritningen</button></div>`;
    this.cv = p.querySelector("#rtcv"); this.lageEl = p.querySelector("#rtlage");
    this.lyssnaCanvas();
    if (this.ro) this.ro.disconnect();
    this.ro = new ResizeObserver(() => this.rita());
    this.ro.observe(this.cv);
    if (!this.vy) this.anpassa();
    this.raknaForslag(); this.uppdVerktyg(); this.uppdVan(); this.ritaSida(); this.rita(); this.r3Init();
  },
  // ---------- våningar ----------
  pa(x) { return (x.van || 0) === this.van; },
  vg() { return this.plan.vaggar.filter((w) => this.pa(w)); },
  rm() { return this.plan.rum.filter((r) => this.pa(r)); },
  op() { const ids = new Set(this.vg().map((w) => w.id)); return this.plan.oppningar.filter((o) => ids.has(o.vagg)); },
  vanNamn(i) { return `Våning ${i + 1}${i === 0 ? " (botten)" : ""}`; },
  uppdVan() {
    const n = this.plan.vaningar || 1; if (this.van > n - 1) this.van = n - 1;
    const s = this.dlg.querySelector("#rtvan"); if (s) s.innerHTML = Array.from({ length: n }, (_, i) => `<option value="${i}"${i === this.van ? " selected" : ""}>${this.vanNamn(i)}</option>`).join("");
    const b = this.dlg.querySelector('[data-rt="vanbort"]'); if (b) b.disabled = n < 2;
    for (const x of this.dlg.querySelectorAll('[data-rt="vanny"],[data-rt="vankopia"]')) x.disabled = n >= GRANS.vaningar;
  },
  bytVan(i) {
    const n = this.plan.vaningar || 1; i = Math.max(0, Math.min(n - 1, i)); if (i === this.van) return;
    this.van = i; this.vald = null; this.kedja = null; this.rumP = null; this.ulAvbryt();
    this.raknaForslag(); this.uppdVan(); this.ritaSida(); this.rita();
    const v = this.vg().length, r = this.rm().length;
    this.lage(`${this.vanNamn(i)}: ${v} väggar, ${r} rum.${i > 0 ? " Våningen under syns streckad." : ""}`, true);
  },
  nyVan(kopia) {
    const pl = this.plan, n = pl.vaningar || 1; if (n >= GRANS.vaningar) return this.meddela(`Högst ${GRANS.vaningar} våningar.`, true);
    const fran = pl.vaggar.filter((w) => (w.van || 0) === n - 1);
    if (kopia && !fran.length) return this.meddela("Översta våningen har inga väggar att kopiera. Välj Ny tom våning.", true);
    if (kopia && pl.vaggar.length + fran.length > GRANS.vaggar) return this.meddela(`Högst ${GRANS.vaggar} väggar.`, true);
    this.fore(); pl.vaningar = n + 1; this.van = n;
    if (kopia) for (const w of fran) pl.vaggar.push({ id: this.nyttId("v", pl.vaggar), a: w.a.slice(), b: w.b.slice(), t: w.t, van: n });
    this.vald = null; this.kedja = null; this.rumP = null;
    this.efter(""); this.uppdVan();
    this.meddela(`${this.vanNamn(n)} tillagd${kopia ? ` med ${fran.length} väggar kopierade från våningen under` : ""}.${kopia ? " Gör ytorna till rum under Förslag på rum." : " Rita väggar efter den streckade våningen under."}`);
  },
  async taBortVan() {
    const pl = this.plan, n = pl.vaningar || 1; if (n < 2) return;
    const top = n - 1, v = pl.vaggar.filter((w) => w.van === top), r = pl.rum.filter((q) => q.van === top);
    if ((v.length || r.length) && !(await fraga(this.k, { titel: `Ta bort ${this.vanNamn(top)}?`, text: `${v.length} väggar och ${r.length} rum tas bort. Det går att ångra tills du stänger.`, ja: "Ta bort våningen", farlig: true }))) return;
    this.fore(); const ids = new Set(v.map((w) => w.id));
    pl.vaggar = pl.vaggar.filter((w) => w.van !== top); pl.rum = pl.rum.filter((q) => q.van !== top); pl.oppningar = pl.oppningar.filter((o) => !ids.has(o.vagg));
    pl.underlag = (pl.underlag || []).filter((u) => u.van !== top); this.ulAvbryt();
    pl.vaningar = n - 1; if (this.van >= n - 1) this.van = n - 2; this.vald = null; this.kedja = null; this.rumP = null;
    this.efter(`${this.vanNamn(top)} borttagen.`); this.uppdVan();
  },
  uppdVerktyg() {
    for (const b of this.dlg.querySelectorAll("[data-vk]")) b.setAttribute("aria-pressed", String(b.dataset.vk === this.verktyg));
    const a = this.dlg.querySelector('[data-rt="angra"]'), g = this.dlg.querySelector('[data-rt="gorom"]');
    if (a) a.disabled = !this.hist.length; if (g) g.disabled = !this.fram.length;
  },
  // ---------- ritningen: ändringar med ångra ----------
  fore() { this.hist.push(JSON.stringify(this.ritDel(this.plan))); if (this.hist.length > HIST) this.hist.shift(); this.fram = []; },
  aterstall(s) { const x = JSON.parse(s); Object.assign(this.plan, x); this.vald = null; this.kedja = null; this.rumP = null; if (!this.ul()) this.ulAvbryt(); },
  angra() { if (!this.hist.length) return this.meddela("Inget att ångra."); this.fram.push(JSON.stringify(this.ritDel(this.plan))); this.aterstall(this.hist.pop()); this.efter("Ångrat."); },
  gorOm() { if (!this.fram.length) return this.meddela("Inget att göra om."); this.hist.push(JSON.stringify(this.ritDel(this.plan))); this.aterstall(this.fram.pop()); this.efter("Gjort om."); },
  efter(t) { this.plan.oppningar = normPlan({ takhojd: this.plan.takhojd, vaggar: this.plan.vaggar, oppningar: this.plan.oppningar }).oppningar; this.raknaForslag(); this.uppdVan(); this.uppdVerktyg(); this.uppdHus(); this.ritaSida(); this.rita(); if (t) this.meddela(t); },
  // slutna ytor mellan väggarna som inte redan är ett rum (och som inte avfärdats med Inte nu)
  raknaForslag() {
    const rum = this.rm(), inne = (f) => rum.some((r) => inuti(mitt(f), r.p) && inuti(mitt(r.p), f)), nk = (f) => this.van + ":" + ytNyckel(f);
    const fore = new Set((this.forslag || []).map(nk));
    const alla = slutnaYtor(this.vg()), ytor = alla.filter((f) => !inne(f));
    // ett rum som väggar delar i flera ytor: föreslå att rummet delas (i stället för ett nytt rum ovanpå det gamla)
    this.delning = [];
    for (const r of rum) {
      const i = alla.filter((f) => inuti(mitt(f), r.p) && Math.abs(yta(f)) < Math.abs(yta(r.p)) * 0.98);
      if (i.length >= 2 && !(this.avfard || new Set()).has(this.van + ":dela:" + r.id)) this.delning.push({ r, ytor: i });
    }
    const delade = new Set(this.delning.flatMap((d) => d.ytor));
    this.forslag = ytor.filter((f) => !delade.has(f) && !(this.avfard || new Set()).has(nk(f))).slice(0, 12);
    return this.forslag.filter((f) => !fore.has(nk(f)));   // nya sedan förra gången
  },
  forslagRum(lista) {
    if (!lista.length) return;
    this.fore(); let sist = null;
    for (const f of lista) { const r = this.laggRum(f); if (!r) break; sist = r; }
    if (!sist) { this.hist.pop(); return; }
    this.vald = { typ: "rum", id: sist.id };
    this.efter(lista.length > 1 ? `${lista.length} rum skapade. Ge dem namn under Valt eller i fliken Rummen.` : `${sist.namn} skapat, ${m2(Math.abs(yta(sist.p)))} m². Ge det ett namn under Valt.`);
    const f = this.dlg.querySelector("#rtrn"); if (f) f.focus();
  },
  delaRum(i) {   // största ytan behåller rummets id, namn och område; övriga blir nya rum
    const d = (this.delning || [])[i]; if (!d) return;
    const pl = this.plan, ytor = d.ytor.slice().sort((a, b) => Math.abs(yta(b)) - Math.abs(yta(a)));
    if (pl.rum.length - 1 + ytor.length > GRANS.rum) return this.meddela(`Högst ${GRANS.rum} rum.`, true);
    this.fore(); const r = pl.rum.find((q) => q.id === d.r.id); if (!r) { this.hist.pop(); return; }
    r.p = ytor[0].map(rund); const nya = ytor.slice(1).map((f) => this.laggRum(f)).filter(Boolean);
    this.vald = { typ: "rum", id: r.id };
    this.efter(`${r.namn || "Rummet"} är delat i ${nya.length + 1} rum: ${r.namn || "rummet"} (${m2(Math.abs(yta(r.p)))} m², behåller namn och område)${nya.map((q) => `, ${q.namn} (${m2(Math.abs(yta(q.p)))} m²)`).join("")}. Ge de nya rummen namn under Valt eller i fliken Rummen.`);
  },
  uppdHus() {   // Huset-fälten visar planen (efter ångra/gör om)
    const d = this.dlg, pl = this.plan, s = (id, v) => { const e = d.querySelector(id); if (e && e !== this.k.shadowRoot.activeElement) e.value = v; };
    s("#rthn", pl.namn); s("#rtth", tal(pl.takhojd, 2)); s("#rttak", pl.tak); s("#rttl", String(pl.taklutning)); s("#rtnock", pl.nock);
    const sd = d.querySelector(".rtsadel"); if (sd) sd.hidden = pl.tak !== "sadel"; s("#rtnorr", String(Math.round(pl.norr / 15) * 15 % 360));
  },
  nyttId(pre, lista) { let i = lista.length + 1; while (lista.some((x) => x.id === pre + i)) i++; return pre + i; },
  laggVagg(a, b, t) {
    if (this.plan.vaggar.length >= GRANS.vaggar) { this.meddela(`Högst ${GRANS.vaggar} väggar.`, true); return null; }
    const w = { id: this.nyttId("v", this.plan.vaggar), a: rund(a), b: rund(b), t: t || this.tjocklek(), van: this.van };
    this.plan.vaggar.push(w); return w;
  },
  ledigtNamn() { const tagna = new Set(this.plan.rum.map((r) => r.namn)); let i = 1; while (tagna.has(`Rum ${i}`)) i++; return `Rum ${i}`; },
  laggRum(pp, namn) {
    if (this.plan.rum.length >= GRANS.rum) { this.meddela(`Högst ${GRANS.rum} rum.`, true); return null; }
    const r = { id: this.nyttId("r", this.plan.rum), namn: namn || this.ledigtNamn(), area_id: null, p: pp.map(rund), van: this.van };
    this.plan.rum.push(r); return r;
  },
  tjocklek() { const i = this.dlg.querySelector("#rtvt"); const v = i ? num(i.value) / 100 : NaN; return Number.isFinite(v) && v >= 0.05 && v <= 1 ? v : (this.senT || 0.15); },
  langd(w) { return Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]); },
  vinkel(w) { return Math.round(((Math.atan2(w.b[1] - w.a[1], w.b[0] - w.a[0]) * 180 / Math.PI) + 360) % 360); },
  vaggText(w, i) { const g = this.vinkel(w); return `Vägg ${i + 1}: ${m2(this.langd(w))} m, ${g}°${RIKT(g) ? " " + RIKT(g) : ""}, från ${m2(w.a[0])}; ${m2(w.a[1])}`; },
  rumText(r) { return `${r.namn || r.id}, ${m2(Math.abs(yta(r.p)))} m²`; },
  // flytta ett hörn: alla väggändar och rumshörn i samma punkt följer med (hörnen hänger ihop)
  flyttaPunkt(fran, till) {
    for (const w of this.vg()) { if (lika(w.a, fran)) w.a = rund(till); if (lika(w.b, fran)) w.b = rund(till); }
    for (const r of this.rm()) r.p = r.p.map((q) => (lika(q, fran) ? rund(till) : q));
    this.plan.vaggar = this.plan.vaggar.filter((w) => this.langd(w) >= 0.05);
    for (const r of this.plan.rum) r.p = r.p.filter((q, i, a) => !lika(q, a[(i + 1) % a.length]));   // hörn som slogs ihop
    this.plan.rum = this.plan.rum.filter((r) => r.p.length >= 3);
  },
  // ---------- dörrar och fönster ----------
  oppText(o) {
    const pl = this.plan, wi = pl.vaggar.findIndex((w) => w.id === o.vagg), nr = pl.oppningar.filter((x) => x.typ === o.typ).findIndex((x) => x.id === o.id) + 1;
    return `${o.typ === "dorr" ? "Dörr" : "Fönster"} ${nr || ""} i vägg ${wi + 1}: ${m2(o.bredd)} × ${m2(o.hojd)} m${o.typ === "fonster" ? `, bröstning ${m2(o.brost)} m` : ""}${o.ent ? ", med sensor" : ""}`;
  },
  normOpp(o, w) { const x = normPlan({ takhojd: this.plan.takhojd, vaggar: [w], oppningar: [o] }).oppningar[0]; return x ? Object.assign(x, { id: o.id }) : null; },
  krock(o) { return this.plan.oppningar.some((x) => x.id !== o.id && x.vagg === o.vagg && Math.abs(x.pos - o.pos) < (x.bredd + o.bredd) / 2 + 0.05); },
  naraVagg(p) {   // närmaste vägg inom fångstavståndet: { w, s = meter längs väggen från a }
    let bast = null, bd = Infinity;
    for (const w of this.vg()) {
      const L = this.langd(w), ux = (w.b[0] - w.a[0]) / L, uz = (w.b[1] - w.a[1]) / L, s = (p[0] - w.a[0]) * ux + (p[1] - w.a[1]) * uz;
      if (s < 0 || s > L) continue;
      const d = Math.abs((p[0] - w.a[0]) * -uz + (p[1] - w.a[1]) * ux);
      if (d < Math.max(FANG / this.vy.s, w.t / 2 + 0.05) && d < bd) { bd = d; bast = { w, s }; }
    }
    return bast;
  },
  laggOpp(typ, w, s) {
    const pl = this.plan, L = this.langd(w), std = OPP_STD[typ];
    if (pl.oppningar.length >= GRANS.oppningar) { this.meddela(`Högst ${GRANS.oppningar} dörrar och fönster.`, true); return; }
    const bredd = Math.min(std.bredd, avr(L - 0.1));
    if (bredd < 0.3) { this.lage("Väggen är för kort för en öppning (minst 0,4 m).", true); return; }
    const o = this.normOpp({ id: this.nyttId("o", pl.oppningar), vagg: w.id, typ, pos: avr(s), bredd, hojd: std.hojd, brost: std.brost, hang: std.hang, ut: 1, ent: null }, w);
    if (!o || this.krock(o)) { this.lage(`Det finns redan en dörr eller ett fönster där. Tryck på ett annat ställe på väggen för att sätta ${typ === "dorr" ? "en dörr" : "ett fönster"}.`, true); return; }
    this.fore(); pl.oppningar.push(o); this.vald = { typ: "opp", id: o.id };
    this.efter(""); this.lage(`${this.oppText(o)} tillagd${typ === "dorr" ? "" : "t"}. Ändra mått, öppningsriktning och sensor under Valt.`, true);
  },
  valtText(t) {
    const pl = this.plan;
    if (!t) return "Inget här.";
    if (t.typ === "vagg") return this.vaggText(pl.vaggar.find((w) => w.id === t.id), pl.vaggar.findIndex((w) => w.id === t.id)) + " vald.";
    if (t.typ === "opp") return this.oppText(pl.oppningar.find((o) => o.id === t.id)) + " vald.";
    return this.rumText(pl.rum.find((r) => r.id === t.id)) + " valt.";
  },
  sensorVal(valt) {   // magnetsensorer i HA (dörr, fönster, öppning)
    const h = this.k._hassLive || this.k._hass, S = (h && h.states) || {};
    const lista = Object.keys(S).filter((e) => e.startsWith("binary_sensor.") && /^(door|window|opening|garage_door)$/.test((S[e].attributes || {}).device_class || "")).sort();
    if (valt && !lista.includes(valt)) lista.unshift(valt);
    return `<option value="">Ingen sensor</option>` + lista.map((e) => `<option value="${esc(e)}"${e === valt ? " selected" : ""}>${esc(((S[e] || {}).attributes || {}).friendly_name || e)}</option>`).join("");
  },
  taBort() {
    const v = this.vald; if (!v) return this.meddela("Inget är valt. Välj en vägg, ett rum, en dörr eller ett fönster först.");
    this.fore();
    if (v.typ === "opp") { const o = this.plan.oppningar.find((x) => x.id === v.id), t = o ? this.oppText(o).split(":")[0] : "Öppningen"; this.plan.oppningar = this.plan.oppningar.filter((x) => x.id !== v.id); this.vald = null; this.efter(`${t} borttagen.`); }
    else if (v.typ === "vagg") { const i = this.plan.vaggar.findIndex((w) => w.id === v.id), n = this.plan.oppningar.filter((o) => o.vagg === v.id).length; this.plan.vaggar.splice(i, 1); this.plan.oppningar = this.plan.oppningar.filter((o) => o.vagg !== v.id); this.vald = null; this.efter(`Vägg ${i + 1} borttagen${n ? ` med ${n === 1 ? "sin dörr eller sitt fönster" : `${n} dörrar och fönster`}` : ""}.`); }
    else { const r = this.plan.rum.find((q) => q.id === v.id); this.plan.rum = this.plan.rum.filter((q) => q.id !== v.id); this.vald = null; this.efter(`${r ? r.namn : "Rummet"} borttaget.`); }
    if (this.cv) this.cv.focus();
  },

  // ---------- sidopanelen: valt objekt + listvyn ----------
  ritaSida() {
    const f = this.dlg.querySelector(".rtval"); if (!f) return;
    const fok = this.k.shadowRoot.activeElement, fokId = fok && this.dlg.contains(fok) && fok.id && !fok.closest(".rtyta") ? fok.id : null;
    try { this.ritaSida_(f); this.rvKoppla(f); } finally { const n = fokId && this.dlg.querySelector("#" + fokId); if (n && n !== this.k.shadowRoot.activeElement) n.focus({ preventScroll: true }); }
  },
  ritaSida_(f) {
    const v = this.vald, pl = this.plan;
    const w = v && v.typ === "vagg" && pl.vaggar.find((x) => x.id === v.id), r = v && v.typ === "rum" && pl.rum.find((x) => x.id === v.id);
    const o = v && v.typ === "opp" && pl.oppningar.find((x) => x.id === v.id), ow = o && pl.vaggar.find((x) => x.id === o.vagg);
    if (o && ow) {
      const fo = o.typ === "fonster", wi = pl.vaggar.indexOf(ow);
      f.innerHTML = `<legend>Valt: ${esc(this.oppText(o).split(":")[0])}</legend>
        <div class="rtpar"><label for="rtot">Typ<select id="rtot" data-ov="typ"><option value="dorr"${fo ? "" : " selected"}>Dörr</option><option value="fonster"${fo ? " selected" : ""}>Fönster</option></select></label>
        <label for="rtop">Läge (m)<input id="rtop" data-ov="pos" inputmode="decimal" value="${esc(m2(o.pos))}" autocomplete="off"></label></div>
        <div class="rtpar"><label for="rtob">Bredd (m)<input id="rtob" data-ov="bredd" inputmode="decimal" value="${esc(m2(o.bredd))}" autocomplete="off"></label>
        <label for="rtoh">Höjd (m)<input id="rtoh" data-ov="hojd" inputmode="decimal" value="${esc(m2(o.hojd))}" autocomplete="off"></label></div>
        ${fo ? `<div class="rtpar"><label for="rtos">Bröstning (m)<input id="rtos" data-ov="brost" inputmode="decimal" value="${esc(m2(o.brost))}" autocomplete="off"></label></div>
        <label for="rtog">Hängning<select id="rtog" data-ov="hang"><option value="topp"${o.hang === "topp" ? " selected" : ""}>Överkantshängt</option><option value="sida"${o.hang === "sida" ? " selected" : ""}>Sidohängt</option></select></label>` : ""}
        <label for="rtou">Öppnas åt<select id="rtou" data-ov="ut"><option value="1"${o.ut === 1 ? " selected" : ""}>Höger om väggen</option><option value="-1"${o.ut === -1 ? " selected" : ""}>Vänster om väggen</option></select></label>
        <label for="rtoe">Sensor i HA<select id="rtoe" data-ov="ent">${this.sensorVal(o.ent)}</select></label>
        ${this.rvHtml(ow)}
        <p class="rthj">I vägg ${wi + 1} (${m2(this.langd(ow))} m). Läge = meter från väggens början till mitten av öppningen. Höger och vänster gäller sett från väggens början mot slutet; bågen i ritningen visar åt vilket håll ${fo ? "fönstret" : "dörren"} öppnas. Med en sensor öppnas ${fo ? "fönstret" : "dörren"} i 3D när sensorn är på.</p>
        <button type="button" class="rtk" data-rt="tabort">Ta bort ${fo ? "fönstret" : "dörren"}</button>`;
    } else if (w) {
      const i = pl.vaggar.indexOf(w), g = this.vinkel(w);
      f.innerHTML = `<legend>Valt: vägg ${i + 1}</legend>
        <div class="rtpar"><label for="rtvl">Längd (m)<input id="rtvl" data-vv="langd" inputmode="decimal" value="${esc(m2(this.langd(w)))}" autocomplete="off"></label>
        <label for="rtvr">Riktning<select id="rtvr" data-vv="rikt">${Array.from({ length: 24 }, (_, j) => j * 15).map((x) => `<option value="${x}"${x === Math.round(g / 15) * 15 % 360 ? " selected" : ""}>${x}°${RIKT(x) ? " " + RIKT(x) : ""}</option>`).join("")}</select></label></div>
        <label for="rtvt">Tjocklek (cm)<input id="rtvt" data-vv="t" inputmode="decimal" value="${esc(tal(w.t * 100, 0))}" autocomplete="off"></label>
        <label for="rtvs">Väggen står mot<select id="rtvs" data-vv="sida" aria-describedby="rtvsh">${[["auto", "Bestäms av ritningen"], ["ute", "Ute (yttervägg med fönster)"], ["granne", "Granne eller trapphus"], ["inne", "Ett annat rum (innervägg)"]].map(([x, t]) => `<option value="${x}"${(w.sida || "auto") === x ? " selected" : ""}>${t}</option>`).join("")}</select></label>
        <p class="rthj" id="rtvsh">${w.sida === "granne" ? (pl.oppningar.some((o) => o.vagg === w.id && o.typ === "fonster") ? "⚠ Väggen står mot granne eller trapphus men har fönster. Fönstren visas inte i 3D; ta bort dem eller välj Ute." : "Mot granne eller trapphus: inga fönster, mörkare yta i 3D och streckad här.") : "Mot granne eller trapphus ger en vägg utan fönster (streckad här)."}</p>
        ${this.rvHtml(w)}
        <p class="rthj">Från ${m2(w.a[0])}; ${m2(w.a[1])} till ${m2(w.b[0])}; ${m2(w.b[1])} (x; y i meter). Längd och riktning flyttar slutpunkten.</p>
        <button type="button" class="rtk" data-rt="tabort">Ta bort väggen</button>`;
    } else if (r) {
      f.innerHTML = `<legend>Valt: ${esc(r.namn || "rum")}</legend>
        <label for="rtrn">Namn<input id="rtrn" data-rv="namn" maxlength="${GRANS.namn}" value="${esc(r.namn)}" autocomplete="off"></label>
        ${this.omrSelect("rtro", r.area_id || "", "Område i HA", 'data-rv="area"')}
        <label for="rtrt">Typ<select id="rtrt" data-rv="typ"><option value="rum"${r.typ === "balkong" ? "" : " selected"}>Rum</option><option value="balkong"${r.typ === "balkong" ? " selected" : ""}>Balkong (ute, räcke där ingen vägg står)</option></select></label>
        <label for="rtrh">Hörn (x; y i meter, ett per rad)<textarea id="rtrh" data-rv="horn" rows="4">${esc(r.p.map((q) => `${m2(q[0])}; ${m2(q[1])}`).join("\n"))}</textarea></label>
        <p class="rthj">${m2(Math.abs(yta(r.p)))} m². Ändrade hörn gäller när du lämnar fältet.</p>
        <button type="button" class="rtk" data-rt="tabort">Ta bort rummet</button>`;
    } else {
      f.innerHTML = `<legend>Valt</legend><p class="rthj">${pl.vaggar.length || pl.rum.length ? "Inget valt. Välj och flytta → tryck på en vägg, ett rum, en dörr eller ett fönster, eller välj i listan." : "Ritningen är tom. Börja från en rektangel eller ett underlag nedan, eller välj Vägg och tryck på två punkter i rutnätet."}</p>
        <label for="rtvt">Tjocklek för nya väggar (cm)<input id="rtvt" inputmode="decimal" value="${esc(tal((this.senT || 0.15) * 100, 0))}" autocomplete="off"></label>`;
    }
    const fs = this.dlg.querySelector(".rtforslag"), F = this.forslag || [], DL = this.delning || [];
    if (fs) {
      fs.hidden = !F.length && !DL.length;
      fs.innerHTML = `<legend>Förslag på rum</legend>${F.length ? `<p class="rthj">Väggarna sluter ${F.length === 1 ? "en yta" : F.length + " ytor"} som inte är ${F.length === 1 ? "ett rum" : "rum"} än (streckade i ritningen).</p>
        <ul class="rtlista">${F.map((f, i) => `<li><span>Yta ${i + 1}: ${m2(Math.abs(yta(f)))} m²</span><button type="button" class="rtk" data-forslag="${i}">Gör till rum</button></li>`).join("")}</ul>` : ""}
        ${DL.map((d, i) => `<p class="rthj">Väggarna delar ${esc(d.r.namn || "ett rum")} (${m2(Math.abs(yta(d.r.p)))} m²) i ${d.ytor.length} ytor (${d.ytor.map((f) => m2(Math.abs(yta(f))) + " m²").join(", ")}). Den största delen behåller namnet och området.</p>
          <div class="rtrad"><button type="button" class="rtk" data-dela="${i}">Dela ${esc(d.r.namn || "rummet")} i ${d.ytor.length} rum</button></div>`).join("")}
        <div class="rtrad">${F.length > 1 ? `<button type="button" class="rtk" data-rt="forslagalla">Gör alla till rum</button>` : ""}<button type="button" class="rtk" data-rt="forslagnej">Inte nu</button></div>`;
    }
    this.ritaListor(); this.ritaUl(); this.ritaVf(); this.ritaDk(); this.ritaVi();
  },
  ritaListor() {
    const el = this.dlg.querySelector(".rtlistor"); if (!el) return;
    const pl = this.plan, v = this.vald;
    el.innerHTML = `<h3 class="rthj">Väggar på ${this.vanNamn(this.van).toLowerCase()} (${this.vg().length})</h3><ul class="rtlista">${pl.vaggar.map((w, i) => !this.pa(w) ? "" : `<li${v && v.id === w.id ? " data-vald" : ""}><span>${esc(this.vaggText(w, i))}</span>
        <button type="button" class="rtk" data-valj="vagg:${esc(w.id)}" aria-pressed="${!!(v && v.id === w.id)}">Välj</button></li>`).join("")}</ul>
      <fieldset><legend>Lägg till vägg</legend><div class="rtpar">
        <label for="rtnx">Från x (m)<input id="rtnx" inputmode="decimal" value="${esc(m2(this.mark[0]))}" autocomplete="off"></label>
        <label for="rtny">Från y (m)<input id="rtny" inputmode="decimal" value="${esc(m2(this.mark[1]))}" autocomplete="off"></label>
        <label for="rtnl">Längd (m)<input id="rtnl" inputmode="decimal" value="4" autocomplete="off"></label>
        <label for="rtnr">Riktning<select id="rtnr">${Array.from({ length: 24 }, (_, j) => j * 15).map((x) => `<option value="${x}">${x}°${RIKT(x) ? " " + RIKT(x) : ""}</option>`).join("")}</select></label></div>
        <button type="button" class="rtk" data-rt="nyvagg">Lägg till väggen</button></fieldset>
      <h3 class="rthj">Dörrar och fönster (${this.op().length})</h3><ul class="rtlista">${this.op().map((o) => `<li${v && v.id === o.id ? " data-vald" : ""}><span>${esc(this.oppText(o))}</span>
        <button type="button" class="rtk" data-valj="opp:${esc(o.id)}" aria-pressed="${!!(v && v.id === o.id)}">Välj</button></li>`).join("")}</ul>
      <p class="rthj">Lägg till: välj Dörr eller Fönster i verktygsraden och tryck på en vägg (eller flytta markören till väggen och tryck Enter).</p>
      <h3 class="rthj">Rum (${this.rm().length})</h3><ul class="rtlista">${this.rm().map((r) => `<li${v && v.id === r.id ? " data-vald" : ""}><span>${esc(this.rumText(r))}</span>
        <button type="button" class="rtk" data-valj="rum:${esc(r.id)}" aria-pressed="${!!(v && v.id === r.id)}">Välj</button></li>`).join("")}</ul>
      <fieldset><legend>Lägg till rum</legend>
        <label for="rtnrn">Namn<input id="rtnrn" maxlength="${GRANS.namn}" autocomplete="off"></label>
        <label for="rtnrh">Hörn (x; y i meter, ett per rad, minst tre)<textarea id="rtnrh" rows="4" placeholder="0; 0&#10;4; 0&#10;4; 3&#10;0; 3"></textarea></label>
        <button type="button" class="rtk" data-rt="nyrum">Lägg till rummet</button></fieldset>`;
  },
  lasHorn(t) {
    const pp = [];
    for (const rad of String(t || "").split("\n").map((x) => x.trim()).filter(Boolean)) {
      const d = rad.split(";"); if (d.length !== 2) return null;
      const q = [num(d[0]), num(d[1])]; if (!q.every(Number.isFinite) || !d.every((x) => x.trim())) return null;
      pp.push(q);
    }
    if (pp.length < 3) return null;
    if (pp.length > GRANS.horn || pp.some((q) => Math.abs(q[0]) > GRANS.koord || Math.abs(q[1]) > GRANS.koord) || Math.abs(yta(pp)) < 0.25) return null;
    return pp;
  },

  // ---------- klick och fält ----------
  async klick(e) {
    const b = e.target.closest("button"); if (!b || !this.dlg.contains(b)) return;
    if (b.dataset.flik) { this.flik(b.dataset.flik); b.focus(); return; }
    if (b.dataset.vk) { this.valjVerktyg(b.dataset.vk); return; }
    if (b.dataset.valj) {
      const [typ, id] = b.dataset.valj.split(":"); this.vald = { typ, id }; this.verktyg = "valj"; this.uppdVerktyg(); this.ritaSida(); this.rita();
      const f = this.dlg.querySelector(".rtval input, .rtval select"); if (f) f.focus();
      return;
    }
    if (b.dataset.dela) { this.delaRum(Number(b.dataset.dela)); return; }
    if (b.dataset.forslag) { const f = (this.forslag || [])[Number(b.dataset.forslag)]; if (f) this.forslagRum([f]); return; }
    const a = b.dataset.rt; if (!a) return;
    if (this.ulKlick(a) || this.vfKlick(a) || this.dkKlick(a, b) || this.viKlick(a, b)) return;
    if (a === "vanny" || a === "vankopia") return this.nyVan(a === "vankopia");
    if (a === "vanbort") return this.taBortVan();
    if (a === "forslagalla") return this.forslagRum((this.forslag || []).slice());
    if (a === "forslagnej") {
      this.avfard ||= new Set(); for (const f of this.forslag || []) this.avfard.add(this.van + ":" + ytNyckel(f)); for (const d of this.delning || []) this.avfard.add(this.van + ":dela:" + d.r.id);
      this.delning = [];
      this.forslag = []; this.ritaSida(); this.rita(); this.meddela("Förslagen är dolda. Rita rum med verktyget Rum när du vill."); if (this.cv) this.cv.focus(); return;
    }
    if (a === "stang") return this.stang();
    if (a === "rumspara") return this.rumSpara(false);
    if (a === "rumater") return this.rumSpara(true);
    if (a === "angra") return this.angra();
    if (a === "gorom") return this.gorOm();
    if (a === "zin" || a === "zut") { this.zooma(a === "zin" ? 1.4 : 1 / 1.4); return; }
    if (a === "anpassa") { this.anpassa(); this.rita(); return; }
    if (a === "r3") return this.r3Vaxla();   // N15-22
    if (a === "tabort") return this.taBort();
    if (a === "rekt") {
      const B = num(this.dlg.querySelector("#rtrb").value), D = num(this.dlg.querySelector("#rtrd").value);
      if (!(B >= 1 && B <= 100 && D >= 1 && D <= 100)) { this.meddela("Bredd och djup ska vara mellan 1 och 100 meter.", true); this.dlg.querySelector("#rtrb").focus(); return; }
      const x0 = avr(this.mark[0]), z0 = avr(this.mark[1]), x1 = avr(x0 + B), z1 = avr(z0 + D);
      this.fore();
      const hrn = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
      for (let i = 0; i < 4; i++) this.laggVagg(hrn[i], hrn[(i + 1) % 4]);
      const r = this.laggRum(hrn);
      this.vald = r ? { typ: "rum", id: r.id } : null; this.anpassa();
      this.efter(`Rektangel ${m2(B)} × ${m2(D)} m tillagd med fyra väggar och ${r ? r.namn : "ett rum"}. Byt namn på rummet under Valt.`);
      return;
    }
    if (a === "nyvagg") {
      const tom = ["#rtnx", "#rtny"].some((id) => !this.dlg.querySelector(id).value.trim()), x = tom ? NaN : num(this.dlg.querySelector("#rtnx").value), z = tom ? NaN : num(this.dlg.querySelector("#rtny").value), L = num(this.dlg.querySelector("#rtnl").value), g = num(this.dlg.querySelector("#rtnr").value);
      if (![x, z].every((q) => Number.isFinite(q) && Math.abs(q) <= GRANS.koord) || !(L >= 0.1 && L <= 100)) { this.meddela("Ange från-punkten i meter och en längd mellan 0,1 och 100 m.", true); return; }
      const v = g * Math.PI / 180, slut = [x + Math.cos(v) * L, z + Math.sin(v) * L];
      this.fore(); const w = this.laggVagg([x, z], slut); if (!w) return;
      this.mark = rund(slut); this.vald = { typ: "vagg", id: w.id };
      this.efter(`Vägg ${this.plan.vaggar.length} tillagd, ${m2(L)} m. Nästa vägg börjar där den slutade.`);
      const f = this.dlg.querySelector("#rtnl"); if (f) f.focus();
      return;
    }
    if (a === "nyrum") {
      const pp = this.lasHorn(this.dlg.querySelector("#rtnrh").value);
      if (!pp) { this.meddela("Skriv minst tre hörn som x; y i meter, ett per rad (rummet måste vara minst 0,25 m²).", true); this.dlg.querySelector("#rtnrh").focus(); return; }
      this.fore(); const r = this.laggRum(pp, this.dlg.querySelector("#rtnrn").value.trim().slice(0, GRANS.namn)); if (!r) return;
      this.vald = { typ: "rum", id: r.id }; this.efter(`${r.namn} tillagt, ${m2(Math.abs(yta(pp)))} m².`);
      return;
    }
    if (a === "rensa") {
      if (!this.plan.vaggar.length && !this.plan.rum.length && !this.plan.oppningar.length) return this.meddela("Ritningen är redan tom.");
      if (!(await fraga(this.k, { titel: "Tömma ritningen?", text: "Alla väggar, rum, dörrar och fönster tas bort. Det går att ångra tills du stänger.", ja: "Töm ritningen", farlig: true }))) return;
      this.fore(); this.plan.vaggar = []; this.plan.rum = []; this.plan.oppningar = []; this.vald = null; this.kedja = null; this.rumP = null;
      this.efter("Ritningen är tömd. Spara för att ta bort den i HA också.");
      return;
    }
    if (a === "spara") return this.spara(b);
    if (a === "krockspara") return this.spara(b, true);
    if (a === "krockhamta") return this.krockHamta();
    if (a === "export") return this.exportera();
    if (a === "import") { const f = this.dlg.querySelector("#rtfil"); if (f) { f.value = ""; f.click(); } return; }
  },
  async exportera() {
    const del = this.ritDel(this.plan); delete del.anvand;
    let ulFel = 0;
    if (del.underlag.length) { this.meddela("Packar ritningen med underlagsbilderna …"); const x = await this.ulExport(); del.underlag = x.lista; ulFel = x.fel; }
    const data = Object.assign({ typ: "sg-husritning", version: 1, skapad: new Date().toISOString() }, del);
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 1)], { type: "application/json" }));
    const a = document.createElement("a"), namn = (this.plan.namn || "husritning").replace(/[^\wåäöÅÄÖ -]/g, "").trim().replace(/\s+/g, "-") || "husritning";
    a.href = url; a.download = namn + ".json"; this.dlg.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 5000);
    this.meddela(`Filen ${namn}.json har skickats till webbläsaren (oftast Hämtade filer)${del.underlag.length ? ` med ${del.underlag.length === 1 ? "underlagsbilden" : del.underlag.length + " underlagsbilder"}` : ""}.${ulFel ? ` ${ulFel === 1 ? "En underlagsbild" : ulFel + " underlagsbilder"} kunde inte hämtas från HA och saknas i filen.` : ""}`, !!ulFel);
  },
  async importera(inp) {
    const fil = inp.files && inp.files[0]; if (!fil) return;
    const knapp = this.dlg.querySelector('[data-rt="import"]');
    try {
      if (fil.size > 25e6) throw new Error("filen är större än 25 MB");
      let x; try { x = JSON.parse(await fil.text()); } catch (e) { throw new Error("filen är inte en giltig JSON-fil"); }
      if (!x || typeof x !== "object" || !Array.isArray(x.vaggar)) throw new Error("det är ingen husritning (väggar saknas)");
      let ny = normPlan(x);
      if (!ny.vaggar.length && !ny.rum.length && !(Array.isArray(x.underlag) && x.underlag.length)) throw new Error("ritningen är tom");
      const har = this.plan.vaggar.length || this.plan.rum.length;
      if (har && !(await fraga(this.k, { titel: `Ersätta ritningen med ${fil.name}?`, text: `Filen har ${ny.vaggar.length} väggar och ${ny.rum.length} rum. Det går att ångra tills du stänger.`, ja: "Ersätt ritningen", farlig: true }))) return;
      let ulFel = 0;
      if (Array.isArray(x.underlag) && x.underlag.length) {   // inbäddade underlagsbilder laddas upp till HA:s mediamapp
        if (knapp) { knapp.disabled = true; knapp.setAttribute("aria-busy", "true"); }
        this.meddela("Laddar upp underlagsbilderna …");
        try { const r = await this.ulImport(x.underlag); ulFel = r.fel; ny = normPlan(Object.assign({}, x, { underlag: r.ut })); }
        finally { if (knapp) { knapp.disabled = false; knapp.removeAttribute("aria-busy"); } }
      }
      this.fore();
      const del = this.ritDel(ny); delete del.anvand;
      Object.assign(this.plan, del); this.van = 0; this.vald = null; this.kedja = null; this.rumP = null; this.avfard = new Set();
      this.anpassa(); this.efter(`${fil.name} är inläst: ${ny.vaggar.length} väggar, ${ny.rum.length} rum, ${ny.oppningar.length} dörrar och fönster${ny.underlag.length ? `, ${ny.underlag.length} underlag` : ""}.${ulFel ? ` ${ulFel} underlagsbild${ulFel === 1 ? "" : "er"} gick inte att läsa in.` : ""} Spara ritningen för att använda den.`);
      if (knapp) knapp.focus();
    } catch (e) {
      this.meddela(`Kunde inte läsa ${fil.name}: ${e && e.message ? e.message : "fel"}. Välj en .json-fil som sparats från husritaren.`, true);
      if (knapp) knapp.focus();
    }
  },
  andra(e) {
    const t = e.target, pl = this.plan; if (!pl) return;
    if (t.id === "rtfil") return this.importera(t);
    if (this.ulAndra(t) || this.vfAndra(t) || this.dkAndra(t) || this.viAndra(t)) return;
    if (t.id === "rtvan") return this.bytVan(Number(t.value) || 0);
    if (t.dataset.hus) {
      const f = t.dataset.hus;
      if (f === "anvand") return;   // gäller när ritningen sparas
      this.fore();
      if (f === "byggnad") {   // LG-5: byte gör om panelen (lägenhet döljer tak, taklutning och nock; taket sparas och kommer tillbaka)
        const ny = t.value === "lagenhet" ? "lagenhet" : "villa"; if (pl.byggnad.typ === ny) { this.hist.pop(); return; }
        pl.byggnad = { typ: ny, tr: pl.byggnad.tr || 0 }; this.ritaRita();
        const r = this.dlg.querySelector(ny === "lagenhet" ? "#rtbl" : "#rtbv"); if (r) r.focus();
        return this.meddela(ny === "lagenhet" ? "Lägenhet: tomten och taket visas inte i 3D. Taket du valt sparas om du byter tillbaka." : "Villa eller radhus: tak och tomt visas i 3D.");
      }
      if (f === "tr") { const v = num(t.value); if (v >= 0 && v <= 60) pl.byggnad.tr = Math.round(v); else { this.hist.pop(); t.value = String(pl.byggnad.tr); return this.meddela("Trappor upp ska vara mellan 0 och 60.", true); } }
      if (f === "namn") pl.namn = t.value.trim().slice(0, GRANS.namn);
      if (f === "tak") { pl.tak = t.value === "inget" || t.value === "sadel" ? t.value : "platt"; const e = this.dlg.querySelector(".rtsadel"); if (e) e.hidden = pl.tak !== "sadel"; }
      if (f === "nock") pl.nock = t.value === "x" || t.value === "z" ? t.value : "auto";
      if (f === "taklutning") { const v = num(t.value); if (v >= 10 && v <= 50) pl.taklutning = Math.round(v); else { this.hist.pop(); t.value = String(pl.taklutning); return this.meddela("Taklutningen ska vara mellan 10 och 50 grader.", true); } }
      if (f === "norr") pl.norr = Number(t.value) || 0;
      if (f === "takhojd") { const v = num(t.value); if (v >= 2 && v <= 5) pl.takhojd = v; else { this.hist.pop(); t.value = tal(pl.takhojd, 2); return this.meddela("Takhöjden ska vara mellan 2 och 5 meter.", true); } }
      this.uppdVerktyg(); this.r3Uppd(); return;   // N15-28b: tak, takhöjd m.m. syns direkt i 3D bredvid
    }
    if (t.id === "rtvt" && !t.dataset.vv) { const v = num(t.value) / 100; if (v >= 0.05 && v <= 1) this.senT = v; else { t.value = tal((this.senT || 0.15) * 100, 0); this.meddela("Tjockleken ska vara mellan 5 och 100 cm.", true); } return; }
    const v = this.vald;
    if (t.dataset.vv && v && v.typ === "vagg") {
      const w = pl.vaggar.find((x) => x.id === v.id); if (!w) return;
      if (t.dataset.vv === "sida") { this.fore(); if (!["ute", "granne", "inne"].includes(t.value)) delete w.sida; else w.sida = t.value; this.efter(""); this.ritaSida(); this.rita();
        const fon = w.sida === "granne" && pl.oppningar.some((o) => o.vagg === w.id && o.typ === "fonster");
        return this.meddela(fon ? "Väggen står mot granne eller trapphus men har fönster – de visas inte i 3D." : `Väggen står mot ${({ ute: "ute", granne: "granne eller trapphus", inne: "ett annat rum" })[w.sida] || "det ritningen ger"}.`, fon); }
      if (t.dataset.vv === "t") { const x = num(t.value) / 100; if (!(x >= 0.05 && x <= 1)) { t.value = tal(w.t * 100, 0); return this.meddela("Tjockleken ska vara mellan 5 och 100 cm.", true); } this.fore(); w.t = x; this.senT = x; }
      else {
        const L = t.dataset.vv === "langd" ? num(t.value) : this.langd(w), g = t.dataset.vv === "rikt" ? Number(t.value) : this.vinkel(w);
        if (!(L >= 0.1 && L <= 100)) { t.value = m2(this.langd(w)); return this.meddela("Längden ska vara mellan 0,1 och 100 meter.", true); }
        this.fore(); const r = g * Math.PI / 180; this.flyttaPunkt(w.b.slice(), [w.a[0] + Math.cos(r) * L, w.a[1] + Math.sin(r) * L]);
      }
      const i = pl.vaggar.indexOf(w); this.efter(i >= 0 ? this.vaggText(w, i) + "." : "");
      return;
    }
    if (t.dataset.ov && v && v.typ === "opp") {
      const o = pl.oppningar.find((x) => x.id === v.id), w = o && pl.vaggar.find((x) => x.id === o.vagg); if (!o || !w) return;
      const f = t.dataset.ov, ny = Object.assign({}, o);
      if (f === "typ") Object.assign(ny, OPP_STD[t.value === "fonster" ? "fonster" : "dorr"], { typ: t.value === "fonster" ? "fonster" : "dorr" });
      else if (f === "ut") ny.ut = Number(t.value) === -1 ? -1 : 1;
      else if (f === "hang") ny.hang = t.value === "sida" ? "sida" : "topp";
      else if (f === "ent") ny.ent = t.value || null;
      else { const x = num(t.value); if (!Number.isFinite(x)) { t.setAttribute("aria-invalid", "true"); return this.meddela("Skriv måttet i meter, till exempel 0,9.", true); } ny[f] = x; }
      t.removeAttribute("aria-invalid");
      const n = this.normOpp(ny, w);
      if (!n || this.krock(n)) { this.ritaSida(); return this.meddela(n ? "Då skulle öppningen gå in i en annan dörr eller ett annat fönster på samma vägg. Måttet är oförändrat." : "Väggen är för kort för det måttet.", true); }
      const just = ["bredd", "hojd", "brost", "pos"].includes(f) && Math.abs(n[f] - ny[f]) > 0.005;
      this.fore(); Object.assign(o, n); this.efter("");
      this.meddela(this.oppText(o) + "." + (just ? " Måttet justerades så att öppningen ryms i väggen och under taket." : ""));
      return;
    }
    if (t.dataset.rv && v && v.typ === "rum") {
      const r = pl.rum.find((x) => x.id === v.id); if (!r) return;
      if (t.dataset.rv === "typ") { this.fore(); if (t.value === "balkong") r.typ = "balkong"; else delete r.typ; this.efter(""); this.rita(); return this.meddela(r.typ ? `${r.namn || "Rummet"} är en balkong: inget tak, räcke där ingen vägg står.` : `${r.namn || "Rummet"} är ett vanligt rum.`); }
      if (t.dataset.rv === "namn") { this.fore(); r.namn = t.value.trim().slice(0, GRANS.namn); this.efter(""); this.meddela(`Rummet heter ${r.namn || "Rum"}.`); }
      if (t.dataset.rv === "area") {
        const annat = t.value && pl.rum.find((q) => q !== r && q.area_id === t.value);
        if (annat) { t.value = r.area_id || ""; t.setAttribute("aria-invalid", "true"); return this.meddela(`Området är redan kopplat till ${annat.namn || "ett annat rum"}. Välj ett område per rum.`, true); }
        t.removeAttribute("aria-invalid"); this.fore(); r.area_id = t.value || null; this.uppdVerktyg();
      }
      if (t.dataset.rv === "horn") { const pp = this.lasHorn(t.value); if (!pp) { t.setAttribute("aria-invalid", "true"); return this.meddela("Hörnen gick inte att läsa: minst tre rader med x; y i meter.", true); } this.fore(); r.p = pp.map(rund); this.efter(`${r.namn}: ${m2(Math.abs(yta(r.p)))} m².`); }
    }
  },
  async spara(b, anda = false) {   // anda: skriv över den andra skärmens ritning
    const k = this.k, pl = this.plan, anv = this.dlg.querySelector("#rtanv"), vill = !!(anv && anv.checked);
    if (vill && !pl.vaggar.length) { this.meddela("Rita minst en vägg innan huset kan visas i 3D.", true); anv.focus(); return; }
    const forut = !!(k._data && k._data.ritad);
    if (vill && !forut && !(await fraga(this.k, { titel: "Visa det ritade huset på alla skärmar?", text: "Alla skärmar visar då det ritade huset i stället för husmodellen. Lampor, växter, grannskapet och bildläget följer inte med.", ja: "Visa det ritade huset" }))) return;
    b.disabled = true; b.setAttribute("aria-busy", "true"); this.meddela("Sparar …");
    try {
      const { Krock } = await import(new URL("../datakalla.js" + new URL(import.meta.url).search, import.meta.url).href);
      let foreUl = null;
      const ny = await k._andra(PLAN_NYCKEL, (v) => {   // läs om: områdeskopplingen kan ha ändrats på en annan skärm
      const iHA = this.kanon(v); if (iHA !== this.bas && !(anda && this.annan && iHA === this.kanon(this.annan))) throw new Krock(v);   // ändrad igen efter frågan: fråga igen
      const fore = JSON.parse(this.sparad), haRum = Object.fromEntries(v.rum.map((r) => [r.id, r])), foreRum = Object.fromEntries((fore.rum || []).map((r) => [r.id, r]));
      const del = this.ritDel(pl);
      del.rum = pl.rum.map((r) => {   // namn och område ändrade på en annan skärm (och inte här) behålls
        const h = haRum[r.id], f = foreRum[r.id]; if (!h || !f) return r;
        return Object.assign({}, r, { namn: r.namn === f.namn ? h.namn : r.namn, area_id: r.area_id === f.area_id ? h.area_id : r.area_id });
      });
      foreUl = v.underlag;
      Object.assign(v, del, { anvand: vill });
      return { skriv: normPlan(v) };
      }, normPlan);
      this.bas = this.kanon(normPlan(ny)); this.krockBort();
      this.ulEfterSpara(foreUl, ny.underlag);
      pl.anvand = vill; this.sparad = JSON.stringify(this.ritDel(pl)); k._plan = ny;
      b.disabled = false; b.removeAttribute("aria-busy");
      if (vill || forut) {   // 3D byggs om (modulen startas om, dialogen stängs)
        stangDialog(this.dlg);
        await k._byggOm();
        const f = k.shadowRoot && k.shadowRoot.querySelector('.ovrad[data-fn="ritare"] [data-rt="rita"]'); if (f) f.focus(); else if (k._canvas) k._canvas.focus();
        k._meddelande(vill ? "Det ritade huset visas nu i 3D." : "Husmodellen visas igen."); setTimeout(() => k._meddelande(""), 5000);
        return;
      }
      this.meddela("Ritningen är sparad i HA. Kryssa i Visa min ritning i 3D när den ska användas.");
    } catch (e) {
      b.disabled = false; b.removeAttribute("aria-busy"); if (e && e.krock) return this.krockVisa(e.nu);
      k._fel("husritaren (spara)", e);
      this.meddela(`Kunde inte spara (${e && e.message ? e.message : "fel"}). Ritningen finns kvar här – försök igen.`, true);
    }
  },
  valjVerktyg(vk) {
    this.verktyg = vk; this.kedja = null; this.rumP = null; if (this.ulLage) { this.ulAvbryt(); this.ritaUl(); }
    this.uppdVerktyg(); this.rita();
    this.meddela({ vagg: "Vägg: tryck där väggen börjar och sedan där den slutar. Nästa vägg fortsätter från slutet. Esc avslutar.", rum: "Rum: tryck på rummets hörn ett i taget. Tryck på första hörnet (eller Enter) för att stänga rummet.", valj: "Välj och flytta: tryck på en vägg, ett rum, en dörr eller ett fönster. Dra ett hörn för att flytta det, eller en dörr eller ett fönster längs väggen.", dorr: "Dörr: tryck på en vägg där dörren ska sitta (0,9 × 2,1 m). Dra en befintlig dörr längs väggen för att flytta den. Mått, öppningsriktning och sensor ändrar du under Valt.", fonster: "Fönster: tryck på en vägg där fönstret ska sitta (1,2 × 1,2 m, bröstning 0,9 m). Dra ett befintligt fönster längs väggen för att flytta det. Mått och sensor ändrar du under Valt." }[vk]);
  },

  // ---------- ritytan ----------
  storlek() { const c = this.cv, r = c.getBoundingClientRect(), d = window.devicePixelRatio || 1; return { w: r.width, h: r.height, d }; },
  anpassa() {
    const pl = this.plan, u = this.ul(), alla = [...pl.vaggar.flatMap((w) => [w.a, w.b]), ...pl.rum.flatMap((r) => r.p), ...(u && u.syns ? this.ulHorn(u) : [])];
    const s = this.cv ? this.storlek() : { w: 800, h: 500 }, xs = alla.map((q) => q[0]), zs = alla.map((q) => q[1]);
    const b = alla.length ? [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)] : [-1, -1, 11, 9];
    const bw = Math.max(4, b[2] - b[0]) + 2, bh = Math.max(4, b[3] - b[1]) + 2;
    this.vy = { s: Math.max(8, Math.min(400, Math.min(s.w / bw, s.h / bh))), cx: (b[0] + b[2]) / 2, cz: (b[1] + b[3]) / 2 };
  },
  tillSk(q) { const s = this.storlek(), v = this.vy; return [s.w / 2 + (q[0] - v.cx) * v.s, s.h / 2 + (q[1] - v.cz) * v.s]; },
  tillV(x, y) { const s = this.storlek(), v = this.vy; return [v.cx + (x - s.w / 2) / v.s, v.cz + (y - s.h / 2) / v.s]; },
  zooma(f, x, y) {
    const s = this.storlek(); if (x == null) { x = s.w / 2; y = s.h / 2; }
    const fore = this.tillV(x, y); this.vy.s = Math.max(8, Math.min(400, this.vy.s * f));
    const efter = this.tillV(x, y); this.vy.cx += fore[0] - efter[0]; this.vy.cz += fore[1] - efter[1]; this.rita();
  },
  horn(spoke) {   // hörnen på aktiv våning (+ våningen under att snäppa till)
    const ut = [], med = (x) => this.pa(x) || (spoke && (x.van || 0) === this.van - 1);
    for (const w of this.plan.vaggar) if (med(w)) ut.push(w.a, w.b); for (const r of this.plan.rum) if (med(r)) ut.push(...r.p); return ut;
  },
  narHorn(sx, sy, utom, egna) {
    let bast = null, bd = FANG;
    for (const q of this.horn(!egna)) { if (utom && lika(q, utom)) continue; const [x, y] = this.tillSk(q), d = Math.hypot(x - sx, y - sy); if (d < bd) { bd = d; bast = q; } }
    return bast;
  },
  // snäpp: befintligt hörn > vinkel (15°) och längd (10 cm) från förra punkten > rutnätet (10 cm)
  snapp(sx, sy, fran) {
    const h = this.narHorn(sx, sy); if (h) return { p: h.slice(), horn: true };
    const p = this.tillV(sx, sy);
    if (fran) {
      const dx = p[0] - fran[0], dz = p[1] - fran[1], L = avr(Math.hypot(dx, dz)), g = Math.round(Math.atan2(dz, dx) * 180 / Math.PI / VINKEL) * VINKEL * Math.PI / 180;
      return { p: rund([fran[0] + Math.cos(g) * L, fran[1] + Math.sin(g) * L]) };
    }
    return { p: rund([avr(p[0]), avr(p[1])]) };
  },
  traff(sx, sy) {   // vad som ligger under en punkt: vägg (nära linjen) före rum (inuti)
    const p = this.tillV(sx, sy);
    let bast = null, bd = Infinity;
    for (const o of this.op()) {   // dörrar och fönster före väggen de sitter i
      const w = this.plan.vaggar.find((x) => x.id === o.vagg); if (!w) continue;
      const [A, B] = this.oppSk(o, w), vx = B[0] - A[0], vy = B[1] - A[1], l2 = vx * vx + vy * vy || 1, t = ((sx - A[0]) * vx + (sy - A[1]) * vy) / l2;
      if (t < 0 || t > 1) continue;
      const d = Math.hypot(sx - A[0] - t * vx, sy - A[1] - t * vy);
      if (d < Math.max(FANG, w.t * this.vy.s / 2 + 4) && d < bd) { bd = d; bast = { typ: "opp", id: o.id }; }
    }
    if (bast) return bast;
    this.vg().forEach((w) => {
      const [ax, ay] = this.tillSk(w.a), [bx, by] = this.tillSk(w.b), vx = bx - ax, vy = by - ay, l2 = vx * vx + vy * vy || 1;
      const t = Math.max(0, Math.min(1, ((sx - ax) * vx + (sy - ay) * vy) / l2)), d = Math.hypot(sx - ax - t * vx, sy - ay - t * vy);
      if (d < Math.max(FANG, w.t * this.vy.s / 2 + 4) && d < bd) { bd = d; bast = { typ: "vagg", id: w.id }; }
    });
    if (bast) return bast;
    const rum = this.rm(); for (let i = rum.length - 1; i >= 0; i--) if (inuti(p, rum[i].p)) return { typ: "rum", id: rum[i].id };
    return null;
  },
  // en punkt satt (tryck eller Enter): vad den gör beror på verktyget
  punkt(sn, sx, sy) {
    const p = sn.p, pl = this.plan;
    if (this.verktyg === "vagg") {
      if (!this.kedja) { this.kedja = { start: p, sist: p }; this.lage(`Vägg börjar i ${m2(p[0])}; ${m2(p[1])}. Sätt nästa punkt.`, true); this.rita(); return; }
      const fran = this.kedja.sist;
      if (lika(fran, p)) { this.kedja = null; this.rita(); this.lage("Väggen avslutad.", true); return; }
      this.fore(); const w = this.laggVagg(fran, p); if (!w) return;
      const sluten = lika(p, this.kedja.start);
      this.kedja = sluten ? null : { start: this.kedja.start, sist: p };
      const nya = this.raknaForslag(); this.efter("");
      const fy = nya.length ? ` Väggarna sluter en yta på ${m2(Math.abs(yta(nya[0])))} m² – Gör till rum finns under Förslag på rum.` : (this.delning || []).length ? ` Väggarna delar ${this.delning[0].r.namn || "ett rum"} – Dela rummet finns under Förslag på rum.` : sluten ? " Väggarna är slutna." : "";
      this.lage(`Vägg ${pl.vaggar.length}: ${m2(this.langd(w))} m, ${this.vinkel(w)}°.${fy}${sluten ? "" : " Fortsätt, eller Esc för att sluta."}`, true);
      return;
    }
    if (this.verktyg === "rum") {
      if (this.rumP && this.rumP.length >= 3 && lika(p, this.rumP[0])) return this.stangRum();
      if (this.rumP && this.rumP.some((q) => lika(q, p))) { this.lage("Det hörnet finns redan i rummet.", true); return; }
      (this.rumP ||= []).push(p); this.rita();
      this.lage(`Hörn ${this.rumP.length}: ${m2(p[0])}; ${m2(p[1])}.${this.rumP.length >= 3 ? " Tryck på första hörnet eller Enter för att stänga rummet." : ""}`, true);
      return;
    }
    if (this.verktyg === "dorr" || this.verktyg === "fonster") {
      const tr = sx != null ? this.traff(sx, sy) : this.traffPunkt(p);
      if (tr && tr.typ === "opp") { this.vald = tr; this.ritaSida(); this.rita(); this.lage(this.valtText(tr) + " Dra den längs väggen för att flytta den.", true); return; }
      const nv = this.naraVagg(sx != null ? this.tillV(sx, sy) : p);
      if (!nv) { this.lage(`Tryck på en vägg för att sätta ${this.verktyg === "dorr" ? "en dörr" : "ett fönster"} där.`, true); return; }
      return this.laggOpp(this.verktyg, nv.w, nv.s);
    }
    // välj
    const t = sx != null ? this.traff(sx, sy) : this.traffPunkt(p);
    this.vald = t; this.ritaSida(); this.rita();
    this.lage(this.valtText(t), true);
  },
  draOpp(id, sx, sy) {   // dörr/fönster följer pekaren längs sin vägg (10 cm-steg, stannar vid väggände och grannöppning)
    const o = this.plan.oppningar.find((q) => q.id === id), w = o && this.plan.vaggar.find((q) => q.id === o.vagg); if (!w) return;
    const p = this.tillV(sx, sy), L = this.langd(w), s = ((p[0] - w.a[0]) * (w.b[0] - w.a[0]) + (p[1] - w.a[1]) * (w.b[1] - w.a[1])) / L;
    const n = this.normOpp(Object.assign({}, o, { pos: avr(Math.max(0, Math.min(L, s))) }), w);
    if (n && !this.krock(n) && Math.abs(n.pos - o.pos) > 0.001) o.pos = n.pos;
    this.cv.style.cursor = "grabbing"; this.rita(); this.lage(`${this.oppText(o).split(":")[0]}: ${m2(o.pos)} m från väggens början.`);
  },
  oppSk(o, w) {   // öppningens ändar på skärmen
    const L = this.langd(w), ux = (w.b[0] - w.a[0]) / L, uz = (w.b[1] - w.a[1]) / L, s0 = o.pos - o.bredd / 2, s1 = o.pos + o.bredd / 2;
    return [this.tillSk([w.a[0] + ux * s0, w.a[1] + uz * s0]), this.tillSk([w.a[0] + ux * s1, w.a[1] + uz * s1])];
  },
  traffPunkt(p) { const [x, y] = this.tillSk(p); return this.traff(x, y); },
  stangRum() {
    if (!this.rumP || this.rumP.length < 3) { this.lage("Ett rum behöver minst tre hörn.", true); return; }
    if (Math.abs(yta(this.rumP)) < 0.25) { this.lage("Rummet blir för litet (under 0,25 m²). Sätt hörnen längre isär.", true); return; }
    this.fore(); const r = this.laggRum(this.rumP); this.rumP = null; if (!r) return;
    this.vald = { typ: "rum", id: r.id };
    this.efter(""); this.lage(`${r.namn} skapat, ${m2(Math.abs(yta(r.p)))} m². Ge det ett namn under Valt.`, true);
  },
  lage(t, viktig) {   // rad under ritytan: läget för markören (lugnt) eller vad som just hände (direkt)
    if (!this.lageEl) return;
    clearTimeout(this.lageT);
    if (viktig) { this.lageEl.textContent = t; this.lugn = performance.now() + 2500; return; }
    if (performance.now() < (this.lugn || 0)) return;
    this.lageT = setTimeout(() => { if (this.lageEl) this.lageEl.textContent = t; }, 350);
  },
  markLage() {
    const m = this.mark, fran = this.verktyg === "vagg" && this.kedja ? this.kedja.sist : this.rumP && this.rumP[this.rumP.length - 1];
    let t = `Markören: x ${m2(m[0])} m, y ${m2(m[1])} m.`;
    if (fran) { const L = Math.hypot(m[0] - fran[0], m[1] - fran[1]), g = Math.round(((Math.atan2(m[1] - fran[1], m[0] - fran[0]) * 180 / Math.PI) + 360) % 360); if (L > 0) t += ` ${m2(L)} m från förra punkten, ${g}°.`; }
    const h = this.horn().find((q) => lika(q, m)); if (h) t += " På ett hörn.";
    if (this.verktyg === "dorr" || this.verktyg === "fonster") { const nv = this.naraVagg(m); t += nv ? ` På vägg ${this.plan.vaggar.indexOf(nv.w) + 1}, ${m2(nv.s)} m från början. Enter sätter ${this.verktyg === "dorr" ? "en dörr" : "ett fönster"}.` : " Inte på någon vägg."; }
    return t;
  },
  lyssnaCanvas() {
    const c = this.cv; let ned = null, drag = null;
    c.addEventListener("pointerdown", (e) => {
      if (e.button !== 0 && e.pointerType === "mouse") return;
      c.focus({ preventScroll: true }); c.setPointerCapture(e.pointerId);
      const r = c.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      ned = { x, y, cx: this.vy.cx, cz: this.vy.cz, flytt: false };
      if (this.ulLage === "flytta" && this.ul()) { const u = this.ul(); ned.ul = [u.x, u.z]; return; }
      if (this.ulLage === "skala") return;
      if (this.verktyg === "valj") { const h = this.narHorn(x, y, null, true); if (h) ned.horn = h.slice(); }
      if (!ned.horn && ["valj", "dorr", "fonster"].includes(this.verktyg)) { const t = this.traff(x, y); if (t && t.typ === "opp") ned.opp = t.id; }
    });
    c.addEventListener("pointermove", (e) => {
      const r = c.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      if (ned) {
        if (!ned.flytt && Math.hypot(x - ned.x, y - ned.y) > 8 && ned.ul) { ned.flytt = true; this.fore(); }
        if (ned.ul && ned.flytt) { const u = this.ul(); if (u) { u.x = Math.round((ned.ul[0] + (x - ned.x) / this.vy.s) * 100) / 100; u.z = Math.round((ned.ul[1] + (y - ned.y) / this.vy.s) * 100) / 100; this.rita(); } return; }
        if (!ned.flytt && Math.hypot(x - ned.x, y - ned.y) > 8) { ned.flytt = true; if (ned.horn) { this.fore(); drag = ned.horn; } if (ned.opp) { this.fore(); ned.oppStart = (this.plan.oppningar.find((o) => o.id === ned.opp) || {}).pos; this.vald = { typ: "opp", id: ned.opp }; } }
        if (ned.flytt) {
          if (ned.opp) { this.draOpp(ned.opp, x, y); return; }
          if (drag) { const sn = this.snapp(x, y); const h = this.narHorn(x, y, drag); const till = h ? h.slice() : sn.p; this.flyttaPunkt(drag, till); drag = till; this.mark = till; this.rita(); this.lage(`Hörnet: ${m2(till[0])}; ${m2(till[1])}.`); }
          else { this.vy.cx = ned.cx - (x - ned.x) / this.vy.s; this.vy.cz = ned.cz - (y - ned.y) / this.vy.s; this.rita(); }
          return;
        }
      }
      const fran = this.verktyg === "vagg" && this.kedja ? this.kedja.sist : this.verktyg === "rum" && this.rumP ? this.rumP[this.rumP.length - 1] : null;
      this.mark = this.snapp(x, y, fran).p; this.rita(); this.lage(this.markLage());
      const vk = this.verktyg, tr = ["valj", "dorr", "fonster"].includes(vk) && !(vk === "valj" && this.narHorn(x, y)) ? this.traff(x, y) : null;
      c.style.cursor = vk === "valj" && this.narHorn(x, y) ? "move" : tr && tr.typ === "opp" ? "grab" : "";
    });
    const slut = (e) => {
      if (!ned) return;
      const r = c.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, var_ = ned; ned = null;
      if (drag) { drag = null; this.efter(""); this.lage("Hörnet flyttat.", true); return; }
      if (var_.ul) { if (var_.flytt) { this.efter(""); const u = this.ul(); this.lage(`Bilden flyttad${u ? ` (mitten ${m2(u.x)}; ${m2(u.z)})` : ""}.`, true); } return; }
      if (this.ulLage === "skala" && !var_.flytt && e.type !== "pointercancel") { this.mark = this.tillV(x, y); this.ulSkalPunkt(this.mark); return; }
      if (var_.opp && var_.flytt) {
        const o = this.plan.oppningar.find((q) => q.id === var_.opp);
        if (!o || Math.abs(o.pos - var_.oppStart) < 0.005) { this.hist.pop(); this.uppdVerktyg(); this.ritaSida(); this.rita(); return; }
        this.efter(""); this.lage(`${this.oppText(o).split(":")[0]} flyttad till ${m2(o.pos)} m från väggens början.`, true); return;
      }
      if (var_.flytt || e.type === "pointercancel") return;
      const fran = this.verktyg === "vagg" && this.kedja ? this.kedja.sist : this.verktyg === "rum" && this.rumP ? this.rumP[this.rumP.length - 1] : null;
      const sn = this.snapp(x, y, fran); this.mark = sn.p; this.punkt(sn, x, y);
    };
    c.addEventListener("pointerup", slut); c.addEventListener("pointercancel", slut);
    c.addEventListener("dblclick", (e) => { e.preventDefault(); if (this.kedja) { this.kedja = null; this.rita(); this.lage("Väggen avslutad.", true); } else if (this.rumP && this.rumP.length >= 3) this.stangRum(); });
    c.addEventListener("wheel", (e) => { e.preventDefault(); const r = c.getBoundingClientRect(); this.zooma(e.deltaY < 0 ? 1.15 : 1 / 1.15, e.clientX - r.left, e.clientY - r.top); }, { passive: false });
    c.addEventListener("keydown", (e) => this.tangent(e));
    c.addEventListener("focus", () => { this.rita(); this.lage(this.markLage(), true); });
  },
  tangent(e) {
    const K = e.key, steg = e.shiftKey ? 1 : RUT;
    const pil = { ArrowLeft: [-steg, 0], ArrowRight: [steg, 0], ArrowUp: [0, -steg], ArrowDown: [0, steg] }[K];
    if (pil && !e.ctrlKey && !e.altKey && !e.metaKey) {
      e.preventDefault();
      if (this.ulLage === "flytta" && this.ul()) { if (!e.repeat) this.fore(); this.ulFlytta(pil[0], pil[1]); this.uppdVerktyg(); const u = this.ul(); this.lage(`Bilden: mitten ${m2(u.x)}; ${m2(u.z)}.`); return; }
      this.mark = rund([avr(this.mark[0] + pil[0]), avr(this.mark[1] + pil[1])]);
      const [x, y] = this.tillSk(this.mark), s = this.storlek();   // markören utanför bild: vyn följer med
      if (x < 20 || y < 20 || x > s.w - 20 || y > s.h - 20) { this.vy.cx = this.mark[0]; this.vy.cz = this.mark[1]; }
      this.rita(); this.lage(this.markLage()); return;
    }
    if (K === "Enter" || K === " ") {
      e.preventDefault();
      if (this.ulLage === "skala") return this.ulSkalPunkt(this.mark.slice());
      if (this.ulLage === "flytta") return this.ulLageSatt("flytta");
      if (K === "Enter" && this.verktyg === "rum" && this.rumP && this.rumP.length >= 3 && !lika(this.mark, this.rumP[this.rumP.length - 1])) { this.punkt({ p: this.mark.slice() }); return; }
      if (K === "Enter" && this.verktyg === "rum" && this.rumP && this.rumP.length >= 3) return this.stangRum();
      this.punkt({ p: this.mark.slice() }); return;
    }
    if (K === "Escape") {
      if (this.ulLage) { e.preventDefault(); e.stopPropagation(); this.ulLageSatt(this.ulLage); return; }
      if (this.kedja || this.rumP || this.vald) {
        e.preventDefault(); e.stopPropagation();
        const t = this.kedja ? "Väggen avslutad." : this.rumP ? "Rummet avbrutet." : "Inget valt.";
        this.kedja = null; this.rumP = null; this.vald = null; this.ritaSida(); this.rita(); this.lage(t, true);
      }
      return;
    }
    if (K === "PageUp" || K === "PageDown") { e.preventDefault(); return this.bytVan(this.van + (K === "PageUp" ? 1 : -1)); }
    if (K === "Delete" || K === "Backspace") { e.preventDefault(); return this.taBort(); }
    if (K === "+" || K === "=") { e.preventDefault(); return this.zooma(1.4); }
    if (K === "-") { e.preventDefault(); return this.zooma(1 / 1.4); }
    if (/^[1-5]$/.test(K)) { e.preventDefault(); this.valjVerktyg(["vagg", "rum", "valj", "dorr", "fonster"][Number(K) - 1]); }
  },
  rita() {
    this.r3Uppd();   // N15-22: 3D bredvid följer ritningen (bygger bara om när något ändrats)
    const c = this.cv; if (!c || !c.isConnected || !this.vy) return;
    const s = this.storlek(); if (!s.w || !s.h) return;
    if (c.width !== Math.round(s.w * s.d) || c.height !== Math.round(s.h * s.d)) { c.width = Math.round(s.w * s.d); c.height = Math.round(s.h * s.d); }
    const x = c.getContext("2d"), v = this.vy, pl = this.plan, vald = this.vald;
    x.setTransform(s.d, 0, 0, s.d, 0, 0);
    x.fillStyle = RF.bg; x.fillRect(0, 0, s.w, s.h);
    this.ritaUnderlag(x);
    // rutnätet: 10 cm (bara när det syns), 1 m, 5 m
    const [x0, z0] = this.tillV(0, 0), [x1, z1] = this.tillV(s.w, s.h);
    const linjer = (d, farg, b) => {
      x.strokeStyle = farg; x.lineWidth = b; x.beginPath();
      for (let g = Math.ceil(x0 / d) * d; g <= x1; g += d) { const sx = Math.round(this.tillSk([g, 0])[0]) + 0.5; x.moveTo(sx, 0); x.lineTo(sx, s.h); }
      for (let g = Math.ceil(z0 / d) * d; g <= z1; g += d) { const sy = Math.round(this.tillSk([0, g])[1]) + 0.5; x.moveTo(0, sy); x.lineTo(s.w, sy); }
      x.stroke();
    };
    if (v.s >= 60) linjer(RUT, "rgba(255,255,255,.07)", 1);
    linjer(1, "rgba(255,255,255,.18)", 1);
    linjer(5, "rgba(255,255,255,.32)", 1);
    // våningen under: streckade väggar att rita efter
    if (this.van > 0) {
      x.setLineDash([6, 5]); x.strokeStyle = "rgba(201,210,234,.55)"; x.lineWidth = 2; x.beginPath();
      for (const w of pl.vaggar) if ((w.van || 0) === this.van - 1) { const [ax, ay] = this.tillSk(w.a), [bx, by] = this.tillSk(w.b); x.moveTo(ax, ay); x.lineTo(bx, by); }
      x.stroke(); x.setLineDash([]);
    }
    // rummen
    x.font = "600 13px system-ui, sans-serif"; x.textAlign = "center"; x.textBaseline = "middle";
    const RUM = this.rm(), VG = this.vg();
    for (const r of RUM) {
      const ar = vald && vald.id === r.id;
      x.beginPath(); r.p.forEach((q, i) => { const [a, b] = this.tillSk(q); i ? x.lineTo(a, b) : x.moveTo(a, b); }); x.closePath();
      x.fillStyle = ar ? "rgba(255,210,122,.28)" : "rgba(141,155,196,.16)"; x.fill();
      if (ar) { x.setLineDash([6, 4]); x.strokeStyle = RF.akt; x.lineWidth = 2; x.stroke(); x.setLineDash([]); }
    }
    // förslag på rum: streckad grön kant + text (formen och texten bär betydelsen, inte bara färgen)
    for (const f of [...(this.forslag || []), ...(this.delning || []).flatMap((d) => d.ytor)]) {
      x.beginPath(); f.forEach((q, i) => { const [a, b] = this.tillSk(q); i ? x.lineTo(a, b) : x.moveTo(a, b); }); x.closePath();
      x.fillStyle = "rgba(126,226,168,.10)"; x.fill(); x.setLineDash([10, 6]); x.strokeStyle = RF.gron; x.lineWidth = 2; x.stroke(); x.setLineDash([]);
    }
    // väggarna
    x.lineCap = "square";
    for (const w of VG) {
      const ar = vald && vald.id === w.id, [ax, ay] = this.tillSk(w.a), [bx, by] = this.tillSk(w.b);
      x.strokeStyle = ar ? RF.akt : "#e8ecf7"; x.lineWidth = Math.max(3, w.t * v.s);
      x.beginPath(); x.moveTo(ax, ay); x.lineTo(bx, by); x.stroke();
      if (w.sida === "granne" && !ar) { x.strokeStyle = RF.mork; x.lineWidth = Math.max(1.5, w.t * v.s * 0.35); x.setLineDash([3, 4]); x.beginPath(); x.moveTo(ax, ay); x.lineTo(bx, by); x.stroke(); x.setLineDash([]); }   // grannvägg: streckad (form, inte bara färg)
      if (ar) { x.strokeStyle = RF.mork; x.lineWidth = 1.5; x.setLineDash([5, 4]); x.beginPath(); x.moveTo(ax, ay); x.lineTo(bx, by); x.stroke(); x.setLineDash([]); }
    }
    // dörrar och fönster: hål i väggen, dörrblad med svängbåge, fönster som dubbel linje; sensor = liten ring bredvid
    for (const o of this.op()) {
      const w = pl.vaggar.find((q) => q.id === o.vagg); if (!w) continue;
      const ar = vald && vald.id === o.id, [A, B] = this.oppSk(o, w), bw = Math.max(3, w.t * v.s), L = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1;
      const ux = (B[0] - A[0]) / L, uy = (B[1] - A[1]) / L, nx = -uy * o.ut, ny = ux * o.ut, farg = ar ? RF.akt : "#9fd3ff";
      x.lineCap = "butt"; x.strokeStyle = RF.bg; x.lineWidth = bw + 2; x.beginPath(); x.moveTo(A[0], A[1]); x.lineTo(B[0], B[1]); x.stroke();
      x.strokeStyle = farg;
      if (o.typ === "dorr") {
        x.lineWidth = 3; x.beginPath(); x.moveTo(A[0], A[1]); x.lineTo(A[0] + nx * L, A[1] + ny * L); x.stroke();
        const a0 = Math.atan2(uy, ux), a1 = Math.atan2(ny, nx), d = ((a1 - a0 + 3 * Math.PI) % (2 * Math.PI)) - Math.PI;
        x.lineWidth = 1.5; x.setLineDash([4, 3]); x.beginPath(); x.arc(A[0], A[1], L, a0, a1, d < 0); x.stroke(); x.setLineDash([]);
      } else {
        const k = Math.max(2, bw / 2 - 1);
        x.lineWidth = 2; x.beginPath(); for (const sd of [1, -1]) { x.moveTo(A[0] - uy * k * sd, A[1] + ux * k * sd); x.lineTo(B[0] - uy * k * sd, B[1] + ux * k * sd); } x.stroke();
        x.lineWidth = 1.5; x.beginPath(); x.moveTo(A[0], A[1]); x.lineTo(B[0], B[1]); x.stroke();
      }
      if (o.ent) { const c = [(A[0] + B[0]) / 2 + nx * 12, (A[1] + B[1]) / 2 + ny * 12]; x.fillStyle = RF.bg; x.lineWidth = 2; x.beginPath(); x.arc(c[0], c[1], 4.5, 0, 7); x.fill(); x.stroke(); }
      if (ar) { x.lineWidth = 1.5; x.setLineDash([3, 3]); x.strokeRect(Math.min(A[0], B[0]) - bw, Math.min(A[1], B[1]) - bw, Math.abs(B[0] - A[0]) + 2 * bw, Math.abs(B[1] - A[1]) + 2 * bw); x.setLineDash([]); }
    }
    x.lineCap = "square";
    // mått på vald vägg och etiketter i rummen (etiketterna sist, ovanpå väggarna)
    const etikett = (t, a, b, farg) => { x.lineWidth = 4; x.strokeStyle = RF.bg; x.strokeText(t, a, b); x.fillStyle = farg || "#fff"; x.fillText(t, a, b); };
    for (const r of RUM) {
      const [cx, cy] = this.tillSk(mitt(r.p));
      etikett(r.namn || "Rum", cx, cy - 8); etikett(`${m2(Math.abs(yta(r.p)))} m²`, cx, cy + 9, RF.text);
    }
    (this.forslag || []).forEach((f, i) => { const [cx, cy] = this.tillSk(mitt(f)); etikett(`Yta ${i + 1} – rum?`, cx, cy, RF.gron); });
    for (const d of this.delning || []) d.ytor.forEach((f, i) => { const [cx, cy] = this.tillSk(mitt(f)); etikett(`Del ${i + 1} – dela?`, cx, cy + 26, RF.gron); });
    for (const w of VG) {
      if (!(vald && vald.id === w.id) && v.s < 30) continue;
      const [ax, ay] = this.tillSk(w.a), [bx, by] = this.tillSk(w.b), L = Math.hypot(bx - ax, by - ay); if (L < 50 && !(vald && vald.id === w.id)) continue;
      const nx = -(by - ay) / (L || 1), ny = (bx - ax) / (L || 1), off = Math.max(3, w.t * v.s) / 2 + 11;
      etikett(`${m2(this.langd(w))} m`, (ax + bx) / 2 + nx * off, (ay + by) / 2 + ny * off, vald && vald.id === w.id ? RF.akt : RF.text);
    }
    // hörnen (handtag i Välj)
    if (this.verktyg === "valj") for (const q of this.horn(false)) { const [a, b] = this.tillSk(q); x.fillStyle = RF.mork; x.strokeStyle = RF.akt; x.lineWidth = 2; x.beginPath(); x.rect(a - 5, b - 5, 10, 10); x.fill(); x.stroke(); }
    // pågående vägg/rum
    const fran = this.verktyg === "vagg" && this.kedja ? this.kedja.sist : null;
    if (this.rumP && this.rumP.length) {
      x.setLineDash([6, 4]); x.strokeStyle = RF.akt; x.lineWidth = 2; x.beginPath();
      [...this.rumP, this.mark].forEach((q, i) => { const [a, b] = this.tillSk(q); i ? x.lineTo(a, b) : x.moveTo(a, b); }); x.stroke(); x.setLineDash([]);
      for (const q of this.rumP) { const [a, b] = this.tillSk(q); x.fillStyle = RF.akt; x.beginPath(); x.arc(a, b, 5, 0, 7); x.fill(); }
    }
    if (fran) {
      const [ax, ay] = this.tillSk(fran), [bx, by] = this.tillSk(this.mark);
      x.setLineDash([8, 5]); x.strokeStyle = RF.akt; x.lineWidth = Math.max(3, this.tjocklek() * v.s); x.beginPath(); x.moveTo(ax, ay); x.lineTo(bx, by); x.stroke(); x.setLineDash([]);
      const L = Math.hypot(this.mark[0] - fran[0], this.mark[1] - fran[1]), g = Math.round(((Math.atan2(this.mark[1] - fran[1], this.mark[0] - fran[0]) * 180 / Math.PI) + 360) % 360);
      if (L > 0) etikett(`${m2(L)} m · ${g}°`, (ax + bx) / 2, (ay + by) / 2 - 16, RF.akt);
    }
    // markören: kors + ring (syns för tangentbord och mus)
    this.ritaDkMark(x, etikett);
    this.ritaViMark(x, etikett);
    this.ritaVfMark(x, etikett);
    this.ritaUlMark(x, etikett);
    if (document.activeElement === this.k || this.k.shadowRoot.activeElement === c || fran || this.rumP || this.verktyg !== "valj" || this.ulLage === "skala") {
      const [a, b] = this.tillSk(this.mark);
      x.strokeStyle = "#ffb020"; x.lineWidth = 2; x.beginPath(); x.moveTo(a - 12, b); x.lineTo(a + 12, b); x.moveTo(a, b - 12); x.lineTo(a, b + 12); x.stroke();
      x.beginPath(); x.arc(a, b, 6, 0, 7); x.stroke();
    }
    // skala och norr
    const sk = v.s >= 40 ? 1 : 5, sl = sk * v.s;
    x.fillStyle = "rgba(11,15,28,.8)"; x.fillRect(8, s.h - 34, sl + 60, 26);
    x.strokeStyle = "#fff"; x.lineWidth = 2; x.beginPath(); x.moveTo(14, s.h - 16); x.lineTo(14 + sl, s.h - 16); x.moveTo(14, s.h - 21); x.lineTo(14, s.h - 11); x.moveTo(14 + sl, s.h - 21); x.lineTo(14 + sl, s.h - 11); x.stroke();
    x.textAlign = "left"; etikett(`${sk} m`, 20 + sl, s.h - 16);
    const nr = pl.norr * Math.PI / 180, nx = s.w - 30, ny = 32;
    x.save(); x.translate(nx, ny); x.rotate(nr); x.fillStyle = "#fff"; x.beginPath(); x.moveTo(0, -16); x.lineTo(7, 8); x.lineTo(0, 3); x.lineTo(-7, 8); x.closePath(); x.fill(); x.restore();
    x.textAlign = "center"; etikett("N", nx - Math.sin(nr) * 26, ny - 0 - Math.cos(nr) * 26 + 0);
  },
};
const viStubb = {   // ersätts av viMetoder när modulen har laddats; tills dess finns inga förslag att rita eller hantera
  viLadda() {
    if (viLaddning) return viLaddning;
    viLaddning = import(new URL("./vektorimport.js" + new URL(import.meta.url).search, import.meta.url).href).then((m) => {
      viStil = m.VI_CSS; Object.assign(ritare, m.viMetoder);
      const st = this.dlg && this.dlg.querySelector("style"); if (st) st.textContent += m.VI_CSS;
      this.ritaVi();
    }).catch((e) => { viLaddning = null; console.error("sg-hus-3d: vektorimporten kunde inte laddas", e); });
    return viLaddning;
  },
  ritaVi() { this.viLadda(); }, viKlick() { return false; }, viAndra() { return false; }, ritaViMark() {},
};
let dkLaddning = null, dkStil = "";
const dkStubb = {   // I48: dammsugarkartan (~16 kB) laddas när ritarens sida ritas första gången, som vektorimporten
  ritaDk() {
    dkLaddning ||= import(new URL("./dammkarta.js" + new URL(import.meta.url).search, import.meta.url).href).then((m) => {
      dkStil = m.DK_CSS; Object.assign(ritare, m.dkMetoder); const st = this.dlg && this.dlg.querySelector("style"); if (st) st.textContent += m.DK_CSS; this.ritaDk();
    }).catch((e) => { dkLaddning = null; console.error("sg-hus-3d: dammsugarkartan kunde inte laddas", e); });
  },
  dkKlick() { return false; }, dkAndra() { return false; }, ritaDkMark() {},
};
let rvLaddning = null, rvStil = "";
const rvStubb = {   // N15-19: väggvyn (fn/ritvagg.js, ~6 kB) laddas första gången en vägg, dörr eller ett fönster väljs
  rvHtml() {
    rvLaddning ||= import(new URL("./ritvagg.js" + new URL(import.meta.url).search, import.meta.url).href).then((m) => {
      rvStil = m.RV_CSS; Object.assign(ritare, m.rvMetoder); const st = this.dlg && this.dlg.querySelector("style"); if (st) st.textContent += m.RV_CSS; this.ritaSida();
    }).catch((e) => { rvLaddning = null; console.error("sg-hus-3d: väggvyn kunde inte laddas", e); });
    return "";
  },
  rvKoppla() {},
};
let r3Laddning = null;
const r3Stubb = {   // N15-22: 3D bredvid ritningen (fn/rit3d.js, ~12 kB) laddas när knappen trycks eller valet minns sedan förra gången
  r3Ladda(sedan) {
    r3Laddning ||= import(new URL("./rit3d.js" + new URL(import.meta.url).search, import.meta.url).href).then((m) => {
      Object.assign(ritare, m.r3Metoder); const st = this.dlg && this.dlg.querySelector("style"); if (st) st.textContent += m.R3_CSS;
    }).catch((e) => { r3Laddning = null; console.error("sg-hus-3d: 3D bredvid kunde inte laddas", e); this.meddela("3D bredvid kunde inte laddas. Försök igen.", true); });
    r3Laddning.then(() => { if (this.r3Init !== r3Stubb.r3Init) sedan(); });
  },
  r3Init() { let pa = false; try { pa = localStorage.getItem("sg_r3_bredvid") === "1"; } catch (e) {} if (pa) this.r3Ladda(() => this.r3Init()); },
  r3Vaxla() { this.r3Ladda(() => this.r3Vaxla()); },
  r3Uppd() {}, r3Stang() {},
};
Object.assign(ritare, underlagMetoder, vfMetoder, rvStubb, dkStubb, viStubb, r3Stubb);
export default ritare;

function inuti(p, pp) {
  let in_ = false;
  for (let i = 0, j = pp.length - 1; i < pp.length; j = i++) {
    const [xi, zi] = pp[i], [xj, zj] = pp[j];
    if ((zi > p[1]) !== (zj > p[1]) && p[0] < (xj - xi) * (p[1] - zi) / (zj - zi) + xi) in_ = !in_;
  }
  return in_;
}
function mitt(pp) {   // tyngdpunkt (faller tillbaka på medelvärdet för nästan platta polygoner)
  const A = yta(pp); let cx = 0, cz = 0;
  if (Math.abs(A) < 1e-6) { for (const q of pp) { cx += q[0]; cz += q[1]; } return [cx / pp.length, cz / pp.length]; }
  for (let i = 0; i < pp.length; i++) { const [x1, z1] = pp[i], [x2, z2] = pp[(i + 1) % pp.length], f = x1 * z2 - x2 * z1; cx += (x1 + x2) * f; cz += (z1 + z2) * f; }
  const c = [cx / (6 * A), cz / (6 * A)];
  return inuti(c, pp) ? c : [pp.reduce((s, q) => s + q[0], 0) / pp.length, pp.reduce((s, q) => s + q[1], 0) / pp.length];
}

// ---------- slutna ytor mellan väggarna (förslag på rum) ----------
// Väggarnas mittlinjer blir en plan graf; väggar delas där en annan väggs ände ligger på dem (T-anslutning).
// Varje yta följs genom att ta närmaste kant medurs i varje hörn; den yttre ytan har motsatt riktning och hoppas över.
// Korsande väggar utan gemensam punkt ger ingen yta (rita dem som två väggar som möts i en punkt).
const ytK = (p) => Math.round(p[0] * 100) + "," + Math.round(p[1] * 100);
function ytNyckel(f) { return f.map(ytK).sort().join(" "); }
function slutnaYtor(vaggar) {
  const nod = new Map(), adj = new Map(), kanter = new Set(), ander = vaggar.flatMap((w) => [w.a, w.b]);
  const lagg = (a, b) => {
    const ka = ytK(a), kb = ytK(b); if (ka === kb) return;
    const e = ka < kb ? ka + "|" + kb : kb + "|" + ka; if (kanter.has(e)) return; kanter.add(e);
    nod.set(ka, a); nod.set(kb, b); for (const [x, y] of [[ka, kb], [kb, ka]]) { if (!adj.has(x)) adj.set(x, []); adj.get(x).push(y); }
  };
  for (const w of vaggar) {
    const L = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]); if (L < 0.05) continue;
    const ux = (w.b[0] - w.a[0]) / L, uz = (w.b[1] - w.a[1]) / L, pkt = [[0, w.a], [L, w.b]];
    for (const q of ander) { const s = (q[0] - w.a[0]) * ux + (q[1] - w.a[1]) * uz, d = Math.abs((q[0] - w.a[0]) * -uz + (q[1] - w.a[1]) * ux); if (s > 0.01 && s < L - 0.01 && d < 0.02) pkt.push([s, q]); }
    pkt.sort((x, y) => x[0] - y[0]); for (let i = 1; i < pkt.length; i++) lagg(pkt[i - 1][1], pkt[i][1]);
  }
  const vinkel = (a, b) => Math.atan2(nod.get(b)[1] - nod.get(a)[1], nod.get(b)[0] - nod.get(a)[0]);
  for (const [k, l] of adj) l.sort((x, y) => vinkel(k, x) - vinkel(k, y));
  const sett = new Set(), ut = [];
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
    const k = f.slice(); let andr = true;
    while (andr && k.length >= 3) {
      andr = false;
      for (let i = 0; i < k.length; i++) {
        const j = (i + 1) % k.length, h = (i + 2) % k.length;
        if (k[i] === k[j]) { k.splice(j, 1); andr = true; break; }
        if (k[i] === k[h]) { for (const r of [j, h].sort((x, y) => y - x)) k.splice(r, 1); andr = true; break; }
      }
    }
    let pp = k.map((x) => nod.get(x));
    pp = pp.filter((q, i) => { const p = pp[(i - 1 + pp.length) % pp.length], n = pp[(i + 1) % pp.length]; return Math.abs((q[0] - p[0]) * (n[1] - q[1]) - (q[1] - p[1]) * (n[0] - q[0])) > 1e-4; });
    if (pp.length < 3 || new Set(pp.map(ytK)).size !== pp.length || pp.length > GRANS.horn) continue;
    if (yta(pp) <= 0 || yta(pp) < 1) continue;   // den yttre ytan (motsatt riktning) och smala skrymslen under 1 m²
    ut.push(pp);
  }
  return ut;
}
