/* The two places of a thing in the furnishing panel. In the hand x, z, y and aimDir are always the place that is being set. u.atSecond says that it is the second one, and then u.second holds the first. */
import { esc } from "../overview.js";
import { canStandInTwo } from "./kit.js";
import { byName, say } from "./lang.js";
import { ASKED, atSecond, guestLooks, saysSecond } from "./two-places.js";

const PLACE = ["x", "z", "y", "aimDir"], cm = (v) => Math.round(v * 100) / 100;
/** The other place comes into the hand. */
export function flip(u) { for (const k of PLACE) [u[k], u.second[k]] = [u.second[k], u[k]]; u.atSecond = !u.atSecond; return u; }
/** The thing in the hand as it is saved: { x, z, y, aimDir } is the first place, and second is with it when there is one. */
export function bothPlaces(u) {
  const q = u.second && u.atSecond ? flip({ ...u, second: { ...u.second } }) : u, s = q.second, out = { x: cm(q.x), z: cm(q.z), y: q.y, aimDir: q.aimDir || 0 };
  if (s && canStandInTwo(u.type)) out.second = { x: cm(s.x), z: cm(s.z), y: Math.round(s.y * 1000) / 1000, aimDir: s.aimDir || 0, ...(s.ent && s.when ? { ent: s.ent, when: s.when } : {}) };
  return out;
}
/** Another shape is chosen for it. One that cannot have two places stands where it is seen now, and the other place is gone. */
export function oneIfItMust(u) { if (u.second && !canStandInTwo(u.type)) { delete u.second; delete u.atSecond; } }
/** What is taken up where it stands: it does not jump to its first place because somebody taps it in the second. */
export const takeUp = (k, u) => (u.second && atSecond(k, u) ? flip(u) : u);

/* What can tell where something is: who and what is followed, doors and gates, presence, and a list or a switch that somebody has made. */
const DOORS = new Set(["door", "garage_door", "opening", "garage", "gate"]), THERE = new Set(["presence", "occupancy", "connectivity"]);
function sort(e, a = {}) {
  const d = e.split(".")[0]; if (d === "device_tracker" || d === "person") return "moves"; if (d === "input_select") return "list"; if (d === "input_boolean") return "there";
  if (d === "cover") return DOORS.has(a.device_class) ? "door" : ""; return d === "binary_sensor" ? (DOORS.has(a.device_class) ? "door" : THERE.has(a.device_class) ? "there" : "") : "";
}
const GROUP = [["moves", "Followed by Home Assistant"], ["door", "Doors and gates"], ["there", "Presence and switches"], ["list", "Lists"]];
/** The answers that can mean the second place: [[value, text], …]. */
export function answers(states, ent) {
  const x = (states || {})[ent], a = (x && x.attributes) || {}, kind = ent ? sort(ent, a) || (ASKED.includes(ent.split(".")[0]) ? "door" : "") : "";
  if (kind === "door") return [["open", say("Open")], ["closed", say("Closed")]];
  if (kind === "list") return (Array.isArray(a.options) ? a.options : []).map((o) => ["is:" + o, String(o)]);
  const home = [["home", say("Home")], ["away", say("Away")]]; if (kind !== "moves") return kind ? home : [];
  return [...home, ...Object.keys(states).filter((e) => e.startsWith("zone.") && e !== "zone.home").map((e) => [e, String((states[e].attributes || {}).friendly_name || e.slice(5))]).sort((p, q) => byName(p[1], q[1]))];
}
const option = (v, t, on) => `<option value="${esc(v)}"${on ? " selected" : ""}>${esc(t)}</option>`;
export function placesHtml(k, u) {
  if (!canStandInTwo(u.type)) return "";
  const s = u.second; if (!s) return `<fieldset><legend>Two places</legend><p>For something that stands in one of two places, such as a car in the garage or on the driveway.</p><div class="fmk"><button type="button" data-fm="place-add">Add a second place</button></div></fieldset>`;
  const S = (k._hass || {}).states || {}, sorted = new Map(GROUP.map(([g]) => [g, []])), missing = s.ent && !S[s.ent];
  for (const e of Object.keys(S)) { const g = sort(e, S[e].attributes); if (g || e === s.ent) sorted.get(g || "door").push([e, k._name(e)]); }
  const list = GROUP.map(([g, name]) => [name, sorted.get(g).sort((a, b) => byName(a[1], b[1]))]).filter(([, l]) => l.length).map(([name, l]) => `<optgroup label="${esc(say(name))}">${l.map(([e, n]) => option(e, n, e === s.ent)).join("")}</optgroup>`).join("");
  const says = saysSecond(S, s), a = answers(S, s.ent), now = !s.ent ? "Until you choose what tells the place, it stands in the first one." : guestLooks(k._hass, k._config) ? "While you have guests it is shown in the first place." : says === null ? "There is no answer now, so it stands in the first place." : says ? "It stands in the second place now." : "It stands in the first place now.";
  if (s.when && !a.some(([v]) => v === s.when)) a.push([s.when, s.when.replace(/^(is:|zone\.)/, "")]);
  const tab = (second, text) => `<button type="button" data-fm="place-${second ? 2 : 1}" aria-pressed="${!!u.atSecond === second}">${text}</button>`;
  return `<fieldset><legend>Two places</legend><p>${say(u.atSecond ? "You are placing it in the second place." : "You are placing it in the first place.")}</p>
    <div class="fmk">${tab(false, "First place")}${tab(true, "Second place")}</div>
    <label>What tells the place<select data-f="placeEnt">${option("", say("Nothing yet"), !s.ent)}${missing ? option(s.ent, s.ent, true) : ""}${list}</select></label>
    ${s.ent ? `<label>It stands in the second place when the answer is<select data-f="placeWhen">${a.map(([v, t]) => option(v, t, v === s.when)).join("")}</select></label>` : ""}
    <p>${say(now)}</p><div class="fmk"><button type="button" data-fm="place-away">Remove the second place</button></div></fieldset>`;
}
/** A button of the panel. What to say, or false when it was not one of these. The new place starts beside the thing. */
export function placesClick(k, u, a) {
  if (a === "place-add") { if (u.second) return ""; const v = ((u.aimDir || 0) * Math.PI) / 180, step = u.m[0] / 100 + 0.3; u.second = { x: u.x + Math.cos(v) * step, z: u.z - Math.sin(v) * step, y: u.y, aimDir: u.aimDir || 0 }; flip(u); return "This is the second place. Move it to where it should stand."; }
  if (a === "place-1" || a === "place-2") { if (u.second && !!u.atSecond !== (a === "place-2")) flip(u); return u.atSecond ? "You are placing it in the second place." : "You are placing it in the first place."; }
  if (a === "place-away") { if (u.atSecond) flip(u); delete u.second; delete u.atSecond; return "It has one place again."; }
  return false;
}
/** A field of the panel. True when it was one of these. */
export function placesField(k, u, f, el) {
  if (f !== "placeEnt" && f !== "placeWhen") return false; const s = u.second; if (!s) return true;
  if (f === "placeWhen") { s.when = el.value; return true; }
  delete s.ent; delete s.when; if (el.value) { s.ent = el.value; const a = answers((k._hass || {}).states, s.ent); s.when = (a[0] || ["open"])[0]; } return true;
}
