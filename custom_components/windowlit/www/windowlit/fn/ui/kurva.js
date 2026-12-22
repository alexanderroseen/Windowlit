import { minorUnit } from "../lang-terms.js";









export const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
export const number = (v, d = 1) => { const f = Math.pow(10, d); return String(Math.round(v * f) / f).replace(".", ",").replace("-", "−"); };
export const kl = (t) => new Date(t).toLocaleTimeString("sv-SE", { hour: "2-digit", minute: "2-digit" });
const tim = (t) => String(new Date(t).getHours()).padStart(2, "0");
const H = 3600e3, TTL = 10 * 60e3, X = ':host([data-design="2"])';

export const CURVE_CSS = `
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
  ${X} .sgkurva .yta.st{margin-top:20px}   
  ${X} .sgkurva .stap{position:absolute;inset:0;display:flex;gap:2px;align-items:stretch}
  ${X} .sgkurva .stap>span{flex:1 1 0;position:relative;min-width:0}
  ${X} .sgkurva .stap>span:hover{background:var(--sg-yta-svag)}
  ${X} .sgkurva .stap i{position:absolute;left:12%;right:12%;max-width:24px;margin:0 auto;background:var(--sg-text-gra);border-radius:var(--sg-r-xs,4px) 4px 0 0}
  ${X} .sgkurva .stap i.neg{border-radius:0 0 4px 4px}
  ${X} .sgkurva .stap .nu i{background:var(--sg-ljus-pa)}
  ${X} .sgkurva .stap .nu::after{content:"now";position:absolute;left:50%;top:-16px;transform:translateX(-50%);font-size:var(--sg-fs-s);color:var(--sg-text)}
  ${X} .sgkurva .xa{display:flex;justify-content:space-between;margin:4px 34px 0 0;font-size:var(--sg-fs-s);color:var(--sg-text-gra);font-variant-numeric:tabular-nums}
  ${X} .sgkurva .kalla{margin:6px 0 0;font-size:var(--sg-fs-s);color:var(--sg-text-gra)}
  ${X} .sgkurva details{margin-top:4px}
  ${X} .sgkurva summary{min-height:44px;display:flex;align-items:center;cursor:pointer;color:var(--sg-text-2)}
  ${X} .sgkurva summary:focus-visible{outline:2px solid var(--sg-fokus);outline-offset:2px;border-radius:var(--sg-r-s,6px)}
  ${X} .sgkurva table{border-collapse:collapse;font-variant-numeric:tabular-nums}
  ${X} .sgkurva td,${X} .sgkurva th{padding:2px 12px 2px 0;text-align:left;font-weight:400}
  ${X} .sgdag{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0 8px}   
  ${X} .sgdag .chip{min-height:44px;min-width:44px;padding:0 16px;font:inherit;color:var(--sg-text);cursor:pointer}
  ${X} .sgdag .chip[aria-pressed=true]{color:var(--sg-aktiv-text)}
  ${X} .sgdag .chip:focus-visible{outline:2px solid var(--sg-fokus);outline-offset:2px}
  ${X} .sgkurva .sg-tomt,${X} .sgkurva .vant{margin:4px 0;color:var(--sg-text-gra)}
  ${X} .sgkurva .vant{height:84px;border-radius:var(--sg-r-m,8px);background:var(--sg-yta-svag)}
  @media (prefers-reduced-motion:no-preference){${X} .sgkurva .yta{animation:sgkurvin .3s var(--sg-ease-ut,ease-out)}}
  @keyframes sgkurvin{from{opacity:0}to{opacity:1}}
`;


const CACHE = new Map();
export function fullDayStatistics(h, id, done) {
  const c = CACHE.get(id), now = Date.now();
  if (c && (c.promise || now - c.t < TTL)) return c;
  const entry = { t: now, pkt: c && c.pkt, error: null, promise: null };
  CACHE.set(id, entry);
  entry.promise = h.callWS({ type: "recorder/statistics_during_period", start_time: new Date(Math.floor(now / H) * H - 24 * H).toISOString(),
    statistic_ids: [id], period: "hour", types: ["mean", "min", "max"] })
    .then((r) => { entry.pkt = ((r && r[id]) || []).map((x) => ({ t: typeof x.start === "number" ? x.start : Date.parse(x.start), v: x.mean, min: x.min, max: x.max }))
      .filter((x) => Number.isFinite(x.t) && Number.isFinite(x.v)); entry.t = Date.now(); },
      (e) => { console.warn("sg-hus-3d: the curve could not be fetched", e); entry.error = e; entry.t = Date.now() - TTL + 60e3; })
    .finally(() => { entry.promise = null; if (done) done(); });
  return entry;
}


