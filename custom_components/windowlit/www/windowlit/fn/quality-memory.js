// What this display could not keep up with. Without it a weak wall panel loads the whole house twice every time the screensaver opens: first in the
// quality it starts with, then one level down. Kept for a day and for one version, so that one busy hour or an old version does not decide for ever.
const KEY = "sg_hus_takt", DAY_MS = 864e5;
const read = () => { try { const o = JSON.parse(localStorage.getItem(KEY)); return o && typeof o === "object" ? o : {}; } catch (e) { return {}; } };
const write = (o) => { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {} };

/** The highest level to start with: kind "idle" or "awake". Null when nothing is remembered. */
export function recall(kind, version, now = Date.now()) {
  const x = read()[kind];
  return x && x.v === version && now - x.t >= 0 && now - x.t < DAY_MS && ["high", "medium"].includes(x.q) ? x.q : null;
}
export function keep(kind, level, version, now = Date.now()) { write({ ...read(), [kind]: { q: level, v: version, t: now } }); }
export function forget() { try { localStorage.removeItem(KEY); } catch (e) {} }
