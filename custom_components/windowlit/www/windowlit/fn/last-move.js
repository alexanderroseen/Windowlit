// When a lock, a door or a gate was really used. Home Assistant's last_changed also moves when a sensor loses contact and comes back and
// when Home Assistant restarts, so "untouched since 06.42" could be a gap in the wifi. The recorder is asked, once per change, for all of them together.
const WEEK = 7 * 864e5, RETRY_MS = 5 * 6e4;
const real = (s) => s !== undefined && s !== null && s !== "unavailable" && s !== "unknown";
const stampOf = (s) => Date.parse((s && s.last_changed) || 0) || 0;

/** The time (ms) of the latest row that says something else than the one before it, silence not counted. 0: the rows say nothing.
 *  least: nobody saw it change. It was already so when the rows begin (from), or when it was first heard from after a silence, so it is at least that old. */
export function lastMove(rows, from = 0) {
  let at = 0, was, least = false, mute = false; for (const r of rows || []) { if (!real(r.s)) { mute = true; continue; } if (r.s === was) continue; const t = (r.lc || r.lu) * 1000; least = was === undefined && (mute || t <= from + 1000); was = r.s; at = t; } return { at, state: was, least };
}

const homes = new WeakMap();   // one memory per connection: two homes can have the same entity id
// The browser keeps the answers: as long as last_changed is the same, so is the answer, and a card that is shown again asks only about what has moved since.
const KEPT = "windowlit-last-move";
const read = () => { try { const v = JSON.parse(localStorage.getItem(KEPT) || "[]"); return (Array.isArray(v) ? v : []).filter((x) => Array.isArray(x) && typeof x[0] === "string" && x[1] && x[1].stamp > 0 && x[1].at > 0).map(([id, k]) => [id, { ...k, kept: true }]); } catch (e) { return []; } };
const save = (known, now) => { try { localStorage.setItem(KEPT, JSON.stringify([...new Map([...read(), ...known])].filter(([, k]) => now - k.stamp <= WEEK))); } catch (e) { /* private mode: until the page is reloaded */ } };   // older than a week is never asked about
/** ms, or 0 while it is not known. again() is called when an answer has come. */
export function movedAt(h, id, again, now = Date.now()) {
  const s = h.states[id], stamp = stampOf(s); if (!stamp || !real(s.state)) return 0;
  if (typeof h.callWS !== "function" || h.timeTravel != null || now - stamp > WEEK) return stamp;
  const key = h.connection || h.callWS; let m = homes.get(key); if (!m) homes.set(key, (m = { known: new Map(read()), ask: new Map(), told: new Set(), timer: 0 }));
  if (again) m.told.add(again);
  const k = m.known.get(id); if (k && k.stamp === stamp && k.state === s.state) return k.at;
  if (k && !k.kept && k.state !== s.state) { m.known.set(id, { stamp, state: s.state, at: stamp }); return stamp; }   // seen to change: nothing to ask. What an earlier page kept was not seen: the sensor can have been silent in between
  const a = m.ask.get(id); if (a && a.stamp === stamp && now < a.until) return 0;
  m.ask.set(id, { stamp, state: s.state, until: now + RETRY_MS }); m.fresh = (m.fresh || new Set()).add(id);
  if (!m.timer) m.timer = setTimeout(() => fetchMoves(h, m), 0);
  return 0;
}

/** The same, but 0 also when all that is known is "at least so long ago": for what is said as "since 14:00". */
export function sinceWhen(h, id, again, now = Date.now()) {
  const at = movedAt(h, id, again, now), m = at && homes.get(h.connection || h.callWS), k = m && h.timeTravel == null && m.known.get(id); return k && k.least && k.at === at ? 0 : at;
}

async function fetchMoves(h, m) {
  const ids = [...m.fresh], asked = new Map(ids.map((id) => [id, m.ask.get(id)])), now = Date.now(); m.timer = 0; m.fresh = null; let r;
  try { r = await h.callWS({ type: "history/history_during_period", start_time: new Date(now - WEEK).toISOString(), end_time: new Date(now).toISOString(), entity_ids: ids, minimal_response: true, no_attributes: true, significant_changes_only: false }); }
  catch (e) { return; }   // asked again in five minutes; until then nothing is claimed
  let news = false;
  for (const [id, a] of asked) {
    const l = lastMove((r || {})[id], now - WEEK); if (!l.at || m.ask.get(id) !== a) continue;
    m.known.set(id, { stamp: a.stamp, state: a.state, at: l.state === a.state ? Math.min(l.at, a.stamp) : a.stamp, least: l.state === a.state && l.least }); m.ask.delete(id); news = true;
  }
  const told = [...m.told]; m.told.clear(); if (news) { save(m.known, now); for (const f of told) f(); }
}
