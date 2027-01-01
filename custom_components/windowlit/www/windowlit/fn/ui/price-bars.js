import { bindStrip, stripHtml, timeKey, timeWords } from "../time-strip.js";
import { midnight } from "../night-hours.js";
import { priceStops } from "../system/price-list.js";
import { kronor } from "../lang-terms.js";
import { say } from "../lang.js";
import { inQuarters, isSpot, listNote, priceHours, sourceName, unitText } from "../system/price-list.js";
import { esc, number, tim } from "./kurva.js";

export function bars({ poster, nowT = Date.now(), fmt, axisLine, heading, source, period, label, strip = "" }) {
  if (!poster.length) return "";
  const vs = poster.map((x) => x.v), lo = Math.min(0, ...vs), hi = Math.max(0, ...vs), sp = hi - lo || 1;
  const y = (v) => ((hi - v) / sp) * 100, y0 = y(0);
  const st = poster.map((q) => {
    if (q.v == null) return "<span></span>";
    const now = nowT >= q.t && nowT < q.to, top = q.v >= 0 ? y(q.v) : y0, h = Math.max(q.v === 0 ? 0 : 1.5, Math.abs(y(q.v) - y0));
    return `<span${now ? ` class="nu" data-now="${esc(say("now"))}"` : ""} title="${esc(`${tim(q.t)}–${tim(q.to)}: ${fmt(q.v)}`)}"><i${q.v < 0 ? ` class="neg"` : ""} style="top:${top.toFixed(2)}%;height:${h.toFixed(2)}%"></i></span>`;
  }).join("");
  const xa = [0, 6, 12, 18].map((i) => poster[Math.min(poster.length - 1, Math.round((i * poster.length) / 24))]).map((q) => `<span>${tim(q.t)}</span>`).join("") + `<span>${tim(poster[poster.length - 1].to, true)}</span>`;
  return `<figure class="sgkurva" aria-label="${esc(label)}">
    ${heading}
    <div class="yta st" aria-hidden="true"><svg viewBox="0 0 300 100" preserveAspectRatio="none" focusable="false">
      <line class="grid" x1="0" x2="300" y1="0" y2="0"/><line class="noll" x1="0" x2="300" y1="${y0.toFixed(2)}" y2="${y0.toFixed(2)}"/></svg>
      <span class="yl" style="top:0">${esc(axisLine(hi))}</span><span class="yl" style="top:${y0.toFixed(2)}%">0</span>${lo < 0 ? `<span class="yl" style="top:100%">${esc(axisLine(lo))}</span>` : ""}
      <div class="stap">${st}</div></div>
    <div class="xa" aria-hidden="true">${xa}</div>${strip}
    <figcaption class="kalla">${esc(say("Source: {a}", { a: source }))} · ${esc(period)}</figcaption>
    <details><summary>Show as table</summary><table><thead><tr><th scope="col">Hour</th><th scope="col">Price</th></tr></thead><tbody>
      ${poster.map((q) => `<tr${nowT >= q.t && nowT < q.to ? ` aria-current="time"` : ""}><td>${tim(q.t)}–${tim(q.to)}${nowT >= q.t && nowT < q.to ? ` ${esc(say("(now)"))}` : ""}</td><td>${q.v == null ? "—" : esc(fmt(q.v))}</td></tr>`).join("")}</tbody></table></details></figure>`;
}

export function powerPriceFmt(s, poster, h) {
  const a = (s && s.attributes) || {}, u = unitText(h, s);
  const kr = !a.price_in_cents && kronor(u, ((h && h.config) || {}).currency), ore = kr && Math.max(...poster.map((q) => Math.abs(q.v))) < 2;
  return { fmt: (v) => (!kr ? `${number(v, 2)} ${u}`.trim() : ore ? `${number(v * 100, 0)} ${kr.minor}/kWh` : `${number(v, 2)} kr/kWh`),
    axisLine: (v) => (!kr ? number(v, 1) : ore ? `${number(v * 100, 0)} ${kr.minor}` : `${number(v, 1)} kr`), card: (v) => (!kr ? number(v, 2) : ore ? `${number(v * 100, 0)} ${kr.minor}` : `${number(v, 2)} kr`) };
}
export function priceTrack(h, s, day, now, fmt, poster = priceHours(h, s, day, now)) {
  const zone = h?.config?.time_zone, n = day === "tomorrow" ? 1 : 0;
  const from = midnight(now, n, zone), end = midnight(now, n + 1, zone);
  const hours = new Map(poster.map(q => [q.t, q])), quarters = priceStops(h, s, day, now);
  const slots = [], labels = [], step = quarters.size ? 900000 : 3600000;
  let index = 0;
  for (let t = from; t < end; t += step) {
    if ((t - from) % 3600000 === 0) slots.push(hours.get(t) || { t, to: t + 3600000, v: null });
    const v = quarters.size ? quarters.get(t) : hours.get(t)?.v;
    const { clock, phase } = timeWords(h, t, null, end - from > 86400000);
    if (t <= now && now < t + step) index = labels.length;
    labels.push([clock, phase, v == null ? say("no value") : fmt(v), t <= now && now < t + step && say("now")].filter(Boolean).join(" · "));
  }
  return { slots, labels, index };
}

