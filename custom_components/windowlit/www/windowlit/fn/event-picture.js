// Used by event-view.js, which has the picture and the text in the 3D view.
// Feed a complete snapshot on every change (including permissions, visibility,
// dismiss and doorbell), and again at picture.until. now is in milliseconds.
// A gate has its picture from when it leaves closed, not when it is all the way up. Until it is closed again that
// is one opening, also when it turns, stops halfway or loses contact, and an event that comes back within the time
// of its picture has the rest of that one.
// The doorbell owns its own camera. Only send the status keys to the text view.
export const PICTURE_MS = 15000;
const rules = {
  gate: { rank: 3, on: "open", starts: "opening", off: ["closed"] },
  car: { rank: 2, on: "home", off: ["not_home"] },
  parcel: { rank: 1, on: "on", off: ["off"] }
};
const empty = () => ({ active: [], picture: null, baseline: null });

export function eventPicture(previous, { enabled, guest, sitter, hidden, doorbell, dismiss, events = [], now }) {
  // Explicit access is required even if a camera was already showing.
  if (enabled !== true || guest !== false || sitter !== false || hidden || !Number.isFinite(now)) return empty();
  const baseline = new Map(), active = [], fresh = [], live = new Map(), shown = new Map([...(previous?.shown || [])].filter(([, p]) => now >= p.since && now < p.until));
  for (const { id, kind, state, camera } of events) {
    if (!id || !Object.hasOwn(rules, kind)) continue;
    const key = kind + ":" + id, rule = rules[kind];
    const on = state === rule.on, off = rule.off.includes(state), begun = on || state === rule.starts;
    if (baseline.has(key)) continue;
    baseline.set(key, begun ? true : off ? false : null);
    if (on) active.push({ id, kind });
    if (!begun && (off || !rule.starts)) continue;
    if (!/^camera\.[a-z0-9_]+$/.test(camera)) continue;
    const candidate = { key, id, kind, camera };
    live.set(key, camera);
    if (begun && previous?.baseline?.get(key) === false) fresh.push(candidate);
  }
  // No queue. Closed, a bell or a hidden page discards all pending pictures.
  // An equal priority replaces an older event. Ties in one snapshot use the id.
  let picture = previous?.picture || null;
  if (picture && (now >= picture.until || now < picture.since || live.get(picture.key) !== picture.camera)) picture = null;
  if (doorbell || dismiss) picture = null;
  else if (fresh.length) {
    const next = fresh.sort((a,b) => rules[b.kind].rank - rules[a.kind].rank || (a.key < b.key ? -1 : 1))[0];
    if (!picture || rules[next.kind].rank >= rules[picture.kind].rank) picture = { ...next, since: now, until: now + PICTURE_MS, ...shown.get(next.key) };
    if (picture.key === next.key) shown.set(next.key, { since: picture.since, until: picture.until });
  }
  return { active, picture, baseline, shown };
}
