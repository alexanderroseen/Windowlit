import { minorUnit } from "../lang-terms.js";
import { say } from "../lang.js";
import { esc, number, tim } from "./kurva.js";

const H = 3600e3;

export function bars({ poster, nowT = Date.now(), fmt, axisLine, heading, source, period, label }) {
  if (!poster.length) return "";
  const vs = poster.map((x) => x.v), lo = Math.min(0, ...vs), hi = Math.max(0, ...vs), sp = hi - lo || 1;
  const y = (v) => ((hi - v) / sp) * 100, y0 = y(0);
  const st = poster.map((q) => {
    const now = nowT >= q.t && nowT < q.to, top = q.v >= 0 ? y(q.v) : y0, h = Math.max(q.v === 0 ? 0 : 1.5, Math.abs(y(q.v) - y0));
    return `<span${now ? ` class="nu" data-now="${esc(say("now"))}"` : ""} title="${esc(`${tim(q.t)}–${tim(q.to)}: ${fmt(q.v)}`)}"><i${q.v < 0 ? ` class="neg"` : ""} style="top:${top.toFixed(2)}%;height:${h.toFixed(2)}%"></i></span>`;
  }).join("");
  const xa = [0, 6, 12, 18].map((i) => poster[Math.min(poster.length - 1, Math.round((i * poster.length) / 24))]).map((q) => `<span>${tim(q.t)}</span>`).join("") + `<span>24</span>`;
  return `<figure class="sgkurva" aria-label="${esc(label)}">
    ${heading}
    <div class="yta st" aria-hidden="true"><svg viewBox="0 0 300 100" preserveAspectRatio="none" focusable="false">
      <line class="grid" x1="0" x2="300" y1="0" y2="0"/><line class="noll" x1="0" x2="300" y1="${y0.toFixed(2)}" y2="${y0.toFixed(2)}"/></svg>
      <span class="yl" style="top:0">${esc(axisLine(hi))}</span><span class="yl" style="top:${y0.toFixed(2)}%">0</span>${lo < 0 ? `<span class="yl" style="top:100%">${esc(axisLine(lo))}</span>` : ""}
      <div class="stap">${st}</div></div>
    <div class="xa" aria-hidden="true">${xa}</div>
    <figcaption class="kalla">${esc(say("Source: {a}", { a: source }))} · ${esc(period)}</figcaption>
    <details><summary>Show as table</summary><table><thead><tr><th scope="col">Hour</th><th scope="col">Price</th></tr></thead><tbody>
      ${poster.map((q) => `<tr${nowT >= q.t && nowT < q.to ? ` aria-current="time"` : ""}><td>${tim(q.t)}–${tim(q.to)}${nowT >= q.t && nowT < q.to ? ` ${esc(say("(now)"))}` : ""}</td><td>${esc(fmt(q.v))}</td></tr>`).join("")}</tbody></table></details></figure>`;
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
export const hasMorning = (s) => !!(s && s.attributes && s.attributes.tomorrow_valid !== false && powerPriceHours(s, "raw_tomorrow").length >= 12);
export function powerPriceCurve(s, nameLabel, day = "today") {
  const morning = day === "morgon" && hasMorning(s), poster = powerPriceHours(s, morning ? "raw_tomorrow" : "raw_today"); if (poster.length < 12) return "";
  const a = s.attributes, { fmt, axisLine } = powerPriceFmt(s, poster);
  const nowT = Date.now(), now = morning ? null : poster.find((q) => nowT >= q.t && nowT < q.to);
  const section = poster.reduce((x, q) => x + q.v, 0) / poster.length, word = say(morning ? "tomorrow" : "today");
  const level = now && section > 0 ? (now.v < section * 0.8 ? "low" : now.v > section * 1.25 ? "high" : "normal") : "";

  const remaining = poster.filter((q) => q.to > nowT), sort = remaining.slice().sort((p, q) => p.v - q.v), bill = sort[0], expensive = morning && sort[sort.length - 1];
  const spanWidth = (q) => `${tim(q.t)}–${tim(q.to)} (${esc(fmt(q.v))})`;
  const choice = hasMorning(s) ? `<div class="sgdag" role="group" aria-label="Electricity price for">${[["today", "Today"], ["morgon", "Tomorrow"]].map(([v, t]) =>
    `<button type="button" class="chip" data-eldag="${v}" aria-pressed="${(v === "morgon") === morning}">${t}</button>`).join("")}</div>` : "";
  const heading = `${choice}<p class="kh">${now ? `<b>${esc(fmt(now.v))}</b><span class="niva">${say("now")}${level ? ` · ${say(level === "low" ? "low for today" : level === "high" ? "high for today" : "normal for today")}` : ""}</span>` : ""}
    <span>${say("Average {a} {b}", { a: word, b: esc(fmt(section)) })}${bill && bill !== now ? ` · ${say(morning ? "cheapest {a}" : "cheapest remaining {a}", { a: spanWidth(bill) })}` : ""}${expensive ? ` · ${say("most expensive {a}", { a: spanWidth(expensive) })}` : ""}</span></p>`;
  const raw = a[morning ? "raw_tomorrow" : "raw_today"] || [];
  return bars({ poster, nowT, fmt, axisLine, heading, source: `Nord Pool (${nameLabel})`, period: `${word} 00–24, ${say(raw.length > 30 ? "hourly average of 15-minute prices" : "hourly average")}, ${say("spot price")}`,
    label: `${say("Electricity price {a} per hour", { a: word })}${now ? `, ${say("now")} ${fmt(now.v)}` : ""}, ${say("average {a}", { a: fmt(section) })}${morning && bill ? `, ${say("cheapest {a}", { a: `${tim(bill.t)}–${tim(bill.to)}` })}` : ""}` });
}
