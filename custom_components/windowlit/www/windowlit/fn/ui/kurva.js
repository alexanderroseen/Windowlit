// PR-8 Data med liv (PLAN-PRODUKT §6, REGISTER PRODUKT-I12, PRODUKT-I21, D8-1–D8-12): gemensam komponent för kurvor, bara med designflaggan.
// - linje(): 24 h-kurva (temperatur per rum). Y-axeln följer datat (temperatur är en intervallskala, noll betyder inget), men minst 2 °C spann
//   så att brus inte ser ut som en händelse. Lägst/högst med klockslag står i text ovanför, inte bara i bilden.
// - staplar(): dygnsstaplar (elpris per timme). Staplarna börjar alltid på 0; negativa priser går nedåt från nollinjen.
// - Varje kurva har en rad "Källa · period · uppdaterad" och en tabell ("Visa som tabell") – tabellen är tangentbordets och skärmläsarens väg.
// - Text ligger i HTML (följer 200 % text och temat), SVG ritar bara märkena (2 px linje, hårlinjer). Färg: text-tokens för all text,
//   bärnsten bara för "nu" (samma betydelse som "ljus på"/aktuellt i riktning C).
// Data: recorder/statistics_during_period (timmedel, ~24 rader per givare) – billigare än history, och samma källa som Värmebalansen.
// Cache per givare 10 min + delat pågående anrop; MQTT-läget (kan.statistik === false) säger "finns med Home Assistant" i stället.
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const tal = (v, d = 1) => { const f = Math.pow(10, d); return String(Math.round(v * f) / f).replace(".", ",").replace("-", "−"); };
export const kl = (t) => new Date(t).toLocaleTimeString("sv-SE", { hour: "2-digit", minute: "2-digit" });
const tim = (t) => String(new Date(t).getHours()).padStart(2, "0");
const H = 3600e3, TTL = 10 * 60e3, X = ':host([data-design="2"])';

export const KURVA_CSS = `
  ${X} .sgkurva{margin:10px 0 6px;font-size:var(--sg-fs-s);color:var(--sg-text-2)}
  ${X} .sgkurva .kh{display:flex;flex-wrap:wrap;gap:2px 12px;align-items:baseline;margin:0 0 6px}
  ${X} .sgkurva .kh b{font-size:1.5em;font-weight:600;color:var(--sg-text);font-variant-numeric:tabular-nums}
  ${X} .sgkurva .kh .niva{color:var(--sg-text)}
  ${X} .sgkurva .yta{position:relative;height:84px;margin:0 34px 0 0}
  ${X} .sgkurva svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible}
  ${X} .sgkurva .grid{stroke:var(--sg-linje);stroke-width:1;vector-effect:non-scaling-stroke}
  ${X} .sgkurva .noll{stroke:var(--sg-kant);stroke-width:1;vector-effect:non-scaling-stroke}
  ${X} .sgkurva .lin{fill:none;stroke:var(--sg-text-2);stroke-width:2;stroke-linejoin:round;stroke-linecap:round;vector-effect:non-scaling-stroke}
  ${X} .sgkurva .ytf{fill:var(--sg-text-2);opacity:.1}
  ${X} .sgkurva .yl{position:absolute;right:-34px;transform:translateY(-50%);font-size:var(--sg-fs-s);color:var(--sg-text-gra);font-variant-numeric:tabular-nums;white-space:nowrap}
  ${X} .sgkurva .prick{position:absolute;width:10px;height:10px;margin:-5px 0 0 -5px;border-radius:50%;background:var(--sg-ljus-pa);box-shadow:0 0 0 2px var(--sg-yta-panel,var(--sg-bakgrund))}
  ${X} .sgkurva .traff{position:absolute;inset:0;display:flex}
  ${X} .sgkurva .traff>span{flex:1 1 0;min-width:0}
  ${X} .sgkurva .traff>span:hover{background:var(--sg-yta-svag)}
  ${X} .sgkurva .yta.st{margin-top:20px}   /* plats för "nu" ovanför stapeln */
  ${X} .sgkurva .stap{position:absolute;inset:0;display:flex;gap:2px;align-items:stretch}
  ${X} .sgkurva .stap>span{flex:1 1 0;position:relative;min-width:0}
  ${X} .sgkurva .stap>span:hover{background:var(--sg-yta-svag)}
  ${X} .sgkurva .stap i{position:absolute;left:12%;right:12%;max-width:24px;margin:0 auto;background:var(--sg-text-gra);border-radius:4px 4px 0 0}
  ${X} .sgkurva .stap i.neg{border-radius:0 0 4px 4px}
  ${X} .sgkurva .stap .nu i{background:var(--sg-ljus-pa)}
  ${X} .sgkurva .stap .nu::after{content:"nu";position:absolute;left:50%;top:-16px;transform:translateX(-50%);font-size:var(--sg-fs-s);color:var(--sg-text)}
  ${X} .sgkurva .xa{display:flex;justify-content:space-between;margin:4px 34px 0 0;font-size:var(--sg-fs-s);color:var(--sg-text-gra);font-variant-numeric:tabular-nums}
  ${X} .sgkurva .kalla{margin:6px 0 0;font-size:var(--sg-fs-s);color:var(--sg-text-gra)}
  ${X} .sgkurva details{margin-top:4px}
  ${X} .sgkurva summary{min-height:44px;display:flex;align-items:center;cursor:pointer;color:var(--sg-text-2)}
  ${X} .sgkurva summary:focus-visible{outline:2px solid var(--sg-fokus);outline-offset:2px;border-radius:6px}
  ${X} .sgkurva table{border-collapse:collapse;font-variant-numeric:tabular-nums}
  ${X} .sgkurva td,${X} .sgkurva th{padding:2px 12px 2px 0;text-align:left;font-weight:400}
  ${X} .sgdag{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0 8px}   /* D8-9/D8-10: I dag | I morgon, Temperatur | Fukt | CO₂ (samma chip som filtren) */
  ${X} .sgdag .chip{min-height:44px;min-width:44px;padding:0 16px;font:inherit;color:var(--sg-text);cursor:pointer}
  ${X} .sgdag .chip[aria-pressed=true]{color:var(--sg-aktiv-text)}
  ${X} .sgdag .chip:focus-visible{outline:2px solid var(--sg-fokus);outline-offset:2px}
  ${X} .sgkurva .sg-tomt,${X} .sgkurva .vant{margin:4px 0;color:var(--sg-text-gra)}
  ${X} .sgkurva .vant{height:84px;border-radius:8px;background:var(--sg-yta-svag)}
  @media (prefers-reduced-motion:no-preference){${X} .sgkurva .yta{animation:sgkurvin .3s var(--sg-ease-ut,ease-out)}}
  @keyframes sgkurvin{from{opacity:0}to{opacity:1}}
`;

