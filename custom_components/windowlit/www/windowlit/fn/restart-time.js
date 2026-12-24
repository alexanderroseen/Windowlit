// When Home Assistant starts, every state gets the time of the start, and nothing is older than that. Then nobody knows since when a window
// has been open: no time is said, rather than the wrong one.
const START_MS = 2 * 60e3, START_MANY = 5;   // so many states set in the first minutes = Home Assistant has just started
// Until when every time in the home is only that of a restart. The times are compared as text (UTC, down to the second): thousands of dates are slow to read on a tablet.
export function restarted(states) {
  const second = (e) => String(states[e].last_changed || "").slice(0, 19); let first = "";
  for (const e in states) { const s = second(e); if (s && (!first || s < first)) first = s; }
  const from = Date.parse(first + "Z"); if (!Number.isFinite(from)) return -Infinity;
  const end = new Date(from + START_MS).toISOString().slice(0, 19); let n = 0;
  for (const e in states) { const s = second(e); if (s && s <= end && ++n >= START_MANY) return from + START_MS; }
  return -Infinity;
}

const kept = new WeakMap(), KEEP_MS = 6e4;   // the start of a home moves only when it starts again: looked for once a minute
/** The time (ms) of a state's latest change, or 0 when it is only that of a restart. */
export function changedAt(h, id, now = Date.now()) {
  const at = Date.parse(h.states[id]?.last_changed || 0) || 0, c = h.connection; if (!at) return 0;
  let k = c && kept.get(c); if (!k || now - k.at >= KEEP_MS || now < k.at) { k = { at: now, start: restarted(h.states) }; if (c) kept.set(c, k); }
  return at > k.start ? at : 0;
}
