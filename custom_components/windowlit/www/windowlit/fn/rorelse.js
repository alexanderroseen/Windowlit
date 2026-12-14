// PR-6 Rörelse (PLAN-PRODUKT §5–§6, REGISTER PRODUKT-6/I11, R6-1–12): signaturögonblicken bakom designflaggan.
// - Uppvaknandet: planritningens linjer ritas upp medan huset laddar (skelett < 300 ms, ur förra besöket), tonar över i det
//   renderade huset; första gången per dag tänds lamporna i den ordning de tändes (last_changed), annars en kort toning.
// - Släck allt: rummen släcks i en våg mot ytterdörren, kvittot räknar ned "3 tända … " och slutar med "Allt släckt · Ångra".
// - Välj ett rum: kameran glider och bromsar in (ease-ut, 600 ms) i stället för smoothstep 650 ms.
// - Kvitton (toasts), paneler och lägesbyte tonar/glider in med CSS (@starting-style; saknas stödet syns de direkt).
// Reducerad rörelse: inga linjer som ritas, ingen våg, ingen ordning, ingen förflyttning – bara toningar på högst 150 ms.
// Kortet anropar: skelett() först i _start, vakna() när huset ritats, ease i _flyg, morkt i _lampLjus, slackAllt() från Styr.
// Fel här får aldrig stoppa kortet (anropen ligger i try i kortet).

const D2 = ':host([data-design="2"])';
export const RORELSE_CSS = `
  ${D2} .sgror-skel{position:absolute;inset:0;z-index:4;display:grid;place-items:center;background:var(--sg-yta-0);pointer-events:none;opacity:1;transition:opacity var(--ror-ut,300ms) var(--sg-ease-ut)}
  ${D2} .sgror-skel.ut{opacity:0}
  ${D2} .ram.sgror-laddar .med{z-index:5}   /* "Laddar huset…" och felmeddelanden ovanpå skelettet */
  ${D2} .sgror-skel svg{width:min(62%,440px);height:auto;max-height:70%;overflow:visible}
  ${D2} .sgror-skel rect,${D2} .sgror-skel path{fill:none;stroke:var(--sg-text-3);stroke-width:1.25;vector-effect:non-scaling-stroke;stroke-linejoin:round;opacity:.7}
  @media (prefers-reduced-motion:no-preference){
    ${D2} .sgror-skel rect,${D2} .sgror-skel path{stroke-dasharray:1;stroke-dashoffset:1;animation:sgror-rita 900ms var(--sg-ease-ut) forwards;animation-delay:calc(var(--i,0) * 35ms)}
    ${D2} .sgkvitto{transition:opacity var(--sg-t-mellan) var(--sg-ease-ut),translate var(--sg-t-mellan) var(--sg-ease-ut),visibility 0s}
    ${D2} .sgkvitto.tom{opacity:0;translate:0 10px;transition:opacity var(--sg-t-snabb) linear,translate var(--sg-t-snabb) linear,visibility 0s var(--sg-t-snabb)}
    ${D2} .panel:not([hidden]){transition:opacity var(--sg-t-mellan) var(--sg-ease-ut),translate var(--sg-t-mellan) var(--sg-ease-ut)}
    @starting-style{${D2} .panel:not([hidden]){opacity:0;translate:0 8px}}
  }
  @keyframes sgror-rita{to{stroke-dashoffset:0}}
  @media (prefers-reduced-motion:reduce){
    ${D2} .sgkvitto{transition:opacity 150ms linear,visibility 0s}
    ${D2} .sgkvitto.tom{opacity:0;transition:opacity 150ms linear,visibility 0s 150ms}
    ${D2} .panel:not([hidden]){transition:opacity 150ms linear}
    @starting-style{${D2} .panel:not([hidden]){opacity:0}}
  }
  ${D2} .sglan-inre>section:not([hidden]){transition:opacity var(--sg-t-snabb) linear}
  @starting-style{${D2} .sglan-inre>section:not([hidden]){opacity:0}}
`;

// kamerans inbromsning: snabb start, mjuk landning (quart ut); samma känsla som --sg-ease-ut
export const easeUt = (t) => 1 - Math.pow(1 - t, 4);
export const KAMERA_MS = 600;   // --sg-t-scen

