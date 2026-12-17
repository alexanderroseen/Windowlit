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
export const MOTION_CSS = `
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
export const easeOut = (t) => 1 - Math.pow(1 - t, 4);
export const CAMERA_MS = 600;   // --sg-t-scen

const KEY = "sg_skelett", DAY = "sg_vaknat";
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const today = () => new Date().toISOString().slice(0, 10);
const read = (n) => { try { return localStorage.getItem(n); } catch (e) { return null; } };
const write = (n, v) => { try { localStorage.setItem(n, v); } catch (e) { /* privat läge: ingen minnet */ } };
// ett enkelt hus (gavel + kropp) när inget besök finns att minnas
const HOUSE = [[10, 40, 80, 50]], ROOF = "M6 42 L50 12 L94 42";

export class Motion {
  constructor(k) { this.k = k; this.isDark = new Set(); this.run = 0; }
  reduced() { return this.k._withoutMotion(); }

  // ---------- Uppvaknandet ----------
  skeleton() {
    const frame = this.k._frame_el; if (!frame || this.el) return;
    let cells = null;
    try { cells = JSON.parse(read(KEY) || "null"); } catch (e) { cells = null; }
    const r = Array.isArray(cells) && cells.length ? cells.slice(0, 60) : HOUSE;
    const ns = "http://www.w3.org/2000/svg", svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 100 100"); svg.setAttribute("preserveAspectRatio", "xMidYMid meet");
    r.forEach((q, i) => {
      const e = document.createElementNS(ns, "rect");
      e.setAttribute("x", q[0]); e.setAttribute("y", q[1]); e.setAttribute("width", Math.max(0.5, q[2])); e.setAttribute("height", Math.max(0.5, q[3]));
      e.setAttribute("pathLength", "1"); e.style.setProperty("--i", Math.min(i, 20)); svg.appendChild(e);
    });
    if (r === HOUSE) { const p = document.createElementNS(ns, "path"); p.setAttribute("d", ROOF); p.setAttribute("pathLength", "1"); svg.appendChild(p); }
    const el = (this.el = document.createElement("div")); el.className = "sgror-skel"; el.setAttribute("aria-hidden", "true");   // "Laddar huset…" sägs redan av statusraden
    el.appendChild(svg); frame.appendChild(el); frame.classList.add("sgror-laddar");
    setTimeout(() => { if (this.el === el) this.takeAway(); }, 15000);   // starten misslyckades: felmeddelandet får aldrig döljas
  }

  // huset är ritat: minns planen till nästa gång, tona över och (första gången i dag) tänd lamporna i ordning
  async wakeUp() {
    const k = this.k, id = ++this.run;
    this.remembersPlan();
    const first = read(DAY) !== today(); write(DAY, today());
    const calm = this.reduced(), order = first && !calm ? this.turnOnOrder() : [];
    for (const e of order) this.isDark.add(e);
    if (order.length) { try { k._apply(); } catch (e) { /* bara utseende */ } }
    const el = this.el;
    if (el) {
      el.style.setProperty("--ror-ut", (calm ? 150 : first ? 500 : 300) + "ms");
      el.classList.add("ut"); k._drawNow();
      setTimeout(() => { if (this.el === el) this.takeAway(); else el.remove(); }, (calm ? 150 : 500) + 80);
    }
    if (!order.length) return;
    await wait(350);   // lamporna tänds när huset har kommit fram (1,2 s totalt)
    const step = Math.max(45, Math.min(140, 700 / order.length));
    for (const e of order) {
      if (id !== this.run) return;
      this.isDark.delete(e);
      try { k._apply(); k._drawNow(); } catch (x) { this.isDark.clear(); return; }
      await wait(step);
    }
  }
  turnOnOrder() {
    const k = this.k, st = (k._hass && k._hass.states) || {}, G = k._glowL || [];
    const ents = [...new Set(G.map((g) => g.ent))].filter((e) => k._on(e));
    const time = (e) => Date.parse((st[e] || {}).last_changed || "") || 0;
    return ents.sort((a, b) => time(a) - time(b)).slice(0, 40);
  }
  remembersPlan() {   // rummens rutor i planen, normaliserade till 0–100 (samma bild som kortet visar uppifrån)
    const R = (this.k._room || []).filter((r) => r.box); if (!R.length) return;
    let x1 = 1e9, z1 = 1e9, x2 = -1e9, z2 = -1e9;
    for (const r of R) { x1 = Math.min(x1, r.box[0]); z1 = Math.min(z1, r.box[1]); x2 = Math.max(x2, r.box[2]); z2 = Math.max(z2, r.box[3]); }
    const s = 100 / Math.max(x2 - x1, z2 - z1, 0.1), dx = (100 - (x2 - x1) * s) / 2, dz = (100 - (z2 - z1) * s) / 2, avr = (v) => Math.round(v * 10) / 10;
    const cells = R.slice(0, 60).map((r) => [avr(dx + (r.box[0] - x1) * s), avr(dz + (r.box[1] - z1) * s), avr((r.box[2] - r.box[0]) * s), avr((r.box[3] - r.box[1]) * s)]);
    write(KEY, JSON.stringify(cells));
  }

  // ---------- Släck allt: vågen mot ytterdörren ----------
  middle(g) {
    let x1 = 1e9, z1 = 1e9, x2 = -1e9, z2 = -1e9;
    for (const r of this.k._room || []) if ((g.room || []).includes(r.id)) { x1 = Math.min(x1, r.box[0]); z1 = Math.min(z1, r.box[1]); x2 = Math.max(x2, r.box[2]); z2 = Math.max(z2, r.box[3]); }
    return x1 > x2 ? null : [(x1 + x2) / 2, (z1 + z2) / 2];
  }
  door(isLit) {   // hallen/entrén är där man går ut; finns ingen sådan räknas mitten av huset
    const k = this.k, alla = [...((k._data && k._data.roomGroups) || []), ...isLit.map((x) => x.g)];
    const h = alla.find((g) => /hall|entr[eé]|farstu|vindfång/i.test(g.nameLabel || "")), m = h && this.middle(h);
    if (m) return m;
    const ps = isLit.map((x) => this.middle(x.g)).filter(Boolean);
    return ps.length ? [ps.reduce((a, p) => a + p[0], 0) / ps.length, ps.reduce((a, p) => a + p[1], 0) / ps.length] : [0, 0];
  }
  async turnOffEverything(isLit, s) {
    const k = this.k, alla = isLit.flatMap((x) => x.p);
    if (!alla.length || !s) return;
    if (this.reduced() || isLit.length < 2 || s.timeTravel() || (k._fn && k._fn.only())) return s.assign(alla, false, { nameLabel: "Hela huset", undo: true });
    const d = this.door(isLit), spacing = (g) => { const m = this.middle(g); return m ? Math.hypot(m[0] - d[0], m[1] - d[1]) : 0; };
    const word = [...isLit].sort((a, b) => spacing(b.g) - spacing(a.g));   // längst bort först, ytterdörren sist
    const before = new Map(alla.filter((e) => s.turnedOn(e)).map((e) => [e, s.remembers(e)]));
    const id = ++this.run, step = Math.min(420, 1600 / (word.length - 1));
    let remaining = before.size;
    for (let i = 0; i < word.length; i++) {
      if (i) await wait(step);
      if (id !== this.run || !k.isConnected) return;
      const x = word[i], n = x.p.filter((e) => before.has(e)).length;
      s.assign(x.p, false, {});
      remaining = Math.max(0, remaining - n);
      if (i < word.length - 1) s.receipt(`Släcker ${x.g.nameLabel} · ${remaining} ${remaining === 1 ? "tänd" : "tända"} kvar`, { silent: true });
    }
    const undo = () => s.assign([...before.keys()], true, { nameLabel: "Hela huset (ångrat)", receipt: true, extra: Object.fromEntries(before) });
    s.receipt("Allt släckt", { undo });
  }

  takeAway() { if (this.el) { this.el.remove(); this.el = null; } if (this.k._frame_el) this.k._frame_el.classList.remove("sgror-laddar"); }
  tidy() { this.run++; this.isDark.clear(); this.takeAway(); }
}
