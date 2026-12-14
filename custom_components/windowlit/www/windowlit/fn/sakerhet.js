// N15 / REGISTER PRODUKT-I42 Säkerhetspanelen (förebild bild 45): huset ovanifrån i mitten, kamerorna runt omkretsen där de sitter,
// en tjock linje från den kamera som ser något ut mot det den ser, och under bilden dörrar, fönster, lås och portar med läge,
// "sedan" och "senast låst av". Bara läsning: panelen styr ingenting och rör aldrig kamerorna. Livebild bara för den som får se
// kameror (kanSe, samma regel som kameralistan). Öppnas från kameralistan (knappen Säkerhetsöversikt), bara med nya designen.
// Följer Tidsresan (kortets hass-vy). Laddas först vid första trycket (inte i startpaketet).
import { esc } from "./text.js";
import { sedanTxt } from "./berattelse.js";
import { stilEl, axlar } from "../oversikt.js";
import { kamera, egnaKameror, TYPNAMN, TYP_ORDNING } from "./kamdata.js";
import { kanSe } from "./kamlive.js";
import { foremalNamn } from "./foremalnamn.js";   // samma föremålsnamn som Koll och Behöver dig ("Vänstra köksfönstret")

const LAS = { locked: "Låst", unlocked: "Olåst", open: "Öppen", jammed: "Fastnat", locking: "Låser …", unlocking: "Låser upp …", unavailable: "Svarar inte", unknown: "Okänt läge" };
const PORT = { open: "Öppen", closed: "Stängd", opening: "Öppnas …", closing: "Stängs …", unavailable: "Svarar inte", unknown: "Okänt läge" };
const DODA = ["unavailable", "unknown"];

const CSS = `
  .sgsak{display:flex;flex-direction:column;gap:14px;padding-top:6px}
  .sgsak .sgk-sam{margin:0;font-weight:650;color:var(--sg-text)}
  .sgsak .sgk-sam[data-niva=ser]{color:var(--sg-varning)}
  .sgsak svg.sgk-plan{display:block;width:100%;height:auto;max-height:52vh;border-radius:var(--sg-r);background:var(--sg-yta-rad);border:1px solid var(--sg-kant-svag)}
  .sgsak .sgk-rum{fill:var(--sg-kontroll);stroke:var(--sg-kant);stroke-width:.06}
  .sgsak .sgk-kon{fill:var(--sg-text-3);opacity:.14}
  .sgsak .sgk-kon.ser{fill:var(--sg-varning);opacity:.32}
  .sgsak .sgk-lin{stroke:var(--sg-varning);stroke-width:.32;stroke-linecap:round}
  .sgsak .sgk-kam{fill:var(--sg-yta-panel);stroke:var(--sg-text-2);stroke-width:.14}
  .sgsak .sgk-kam.ser{fill:var(--sg-varning);stroke:var(--sg-text)}
  .sgsak .sgk-kam.dod{stroke-dasharray:.25 .2}
  .sgsak .sgk-opp{fill:var(--sg-yta-panel);stroke:var(--sg-text-2);stroke-width:.1}
  .sgsak .sgk-opp.oppen{fill:var(--sg-fara-kant);stroke:var(--sg-text)}
  .sgsak .sgk-norr{stroke:var(--sg-text);stroke-width:.16;fill:var(--sg-text);stroke-linejoin:round}
  .sgsak text{font:600 .9px system-ui,sans-serif;fill:var(--sg-text);paint-order:stroke;stroke:var(--sg-yta-rad);stroke-width:.22}
  .sgsak h3{margin:6px 0 0;font-size:var(--sg-fs);color:var(--sg-text-2)}
  .sgsak ul{list-style:none;margin:0;padding:0;display:flex;flex-direction:column}
  .sgsak li{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:4px 10px;min-height:44px;padding:6px 0;border-top:1px solid var(--sg-linje)}
  .sgsak .sgk-n{font-weight:600;color:var(--sg-text)}
  .sgsak .sgk-l{color:var(--sg-text-2);font-size:calc(var(--sg-fs) * .94)}
  .sgsak .sgk-l b{color:var(--sg-text)}
  .sgsak li[data-niva=ser] .sgk-l b{color:var(--sg-varning)}
  .sgsak button{min-height:44px;min-width:44px;padding:0 14px;border-radius:var(--sg-r);color:var(--sg-text);background:var(--sg-kontroll);border:1px solid var(--sg-kant);cursor:pointer;font:inherit}
  .sgsak button:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:2px}
  .sgsak .sgk-not{margin:0;color:var(--sg-text-2);font-size:calc(var(--sg-fs) * .92)}
`;