/* ---------- hämtning: timmedel 24 h per givare, cache 10 min ---------- */
const CACHE = new Map();   // id → { t, pkt, fel, lova }
export function dygnStatistik(h, id, klar) {
  const c = CACHE.get(id), nu = Date.now();
  if (c && (c.lova || nu - c.t < TTL)) return c;
  const post = { t: nu, pkt: c && c.pkt, fel: null, lova: null };   // gamla kurvan står kvar medan den nya hämtas (inget skelettblink)
  CACHE.set(id, post);
  post.lova = h.callWS({ type: "recorder/statistics_during_period", start_time: new Date(Math.floor(nu / H) * H - 24 * H).toISOString(),
    statistic_ids: [id], period: "hour", types: ["mean", "min", "max"] })
    .then((r) => { post.pkt = ((r && r[id]) || []).map((x) => ({ t: typeof x.start === "number" ? x.start : Date.parse(x.start), v: x.mean, min: x.min, max: x.max }))
      .filter((x) => Number.isFinite(x.t) && Number.isFinite(x.v)); post.t = Date.now(); },
      (e) => { console.warn("sg-hus-3d: kurvan kunde inte hämtas", e); post.fel = e; post.t = Date.now() - TTL + 60e3; })   // nytt försök om en minut
    .finally(() => { post.lova = null; if (klar) klar(); });
  return post;
}

