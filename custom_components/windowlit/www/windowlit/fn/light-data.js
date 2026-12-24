






import { say } from "./lang.js";

export const LIGHT_STD = {
  roof:        { lm: 800,  angle: 120, nameLabel: "taklampa" },
  lampItem:      { lm: 400,  angle: 180, nameLabel: "lampa" },
  list:       { lm_m: 300, angle: 120, nameLabel: "ljuslist" },
  wallLantern:  { lm: 400,  angle: 180, nameLabel: "wall lantern" },
  upDown:     { lm: 200,  angle: 30,  nameLabel: "up/down lamp (per light)" },
  downlight:    { lm: 300,  angle: 60,  nameLabel: "downward-facing wall lamp" },
  spotlight:  { lm: 1000, angle: 60,  nameLabel: "floodlight" },
  room:        { lm: 800,  angle: 120, nameLabel: "the room's light" },
};
export const REF_LM = 400;
export const REF_INTENSITY = 2.2 * Math.PI;
const VISIBLE = 0.12;


export function lightType({ roof, small, room, outdoor, force, upDown, downward, style } = {}) {
  if (upDown) return downward ? "downlight" : "upDown";
  if (room) return "room";
  if (outdoor) return force || style === "cold" || style === "whiteWall" ? "spotlight" : "wallLantern";
  if (roof) return "roof";
  if (small) return "list";
  return "lampItem";
}


export function lightData(ent, type, override, lengthM) {
  const std = LIGHT_STD[type] || LIGHT_STD.lampItem, own = override && ent && override[ent];
  const lmStd = std.lm_m ? Math.round(std.lm_m * (lengthM > 0 ? lengthM : 1)) : std.lm;
  const lm = own && Number.isFinite(+own.lm) && +own.lm > 0 ? +own.lm : lmStd;
  const angle = own && Number.isFinite(+own.angle) && +own.angle > 0 ? +own.angle : std.angle;
  return { lm, angle, estimated: !(own && Number.isFinite(+own.lm)), type, nameLabel: std.nameLabel };
}


export function lightFactor(lm, b) {
  const stream = Math.max(0, lm) * Math.min(1, Math.max(0, b));
  return Math.max(VISIBLE, Math.sqrt(stream / REF_LM));
}


export function candela(lm, angle) {
  const th = Math.min(360, Math.max(1, angle)) * Math.PI / 180;
  const about = th >= 2 * Math.PI ? 4 * Math.PI : 2 * Math.PI * (1 - Math.cos(th / 2));
  return lm / about;
}


const DASH = ["north", "northeast", "east", "southeast", "south", "southwest", "west", "northwest"];
export function spotAimDirText({ g, own }) {
  return say(own ? "facing {a} ({b}°)" : "facing {a} ({b}°) · assumed", { a: say(DASH[Math.round(g / 45) % 8]), b: Math.round(g) });
}


export function lightText(d) {
  const lm = d.lm >= 1000 ? Math.round(d.lm / 50) * 50 : Math.round(d.lm / 10) * 10;
  return say(d.estimated ? "≈ {a} lm · {b}° · estimated" : "≈ {a} lm · {b}°", { a: lm.toLocaleString(globalThis.sgLoc || "sv-SE"), b: Math.round(d.angle) });
}


export function lightB(states, ents) {
  let m = null;
  for (const e of ents) {
    const x = states && states[e];
    if (!x || x.state !== "on") continue;
    const a = x.attributes || {};
    const b = a.brightness != null ? Math.min(1, Math.max(0.004, a.brightness / 255)) : 1;
    m = Math.max(m || 0, b);
  }
  return m;
}
