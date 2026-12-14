// Barnvaktspanel (PLAN-3D fas 6): startas av profilen Barnvakt. Stora knappar för rummens lampor, TV:n (på/av, volym) och Hitta
// (sök ett rum eller föremål → kameran flyger dit och markerar). Inga lås, kameror eller inställningar – kortets spärr (_tillats) gäller ändå.
import { esc, IKON, ovStatus, ovInne, stilEl } from "../oversikt.js";
import { HittaFalt, HITTA_CSS } from "./hitta.js";

const CSS = HITTA_CSS + `
  .barnvakt .bvgrp{flex:1 1 100%;display:flex;flex-wrap:wrap;gap:8px;align-items:center}
  .barnvakt .bvgrp>h3{flex:1 1 100%;margin:4px 0 0;font-size:var(--sg-fs)}
  .barnvakt .bvrumgrid{flex:1 1 100%;display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));grid-auto-rows:1fr;gap:8px}
  .barnvakt .ovinne{flex:1 1 100%;display:flex;flex-wrap:wrap;gap:8px}
  .barnvakt .bvsida{flex:1 1 100%;display:flex;flex-wrap:wrap;gap:8px}
  .barnvakt .bvrum{min-height:64px;overflow-wrap:anywhere;padding:6px 12px;font-size:var(--sg-fs);text-align:left;display:flex;flex-direction:column;justify-content:center;line-height:1.25}
  .barnvakt .bvrum small{font-size:var(--sg-fs-s);opacity:.95}
  .barnvakt .bvrum[aria-pressed="true"] small{opacity:1}
  .barnvakt .bvtvh{display:flex;justify-content:space-between}
  .barnvakt .bvtvh span{width:106px;text-align:center;font-weight:400;color:var(--sg-text-2)}
  .barnvakt .bvtv{display:flex;gap:6px;align-items:center;flex:1 1 100%}
  .barnvakt .bvtv>.sg-brytare{flex:1 1 0}
  .barnvakt .bvtv button{min-width:50px;min-height:44px}
  .barnvakt .bvtv [data-bv=vol]{flex:0 0 50px;padding:0;font-size:var(--sg-fs-l)}
  .barnvakt button:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:2px}`;


