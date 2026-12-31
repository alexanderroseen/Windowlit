import { moved, seen, turn } from "./aircraft-data.js";

export function aircraftKind(o) {
  const code = String(o.code || "").toUpperCase(), model = String(o.model || "").toLowerCase();
  if (/^(H(12[05]|13[05]|14[05]|16[05]|175)|EC[0-9]{2}|AS(35|50)|B(06|407|429)|R(22|44|66)|S(76|92)|A139)$/.test(code) ||
      /helicopter|rotorcraft|eurocopter|robinson r|bell \d|sikorsky/.test(model)) return "helicopter";
  if (/^(AT[47]\w|DH[8C]\w|C1[578]\w|C20[68]|PA\d\w|PC12|SF34|BE[0-9]\w|B350)$/.test(code) ||
      /turboprop|cessna 1|piper|dash 8|atr [47]|saab 340/.test(model)) return "propeller";
  if (/^(A(2[02]|3[0123458])\w|B7\w\w|E[12]\d\w|CRJ\w|GLF\w|C5\d\w)$/.test(code) ||
      /jet|boeing 7|airbus a[23]|embraer (1|e)/.test(model)) return "jet";
  return "unknown";
}

// The closest point on the forward great circle, at constant speed and altitude.
// Do not extrapolate a route past the next 30 minutes.
export function nearest(home, p) {
  if (!home || !Number.isFinite(p.course) || !(p.speed > 0) || !Number.isFinite(p.up)) return null;
  const r = 6371008.8, ground = seen({ ...home, up: 0 }, { ...p, up: 0 }, 0);
  const a = 2 * Math.asin(Math.min(1, ground.far / (2 * r)));
  const bearing = seen(p, home, home.up ?? 0).az;
  const along = Math.atan2(Math.sin(a) * Math.cos((bearing - p.course) * Math.PI / 180), Math.cos(a)) * r;
  const seconds = along / p.speed;
  if (seconds < 0 || seconds > 1800) return null;
  return { seconds, distance: seen(home, moved(p, along), p.up).far };
}

const delta = x => turn(x + 180) - 180;
function sample(track, now, still) {
  const { to, from, start, duration } = track;
  if (still || duration === 0) return to;
  const t = Math.min(1, Math.max(0, (now - start) / duration));
  if (t === 1) return to;
  return { ...to, lat: from.lat + (to.lat - from.lat) * t,
    lon: delta(from.lon + delta(to.lon - from.lon) * t),
    course: from.course == null || to.course == null ? to.course : turn(from.course + delta(to.course - from.course) * t) };
}
export class Tracks {
  rows = new Map();
  update(list, now, still = false) {
    const next = new Map();
    for (const to of list) {
      const row = this.rows.get(to.key);
      if (row && to.at < row.to.at) { next.set(to.key, row); continue; }
      if (row && to === row.to && !still) { next.set(to.key, row); continue; }
      const from = row ? sample(row, now, still) : to;
      const gap = row ? to.at - row.to.at : 0;
      const length = seen({ ...from, up: 0 }, to, 0).far;
      const jump = length > 500 + gap * 0.45 || gap > 60000;
      const duration = still || jump || length < 1 || gap <= 0 ? 0 : Math.min(10000, gap);
      next.set(to.key, { from, to, start: now, duration, jump });
    }
    this.rows = next;
  }
  positions(now, still = false) {
    const result = [];
    for (const row of this.rows.values()) {
      const p = sample(row, now, still);
      result.push({ p, moving: !still && now < row.start + row.duration,
        trail: !row.jump && p.speed > 0 && p.course != null ? Math.max(0, 1 - (now - p.at) / 60000) : 0 });
    }
    return result;
  }
}
