// PR-4 del 2 (REGISTER PRODUKT-12/13/21/28/32, PRODUKT-I9): huset är gränssnittet – nålar på rummen, bara med designflaggan.
// Varje rumsgrupp får en nål i bilden (en knapp, tryckyta 48×48 – UX-PRO-F4: marginal över 44 mot avrundning). Bara tända rum och varningar har etikett; övriga är en lugn punkt
// vars namn syns vid pekning/fokus (PRODUKT-28). Etiketterna är DOM i skärmkoordinater med fast textstorlek (PRODUKT-13).
// Kollisionsflytt: valt rum, varningar, tända, största; krockar nålen flyttas den, annars väntar den (listan är reserv).
// Nålar placeras före etiketter. Under 760 px har bara varningar och valt rum etikett. Varningar = "Behöver dig" (fn/ui/styrpanel.js).
// Tryck/Enter = välj rummet (kortets _valjGrupp: 3D flyger dit, arket visar rummet); fokus går till arket och "Alla rum" lämnar tillbaka
// fokus på samma nål. Tangentbord: en tabbstopp in i gruppen, pilar/Home/End mellan nålarna.
import { THREE, stilEl } from "../../oversikt.js";
import { ikon } from "../ikoner.js";
import { t } from "../sprak.js";   // HX-3b
import { foremalIkon } from "../foremalnamn.js";   // PR4-13: en varning = föremålets ikon i nålen (samma som i "Behöver dig")

const SMAL = 760, YTA = 48, LL = 24,STEG = [[0, 0], [0, -26], [0, 26], [-26, 0], [26, 0], [-20, -20], [20, 20], [0, -40], [0, 40], [-40, 0], [40, 0]];   // de 4 sista: tända/varning/valt (TEL-3b)
const CSS = `
  .sgnl{position:absolute;inset:0;overflow:hidden;pointer-events:none;z-index:1}
  .sgnl[hidden]{display:none}
  .sgnl .nl{position:absolute;left:0;top:0;width:${YTA}px;height:${YTA}px;margin:0;padding:0;border:0;background:none;cursor:pointer;pointer-events:auto;visibility:hidden;color:var(--sg-text);font:inherit;border-radius:50%}
  .sgnl .nl.syns{visibility:visible}
  :host .sgnl button.nl{transition:none}   /* ui.js ger knappar transition:transform – nålen ska följa kameran direkt */
  .sgnl .pk{position:absolute;left:50%;top:50%;width:12px;height:12px;margin:-6px 0 0 -6px;border-radius:50%;background:var(--sg-yta-panel);border:2px solid var(--sg-text-2);box-sizing:border-box;box-shadow:var(--sg-skugga-1)}
  .sgnl .nl[data-s=tand] .pk{width:16px;height:16px;margin:-8px 0 0 -8px;background:var(--sg-tand);border-color:var(--sg-ljus-ink)}
  .sgnl .nl[data-s=varn] .pk{width:24px;height:24px;margin:-12px 0 0 -12px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:var(--sg-fara-yta);border:1.5px solid var(--sg-fara-kant);display:flex;align-items:center;justify-content:center}
  .sgnl .nl[data-s=varn] .pk::after{content:"!";transform:rotate(45deg);color:var(--sg-fara-text);font-weight:700;font-size:13px;line-height:1}
  .sgnl .nl[data-s=varn] .pk.ik::after{content:none}
  .sgnl .nl[data-s=varn] .pk>.sg-i{transform:rotate(45deg);width:14px;height:14px;color:var(--sg-fara-text)}
  .sgnl .nl.vald .pk{outline:2px solid var(--sg-aktiv);outline-offset:2px}
  .sgnl .et{display:none;position:absolute;left:${YTA - 6}px;top:50%;transform:translateY(-50%);width:max-content;max-width:min(20em,var(--etmax,20em));overflow-wrap:anywhere;overflow:hidden;text-align:left;
    padding:3px 8px;border-radius:var(--sg-r-stor,14px);background:var(--sg-yta-panel);border:1px solid var(--sg-kant-svag);font-size:max(13px,var(--sg-fs-s));line-height:1.25;box-shadow:var(--sg-skugga-1)}
  /* UX-PRO-F4: lång etikett bryts på två rader i stället för att klippas; radien 14 px = pill på en rad, rundad ruta på två */
  .sgnl .nl.vanster .et{left:auto;right:${YTA - 6}px}
  .sgnl .nl.under .et{left:50%;top:${YTA - 4}px;transform:translateX(calc(-50% + var(--dx,0px)))}   /* smal bild: under nålen, inom kanterna */
  .sgnl .nl.etk .et,.sgnl .nl:hover .et,.sgnl .nl:focus-visible .et{display:block}
  .sgnl .nl:hover,.sgnl .nl:focus-visible{z-index:2}
  /* INSP-NEOS (a): ovanför nålen med en ledarlinje i första hand (.ovan), annars höger/vänster/under som förut */
  .sgnl .nl.ovan .et{left:50%;top:auto;bottom:${YTA / 2 + 6 + LL}px;transform:translateX(calc(-50% + var(--dx,0px)))}
  .sgnl .ll{display:none;position:absolute;left:50%;bottom:${YTA / 2 + 6}px;width:2px;height:${LL}px;margin-left:-1px;background:var(--sg-text);box-shadow:0 0 0 1px var(--sg-yta-panel)}
  .sgnl .nl[data-s=varn].ovan .et{bottom:${YTA / 2 + 12 + LL}px}
  .sgnl .nl[data-s=varn] .ll{bottom:${YTA / 2 + 12}px;height:${LL - 6}px}
  .sgnl .nl.etk.ovan .ll{display:block}
  /* två rader: läget först i sin färg, namnet under (utan läge: bara namnet) */
  .sgnl .et b{display:block;font-weight:var(--sg-vikt-halv,600)}
  .sgnl .et small{display:block;font-size:inherit;font-weight:var(--sg-vikt-halv,600);color:var(--sg-text-2)}
  .sgnl .et small:not([hidden])+b{font-weight:400;color:var(--sg-text-2)}
  .sgnl .nl[data-s=tand] .et small{color:var(--sg-ljus-text)}
  .sgnl .nl[data-s=varn] .et{border-color:var(--sg-fara-kant)}
  .sgnl .nl[data-s=varn] .et small{color:var(--sg-varning)}
  .sgnl .nl:focus-visible{outline:2px solid var(--sg-fokus);outline-offset:-2px;box-shadow:none}
  @media (prefers-reduced-motion: no-preference){.sgnl .nl.syns .pk{transition:transform .2s}}
  .med{z-index:2}   /* V7-15: meddelanderutan ovanför nålarnas etiketter (under panelerna, z 3) */`;
