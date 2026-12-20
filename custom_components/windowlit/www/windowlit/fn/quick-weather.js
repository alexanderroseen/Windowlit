


export const COND = { "clear-night": ["Done", "Clear"], cloudy: ["Overcast", "Cloudy"], exceptional: ["Unusual weather", "Exceptional weather"], fog: ["Fog", "Fog"], hail: ["Hail", "Hail"], lightning: ["Thunder", "Thunder"], "lightning-rainy": ["Thunder and rain", "Thunder and rain"], partlycloudy: ["Partly cloudy", "Partly cloudy"], pouring: ["Downpour", "Pouring rain"], rainy: ["Rain", "Rain"], snowy: ["Snowfall", "Snowfall"], "snowy-rainy": ["Sleet", "Sleet"], sunny: ["Sun", "Sunny"], windy: ["Windy", "Windy"], "windy-variant": ["Windy and cloudy", "Windy and cloudy"] };
const PRECIP = { rainy: "rain", pouring: "rain", "lightning-rainy": "rain", hail: "rain", snowy: "snow", "snowy-rainy": "snow" };
const CLOUD = { cloudy: 0.9, fog: 0.9, rainy: 0.85, pouring: 0.95, snowy: 0.85, "snowy-rainy": 0.9, "lightning-rainy": 0.95, partlycloudy: 0.45, "windy-variant": 0.6 };

export function info(h, want) {
  const st = (h && h.states) || {}, e = want && st[want] ? want : Object.keys(st).find((k) => k.startsWith("weather."));
  if (!e) return null;
  const s = st[e], a = s.attributes || {}, t = Number(a.temperature);
  return { entity: e, cond: s.state, temp: Number.isFinite(t) ? t : null, precip: PRECIP[s.state] || "", cloud: CLOUD[s.state] || 0, fog: s.state === "fog", frost: Number.isFinite(t) && t <= 1 && t >= -5 };
}
const memo = new Map();

export function snowCover(h, e) {
  const m = memo.get(e); if (m && Date.now() - m.t < 6e5) return m.p;
  const p = (async () => {
    try {
      const r = await h.callWS({ type: "history/history_during_period", start_time: new Date(Date.now() - 864e5).toISOString(), entity_ids: [e], minimal_response: true, no_attributes: true, significant_changes_only: false });
      const l = (r && r[e]) || [], at = (x) => (x.lu ? x.lu * 1e3 : Date.parse(x.last_changed)); let hrs = 0;
      for (let i = 0; i < l.length; i++) { const t1 = i + 1 < l.length ? at(l[i + 1]) : Date.now(); if (/^snowy/.test(l[i].s || l[i].state)) hrs += (t1 - at(l[i])) / 36e5; }
      return hrs >= 0.5;
    } catch (x) { return null; }
  })();
  memo.set(e, { t: Date.now(), p }); return p;
}
export const moonPhase = (d = new Date()) => { const p = ((d.getTime() - Date.UTC(2000, 0, 6, 18, 14)) / 864e5 / 29.530589) % 1; return p < 0 ? p + 1 : p; };


export function layers(w, mode, phase) {
  const moon = mode === "night" || mode === "evening" ? moonSvg(phase) : "";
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