/* ---------- linje (24 h) ---------- */
export function linje({ pkt, nu, enhet = "°C", dec = 1, etikett, kalla, uppdaterad, period = "senaste 24 h, timmedel", minSpann = 2, ax = "°" }) {
  const p = pkt.slice(); if (nu && Number.isFinite(nu.v)) p.push(nu);
  if (p.length < 2) return `<p class="sg-tomt">För lite historik än. Kurvan fylls på under dygnet.</p>`;
  const t0 = p[0].t, t1 = p[p.length - 1].t, vs = p.map((x) => x.v);
  let lo = Math.min(...vs), hi = Math.max(...vs);
  const mitt = (lo + hi) / 2, spann = Math.max(minSpann, hi - lo);   // minst 2 grader (10 % fukt, 200 ppm): brus ska inte se ut som en händelse
  const run = minSpann >= 100 ? 50 : 1; lo = Math.floor((mitt - spann / 2 - 0.25 * run) / run) * run; hi = Math.ceil((mitt + spann / 2 + 0.25 * run) / run) * run;
  const x = (t) => ((t - t0) / Math.max(1, t1 - t0)) * 300, y = (v) => 100 - ((v - lo) / (hi - lo)) * 100;
  const d = p.map((q, i) => `${i ? "L" : "M"}${x(q.t).toFixed(1)},${y(q.v).toFixed(1)}`).join("");
  const mn = p.reduce((a, b) => (b.v < a.v ? b : a)), mx = p.reduce((a, b) => (b.v > a.v ? b : a)), sist = p[p.length - 1];
  const f = (v) => `${tal(v, dec)} ${enhet}`;
  const sammandrag = `Lägst ${f(mn.v)} kl ${kl(mn.t)} · högst ${f(mx.v)} kl ${kl(mx.t)}`;
  const xa = [0, 6, 12, 18].map((i) => t0 + ((t1 - t0) * i) / 24).map((t) => `<span>${tim(t)}</span>`).join("") + `<span>nu</span>`;
  return `<figure class="sgkurva" aria-label="${esc(etikett)}: ${esc(sammandrag)}">
    <p class="kh"><span>${esc(etikett)}</span><span>${esc(sammandrag)}</span></p>
    <div class="yta" aria-hidden="true"><svg viewBox="0 0 300 100" preserveAspectRatio="none" focusable="false">
      <line class="grid" x1="0" x2="300" y1="0" y2="0"/><line class="grid" x1="0" x2="300" y1="100" y2="100"/>
      <path class="ytf" d="${d}L300,100L0,100Z"/><path class="lin" d="${d}"/></svg>
      <span class="yl" style="top:0">${tal(hi, 0)}${ax}</span><span class="yl" style="top:100%">${tal(lo, 0)}${ax}</span>
      <span class="prick" style="left:${(x(sist.t) / 3).toFixed(2)}%;top:${y(sist.v).toFixed(2)}%"></span>
      <div class="traff">${p.map((q) => `<span title="${esc(`kl ${kl(q.t)}: ${f(q.v)}`)}"></span>`).join("")}</div></div>
    <div class="xa" aria-hidden="true">${xa}</div>
    <figcaption class="kalla">Källa: ${esc(kalla)} · ${esc(period)}${uppdaterad ? ` · uppdaterad ${kl(uppdaterad)}` : ""}</figcaption>
    <details><summary>Visa som tabell</summary><table><thead><tr><th scope="col">Timme</th><th scope="col">${esc(etikett)}</th></tr></thead><tbody>
      ${p.map((q) => `<tr><td>${q === nu ? "nu" : kl(q.t)}</td><td>${f(q.v)}</td></tr>`).join("")}</tbody></table></details></figure>`;
}

/* ---------- staplar (dygn, börjar på 0) ---------- */
export function staplar({ poster, nuT = Date.now(), fmt, axel, rubrik, kalla, period, etikett }) {
  if (!poster.length) return "";
  const vs = poster.map((x) => x.v), lo = Math.min(0, ...vs), hi = Math.max(0, ...vs), sp = hi - lo || 1;
  const y = (v) => ((hi - v) / sp) * 100, y0 = y(0);
  const st = poster.map((q) => {
    const nu = nuT >= q.t && nuT < q.till, top = q.v >= 0 ? y(q.v) : y0, h = Math.max(q.v === 0 ? 0 : 1.5, Math.abs(y(q.v) - y0));
    return `<span${nu ? ` class="nu"` : ""} title="${esc(`${tim(q.t)}–${tim(q.till)}: ${fmt(q.v)}`)}"><i${q.v < 0 ? ` class="neg"` : ""} style="top:${top.toFixed(2)}%;height:${h.toFixed(2)}%"></i></span>`;
  }).join("");
  const xa = [0, 6, 12, 18].map((i) => poster[Math.min(poster.length - 1, Math.round((i * poster.length) / 24))]).map((q) => `<span>${tim(q.t)}</span>`).join("") + `<span>24</span>`;
  return `<figure class="sgkurva" aria-label="${esc(etikett)}">
    ${rubrik}
    <div class="yta st" aria-hidden="true"><svg viewBox="0 0 300 100" preserveAspectRatio="none" focusable="false">
      <line class="grid" x1="0" x2="300" y1="0" y2="0"/><line class="noll" x1="0" x2="300" y1="${y0.toFixed(2)}" y2="${y0.toFixed(2)}"/></svg>
      <span class="yl" style="top:0">${esc(axel(hi))}</span><span class="yl" style="top:${y0.toFixed(2)}%">0</span>${lo < 0 ? `<span class="yl" style="top:100%">${esc(axel(lo))}</span>` : ""}
      <div class="stap">${st}</div></div>
    <div class="xa" aria-hidden="true">${xa}</div>
    <figcaption class="kalla">Källa: ${esc(kalla)} · ${esc(period)}</figcaption>
    <details><summary>Visa som tabell</summary><table><thead><tr><th scope="col">Timme</th><th scope="col">Pris</th></tr></thead><tbody>
      ${poster.map((q) => `<tr${nuT >= q.t && nuT < q.till ? ` aria-current="time"` : ""}><td>${tim(q.t)}–${tim(q.till)}${nuT >= q.t && nuT < q.till ? " (nu)" : ""}</td><td>${esc(fmt(q.v))}</td></tr>`).join("")}</tbody></table></details></figure>`;
}