const ms = (s) => (s && s.last_changed ? Date.parse(s.last_changed) : 0);

export class Sakerhet {
  constructor(k) { this.k = k; this.html_ = ""; }
  aktiv() { const v = this.k._ark && this.k._ark.v; return !!v && v.id === "sakerhet"; }

  async oppna() {
    const k = this.k;
    if (!this.st) { this.st = stilEl(CSS); k.shadowRoot.appendChild(this.st); }
    this.html_ = this.html();
    await k._ark.oppna({ id: "sakerhet", titel: "Säkerhetsöversikt", andrar: "Kameror, dörrar och lås",
      rita: (el) => { el.innerHTML = this.html_; this.koppla(el); },
      stang: () => { this.html_ = ""; } });
  }

  // allt panelen visar, ur kortets hass (Tidsresan ger läget vid vald tid)
  lage() {
    const k = this.k, h = k._hass, S = (h && h.states) || {}, nu = Date.now();
    const kam = egnaKameror(k._hassLive || h).map((c0) => {
      const c = kamera(k, c0.id), finns = [c.bild, ...Object.values(c.sensorer)].filter((e) => S[e]);
      const svarar = finns.some((e) => !DODA.includes(S[e].state));
      const aktiva = TYP_ORDNING.filter((t) => c.sensorer[t] && S[c.sensorer[t]] && S[c.sensorer[t]].state === "on");
      let senast = null;
      for (const t of TYP_ORDNING) { const s = S[c.sensorer[t]]; if (s && s.state === "off" && ms(s) && (!senast || ms(s) > senast.t + 60e3)) senast = { typ: t, t: ms(s) }; }
      const ser = aktiva.filter((t) => t !== "rorelse" || aktiva.length === 1);
      return { c, svarar, ser, senast };
    });
    const opp = [];
    for (const o of (k._data && k._data.oppningar) || []) {
      const s = S[o.ent]; if (!s) continue;
      const p = ((k._opp || []).find((x) => x.ent === o.ent) || {}).pivot;
      opp.push({ ent: o.ent, namn: foremalNamn(k._namn(o.ent)), dorr: !!o.dorr, oppen: s.state === "on", dod: DODA.includes(s.state), t: ms(s), xz: p && p.position ? [p.position.x, p.position.z] : null });
    }
    const las = [], portar = [];
    for (const [ent, s] of Object.entries(S)) {
      if (!k.profilTillater(ent)) continue;
      if (ent.startsWith("lock.")) las.push({ ent, namn: k._namn(ent), state: s.state, av: s.attributes && s.attributes.changed_by, t: ms(s) });
      else if (ent.startsWith("cover.") && ["garage", "gate", "door"].includes(s.attributes && s.attributes.device_class)) portar.push({ ent, namn: k._namn(ent), state: s.state, t: ms(s) });
    }
    return { kam, opp, las, portar, nu };
  }