export function line({ pkt, now, device = "°C", dec = 1, label, source, updatedOn, period = "last 24 h, hourly mean", minSpanWidth = 2, ax = "°", ref = null }) {
  const p = pkt.slice(); if (now && Number.isFinite(now.v)) p.push(now);
  if (p.length < 2) return `<p class="sg-tomt">Not enough history yet. The curve fills in during the day.</p>`;
  const t0 = p[0].t, t1 = p[p.length - 1].t, out = ((ref && ref.pkt) || []).filter((q) => q.t >= t0 && q.t <= t1);
  const vs = [...p, ...out].map((x) => x.v);
  let lo = Math.min(...vs), hi = Math.max(...vs);
  const middle = (lo + hi) / 2, spanWidth = Math.max(minSpanWidth, hi - lo);
  const run = minSpanWidth >= 100 ? 50 : 1; lo = Math.floor((middle - spanWidth / 2 - 0.25 * run) / run) * run; hi = Math.ceil((middle + spanWidth / 2 + 0.25 * run) / run) * run;
  const x = (t) => ((t - t0) / Math.max(1, t1 - t0)) * 300, y = (v) => 100 - ((v - lo) / (hi - lo)) * 100;
  const d = p.map((q, i) => `${i ? "L" : "M"}${x(q.t).toFixed(1)},${y(q.v).toFixed(1)}`).join("");
  const mn = p.reduce((a, b) => (b.v < a.v ? b : a)), mx = p.reduce((a, b) => (b.v > a.v ? b : a)), last = p[p.length - 1];
  const f = (v) => `${number(v, dec)} ${device}`;
  const summary = `Lowest ${f(mn.v)} kl ${kl(mn.t)} · at most ${f(mx.v)} kl ${kl(mx.t)}`;
  const xa = [0, 6, 12, 18].map((i) => t0 + ((t1 - t0) * i) / 24).map((t) => `<span>${tim(t)}</span>`).join("") + `<span>now</span>`;
  return `<figure class="sgkurva" aria-label="${esc(label)}: ${esc(summary)}">
    <p class="kh"><span>${esc(label)}</span><span>${esc(summary)}</span></p>
    <div class="yta" aria-hidden="true"><svg viewBox="0 0 300 100" preserveAspectRatio="none" focusable="false">
      <line class="grid" x1="0" x2="300" y1="0" y2="0"/><line class="grid" x1="0" x2="300" y1="100" y2="100"/>
      <path class="ytf" d="${d}L300,100L0,100Z"/><path class="lin" d="${d}"/>${out.length > 1 ? `<path class="refl" fill="none" stroke="currentColor" stroke-width="1" stroke-dasharray="4 3" vector-effect="non-scaling-stroke" d="${out.map((q, i) => `${i ? "L" : "M"}${x(q.t).toFixed(1)},${y(q.v).toFixed(1)}`).join("")}"/>` : ""}</svg>
      <span class="yl" style="top:0">${number(hi, 0)}${ax}</span><span class="yl" style="top:100%">${number(lo, 0)}${ax}</span>
      <span class="prick" style="left:${(x(last.t) / 3).toFixed(2)}%;top:${y(last.v).toFixed(2)}%"></span>
      <div class="traff">${p.map((q) => `<span title="${esc(`kl ${kl(q.t)}: ${f(q.v)}`)}"></span>`).join("")}</div></div>
    <div class="xa" aria-hidden="true">${xa}</div>
    <figcaption class="kalla">${out.length > 1 ? `Dashed line: ${esc(ref.label)} (now ${f(out[out.length - 1].v)}) · ` : ""}Source: ${esc(source)} · ${esc(period)}${updatedOn ? ` · updated ${kl(updatedOn)}` : ""}</figcaption>
    <details><summary>Show as table</summary><table><thead><tr><th scope="col">Hour</th><th scope="col">${esc(label)}</th></tr></thead><tbody>
      ${p.map((q) => `<tr><td>${q === now ? "now" : kl(q.t)}</td><td>${f(q.v)}</td></tr>`).join("")}</tbody></table></details></figure>`;
}


