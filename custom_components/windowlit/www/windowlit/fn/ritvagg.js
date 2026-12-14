// N15-19: väggvy i husritaren. När en vägg (eller en dörr/ett fönster i den) är vald visar panelen "Valt" väggen sedd
// framifrån med väggens början till vänster: takhöjd, dörrar från golvet, fönster på sin bröstning och måttkedjan längs
// golvet. Dörrar och fönster dras i sidled (10 cm-steg, Alt = 1 cm) eller flyttas med piltangenterna (Skift = 1 cm);
// samma regler som i ritningen (normOpp + krock). Samma bildspråk som Inreds väggvy (fn/vaggvy.js).
// N15-28d: fönster dras också i höjdled (bröstning) – på fönstret eller med handtaget i underkanten; handtaget i
// överkanten ändrar höjden (dörrar och fönster). Handtagen är reglage (role="slider", pil upp/ner, Skift = 1 cm) med
// minst 44 × 44 px tryckyta (56 enheter i bilden, som ritas minst ~240 px bred). Knappen "Visa baksidan" speglar vyn: väggen sedd från andra sidan, början till höger.
import { esc, tal } from "../oversikt.js";

const VB = 300, PAD = 22, m2 = (v) => tal(v, 2), FALT = { pos: "rtop", hojd: "rtoh", brost: "rtos" };

export const RV_CSS = `
  .rvbox{margin:4px 0 6px}.rvbox .rthj{margin:2px 0}
  .rvvy svg{display:block;width:100%;height:auto;touch-action:none}
  .rvvy .vagg{fill:var(--sg-yta-rad);stroke:var(--sg-text-3);stroke-width:1.5}
  .rvvy .golv{stroke:var(--sg-text-2);stroke-width:2}
  .rvvy .opp{fill:var(--sg-bakgrund);stroke:var(--sg-text-2);stroke-width:1.5;cursor:move}
  .rvvy .opp.dold{stroke-dasharray:5 3}
  .rvvy .opp.vald{fill:var(--sg-aktiv);fill-opacity:.25;stroke:var(--sg-aktiv);stroke-width:3}
  .rvvy g[data-rvo]:focus,.rvvy g[data-rvh]:focus{outline:none}.rvvy g[data-rvo]:focus-visible .opp{stroke:var(--sg-fokus);stroke-width:4}
  .rvvy .rvyta{fill:transparent;cursor:ns-resize}.rvvy .rvgrep{fill:var(--sg-bakgrund);stroke:var(--sg-aktiv);stroke-width:3}
  .rvvy g[data-rvh]:focus-visible .rvgrep{stroke:var(--sg-fokus);stroke-width:4}
  .rvvy .matt{stroke:var(--sg-text);stroke-width:1}.rvvy text{fill:var(--sg-text);font-size:13px}.rvvy text.sv{fill:var(--sg-text-2)}
  @media (prefers-reduced-motion:no-preference){.rvvy .opp{transition:fill-opacity .15s}}
`;