  plan(L) {
    const rum = (this.k._data && this.k._data.rum) || [];
    const pts = [];
    for (const r of rum) pts.push([r.box[0], r.box[1]], [r.box[2], r.box[3]]);
    for (const x of L.kam) pts.push(x.c.lage);
    if (!pts.length) return "";
    const P = 2.2, x0 = Math.min(...pts.map((p) => p[0])) - P, x1 = Math.max(...pts.map((p) => p[0])) + P;
    const z0 = Math.min(...pts.map((p) => p[1])) - P, z1 = Math.max(...pts.map((p) => p[1])) + P;
    const f = (v) => +v.toFixed(2), ut = [];
    for (const r of rum) ut.push(`<rect class="sgk-rum" x="${f(r.box[0])}" y="${f(r.box[1])}" width="${f(r.box[2] - r.box[0])}" height="${f(r.box[3] - r.box[1])}"/>`);
    for (const x of L.kam) {   // konen = ungefär vad kameran ser (samma läge/riktning/vinkel som i 3D), kortad till planens storlek
      const c = x.c, [cx, cz] = c.lage, a = Math.atan2(c.mal[1] - cz, c.mal[0] - cx), v = ((c.fov || 90) * Math.PI) / 360, r = Math.min(c.rackvidd || 7, 9);
      const p1 = [cx + r * Math.cos(a - v), cz + r * Math.sin(a - v)], p2 = [cx + r * Math.cos(a + v), cz + r * Math.sin(a + v)];
      ut.push(`<path class="sgk-kon${x.ser.length ? " ser" : ""}" d="M${f(cx)} ${f(cz)}L${f(p1[0])} ${f(p1[1])}A${f(r)} ${f(r)} 0 0 1 ${f(p2[0])} ${f(p2[1])}Z"/>`);
      if (x.ser.length) ut.push(`<line class="sgk-lin" x1="${f(cx)}" y1="${f(cz)}" x2="${f(cx + r * 0.8 * Math.cos(a))}" y2="${f(cz + r * 0.8 * Math.sin(a))}"/>`);
    }
    for (const o of L.opp) if (o.xz) ut.push(`<rect class="sgk-opp${o.oppen ? " oppen" : ""}" x="${f(o.xz[0] - 0.4)}" y="${f(o.xz[1] - 0.4)}" width=".8" height=".8" rx=".15"/>`);
    const tagna = [];   // N15-29: namnen får inte ritas över varandra – prova ovanför, under, sedan längre upp
    for (const x of L.kam) {   // kamerasymbol + namn (+ vad den ser) – text, inte bara färg
      const [cx, cz] = x.c.lage, txt = x.c.namn + (x.ser.length ? ": " + x.ser.map((t) => TYPNAMN[t]).join(", ") : "");
      ut.push(`<circle class="sgk-kam${x.ser.length ? " ser" : ""}${x.svarar ? "" : " dod"}" cx="${f(cx)}" cy="${f(cz)}" r=".6"/>`);
      const kant = (cx - x0) / (x1 - x0), anc = kant > 0.72 ? "end" : kant < 0.28 ? "start" : "middle", tx = anc === "end" ? cx + 0.7 : anc === "start" ? cx - 0.7 : cx;   // namnet klipps aldrig vid kanten
      const b = txt.length * 0.52, vx = anc === "end" ? tx - b : anc === "start" ? tx : tx - b / 2;
      const ty = [cz - 0.95, cz + 1.75, cz - 1.95, cz + 2.75, cz - 2.95].find((y) => !tagna.some((t) => vx < t[0] + t[2] && t[0] < vx + b && y - 0.8 < t[1] && t[1] - 0.8 < y)) ?? cz - 0.95;
      tagna.push([vx, ty, b]);
      ut.push(`<text x="${f(tx)}" y="${f(ty)}" text-anchor="${anc}">${esc(txt)}</text>`);
    }
    const upp = L.kam.flatMap(({ c }) => { const r = Math.min(c.rackvidd || 7, 9) * 0.6, a = Math.atan2(c.mal[1] - c.lage[1], c.mal[0] - c.lage[0]); return [c.lage, [c.lage[0] + r * Math.cos(a), c.lage[1] + r * Math.sin(a)]]; }).concat(L.opp.filter((o) => o.xz).map((o) => o.xz));
    const avst = (h) => Math.min(...upp.map((q) => Math.hypot(q[0] - h[0], q[1] - h[1])));   // pilen i det hörn som är längst från kameror, koner och dörrar
    const [mx, mz] = [[x1 - 1.9, z0 + 2.2], [x0 + 1.9, z0 + 2.2], [x1 - 1.9, z1 - 2.2], [x0 + 1.9, z1 - 2.2]].reduce((b, h) => (avst(h) > avst(b) ? h : b));
    const [nx, nz] = axlar(this.k).N, sp = [mx + nx * 0.9, mz + nz * 0.9], bas = [mx - nx * 0.7, mz - nz * 0.7];   // norrpilen (N15-2): planen vrids inte, pilen visar var norr är
    ut.push(`<path class="sgk-norr" d="M${f(sp[0])} ${f(sp[1])}L${f(bas[0] - nz * 0.4)} ${f(bas[1] + nx * 0.4)}L${f(mx)} ${f(mz)}L${f(bas[0] + nz * 0.4)} ${f(bas[1] - nx * 0.4)}Z"/>`,
      `<text x="${f(mx + nx * 1.6)}" y="${f(mz + nz * 1.6 + 0.32)}" text-anchor="middle">N</text>`);
    return `<svg class="sgk-plan" viewBox="${f(x0)} ${f(z0)} ${f(x1 - x0)} ${f(z1 - z0)}" aria-hidden="true" focusable="false">${ut.join("")}</svg>`;
  }