export function bars({ poster, nowT = Date.now(), fmt, axisLine, heading, source, period, label }) {
  if (!poster.length) return "";
  const vs = poster.map((x) => x.v), lo = Math.min(0, ...vs), hi = Math.max(0, ...vs), sp = hi - lo || 1;
  const y = (v) => ((hi - v) / sp) * 100, y0 = y(0);
  const st = poster.map((q) => {
    const now = nowT >= q.t && nowT < q.to, top = q.v >= 0 ? y(q.v) : y0, h = Math.max(q.v === 0 ? 0 : 1.5, Math.abs(y(q.v) - y0));
    return `<span${now ? ` class="nu"` : ""} title="${esc(`${tim(q.t)}–${tim(q.to)}: ${fmt(q.v)}`)}"><i${q.v < 0 ? ` class="neg"` : ""} style="top:${top.toFixed(2)}%;height:${h.toFixed(2)}%"></i></span>`;
  }).join("");
  const xa = [0, 6, 12, 18].map((i) => poster[Math.min(poster.length - 1, Math.round((i * poster.length) / 24))]).map((q) => `<span>${tim(q.t)}</span>`).join("") + `<span>24</span>`;
  return `<figure class="sgkurva" aria-label="${esc(label)}">
    ${heading}
    <div class="yta st" aria-hidden="true"><svg viewBox="0 0 300 100" preserveAspectRatio="none" focusable="false">
      <line class="grid" x1="0" x2="300" y1="0" y2="0"/><line class="noll" x1="0" x2="300" y1="${y0.toFixed(2)}" y2="${y0.toFixed(2)}"/></svg>
      <span class="yl" style="top:0">${esc(axisLine(hi))}</span><span class="yl" style="top:${y0.toFixed(2)}%">0</span>${lo < 0 ? `<span class="yl" style="top:100%">${esc(axisLine(lo))}</span>` : ""}
      <div class="stap">${st}</div></div>
    <div class="xa" aria-hidden="true">${xa}</div>
    <figcaption class="kalla">Source: ${esc(source)} · ${esc(period)}</figcaption>
    <details><summary>Show as table</summary><table><thead><tr><th scope="col">Hour</th><th scope="col">Price</th></tr></thead><tbody>
      ${poster.map((q) => `<tr${nowT >= q.t && nowT < q.to ? ` aria-current="time"` : ""}><td>${tim(q.t)}–${tim(q.to)}${nowT >= q.t && nowT < q.to ? " (now)" : ""}</td><td>${esc(fmt(q.v))}</td></tr>`).join("")}</tbody></table></details></figure>`;
}




const MEASURE = { temp: ["Temperature", "°C", 1, 2, "°"], moisture: ["Humidity", "%", 0, 10, "%"], co2: ["CO₂", "ppm", 0, 200, ""] };

export const outdoorSensor = (k, roomId) => {
  const c = k._config || {}, d = k._data || {}, id = c.outdoor_sensor || c.utegivare || d.outdoor_sensor;
  return typeof id === "string" && id.startsWith("sensor.") && id !== roomId ? id : null;
};
export function curveRoom(k, g, draw, air = []) {
  if (!g) return "";
  const dc = (id) => { const s = k._stat && k._stat(id); return s && s.attributes && s.attributes.device_class; };
  const types = [["temp", g.temp], ["moisture", air.find((id) => dc(id) === "humidity")], ["co2", air.find((id) => dc(id) === "carbon_dioxide")]].filter((t) => t[1]);
  if (!types.length) return "";
  const [type, id] = types.find((t) => t[0] === k._curveType) || types[0], [nameLabel, device, dec, minSpanWidth, ax] = MEASURE[type];
  const choice = types.length > 1 ? `<div class="sgdag" role="group" aria-label="Curve over the day">${types.map(([v]) =>
    `<button type="button" class="chip" data-act="kurva" data-typ="${v}" data-key="kv-${v}" aria-pressed="${v === type}">${MEASURE[v][0]}</button>`).join("")}</div>` : "";
  const h = k._hassLive || k._hass, can = k._hass && k._hass.can;
  if (can && can.statistics === false) return `${choice}<div class="sgkurva"><p class="sg-tomt">${nameLabel} over the day is included with Home Assistant.</p></div>`;
  if (k._timeT != null) return "";
  if (!h || !h.callWS) return "";
  const c = fullDayStatistics(h, id, draw), s = k._stat && k._stat(id), nowV = s ? parseFloat(s.state) : NaN;
  if (!c.pkt) return choice + (c.error ? `<div class="sgkurva"><p class="sg-tomt">The curve could not be fetched right now. A new attempt is made in a minute.</p></div>`
    : `<div class="sgkurva" aria-busy="true"><div class="vant" role="status" aria-label="Fetching ${nameLabel.toLowerCase()} for the day"></div></div>`);
  if (!c.pkt.length) return `${choice}<div class="sgkurva"><p class="sg-tomt">No history yet. The curve is shown when Home Assistant has saved hourly values for the sensor.</p></div>`;
  const outId = type === "temp" && outdoorSensor(k, id), o = outId ? fullDayStatistics(h, outId, draw) : null;
  return choice + line({ ref: o && o.pkt ? { pkt: o.pkt, label: k._name ? k._name(outId) : outId } : null, pkt: c.pkt, now: Number.isFinite(nowV) ? { t: Math.max(c.t, c.pkt.length ? c.pkt[c.pkt.length - 1].t + 1 : 0), v: nowV } : null, device, dec, minSpanWidth, ax,
    label: `${nameLabel}, 24 h`, source: `${k._name ? k._name(id) : id} i ${g.nameLabel}`, updatedOn: c.t });
}



