// Camera watch in the screensaver: what is worth showing on the wall? Pure logic without 3D (tests/idle-camera-choice.test.mjs).
// 0. passing by: an entrance camera often sees the street. A vehicle there is shown only if it stays at least 15 s, a person
//    at least 8 s (not at night or when nobody is home).
// 1. noise: the same camera and type more than three times in half an hour (a snow pile seen as an animal) stays hidden until it
//    calms down. An animal also after more than six times in four hours (a branch all night). A doorbell is never muted, nor a person at night, at the entrance, when nobody is home or when that is unknown.
// 2. calm: an outdoor door opened or someone came home just before, so it is probably one of you; shown quietly, not as a warning.
//    Never at night: then the one who opened the door may be someone else.
// 3. missed: the doorbell rang and no outdoor door opened afterwards; stays for half an hour.

export const SHOW_MS = 60e3, NOISE_MS = 30 * 60e3, NOISE_MAX = 3, SLOW_MS = 4 * 3600e3, SLOW_MAX = 6, OWN_MS = 5 * 60e3, MISSED_MS = 30 * 60e3, STAY_MS = { vehicle: 15e3, person: 8e3 };
const time = (s) => Date.parse((s && s.last_changed) || "") || 0;
const entries = (S, re) => Object.keys(S).filter((id) => re.test(id)).map((id) => [id, S[id]]);

/** start times of a sensor; the same time counts once */
export function note(memory, ent, t) {
  const m = memory.get(ent) || { t: 0, log: [] };
  if (m.t !== t) memory.set(ent, { t, log: [...m.log.filter((x) => t - x < SLOW_MS), t] });
  return memory.get(ent);
}
/** Is anyone home? null = unknown (no people in Home Assistant) */
export function anyoneHome(S) {
  const P = entries(S, /^person\./).filter(([, s]) => s.state !== "unknown" && s.state !== "unavailable");
  return P.length ? P.some(([, s]) => s.state === "home") : null;
}
function doorTimes(S, outdoor) {
  return [...entries(S, /^binary_sensor\./).filter(([id, s]) => outdoor(id, s)), ...entries(S, /^cover\./).filter(([, s]) => /garage|gate|door/.test((s.attributes || {}).device_class || ""))]
    .filter(([, s]) => s.state === "on" || s.state === "off" || s.state === "open" || s.state === "closed").map(([, s]) => ({ t: time(s), open: s.state === "on" || s.state === "open" }));
}
/** someone went out or came home just before (or just after: the tracker is slower than the camera) */
function ownMove(S, t, doors) {
  const people = entries(S, /^person\./).map(([, s]) => ({ t: time(s), home: s.state === "home" })), all = entries(S, /^(binary_sensor|cover|lock|person)\./).map(([, s]) => time(s));
  const near = (x) => x > 0 && x > t - OWN_MS && x < t + OWN_MS && all.filter((y) => Math.abs(y - x) < 10e3).length < 5;   // after a Home Assistant restart everything changed at the same time: five or more sensors, locks and people at once is nobody moving
  return doors.some((d) => near(d.t)) || people.some((p) => p.home && near(p.t));
}
/** list: [{ ent, type, entrance, t }]. outdoor(id) = the sensor belongs to an outdoor door */
export function judge(list, { S, memory, now, night, outdoor }) {
  const home = anyoneHome(S), doors = doorTimes(S, outdoor), out = [];
  for (const x of list) {
    const age = now - x.t;
    if (x.type === "visitor") {
      if (age < SHOW_MS) out.push(x);
      else if (age < MISSED_MS && !doors.some((d) => d.t > x.t)) out.push({ ...x, missed: true, entrance: false });
      continue;
    }
    if (age >= SHOW_MS) continue;
    if (x.entrance && x.lasted < (STAY_MS[x.type] || 0) && !(x.type === "person" && (night || home !== true))) continue;
    const guarded = x.type === "person" && (night || x.entrance || home !== true), all = (memory.get(x.ent) || { log: [] }).log, within = (ms) => all.filter((q) => now - q < ms).length;
    if (!guarded && (within(NOISE_MS) > NOISE_MAX || (x.type === "animal" && within(SLOW_MS) > SLOW_MAX))) continue;
    out.push(!night && home === true && x.type !== "animal" && ownMove(S, x.t, doors) ? { ...x, calm: true, entrance: false } : x);
  }
  const rank = (x) => (x.calm ? 2 : x.missed ? 1 : 0);
  return out.sort((a, b) => rank(a) - rank(b));
}