/* ---------- rummets kurva (rummets ark) ---------- */
// rita() anropas när hämtningen är klar (arket ritas om på plats, fokus står kvar)
// D8-10: har rummet en fukt- eller CO₂-givare väljer chipsen vilken kurva som visas (valet gäller alla rum, temperatur om rummet saknar den)
const MATT = { temp: ["Temperatur", "°C", 1, 2, "°"], fukt: ["Luftfuktighet", "%", 0, 10, "%"], co2: ["CO₂", "ppm", 0, 200, ""] };
export function kurvaRum(k, g, rita, luft = []) {
  if (!g) return "";
  const dc = (id) => { const s = k._stat && k._stat(id); return s && s.attributes && s.attributes.device_class; };
  const typer = [["temp", g.temp], ["fukt", luft.find((id) => dc(id) === "humidity")], ["co2", luft.find((id) => dc(id) === "carbon_dioxide")]].filter((t) => t[1]);
  if (!typer.length) return "";
  const [typ, id] = typer.find((t) => t[0] === k._kurvaTyp) || typer[0], [namn, enhet, dec, minSpann, ax] = MATT[typ];
  const val = typer.length > 1 ? `<div class="sgdag" role="group" aria-label="Kurva över dygnet">${typer.map(([v]) =>
    `<button type="button" class="chip" data-act="kurva" data-typ="${v}" data-key="kv-${v}" aria-pressed="${v === typ}">${MATT[v][0]}</button>`).join("")}</div>` : "";
  const h = k._hassLive || k._hass, kan = k._hass && k._hass.kan;
  if (kan && kan.statistik === false) return `${val}<div class="sgkurva"><p class="sg-tomt">${namn} över dygnet finns med Home Assistant.</p></div>`;
  if (k._tidT != null) return "";   // Tidsresan visar en annan tid – en kurva för "nu" vore fel
  if (!h || !h.callWS) return "";
  const c = dygnStatistik(h, id, rita), s = k._stat && k._stat(id), nuV = s ? parseFloat(s.state) : NaN;
  if (!c.pkt) return val + (c.fel ? `<div class="sgkurva"><p class="sg-tomt">Kurvan kunde inte hämtas just nu. Ett nytt försök görs om en minut.</p></div>`
    : `<div class="sgkurva" aria-busy="true"><div class="vant" role="status" aria-label="Hämtar ${namn.toLowerCase()} för dygnet"></div></div>`);
  if (!c.pkt.length) return `${val}<div class="sgkurva"><p class="sg-tomt">Ingen historik än. Kurvan visas när Home Assistant har sparat timvärden för givaren.</p></div>`;
  return val + linje({ pkt: c.pkt, nu: Number.isFinite(nuV) ? { t: Math.max(c.t, c.pkt.length ? c.pkt[c.pkt.length - 1].t + 1 : 0), v: nuV } : null, enhet, dec, minSpann, ax,
    etikett: `${namn}, 24 h`, kalla: `${k._namn ? k._namn(id) : id} i ${g.namn}`, uppdaterad: c.t });
}