export function powerPriceHours(s, field = "raw_today") {
  const a = (s && s.attributes) || {}, raw = Array.isArray(a[field]) ? a[field] : null; if (!raw || !raw.length) return [];
  const per = new Map();
  for (const r of raw) {
    const t = Date.parse(r.start), v = Number(r.value); if (!Number.isFinite(t) || !Number.isFinite(v)) continue;
    const h0 = Math.floor(t / H) * H, p = per.get(h0) || { t: h0, to: h0 + H, sum: 0, n: 0 }; p.sum += v; p.n++; per.set(h0, p);
  }
  return [...per.values()].sort((a, b) => a.t - b.t).map((p) => ({ t: p.t, to: p.to, v: p.sum / p.n }));
}

export function powerPriceFmt(s, poster) {
  const a = (s && s.attributes) || {}, u = String(a.unit_of_measurement || a.unit || "SEK/kWh");
  const kr = /SEK|kr/i.test(u) && !/öre|cent/i.test(u) && !a.price_in_cents, ore = kr && Math.max(...poster.map((q) => Math.abs(q.v))) < 2;
  return { fmt: (v) => (!kr ? `${number(v, 2)} ${u}` : ore ? `${number(v * 100, 0)} ${minorUnit}/kWh` : `${number(v, 2)} kr/kWh`),
    axisLine: (v) => (!kr ? number(v, 1) : ore ? `${number(v * 100, 0)} ${minorUnit}` : `${number(v, 1)} kr`), card: (v) => (!kr ? number(v, 2) : ore ? `${number(v * 100, 0)} ${minorUnit}` : `${number(v, 2)} kr`) };
}
export const timTxt = tim;

export const hasMorning = (s) => !!(s && s.attributes && s.attributes.tomorrow_valid !== false && powerPriceHours(s, "raw_tomorrow").length >= 12);
export function powerPriceCurve(s, nameLabel, day = "today") {
  const morning = day === "morgon" && hasMorning(s), poster = powerPriceHours(s, morning ? "raw_tomorrow" : "raw_today"); if (poster.length < 12) return "";
  const a = s.attributes, { fmt, axisLine } = powerPriceFmt(s, poster);
  const nowT = Date.now(), now = morning ? null : poster.find((q) => nowT >= q.t && nowT < q.to);
  const section = poster.reduce((x, q) => x + q.v, 0) / poster.length, word = morning ? "tomorrow" : "today";
  const level = now && section > 0 ? (now.v < section * 0.8 ? "low" : now.v > section * 1.25 ? "high" : "normal") : "";

  const remaining = poster.filter((q) => q.to > nowT), sort = remaining.slice().sort((p, q) => p.v - q.v), bill = sort[0], expensive = morning && sort[sort.length - 1];
  const spanWidth = (q) => `${tim(q.t)}–${tim(q.to)} (${esc(fmt(q.v))})`;
  const choice = hasMorning(s) ? `<div class="sgdag" role="group" aria-label="Electricity price for">${[["today", "Today"], ["morgon", "Tomorrow"]].map(([v, t]) =>
    `<button type="button" class="chip" data-eldag="${v}" aria-pressed="${(v === "morgon") === morning}">${t}</button>`).join("")}</div>` : "";
  const heading = `${choice}<p class="kh">${now ? `<b>${esc(fmt(now.v))}</b><span class="niva">now${level ? ` · ${level} for today` : ""}</span>` : ""}
    <span>Average ${word} ${esc(fmt(section))}${bill && bill !== now ? ` · ${morning ? "cheapest" : "cheapest remaining"} ${spanWidth(bill)}` : ""}${expensive ? ` · most expensive ${spanWidth(expensive)}` : ""}</span></p>`;
  const raw = a[morning ? "raw_tomorrow" : "raw_today"] || [];
  return bars({ poster, nowT, fmt, axisLine, heading, source: `Nord Pool (${nameLabel})`, period: `${word} 00–24, hourly average${raw.length > 30 ? " of 15-minute prices" : ""}, spot price`,
    label: `Electricity price ${word} per hour${now ? `, now ${fmt(now.v)}` : ""}, average ${fmt(section)}${morning && bill ? `, cheapest ${tim(bill.t)}–${tim(bill.to)}` : ""}` });
}