const tandTxt = (h, n) => t(h, n === 1 ? "{n} tänd" : "{n} tända", { n });

export class Nalar {
  constructor(k, fore) {
    this.k = k; this.p = new THREE.Vector3(); this.poster = []; this.data = null;
    this.stil = stilEl(CSS); k.shadowRoot.appendChild(this.stil);
    const el = (this.el = document.createElement("div")); el.className = "sgnl"; el.hidden = true;
    el.setAttribute("role", "group"); el.setAttribute("aria-label", "Rummen i bilden – välj ett rum");
    fore.after(el);
    el.addEventListener("click", (e) => { const b = e.target.closest(".nl"); if (b) this.valj(b.dataset.g); });
    el.addEventListener("keydown", (e) => this.tangent(e));
    // V7-15: en etikett som byter storlek utan att bilden rör sig (200 % text, typsnittet laddat) placeras om
    if (typeof ResizeObserver === "function") this.ro = new ResizeObserver((t) => {
      let om = false; for (const x of t) { const p = this.poster.find((q) => q.e.lastChild === x.target); if (p && p.w && Math.abs(x.target.offsetWidth - p.w) > 2) { p.w = 0; om = true; } }
      if (om && !this.omPa) { this.omPa = true; requestAnimationFrame(() => { this.omPa = false; this.placera(); }); }
    });
  }
  stopp() { if (this.ro) this.ro.disconnect(); this.el.remove(); this.stil.remove(); }

