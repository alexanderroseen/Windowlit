// SL-39 / NP-13 / FB14-15: gäster, vad som hänt sedan alla gick och robotar. Delas av vilan, hemmapanelen och Koll/snabbkortet.
import { partOn, partEnt } from "./delar.js";

const GUEST = /^input_boolean\.(.*_)?(gast|gaster|gastlage|guest|guests|guest_mode)(_.*)?$/;
const UNKNOWN = /^(unknown|unavailable|)$/;
export function guestOn(st, c) {
  if (!partOn(c || {}, "guest")) return false;
  const chosen = partEnt(c, "guest") || (c && c.guest);
  return (chosen ? [].concat(chosen) : Object.keys(st).filter((e) => GUEST.test(e))).some((e) => st[e] && st[e].state === "on");
}
const ENTRANCE = new Set(["door", "garage_door"]);
/** dörrar och lås som ändrats sedan den sista av `pers` gick (tomt om någon är hemma, gäster finns eller läget är okänt); senast först */
export function changedSince(st, pers, c) {
  if (!pers.length || guestOn(st, c) || !pers.every((e) => st[e].state !== "home" && !UNKNOWN.test(st[e].state))) return [];
  // 2 min marginal: dörren man själv gick ut genom, och givare som vaknar efter en omstart av HA
  const left = Math.max(...pers.map((e) => Date.parse(st[e].last_changed))) + 120e3;
  const chosen = partEnt(c, "since"), ids = chosen ? [].concat(chosen) : Object.keys(st).filter((e) =>
    (e.startsWith("binary_sensor.") && ENTRANCE.has((st[e].attributes || {}).device_class)) || e.startsWith("lock."));
  return ids.filter((e) => {
    const s = st[e];
    return s && Date.parse(s.last_changed) > left && !UNKNOWN.test(s.state) && (!e.startsWith("lock.") || s.state === "unlocked");
  }).sort((a, b) => Date.parse(st[b].last_changed) - Date.parse(st[a].last_changed));
}
/** en klippare eller dammsugare som har fastnat (går före) eller kör; vintervila och dockad syns inte */
export function robotState(st, c) {
  const chosen = partEnt(c, "robot");
  let run = null;
  for (const e of chosen ? [].concat(chosen) : Object.keys(st)) {
    const lawn = e.startsWith("lawn_mower."); if ((!lawn && !e.startsWith("vacuum.")) || !st[e]) continue;
    const s = st[e].state;
    if (s === "error") return { ent: e, error: true, lawn };
    if (!run && s === (lawn ? "mowing" : "cleaning")) run = { ent: e, error: false, lawn };
  }
  return run;
}
