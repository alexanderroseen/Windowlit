import { t as tr } from "./lang.js";
import { CRITERION } from "./weather-labels.js";
import { moonPhase, weatherState } from "./weather-state.js";
import { tempC, tempHome } from "./home-units.js";

/** The weather in a word, the same as in the other views, in the language of the home. */
export const condition = (h, state) => (CRITERION[state] ? tr(h, CRITERION[state]) : state);

export function info(h, want) {
  const st = (h && h.states) || {}, e = want && st[want] ? want : Object.keys(st).find((k) => k.startsWith("weather."));
  if (!st[e] || ["unavailable", "unknown"].includes(st[e].state)) return null;
  const s = st[e], a = s.attributes || {}, t = tempHome(h, s, a.temperature);   // temp: in the unit of the home
  return { entity: e, temp: Number.isFinite(t) ? t : null, ...weatherState(s.state, a, tempC(h, s, a.temperature)) };
}
const memo = new Map();

const HOUR = 36e5, DAYS = 10;   // the recorder keeps ten days unless somebody has said otherwise
/** Does snow lie on the ground? l: [{ t, s, temp }] in order, in °C or null. About half a centimetre falls in an hour, and a degree above zero takes a tenth in an hour.
    Snow that fell in the last day counts at once, and older snow until it has had time to melt. */
export function snowLies(l, now = Date.now()) {
  let pack = 0, fresh = 0, temp = null;
  l.forEach((x, i) => {
    const to = Math.min(now, i + 1 < l.length ? l[i + 1].t : now), h = Math.max(0, to - x.t) / HOUR; if (Number.isFinite(x.temp)) temp = x.temp;
    if (/^snowy/.test(x.s)) { pack = Math.min(30, pack + h * (x.s === "snowy" ? 0.5 : 0.15)); fresh += Math.max(0, to - Math.max(x.t, now - 24 * HOUR)) / HOUR; }
    else if (temp > 0) pack = Math.max(0, pack - 0.1 * temp * h);
  });
  return fresh >= 0.5 || pack >= 1;
}
/** What an entity says about snow: true, false, or null when it does not answer. A share or a depth counts from a fifth of the ground or one centimetre. */
export function snowSaid(x) {
  const s = String(x?.state ?? "").toLowerCase(), n = Number(s), u = x?.attributes?.unit_of_measurement; if (!s || s === "unknown" || s === "unavailable") return null;
  if (s === "on" || s === "true") return true; if (s === "off" || s === "false") return false;
  return Number.isFinite(n) ? n >= ({ "%": 20, mm: 10, m: 0.01, in: 0.4 }[u] ?? 1) : null;
}
/** Asked again once an hour. null: nobody knows. */
export function snowCover(h, e) {
  const m = memo.get(e); if (m && Date.now() - m.t < HOUR) return m.p;
  const p = (async () => {
    try {
      const r = await h.callWS({ type: "history/history_during_period", start_time: new Date(Date.now() - DAYS * 24 * HOUR).toISOString(), entity_ids: [e], minimal_response: false, no_attributes: false, significant_changes_only: false });
      let a = {}; return snowLies(((r && r[e]) || []).map((x) => { a = x.a || x.attributes || a; return { t: x.lu ? x.lu * 1e3 : Date.parse(x.last_updated || x.last_changed), s: x.s ?? x.state ?? "", temp: tempC(h, { attributes: a }, a.temperature) }; }));
    } catch { memo.delete(e); return null; }
  })();
  memo.set(e, { t: Date.now(), p }); return p;
}
export { moonPhase };


export function layers(w, mode, phase) {
  const moon = phase != null && (mode === "night" || mode === "evening") ? moonSvg(phase) : "";   // null: a plan has no sky, and its compass sits there
  if (!w) return moon;
  return `${w.cloud ? `<span class="wx wx-moln" style="opacity:${(w.cloud * 0.55).toFixed(2)}"></span>` : ""}${w.fog ? `<span class="wx wx-dimma"></span>` : ""}${w.frost ? `<span class="wx wx-frost"></span>` : ""}${moon}`;
}
function moonSvg(p) {
  const lit = 1 - Math.abs(0.5 - p) * 2, dx = (p < 0.5 ? -1 : 1) * lit * 18;
  return `<svg class="wx wx-mane" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="8" style="fill:var(--sg-wx-mane,#e8ecf4)"/><circle cx="${(10 + dx).toFixed(1)}" cy="10" r="8" style="fill:var(--sg-wx-mane-skugga,#0b0e14)"/></svg>`;
}

export function particles(cv, kind, low) {
  const c = cv.getContext("2d"), W = (cv.width = cv.clientWidth || 300), H = (cv.height = cv.clientHeight || 200);
  const n = low ? 0 : Math.min(150, Math.round((W * H) / 1800)), P = Array.from({ length: n }, () => ({ x: Math.random() * W, y: Math.random() * H, v: kind === "snow" ? 0.6 + Math.random() : 5 + Math.random() * 4, r: kind === "snow" ? 1 + Math.random() * 1.6 : 1 }));
  cv.classList.toggle("sno", kind === "snow"); const col = getComputedStyle(cv).color;
  let run = true, vis = true, last = 0; const io = typeof IntersectionObserver === "function" ? new IntersectionObserver((e) => { vis = e[0].isIntersecting; }) : null; if (io) io.observe(cv);
  const f = (t) => {
    if (!run) return; requestAnimationFrame(f); if (!vis || document.hidden || t - last < 33) return; last = t; c.clearRect(0, 0, W, H); c.fillStyle = c.strokeStyle = col;
    for (const p of P) { p.y += p.v; p.x += kind === "snow" ? Math.sin(p.y / 20) * 0.4 : -1; if (p.y > H) { p.y = -4; p.x = Math.random() * W; } c.beginPath(); if (kind === "snow") { c.arc(p.x, p.y, p.r, 0, 6.3); c.fill(); } else { c.moveTo(p.x, p.y); c.lineTo(p.x - 1.5, p.y + 8); c.stroke(); } }
  };
  if (n) requestAnimationFrame(f);
  return () => { run = false; if (io) io.disconnect(); };
}