  html() {
    const k = this.k, L = this.lage(), tid = k._tidT != null, nuOrd = tid ? "då" : "nu", ut = [];
    const ser = L.kam.filter((x) => x.svarar && x.ser.length), oppna = L.opp.filter((o) => o.oppen), olast = L.las.filter((l) => l.state === "unlocked" || l.state === "open" || l.state === "jammed");
    const delar = [];
    if (ser.length) delar.push(ser.map((x) => `${x.c.namn} ser ${x.ser.map((t) => TYPNAMN[t]).join(", ")}`).join(" · "));
    if (oppna.length) delar.push(`${oppna.length > 1 ? oppna.length + " öppna" : "öppen"}: ${oppna.map((o) => o.namn).join(", ")}`);
    if (olast.length) delar.push(`olåst: ${olast.map((l) => l.namn).join(", ")}`);
    const sam = delar.length ? delar.join(" · ") : (L.kam.length || L.opp.length || L.las.length ? `Lugnt ${nuOrd} – inget öppet, inga kameror ser något` : "Inga kameror, dörrsensorer eller lås kopplade");
    ut.push(`<p class="sgk-sam" role="status" data-niva="${delar.length ? "ser" : "lugnt"}">${esc(sam)}</p>`);
    ut.push(this.plan(L));
    if (L.kam.length) {
      ut.push(`<h3>Kameror</h3><ul>`);
      for (const x of L.kam) {
        const vad = !x.svarar ? "svarar inte" : x.ser.length ? `ser ${x.ser.map((t) => TYPNAMN[t]).join(", ")} ${nuOrd}` : "lugnt";
        const sen = !x.ser.length && x.senast ? ` · senast ${TYPNAMN[x.senast.typ]} ${sedanTxt(x.senast.t, L.nu).replace(/^sedan /, "")}` : "";
        const kn = kanSe(k, x.c) && !tid ? `<button type="button" data-act="live" data-id="${esc(x.c.id)}" aria-label="Livebild från ${esc(x.c.namn)}">Live</button>` : "";
        ut.push(`<li data-niva="${x.ser.length ? "ser" : "lugnt"}"><span><span class="sgk-n">${esc(x.c.namn)}</span><br><span class="sgk-l"><b>${esc(vad)}</b>${esc(sen)}</span></span>${kn}</li>`);
      }
      ut.push(`</ul>`);
    }
    const dorrar = [...L.opp.map((o) => ({ namn: o.namn, lage: o.dod ? "svarar inte" : o.oppen ? "öppen" : "stängd", t: o.t, varn: o.oppen })),
      ...L.portar.map((p) => ({ namn: p.namn, lage: (PORT[p.state] || PORT.unknown).toLowerCase(), t: p.t, varn: p.state === "open" })),
      ...L.las.map((l) => ({ namn: l.namn, lage: (LAS[l.state] || LAS.unknown).toLowerCase(), t: l.t, varn: l.state !== "locked", av: l.av }))];
    if (dorrar.length) {
      ut.push(`<h3>Dörrar, fönster och lås</h3><ul>`);
      for (const d of dorrar) {
        const av = d.av ? ` · senast av ${d.av}` : "";
        ut.push(`<li data-niva="${d.varn ? "ser" : "lugnt"}"><span><span class="sgk-n">${esc(d.namn)}</span><br><span class="sgk-l"><b>${esc(d.lage)}</b> ${esc(sedanTxt(d.t, L.nu) + av)}</span></span></li>`);
      }
      ut.push(`</ul>`);
    }
    if (!L.las.length) ut.push(`<p class="sgk-not">Inga lås finns i Home Assistant – "senast låst av" visas när ett lås kopplas.</p>`);
    ut.push(`<p class="sgk-not">Bilden är huset ovanifrån; pilen N pekar mot norr. Konen visar ungefär vad varje kamera ser; en linje när den ser något. Panelen styr ingenting.</p>`);
    return `<div class="sgsak">${ut.join("")}</div>`;
  }

  koppla(el) {
    if (el._sgsak) return; el._sgsak = 1;
    el.addEventListener("click", (e) => {
      const b = e.target.closest("button[data-act=live]"); if (!b) return;
      const kl = this.k._kamLager; if (kl && kl.live) kl.live.oppna(b.dataset.id);
    });
  }

  // anropas av kameralagret vid varje ny hass; ritar bara om när innehållet ändrats
  uppdatera() {
    if (!this.aktiv()) return;
    const ny = this.html(); if (ny === this.html_) return;
    this.html_ = ny;
    const inre = this.k._ark.yta && this.k._ark.yta.querySelector(".sgark-inre .sgsak"); if (!inre) return;
    const akt = this.k.shadowRoot.activeElement, id = akt && inre.contains(akt) ? akt.dataset.id : null;
    inre.outerHTML = ny;
    if (id) { const b = this.k._ark.yta.querySelector(`.sgsak button[data-id="${id}"]`); if (b) b.focus({ preventScroll: true }); }
  }
}

/** Kortets enda väg in. */
export function sakerhet(k) { return (k._sakerhet ||= new Sakerhet(k)); }