export const rvMetoder = {
  rvVagg() {   // väggen som visas: den valda väggen eller väggen som den valda öppningen sitter i
    const v = this.vald, pl = this.plan; if (!v) return null;
    if (v.typ === "vagg") return pl.vaggar.find((w) => w.id === v.id) || null;
    if (v.typ === "opp") { const o = pl.oppningar.find((x) => x.id === v.id); return (o && pl.vaggar.find((w) => w.id === o.vagg)) || null; }
    return null;
  },
  rvBak(w) { return !!w && this.rvBakId === w.id; },   // N15-28d: baksidan visas (gäller den väggen tills man växlar tillbaka)
  rvHtml(w) {
    const bak = this.rvBak(w);
    return `<div class="rvbox"><p class="rthj" id="rvrub"><b>Väggen sedd ${bak ? "från baksidan" : "framifrån"}</b> (början till ${bak ? "höger" : "vänster"})</p>
      <div class="rvvy">${this.rvSvg(w)}</div>
      <p class="rthj">Dra en dörr eller ett fönster i sidled (Alt = 1 cm), ett fönster även upp eller ner (bröstning). Det valda har handtag: överkanten ändrar höjden, fönstrets underkant bröstningen. Med tangentbordet: tabba dit och använd piltangenterna (Skift = 1 cm).</p>
      <button type="button" id="rvbak" data-rvbak aria-pressed="${bak}">Visa baksidan</button></div>`;
  },
  rvSvg(w) {
    const pl = this.plan, L = this.langd(w), th = pl.takhojd || 2.5, v = this.vald, bak = this.rvBak(w);
    const k = Math.min((VB - 2 * PAD) / Math.max(L, 0.1), 130 / th), x0 = PAD + (VB - 2 * PAD - L * k) / 2, gy = 30 + th * k, H = gy + 44;
    this.rvGeo = { k, bak };
    const X = (s) => x0 + (bak ? L - s : s) * k, Y = (h) => gy - h * k;
    const op = pl.oppningar.filter((o) => o.vagg === w.id).sort((a, b) => a.pos - b.pos);
    const nr = (o) => pl.oppningar.filter((x) => x.typ === o.typ).findIndex((x) => x.id === o.id) + 1;
    let s = `<svg viewBox="0 0 ${VB} ${H}" role="group" aria-labelledby="rvrub">
      <rect class="vagg" x="${x0}" y="${Y(th)}" width="${L * k}" height="${th * k}"/>
      <line class="golv" x1="${x0 - 8}" y1="${gy}" x2="${x0 + L * k + 8}" y2="${gy}"/>
      <text x="${X(L / 2)}" y="${Y(th) - 6}" text-anchor="middle">${m2(L)} m</text>
      <text class="sv" x="${x0 - 4}" y="${Y(th / 2)}" text-anchor="end" dominant-baseline="middle">${m2(th)}</text>`;
    const kedja = [0]; let grepp = "";
    for (const o of op) {
      const fo = o.typ === "fonster", b0 = Math.max(0, o.pos - o.bredd / 2), b1 = Math.min(L, o.pos + o.bredd / 2);
      const y0 = fo ? o.brost : 0, y1 = Math.min(th, y0 + o.hojd), vald = v && v.typ === "opp" && v.id === o.id;
      const namn = `${fo ? "Fönster" : "Dörr"} ${nr(o)}`, txt = `${m2(o.bredd)} × ${m2(o.hojd)}`;
      s += `<g data-rvo="${esc(o.id)}" id="rvo-${esc(o.id)}" tabindex="0" role="button" aria-pressed="${vald}"
        aria-label="${esc(`${namn}${vald ? ", vald" : ""}: ${m2(o.pos)} m från väggens början, ${txt} m${fo ? `, bröstning ${m2(o.brost)} m` : ""}`)}">
        <rect class="opp${fo && w.sida === "granne" ? " dold" : ""}${vald ? " vald" : ""}" x="${Math.min(X(b0), X(b1))}" y="${Y(y1)}" width="${(b1 - b0) * k}" height="${(y1 - y0) * k}"/>
        ${(b1 - b0) * k >= 46 ? `<text x="${X(o.pos)}" y="${Y((y0 + y1) / 2)}" text-anchor="middle" dominant-baseline="middle" aria-hidden="true">${namn}</text>` : ""}</g>`;
      if (vald) {   // N15-28d: handtagen ritas sist så att de ligger överst
        const hand = (falt, y, etikett, varde, max) => `<g data-rvh="${falt}" id="rvh-${falt}" tabindex="0" role="slider" aria-orientation="vertical"
          aria-label="${esc(`${etikett}, ${namn}`)}" aria-valuemin="${falt === "hojd" ? 0.3 : 0}" aria-valuemax="${m2(max).replace(",", ".")}" aria-valuenow="${varde}" aria-valuetext="${esc(`${m2(varde)} m`)}">
          <rect class="rvyta" x="${X(o.pos) - 28}" y="${y - 28}" width="56" height="56"/><rect class="rvgrep" x="${X(o.pos) - 12}" y="${y - 5}" width="24" height="10" rx="5"/></g>`;
        grepp += hand("hojd", Y(y1), "Höjd", o.hojd, th - 0.05 - (fo ? o.brost : 0));
        if (fo) grepp += hand("brost", Y(y0), "Bröstning", o.brost, th - 0.05 - o.hojd);
      }
      kedja.push(b0, b1);
    }
    kedja.push(L);
    const my = gy + 20;   // måttkedjan längs golvet: avstånd mellan väggände och öppningarnas kanter
    s += `<line class="matt" x1="${x0}" y1="${my}" x2="${x0 + L * k}" y2="${my}"/>`;
    for (let i = 0; i < kedja.length; i++) {
      s += `<line class="matt" x1="${X(kedja[i])}" y1="${my - 5}" x2="${X(kedja[i])}" y2="${my + 5}"/>`;
      const d = i ? kedja[i] - kedja[i - 1] : 0;
      if (i && d > 0.04 && d * k >= 28) s += `<text x="${X((kedja[i] + kedja[i - 1]) / 2)}" y="${my + 16}" text-anchor="middle">${m2(d)}</text>`;
    }
    return s + grepp + "</svg>";
  },
  rvRita(f) { const w = this.rvVagg(), vy = f.querySelector(".rvvy"); if (w && vy) vy.innerHTML = this.rvSvg(w); },
  rvValj(id) {
    const o = this.plan.oppningar.find((x) => x.id === id); if (!o) return null;
    if (!(this.vald && this.vald.typ === "opp" && this.vald.id === id)) { this.vald = { typ: "opp", id }; this.ritaSida(); this.rita(); this.lage(this.valtText(this.vald), true); }
    return o;
  },
  rvSatt(o, falt, varde) {   // true om måttet ändrades (pos, hojd eller brost); samma regler som fälten i panelen
    const w = this.plan.vaggar.find((x) => x.id === o.vagg); if (!w) return false;
    const n = this.normOpp(Object.assign({}, o, { [falt]: Math.max(0, varde) }), w);
    if (!n || this.krock(n) || Math.abs(n[falt] - o[falt]) < 0.001) return false;
    Object.assign(o, n); return true;
  },
  rvText(o, falt) {
    const namn = this.oppText(o).split(":")[0];
    return falt === "pos" ? `${namn}: ${m2(o.pos)} m från väggens början.` : falt === "hojd" ? `${namn}: höjd ${m2(o.hojd)} m.` : `${namn}: bröstning ${m2(o.brost)} m.`;
  },
  rvFalt(f, o) { for (const [k, id] of Object.entries(FALT)) { const p = f.querySelector("#" + id); if (p) p.value = m2(o[k]); } },
  rvKoppla(f) {   // händelserna sitter på panelen (som finns kvar när innehållet ritas om), en gång
    if (f._rv) return; f._rv = true;
    let dr = null;
    f.addEventListener("click", (e) => {
      if (!e.target.closest || !e.target.closest("[data-rvbak]")) return;
      const w = this.rvVagg(); if (!w) return;
      this.rvBakId = this.rvBak(w) ? null : w.id; this.ritaSida();
      this.lage(this.rvBak(w) ? "Väggen visas från baksidan, början till höger." : "Väggen visas framifrån, början till vänster.", true);
    });
    f.addEventListener("pointerdown", (e) => {
      if (!e.target.closest || e.button > 0) return;
      const h = e.target.closest("[data-rvh]"), g = !h && e.target.closest("[data-rvo]"); if (!h && !g) return;
      const v = this.vald, id = h ? v && v.typ === "opp" && v.id : g.getAttribute("data-rvo"), o = id && this.rvValj(id); if (!o) return;
      const svg = f.querySelector(".rvvy svg"); if (!svg) return;
      dr = { id, x: e.clientX, y: e.clientY, falt: h ? h.getAttribute("data-rvh") : null, fo: o.typ === "fonster", start: { pos: o.pos, hojd: o.hojd, brost: o.brost }, skala: VB / svg.getBoundingClientRect().width, flytt: false };
      try { f.setPointerCapture(e.pointerId); } catch { /* syntetiska pekare i prov */ } e.preventDefault();
      const ng = f.querySelector(h ? `#rvh-${dr.falt}` : `#rvo-${CSS.escape(id)}`); if (ng) ng.focus({ preventScroll: true });
    });
    f.addEventListener("pointermove", (e) => {
      if (!dr) return;
      const o = this.plan.oppningar.find((x) => x.id === dr.id); if (!o || !this.rvGeo) return;
      const dx = (e.clientX - dr.x) * dr.skala, dy = (e.clientY - dr.y) * dr.skala;
      if (!dr.flytt) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 4) return;
        dr.flytt = true; this.fore();
        dr.falt ||= dr.fo && Math.abs(dy) > Math.abs(dx) ? "brost" : "pos";   // fönster: lodrätt drag = bröstning
      }
      const steg = e.altKey ? 0.01 : 0.1, k = this.rvGeo.k, d = dr.falt === "pos" ? (this.rvGeo.bak ? -dx : dx) / k : -dy / k;
      if (this.rvSatt(o, dr.falt, Math.round((dr.start[dr.falt] + d) / steg) * steg)) {
        this.rvRita(f); this.rita(); this.rvFalt(f, o); this.lage(this.rvText(o, dr.falt));
        const ng = f.querySelector(dr.falt === "pos" ? `#rvo-${CSS.escape(dr.id)}` : `#rvh-${dr.falt}`); if (ng) ng.focus({ preventScroll: true });
      }
    });
    const slut = () => {
      if (!dr) return; const d = dr; dr = null;
      if (!d.flytt) return;
      const o = this.plan.oppningar.find((x) => x.id === d.id);
      if (!o || ["pos", "hojd", "brost"].every((q) => Math.abs(o[q] - d.start[q]) < 0.005)) { this.hist.pop(); this.uppdVerktyg(); return; }
      this.efter(""); this.lage(this.rvText(o, d.falt), true);
    };
    f.addEventListener("pointerup", slut); f.addEventListener("pointercancel", slut);
    f.addEventListener("keydown", (e) => {
      const h = e.target.closest && e.target.closest("[data-rvh]"), g = !h && e.target.closest && e.target.closest("[data-rvo]"); if (!h && !g) return;
      const v = this.vald, id = h ? v && v.typ === "opp" && v.id : g.getAttribute("data-rvo"); if (!id) return;
      if (g && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); this.rvValj(id); return; }
      const sid = e.key === "ArrowLeft" || e.key === "ArrowRight", upp = e.key === "ArrowUp" || e.key === "ArrowDown";
      if (!sid && !upp) return;
      const o = this.rvValj(id); if (!o) return;
      const falt = h ? h.getAttribute("data-rvh") : sid ? "pos" : o.typ === "fonster" ? "brost" : null;
      if (!falt || (h && sid)) { if (!falt) { e.preventDefault(); this.lage("En dörr står på golvet. Ändra höjden med handtaget i överkanten.", true); } return; }
      e.preventDefault(); e.stopPropagation();
      const tecken = e.key === "ArrowLeft" || e.key === "ArrowDown" ? -1 : 1, spegel = falt === "pos" && this.rvGeo && this.rvGeo.bak ? -1 : 1;
      this.fore();
      if (!this.rvSatt(o, falt, o[falt] + tecken * spegel * (e.shiftKey ? 0.01 : 0.1))) { this.hist.pop(); return this.lage(`${this.oppText(o).split(":")[0]} kan inte ändras längre åt det hållet.`, true); }
      this.efter(""); this.lage(this.rvText(o, falt), true);
    });
  },
};