const NYCKEL = "sg_skelett", DAG = "sg_vaknat";
const vanta = (ms) => new Promise((r) => setTimeout(r, ms));
const idag = () => new Date().toISOString().slice(0, 10);
const las = (n) => { try { return localStorage.getItem(n); } catch (e) { return null; } };
const skriv = (n, v) => { try { localStorage.setItem(n, v); } catch (e) { /* privat läge: ingen minnet */ } };
// ett enkelt hus (gavel + kropp) när inget besök finns att minnas
const HUS = [[10, 40, 80, 50]], TAK = "M6 42 L50 12 L94 42";

export class Rorelse {
  constructor(k) { this.k = k; this.morkt = new Set(); this.kor = 0; }
  minskad() { return this.k._utanRorelse(); }

  // ---------- Uppvaknandet ----------
  skelett() {
    const ram = this.k._ram_el; if (!ram || this.el) return;
    let rutor = null;
    try { rutor = JSON.parse(las(NYCKEL) || "null"); } catch (e) { rutor = null; }
    const r = Array.isArray(rutor) && rutor.length ? rutor.slice(0, 60) : HUS;
    const ns = "http://www.w3.org/2000/svg", svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 100 100"); svg.setAttribute("preserveAspectRatio", "xMidYMid meet");
    r.forEach((q, i) => {
      const e = document.createElementNS(ns, "rect");
      e.setAttribute("x", q[0]); e.setAttribute("y", q[1]); e.setAttribute("width", Math.max(0.5, q[2])); e.setAttribute("height", Math.max(0.5, q[3]));
      e.setAttribute("pathLength", "1"); e.style.setProperty("--i", Math.min(i, 20)); svg.appendChild(e);
    });
    if (r === HUS) { const p = document.createElementNS(ns, "path"); p.setAttribute("d", TAK); p.setAttribute("pathLength", "1"); svg.appendChild(p); }
    const el = (this.el = document.createElement("div")); el.className = "sgror-skel"; el.setAttribute("aria-hidden", "true");   // "Laddar huset…" sägs redan av statusraden
    el.appendChild(svg); ram.appendChild(el); ram.classList.add("sgror-laddar");
    setTimeout(() => { if (this.el === el) this.taBort(); }, 15000);   // starten misslyckades: felmeddelandet får aldrig döljas
  }

  // huset är ritat: minns planen till nästa gång, tona över och (första gången i dag) tänd lamporna i ordning
  async vakna() {
    const k = this.k, id = ++this.kor;
    this.minnsPlan();
    const forsta = las(DAG) !== idag(); skriv(DAG, idag());
    const lugn = this.minskad(), ordning = forsta && !lugn ? this.tandOrdning() : [];
    for (const e of ordning) this.morkt.add(e);
    if (ordning.length) { try { k._tillamp(); } catch (e) { /* bara utseende */ } }
    const el = this.el;
    if (el) {
      el.style.setProperty("--ror-ut", (lugn ? 150 : forsta ? 500 : 300) + "ms");
      el.classList.add("ut"); k._ritaNu();
      setTimeout(() => { if (this.el === el) this.taBort(); else el.remove(); }, (lugn ? 150 : 500) + 80);
    }
    if (!ordning.length) return;
    await vanta(350);   // lamporna tänds när huset har kommit fram (1,2 s totalt)
    const steg = Math.max(45, Math.min(140, 700 / ordning.length));
    for (const e of ordning) {
      if (id !== this.kor) return;
      this.morkt.delete(e);
      try { k._tillamp(); k._ritaNu(); } catch (x) { this.morkt.clear(); return; }
      await vanta(steg);
    }
  }
  tandOrdning() {
    const k = this.k, st = (k._hass && k._hass.states) || {}, G = k._glodL || [];
    const ents = [...new Set(G.map((g) => g.ent))].filter((e) => k._pa(e));
    const tid = (e) => Date.parse((st[e] || {}).last_changed || "") || 0;
    return ents.sort((a, b) => tid(a) - tid(b)).slice(0, 40);
  }
  minnsPlan() {   // rummens rutor i planen, normaliserade till 0–100 (samma bild som kortet visar uppifrån)
    const R = (this.k._rum || []).filter((r) => r.box); if (!R.length) return;
    let x1 = 1e9, z1 = 1e9, x2 = -1e9, z2 = -1e9;
    for (const r of R) { x1 = Math.min(x1, r.box[0]); z1 = Math.min(z1, r.box[1]); x2 = Math.max(x2, r.box[2]); z2 = Math.max(z2, r.box[3]); }
    const s = 100 / Math.max(x2 - x1, z2 - z1, 0.1), dx = (100 - (x2 - x1) * s) / 2, dz = (100 - (z2 - z1) * s) / 2, avr = (v) => Math.round(v * 10) / 10;
    const rutor = R.slice(0, 60).map((r) => [avr(dx + (r.box[0] - x1) * s), avr(dz + (r.box[1] - z1) * s), avr((r.box[2] - r.box[0]) * s), avr((r.box[3] - r.box[1]) * s)]);
    skriv(NYCKEL, JSON.stringify(rutor));
  }

