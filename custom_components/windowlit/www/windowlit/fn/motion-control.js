

import { seesPeople } from "./home-lists.js";
import { nightLight } from "./home-state.js";
import { normTouch } from "./saved-parts.js";
export const TOUCH_KEY = "sg_rorstyr";
const ids = (v, out = []) => { if (typeof v === "string") out.push(...v.split(/[\s,]+/)); else if (v && typeof v === "object") for (const [n, x] of Object.entries(v)) if (!/bypass|condition|förbi/i.test(n)) ids(x, out); return out; };
export async function touchRead(k) {
  if (!k._touchControl) {
    k._touchControl = {};
    try { const v = normTouch(await k._readOut(TOUCH_KEY)); if (v.mapData) k._touchControl = v.mapData; k._touchBy = (v && v.by) || {}; k._touchAlways = (v && v.always) || []; } catch (e) {   }
  }

  if (!k.isAdmin() || !k._hass?.states) return;
  const states = k._hass.states, ids = automations(states), sig = signature(states, ids);
  if (sig && sig !== k._touchSign) { k._touchSign = sig; touchDerive(k, ids).catch(() => {}); }
}
const automations = (S) => Object.keys(S).filter((e) => e.startsWith("automation."));
// Sort a copy for comparison. Configuration requests follow the original order.
const signature = (S, ids) => ids.slice().sort().map((e) => `${e}:${S[e].state}:${S[e].last_changed || ""}`).join("|");
export const automationSign = (S) => signature(S, automations(S));
async function touchDerive(k, automationIds) {
  const h = k._hass, S = h.states, touch = (e) => seesPeople(h, e);
  const lmp = (e) => /^(light|switch)\./.test(e) && S[e], mapData = {}, by = {};
  for (const a of automationIds.filter((e) => S[e].state === "on")) {
    let c; try { c = (await h.callWS({ type: "automation/config", entity_id: a })).config; } catch (e) { continue; }
    if (!c) continue;
    const b = c.use_blueprint, out = b ? ids(b.input) : ids(c.triggers || c.trigger), later = out.filter(touch);
    if (!later.length) continue;
    // An automation made from a blueprint comes filled in: its lamps stand in the variables, and the actions only name the variable.
    for (const l of new Set((b ? out : [...ids(c.actions || c.action), ...ids(c.variables)]).filter(lmp)))
      for (const x of [l, ...(S[l].attributes.entity_id || [])]) {
        mapData[x] = [...new Set([...(mapData[x] || []), ...later])].sort();
        by[x] = [...new Set([...(by[x] || []), String(S[a].attributes.friendly_name || a)])].sort();
      }
  }
  if (JSON.stringify([mapData, by]) === JSON.stringify([k._touchControl, k._touchBy])) return;
  k._touchControl = mapData; k._touchBy = by; await k._others(TOUCH_KEY, (v) => { v.mapData = mapData; v.by = by; }, (v) => (v && typeof v === "object" ? v : {}));
}

export async function touchAlways(k, e, turnedOn) {
  const s = new Set(k._touchAlways || []); if (turnedOn) s.add(e); else s.delete(e);
  await k._others(TOUCH_KEY, (v) => { v.always = [...s].sort(); }, (v) => (v && typeof v === "object" ? v : {})); k._touchAlways = [...s].sort();
}

export async function controlAlways(k, e, s, fresh) {
  try { await touchAlways(k, e, true); const o = k._fn.activeOnes.get("everythingOk"); if (o) { o.html = null; o.update(o.h, true); } if (s) s.receipt("No warning for the light – undo under Details in Check."); fresh(); }
  catch (x) { if (s) s.receipt("Only an administrator can change this."); }
}

export function touchLit(k, S, min, now) {
  const K = k._touchControl || {}, out = [], done = new Set();
  for (const l of Object.keys(K).sort((a, b) => !!(S[b] && S[b].attributes.entity_id) - !!(S[a] && S[a].attributes.entity_id))) {
    if (done.has(l) || !S[l] || S[l].state !== "on" || nightLight(S[l])) continue;
    const s = K[l].map((e) => S[e]).filter((x) => x && (x.state === "on" || x.state === "off"));
    if (!s.length || s.some((x) => x.state === "on")) continue;
    const t = Math.max(...s.map((x) => Date.parse(x.last_changed || 0)));
    if ((now - t) / 60000 < min) continue;
    done.add(l); (S[l].attributes.entity_id || []).forEach((m) => done.add(m)); out.push({ l, t });
  }
  return out;
}