export function wirePrice(root, h, s, day) {
  const range = root.querySelector(".daystrip");
  if (!range) return;
  const which = day === "morgon" && hasMorning(s, h) ? "tomorrow" : "today";
  const poster = priceHours(h, s, which);
  const { labels, slots } = priceTrack(h, s, which, Date.now(), powerPriceFmt(s, poster, h).fmt, poster);
  bindStrip(range, i => {
    range.setAttribute("aria-valuenow", i);
    range.setAttribute("aria-valuetext", labels[i]);
    root.querySelector("output").textContent = labels[i];
    const hour = Math.floor(i / (labels.length / slots.length));
    root.querySelectorAll(".stap>span").forEach((e, n) => e.classList.toggle("on", n === hour));
  }, (key, v, max, step) => timeKey(key, v, max, step, labels.length / slots.length));
}

export const hasMorning = (s, h) => priceHours(h, s, "tomorrow").length >= 12;
export function powerPriceCurve(s, nameLabel, day = "today", h = null) {
  const morning = day === "morgon" && hasMorning(s, h), which = morning ? "tomorrow" : "today", poster = priceHours(h, s, which), note = poster.length ? "" : listNote(h, s); if (poster.length < 12) return note && `<p class="kalla">${esc(note)}</p>`;
  const { fmt, axisLine } = powerPriceFmt(s, poster, h);
  const nowT = Date.now(), now = morning ? null : poster.find((q) => nowT >= q.t && nowT < q.to);
  const section = poster.reduce((x, q) => x + q.v, 0) / poster.length, word = say(morning ? "tomorrow" : "today");
  const level = now && section > 0 ? (now.v < section * 0.8 ? "low" : now.v > section * 1.25 ? "high" : "normal") : "";

  const remaining = poster.filter((q) => q.to > nowT), sort = remaining.slice().sort((p, q) => p.v - q.v), bill = sort[0], expensive = morning && sort[sort.length - 1];
  const spanWidth = (q) => `${tim(q.t)}–${tim(q.to)} (${esc(fmt(q.v))})`;
  const choice = hasMorning(s, h) ? `<div class="sgdag" role="group" aria-label="Electricity price for">${[["today", "Today"], ["morgon", "Tomorrow"]].map(([v, t]) =>
    `<button type="button" class="chip" data-eldag="${v}" aria-pressed="${(v === "morgon") === morning}">${t}</button>`).join("")}</div>` : "";
  const heading = `${choice}<p class="kh">${now ? `<b>${esc(fmt(now.v))}</b><span class="niva">${say("now")}${level ? ` · ${say(level === "low" ? "low for today" : level === "high" ? "high for today" : "normal for today")}` : ""}</span>` : ""}
    <span>${say("Average {a} {b}", { a: word, b: esc(fmt(section)) })}${bill && bill !== now ? ` · ${say(morning ? "cheapest {a}" : "cheapest remaining {a}", { a: spanWidth(bill) })}` : ""}${expensive ? ` · ${say("most expensive {a}", { a: spanWidth(expensive) })}` : ""}</span></p>`;
  const { slots, labels, index } = priceTrack(h, s, which, nowT, fmt, poster);
  const strip = stripHtml(h, esc(say("Price per hour")), labels.length - 1, index, esc(labels[index]), slots[0].t, slots.at(-1).to, [], 1, true)
    + `<output>${esc(labels[index])}</output>`;
  return bars({ poster: slots, strip, nowT, fmt, axisLine, heading, source: sourceName(h, s, nameLabel), period: `${word} ${tim(poster[0].t)}–${tim(poster[poster.length - 1].to, true)}, ${say(inQuarters(h, s, which) ? "hourly average of 15-minute prices" : "hourly average")}${isSpot(h, s) ? `, ${say("spot price")}` : ""}`,
    label: `${say("Electricity price {a} per hour", { a: word })}${now ? `, ${say("now")} ${fmt(now.v)}` : ""}, ${say("average {a}", { a: fmt(section) })}${morning && bill ? `, ${say("cheapest {a}", { a: `${tim(bill.t)}–${tim(bill.to)}` })}` : ""}` });
}