export default {
  start(ctx) {
    this.k = ctx.kort; this.sig = "";
    this.rad = this.k._ovRad("barnvakt");
    this.rad.classList.add("barnvakt", "brattom");
    const stil = stilEl(CSS);
    this.inne = ovInne();
    this.status = ovStatus("dolt");
    this.rad.append(stil, this.inne, this.status);
    this.rad.addEventListener("click", (e) => this.klick(e));
    this.rad.addEventListener("input", (e) => { const s = e.target.closest(".bvsida"); if (s) s.classList.toggle("soker", !!e.target.value.trim()); });   // U6f: träffarna får TV-radernas plats (fn/profilvy.js)
    this.rita(); this.uppdatera(this.k._hass);
  },
  tvSpelare(t) {   // första spelaren som finns och svarar – helst en som är igång
    const h = this.k._hass, st = (e) => h && h.states && h.states[e];
    const ok = t.spelare.filter((e) => st(e) && !["unavailable", "unknown"].includes(st(e).state));
    return ok.find((e) => this.k._styr.pa(e)) || ok[0] || null;
  },
  rita() {
    const d = this.k._data, rum = d.rumgrupper.filter((g) => g.ljus.length);
    const tv = (d.tv || []).map((t, i) => `<div class="bvtv" data-tv="${i}">
      <button type="button" class="sg-brytare" role="switch" data-bv="tv" data-i="${i}" aria-checked="false"><span class="sg-br-namn">${esc(t.namn)}</span><span class="sg-br-lage">Av</span><span class="sg-br-spar" aria-hidden="true"></span></button>
      <button type="button" data-bv="vol" data-d="ned" data-i="${i}" aria-label="${esc(t.namn)}: volym −, sänk">−</button>
      <button type="button" data-bv="vol" data-d="upp" data-i="${i}" aria-label="${esc(t.namn)}: volym +, höj">+</button></div>`).join("");
    this.inne.innerHTML = `${IKON.hem}<span class="ovt"><b>Barnvaktsläge</b> – tryck på ett rum för att tända eller släcka.</span>
      <div class="bvgrp" role="group" aria-label="Rummens lampor"><h3>Lampor</h3><div class="bvrumgrid">${rum.map((g) => `<button type="button" class="bvrum" data-bv="rum" data-g="${esc(g.id)}" aria-pressed="false"><span>${esc(g.namn).replace(/\//g, "/<wbr>")}</span><small></small></button>`).join("")}</div></div>
      <div class="bvsida">${tv ? `<div class="bvgrp" role="group" aria-label="TV"><h3 class="bvtvh">TV<span aria-hidden="true">Volym</span></h3>${tv}</div>` : ""}
      <div class="bvgrp"><h3 id="bvhitta">Hitta</h3><div class="bvsok" role="group" aria-labelledby="bvhitta"></div></div></div>`;
    this.sig = "";
    const q = this.falt ? this.falt.q : ""; if (this.falt) this.falt.stopp();
    this.falt = new HittaFalt(this.k, this.inne.querySelector(".bvsok"), { id: "bvsok", exempel: "t.ex. kök, brandsläckare, frys" });
    if (q) { this.falt.inp.value = this.falt.q = q; this.falt.rita(); }
  },
  uppdatera(h) {
    if (!h || !h.states || !this.k._data) return;
    const k = this.k, d = k._data, rad = [];
    for (const g of d.rumgrupper) if (g.ljus.length) rad.push(g.ljus.filter((e) => k._pa(e)).length);
    const tv = (d.tv || []).map((t) => { const e = this.tvSpelare(t), s = e && h.states[e]; return s ? s.state : "x"; });
    const sig = rad.join() + "|" + tv.join();
    if (sig === this.sig) return;
    this.sig = sig;
    for (const b of this.inne.querySelectorAll('[data-bv="rum"]')) {
      const g = k._gruppData(b.dataset.g), n = g.ljus.filter((e) => k._pa(e)).length, pa = n > 0;
      b.setAttribute("aria-pressed", String(pa));
      b.querySelector("small").textContent = pa ? (g.ljus.length > 1 ? `tänt (${n} av ${g.ljus.length})` : "tänt") : "släckt";
      b.setAttribute("aria-label", `${g.namn}, ${pa ? "tänt" : "släckt"}. Tryck för att ${pa ? "släcka" : "tända"}`);
    }
    (d.tv || []).forEach((t, i) => {
      const b = this.inne.querySelector(`[data-bv="tv"][data-i="${i}"]`); if (!b) return;
      const e = this.tvSpelare(t), s = e && h.states[e], pa = !!s && k._styr.tvIgang(t);   // TV-LJ
      b.querySelector(".sg-br-lage").textContent = !s ? "Svarar inte" : pa ? "På" : "Av"; b.disabled = !s;
      b.setAttribute("aria-checked", String(pa)); b.setAttribute("aria-label", `${t.namn}${s ? "" : ", svarar inte"}`);
      for (const v of this.inne.querySelectorAll(`[data-bv="vol"][data-i="${i}"]`)) v.disabled = !pa;
    });
  },
  klick(e) {
    const b = e.target.closest("button[data-bv]"); if (!b) return;
    const k = this.k, d = k._data, typ = b.dataset.bv;
    if (typ === "rum") {
      const g = k._gruppData(b.dataset.g), pa = g.ljus.some((x) => k._pa(x));
      k._styr.satt(g.ljus, !pa, { namn: g.namn, angra: true });
    } else if (typ === "tv" || typ === "vol") {
      const t = d.tv[Number(b.dataset.i)], ent = this.tvSpelare(t); if (!ent) return;
      if (typ === "tv") { k._styr.tvVaxla(t); }
      else k._anrop("media_player", b.dataset.d === "upp" ? "volume_up" : "volume_down", ent);
    }
  },
  stopp() {
    if (this.falt) this.falt.stopp();
    const k = this.k; if (!k) return;
    k._markera && k._markera("vald", null);
    k._ovTaBort("barnvakt");
  },
};