  // ---------- Släck allt: vågen mot ytterdörren ----------
  mitt(g) {
    let x1 = 1e9, z1 = 1e9, x2 = -1e9, z2 = -1e9;
    for (const r of this.k._rum || []) if ((g.rum || []).includes(r.id)) { x1 = Math.min(x1, r.box[0]); z1 = Math.min(z1, r.box[1]); x2 = Math.max(x2, r.box[2]); z2 = Math.max(z2, r.box[3]); }
    return x1 > x2 ? null : [(x1 + x2) / 2, (z1 + z2) / 2];
  }
  dorr(lyser) {   // hallen/entrén är där man går ut; finns ingen sådan räknas mitten av huset
    const k = this.k, alla = [...((k._data && k._data.rumgrupper) || []), ...lyser.map((x) => x.g)];
    const h = alla.find((g) => /hall|entr[eé]|farstu|vindfång/i.test(g.namn || "")), m = h && this.mitt(h);
    if (m) return m;
    const ps = lyser.map((x) => this.mitt(x.g)).filter(Boolean);
    return ps.length ? [ps.reduce((a, p) => a + p[0], 0) / ps.length, ps.reduce((a, p) => a + p[1], 0) / ps.length] : [0, 0];
  }
  async slackAllt(lyser, s) {
    const k = this.k, alla = lyser.flatMap((x) => x.p);
    if (!alla.length || !s) return;
    if (this.minskad() || lyser.length < 2 || s.tidsresa() || (k._fn && k._fn.bara())) return s.satt(alla, false, { namn: "Hela huset", angra: true });
    const d = this.dorr(lyser), avst = (g) => { const m = this.mitt(g); return m ? Math.hypot(m[0] - d[0], m[1] - d[1]) : 0; };
    const ord = [...lyser].sort((a, b) => avst(b.g) - avst(a.g));   // längst bort först, ytterdörren sist
    const fore = new Map(alla.filter((e) => s.pa(e)).map((e) => [e, s.minns(e)]));
    const id = ++this.kor, steg = Math.min(420, 1600 / (ord.length - 1));
    let kvar = fore.size;
    for (let i = 0; i < ord.length; i++) {
      if (i) await vanta(steg);
      if (id !== this.kor || !k.isConnected) return;
      const x = ord[i], n = x.p.filter((e) => fore.has(e)).length;
      s.satt(x.p, false, {});
      kvar = Math.max(0, kvar - n);
      if (i < ord.length - 1) s.kvitto(`Släcker ${x.g.namn} · ${kvar} ${kvar === 1 ? "tänd" : "tända"} kvar`, { tyst: true });
    }
    const angra = () => s.satt([...fore.keys()], true, { namn: "Hela huset (ångrat)", kvitto: true, extra: Object.fromEntries(fore) });
    s.kvitto("Allt släckt", { angra });
  }

  taBort() { if (this.el) { this.el.remove(); this.el = null; } if (this.k._ram_el) this.k._ram_el.classList.remove("sgror-laddar"); }
  stada() { this.kor++; this.morkt.clear(); this.taBort(); }
}