  bygg() {
    const k = this.k; this.data = k._data; if (this.ro) this.ro.disconnect(); this.el.replaceChildren(); this.poster = [];
    const rum = new Map((k._rum || []).filter((r) => r.box).map((r) => [r.id, r])), yta = (r) => (r.box[2] - r.box[0]) * (r.box[3] - r.box[1]);
    for (const g of (k._data && k._data.rumgrupper) || []) {
      const r = g.rum.map((id) => rum.get(id)).filter(Boolean).sort((a, b) => yta(b) - yta(a))[0]; if (!r) continue;
      const [a, b, c, d] = r.box, e = document.createElement("button");
      e.type = "button"; e.className = "nl"; e.dataset.g = g.id; e.tabIndex = -1;
      e.innerHTML = `<span class="pk" aria-hidden="true"></span><span class="ll" aria-hidden="true"></span><span class="et" aria-hidden="true"><small></small><b></b></span>`;
      this.el.appendChild(e); if (this.ro) this.ro.observe(e.lastChild);
      this.poster.push({ g, e, yta: yta(r), pos: new THREE.Vector3((a + c) / 2, 0.4, (b + d) / 2), sig: "", w: 0 });
    }
  }

  /** Varningar per rumsgrupp ur "Behöver dig" (samma urval och påminnelser som panelen). */
  varningar() {
    const k = this.k, sp = k._styrPanel, L = (this.L = sp && sp.L), ut = new Map(); if (!L) return ut;
    for (const p of L.behov || []) {
      if (p.slack && !p.viktig) continue;   // "tänt utan rörelse" är ett tänt rum, ingen varning
      const m = /^(kallt|varmt|tant):(.+)$/.exec(p.nyckel || ""), rid = m || p.rumG ? null : p.ent && k._entRum(p.ent);   // PR4-6: rumG = rummet föremålet står i (fn/foremal.js), t.ex. ytterdörren
      const gid = m ? m[2] : p.rumG || rid && k._rumGrupp && k._rumGrupp[rid] && k._rumGrupp[rid].id; if (!gid) continue;
      (ut.get(gid) || ut.set(gid, []).get(gid)).push(p);
    }
    return ut;
  }

  uppdatera(utanPlacering) {
    const k = this.k; if (k._data !== this.data) this.bygg();
    const V = this.varningar(); let andrat = false;
    for (const p of this.poster) {
      const n = p.g.ljus.filter((e) => k._pa(e)).length, v = V.get(p.g.id) || [];
      const s = v.length ? "varn" : n ? "tand" : "", rad = v.length ? (v.length === 1 ? v[0].kort || v[0].text :   /* PR4-7: kort etikett, nålen står redan i rummet */ t(k._hass, "{n} saker behöver dig", { n: v.length })) : n ? tandTxt(k._hass, n) : "";
      const ik = v.length === 1 ? foremalIkon(k, v[0]) : "";
      const sig = s + "|" + rad + "|" + ik; if (sig === p.sig) continue;
      p.sig = sig; p.s = s; p.w = 0; andrat = true;
      p.e.dataset.s = s;
      const pk = p.e.firstChild; pk.innerHTML = ik ? ikon(ik) : ""; pk.classList.toggle("ik", !!ik);
      p.e.querySelector("b").textContent = p.g.namn; const sm = p.e.querySelector("small"); sm.textContent = rad; sm.hidden = !rad;
      p.e.setAttribute("aria-label", `${p.g.namn}: ${rad || t(k._hass, "släckt")}`);
    }
    if (andrat && !utanPlacering) this.placera();
  }