/* ---------- elpris över dygnet (Energi-panelen) ---------- */
// Nord Pool-integrationen (HACS) ger raw_today [{start,end,value}] (kvart eller timme); vi visar timmedel – folk tänker i timmar.
export function elprisTimmar(s, falt = "raw_today") {
  const a = (s && s.attributes) || {}, raw = Array.isArray(a[falt]) ? a[falt] : null; if (!raw || !raw.length) return [];
  const per = new Map();
  for (const r of raw) {
    const t = Date.parse(r.start), v = Number(r.value); if (!Number.isFinite(t) || !Number.isFinite(v)) continue;
    const h0 = Math.floor(t / H) * H, p = per.get(h0) || { t: h0, till: h0 + H, sum: 0, n: 0 }; p.sum += v; p.n++; per.set(h0, p);
  }
  return [...per.values()].sort((a, b) => a.t - b.t).map((p) => ({ t: p.t, till: p.till, v: p.sum / p.n }));
}
// priset i öre/kWh när det är kronor under 2 kr, annars som enheten säger (delas av Energi och vilokortet, V7-11)
export function elprisFmt(s, poster) {
  const a = (s && s.attributes) || {}, u = String(a.unit_of_measurement || a.unit || "SEK/kWh");
  const kr = /SEK|kr/i.test(u) && !/öre|cent/i.test(u) && !a.price_in_cents, ore = kr && Math.max(...poster.map((q) => Math.abs(q.v))) < 2;
  return { fmt: (v) => (!kr ? `${tal(v, 2)} ${u}` : ore ? `${tal(v * 100, 0)} öre/kWh` : `${tal(v, 2)} kr/kWh`),
    axel: (v) => (!kr ? tal(v, 1) : ore ? `${tal(v * 100, 0)} öre` : `${tal(v, 1)} kr`), kort: (v) => (!kr ? tal(v, 2) : ore ? `${tal(v * 100, 0)} öre` : `${tal(v, 2)} kr`) };
}
export const timTxt = tim;
// D8-9: när Nord Pool har publicerat morgondagen (~13:00, tomorrow_valid) väljer chipsen "I dag | I morgon"; dag = "idag" | "morgon"
export const harMorgon = (s) => !!(s && s.attributes && s.attributes.tomorrow_valid !== false && elprisTimmar(s, "raw_tomorrow").length >= 12);
export function elprisKurva(s, namn, dag = "idag") {
  const morgon = dag === "morgon" && harMorgon(s), poster = elprisTimmar(s, morgon ? "raw_tomorrow" : "raw_today"); if (poster.length < 12) return "";
  const a = s.attributes, { fmt, axel } = elprisFmt(s, poster);
  const nuT = Date.now(), nu = morgon ? null : poster.find((q) => nuT >= q.t && nuT < q.till);
  const snitt = poster.reduce((x, q) => x + q.v, 0) / poster.length, ord = morgon ? "i morgon" : "i dag";
  const niva = nu && snitt > 0 ? (nu.v < snitt * 0.8 ? "lågt" : nu.v > snitt * 1.25 ? "högt" : "normalt") : "";
  // den billigaste timmen som är kvar – det man kan agera på (tvätt, disk, laddning); i morgon även den dyraste att undvika
  const kvar = poster.filter((q) => q.till > nuT), sort = kvar.slice().sort((p, q) => p.v - q.v), bill = sort[0], dyr = morgon && sort[sort.length - 1];
  const spann = (q) => `${tim(q.t)}–${tim(q.till)} (${esc(fmt(q.v))})`;
  const val = harMorgon(s) ? `<div class="sgdag" role="group" aria-label="Elpris för">${[["idag", "I dag"], ["morgon", "I morgon"]].map(([v, t]) =>
    `<button type="button" class="chip" data-eldag="${v}" aria-pressed="${(v === "morgon") === morgon}">${t}</button>`).join("")}</div>` : "";
  const rubrik = `${val}<p class="kh">${nu ? `<b>${esc(fmt(nu.v))}</b><span class="niva">nu${niva ? ` · ${niva} för i dag` : ""}</span>` : ""}
    <span>Snitt ${ord} ${esc(fmt(snitt))}${bill && bill !== nu ? ` · billigast${morgon ? "" : " kvar"} ${spann(bill)}` : ""}${dyr ? ` · dyrast ${spann(dyr)}` : ""}</span></p>`;
  const raw = a[morgon ? "raw_tomorrow" : "raw_today"] || [];
  return staplar({ poster, nuT, fmt, axel, rubrik, kalla: `Nord Pool (${namn})`, period: `${ord} 00–24, timmedel${raw.length > 30 ? " av kvartspriser" : ""}, spotpris`,
    etikett: `Elpris ${ord} per timme${nu ? `, nu ${fmt(nu.v)}` : ""}, snitt ${fmt(snitt)}${morgon && bill ? `, billigast ${tim(bill.t)}–${tim(bill.till)}` : ""}` });
}
