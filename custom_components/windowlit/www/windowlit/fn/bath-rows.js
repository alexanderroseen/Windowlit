// Home and Check share the thermostat, wording and units of the 3D sign.
import { t } from "./lang.js";
import { bathsOf } from "./bath-cools.js";
import { bathStatus, workText } from "./item-state.js";

const MINUTE = 60000;
// Use only recent, uninterrupted heating. Two similar slopes protect against
// a single step, a stale reading or extrapolating far beyond the observations.
export function minutesToTarget(points, goal, now) {
  if (points.length < 4 || !Number.isFinite(goal)) return null;
  const first = points[0], last = points.at(-1), span = last.at - first.at;
  if (span < 30 * MINUTE || now < last.at || now - last.at > 10 * MINUTE || last.water >= goal) return null;
  let changes = 0;
  for (let i = 1; i < points.length; i++) {
    const p = points[i], q = points[i-1];
    if (p.at <= q.at || p.at - q.at > 15 * MINUTE || p.water < q.water) return null;
    if (p.water > q.water) changes++;
  }
  const mid = points.find(p => p.at >= first.at + span * .4);
  if (changes < 3 || mid.at > first.at + span * .7 || last.water - first.water < 1) return null;
  const a = (mid.water - first.water) / (mid.at - first.at), b = (last.water - mid.water) / (last.at - mid.at);
  if (Math.min(a,b) < .7 * Math.max(a,b)) return null;
  const remaining = span * (goal - last.water) / (last.water - first.water);
  if (remaining > span || remaining > 120 * MINUTE || remaining < 5 * MINUTE) return null;
  return Math.round(remaining / (5 * MINUTE)) * 5;
}

export class BathRows {
  history = new Map();
  changed(h) {
    return this.watched?.some(([id, state]) => h.states[id] !== state);
  }
  check(h, card, now) {
    const plan = card._data.planItems, layer = card._fmStorage;
    if (!this.last || this.plan !== plan || this.layer !== layer || this.language !== h.language ||
        this.changed(h) || now - this.at >= MINUTE) {
      this.plan = plan; this.layer = layer; this.language = h.language; this.at = now;
      this.last = this.rows(h, Object.values({ ...plan, ...layer }), now);
    }
    return this.last;
  }
  rows(h, things, now) {
    const linked = new Map(), missing = {};
    for (const f of things) {
      const id = f?.entity || f?.ent;
      if (!id || !bathStatus(f.type, { entity_id: id })) continue;
      linked.set(id, f.type);
      if (!h.states[id]) missing[id] = { entity_id: id, state: "unavailable" };
    }
    const source = Object.keys(missing).length ? Object.assign(Object.create(h), { states: { ...h.states, ...missing } }) : h;
    const baths = bathsOf(source, things.filter(Boolean), id => !h.entities?.[id]?.hidden_by);
    this.watched = baths.map(({ id }) => [id, h.states[id]]);
    const recent = new Map();
    const rows = baths.map(({ id, name }) => {
      const type = linked.get(id) || "hotTub", state = { ...source.states[id], entity_id: id };
      const status = bathStatus(type, state), water = Number(state.attributes?.current_temperature);
      let value = workText(h, type, state, now);
      if (status.sign === "warming") {
        const { goal } = status, unit = h.config?.unit_system?.temperature;
        const old = this.history.get(id), points = old?.goal === goal && old.unit === unit ? old.points.filter(p => now - p.at <= 90 * MINUTE) : [];
        const at = Date.parse(state.last_updated);
        if (Number.isFinite(at) && at <= now && at !== points.at(-1)?.at) points.push({ water, at });
        recent.set(id, { goal, unit, points: points.slice(-180) });
        const minutes = minutesToTarget(points, goal, now);
        if (minutes) value += " · ≈ " + t(h, "{n} min", { n: minutes });
      }
      return { id: "bath-" + id, name, icon: "thermometer", value, ent: h.states[id] ? id : "" };
    });
    this.history = recent;
    return rows;
  }
}