  placera(dolj = this.doljd) {   // dolj: något annat skriver i bilden (fn/rumsnamn.js upptaget); utan argument gäller senaste beskedet
    this.doljd = !!dolj; const k = this.k; if (!k._cam || !this.el.isConnected) return;
    if (k._styrPanel && k._styrPanel.L !== this.L) this.uppdatera(true);   // panelen har räknat om "Behöver dig"
    if (this.el.hidden !== !!dolj) this.el.hidden = !!dolj; if (dolj) return;
    const W = k._ram_el.clientWidth, H = k._ram_el.clientHeight, R = k._ram_el.getBoundingClientRect(), tagna = [];
    // V7-15: etiketten ryms alltid i bildens bredd, och bredden mäts om när bilden eller textstorleken ändras (200 % text)
    const nu = performance.now(); if (W !== this.mW || nu - (this.fsT || 0) > 1000) {
      this.fsT = nu; const nyc = W + "|" + getComputedStyle(this.el).fontSize;
      if (nyc !== this.mNyc) { this.mNyc = nyc; this.mW = W; this.el.style.setProperty("--etmax", Math.max(120, W - 8) + "px"); for (const p of this.poster) p.w = 0; }
    }
    for (const q of k.shadowRoot.querySelectorAll(".topp button,.hem,.fnk,.tbk")) { const r = q.getBoundingClientRect(); if (r.width) tagna.push([r.left - R.left, r.top - R.top, r.right - R.left, r.bottom - R.top]); }
    const over = (r, t) => r[0] < t[2] && r[2] > t[0] && r[1] < t[3] && r[3] > t[1], smal = W < SMAL, krock = (r) => tagna.some((t) => over(r, t));
    const tyst = new Map(), krockViktig = (r) => tagna.some((t, i) => !tyst.has(i) && over(r, t));   // INSP-NEOS (a): släckta rums nålar får vika för en etikett ovanför
    const inne = (r) => r[0] >= 0 && r[1] >= 0 && r[2] <= W && r[3] <= H;
    const vikt = (p) => (p.g.id === k._vald ? 8 : 0) + (p.s === "varn" ? 4 : p.s === "tand" ? 2 : 0);
    const ord = [...this.poster].sort((a, b) => vikt(b) - vikt(a) || b.yta - a.yta);
    k._cam.updateMatrixWorld();
    for (const p of ord) {
      const vald = p.g.id === k._vald, viktig = vald || p.s === "varn";
      let syns = false;
      const v = this.p.copy(p.pos).project(k._cam);
      if (v.z <= 1 && v.z >= -1) {
        const x0 = (v.x + 1) / 2 * W, y0 = (1 - v.y) / 2 * H;
        let x = null, y = null, rn;
        for (const [dx, dy] of STEG.slice(0, viktig || p.s ? 11 : 7)) { const r = [x0 + dx - YTA / 2, y0 + dy - YTA / 2, x0 + dx + YTA / 2, y0 + dy + YTA / 2]; if (inne(r) && !krock(r)) { x = x0 + dx; y = y0 + dy; rn = r; break; } }
        if (x === null && viktig && inne(rn = [x0 - YTA / 2, y0 - YTA / 2, x0 + YTA / 2, y0 + YTA / 2])) { x = x0; y = y0; }   // varningar och valt rum syns alltid
        if (x !== null) { syns = true; if (!viktig && !p.s) tyst.set(tagna.length, p); tagna.push(rn); p.xy = [x, y]; }   // TEL-3b: nålar före etiketter
      }
      if (p.vald !== vald) { p.vald = vald; p.e.classList.toggle("vald", vald); if (vald) p.e.setAttribute("aria-current", "true"); else p.e.removeAttribute("aria-current"); }
      if (p.syns !== syns) { p.syns = syns; p.e.classList.toggle("syns", syns); }
    }
    for (const p of ord.filter((p) => p.syns)) {
      const vald = p.vald, viktig = vald || p.s === "varn", [x, y] = p.xy;
          // etikett: bara tända och varningar (telefon: bara varningar) + valt rum; till höger, annars vänster, annars ingen
          let etk = !!p.sig.split("|")[1] && (!smal || viktig) || vald, sida = "", dx = 0;
          if (etk) {
            if (!p.w) { p.e.classList.add("etk"); p.etk = true; p.w = p.e.lastChild.offsetWidth || 120; p.h = p.e.lastChild.offsetHeight || 24; }
            const h = p.h / 2, hoger = [x + YTA / 2, y - h, x + YTA / 2 - 6 + p.w, y + h], vans = [x - YTA / 2 + 6 - p.w, y - h, x - YTA / 2, y + h];   // börjar utanför nålens egen yta
            const lx = Math.max(2, Math.min(W - p.w - 2, x - p.w / 2)), under = [lx, y + YTA / 2, lx + p.w, y + YTA / 2 - 4 + p.h];
            const ob = y - (p.s === "varn" ? 12 : 6) - LL, ovan = [lx, ob - p.h, lx + p.w, ob];   // INSP-NEOS (a): ovanför, linjen till nålen
            // INSP-NEOS (a): ovanför först; släckta rums nålar viker för etiketten (nålen väntar, listan är reserv) – för varningar och valt rum på alla sidor
            const fri = (r, alla) => inne(r) && !(alla ? krockViktig(r) : krock(r));
            const ta = (r) => { for (const [i, q] of tyst) if (over(r, tagna[i])) { tagna[i] = [0, 0, 0, 0]; tyst.delete(i); q.syns = false; q.e.classList.remove("syns"); } tagna.push(r); };
            if (fri(ovan, true)) { ta(ovan); sida = "ovan"; dx = Math.round(lx - (x - p.w / 2)); }
            else if (fri(hoger, viktig)) ta(hoger);
            else if (fri(vans, viktig)) { ta(vans); sida = "vanster"; }
            else if (fri(under, viktig)) { ta(under); sida = "under"; dx = Math.round(lx - (x - p.w / 2)); }
            else etk = false;
          }
          if (p.etk !== etk) { p.etk = etk; p.e.classList.toggle("etk", etk); }
          if (p.sida !== sida) { p.sida = sida; p.e.classList.toggle("vanster", sida === "vanster"); p.e.classList.toggle("under", sida === "under"); p.e.classList.toggle("ovan", sida === "ovan"); }
          if (p.dx !== dx) { p.dx = dx; p.e.style.setProperty("--dx", dx + "px"); }
          const tr = `translate(${Math.round(x - YTA / 2)}px,${Math.round(y - YTA / 2)}px)`; if (p.tr !== tr) { p.tr = tr; p.e.style.transform = tr; }
    }
    this.rovande();
  }

