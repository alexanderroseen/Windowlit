// Which entities a string, a tree or a plant can have as its lamp: every light, and every switch, since a string is often in a smart plug.
// Whether a switch is a lamp is said by the one who chooses it, never by its name: the same rule as for a lamp in the catalogue (linksOf in kit.js).
import { partLight, asLight } from "./light-parts.js";
import { byName, say } from "./lang.js";

export const isLamp = (id) => typeof id === "string" && /^(light|switch)\.[a-z0-9_]+$/.test(id);
const nameOf = (h, id) => (h.states[id]?.attributes || {}).friendly_name || id;
/** [[id, name], …]: the lights by name, then the switches, each said to be one. A switch that Home Assistant also shows as a light is there once, as the light. now: chosen already, so always there. */
export function lampChoices(h, now) {
  const H = h && h.states ? h : { states: {} }, all = Object.keys(H.states).filter((id) => isLamp(id) && !partLight(H, id) && asLight(H, id) === id); if (now && !all.includes(now)) all.push(now);
  const list = (domain, name) => all.filter((id) => id.startsWith(domain)).map((id) => [id, name(nameOf(H, id))]).sort((a, b) => byName(a[1], b[1]));
  return [...list("light.", (n) => n), ...list("switch.", (n) => say("{a} (switch)", { a: n }))];
}