  // en tabbstopp: valt rum, annars den viktigaste synliga nålen (den som har fokus behåller den)
  rovande() {
    const syns = this.synliga(), a = this.k.shadowRoot.activeElement;
    const mal = syns.includes(a) ? a : syns.find((e) => e.dataset.g === this.k._vald) || syns.find((e) => e.dataset.s === "varn") || syns[0];
    for (const p of this.poster) { const t = p.e === mal ? 0 : -1; if (p.e.tabIndex !== t) p.e.tabIndex = t; }
  }
  synliga() { return this.poster.filter((p) => p.syns).sort((a, b) => a.e.getBoundingClientRect().left - b.e.getBoundingClientRect().left).map((p) => p.e); }

  tangent(e) {
    const s = this.synliga(), i = s.indexOf(e.target); if (i < 0) return;
    const ny = { ArrowRight: s[i + 1], ArrowDown: s[i + 1], ArrowLeft: s[i - 1], ArrowUp: s[i - 1], Home: s[0], End: s[s.length - 1] }[e.key];
    if (!ny) return;
    e.preventDefault(); e.stopPropagation();   // pilarna vrider annars kameran
    for (const b of s) b.tabIndex = b === ny ? 0 : -1;
    ny.focus({ preventScroll: true });
  }

  valj(gid) {
    const k = this.k; k._valjGrupp(gid, true);
    if (k._vald !== gid) return;   // barnprofilen eller ett ark med osparat
    this.placera();
    setTimeout(() => { const h = k._ark && !k._ark.el.hidden && k._ark.el.querySelector("h2"); if (h) { if (!h.hasAttribute("tabindex")) h.tabIndex = -1; h.focus({ preventScroll: true }); } }, 150);
  }

  /** "Alla rum": stänger rummet, flyger tillbaka till hela huset och lämnar fokus på rummets nål. */
  allaRum() {
    const k = this.k, gid = k._vald;
    k._stangPanel(false); k._aterstallVy(); this.placera();   // markeringen släpps direkt, inte först vid nästa bildruta
    const p = this.poster.find((q) => q.g.id === gid);
    if (p) { for (const q of this.poster) q.e.tabIndex = q === p ? 0 : -1; p.e.focus({ preventScroll: true }); }
    if (!p || k.shadowRoot.activeElement !== p.e) k._canvas.focus({ preventScroll: true });
  }
}
