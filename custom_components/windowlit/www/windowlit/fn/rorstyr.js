// AX-2a (ägaren 2026-12-11): "Tänt utan rörelse" gäller lampan som en rörelseautomation styr, inte hela rummet.
// Kopplingen räknas fram ur husets egna automationer när admin öppnar kortet (automationernas config) och sparas
// härledd i sg_rorstyr ({ lampa: [rörelsesensorer] }) så att alla skärmar ser den. Generell regel, ingen lista per hus:
// vanlig automation = rörelsesensor bland UTLÖSARNA och lampa/brytare bland ÅTGÄRDERNA; blueprint = rörelsesensor och
// lampa bland indata (utom förbikoppling/villkor). Automationer som bara nämner en sensor i villkor räknas inte.
export const TOUCH_KEY = "sg_rorstyr", TOUCH_DC = ["motion", "occupancy", "presence"];
const ids = (v, out = []) => { if (typeof v === "string") out.push(...v.split(/[\s,]+/)); else if (v && typeof v === "object") for (const [n, x] of Object.entries(v)) if (!/bypass|condition|förbi/i.test(n)) ids(x, out); return out; };
export async function touchRead(k) {
  if (!k._touchControl) {
    k._touchControl = {};
    try { const v = await k._readOut(TOUCH_KEY); if (v && v.mapData) k._touchControl = v.mapData; k._touchBy = (v && v.by) || {}; k._touchAlways = (v && v.always) || []; } catch (e) { /* utan koppling gäller rummets regel */ }
  }
  // AX-2c: räkna om när automationerna laddats om eller slagits av/på, inte bara när kortet öppnas
  const sig = k.isAdmin() && k._hass && k._hass.states ? automationSign(k._hass.states) : "";
  if (sig && sig !== k._touchSign) { k._touchSign = sig; touchDerive(k).catch(() => {}); }
}
export const automationSign = (S) => Object.keys(S).filter((e) => e.startsWith("automation.")).sort().map((e) => `${e}:${S[e].state}:${S[e].last_changed || ""}`).join("|");
async function touchDerive(k) {
  const h = k._hass, S = h.states, touch = (e) => S[e] && e.startsWith("binary_sensor.") && TOUCH_DC.includes(S[e].attributes.device_class);
  const lmp = (e) => /^(light|switch)\./.test(e) && S[e], mapData = {}, by = {};
  for (const a of Object.keys(S).filter((e) => e.startsWith("automation.") && S[e].state === "on")) {
    let c; try { c = (await h.callWS({ type: "automation/config", entity_id: a })).config; } catch (e) { continue; }
    if (!c) continue;
    const b = c.use_blueprint, out = b ? ids(b.input) : ids(c.triggers || c.trigger), later = out.filter(touch);
    if (!later.length) continue;
    for (const l of (b ? out : ids(c.actions || c.action)).filter(lmp))
      for (const x of [l, ...(S[l].attributes.entity_id || [])]) {
        mapData[x] = [...new Set([...(mapData[x] || []), ...later])].sort();
        by[x] = [...new Set([...(by[x] || []), String(S[a].attributes.friendly_name || a)])].sort();
      }
  }
  if (JSON.stringify([mapData, by]) === JSON.stringify([k._touchControl, k._touchBy])) return;
  k._touchControl = mapData; k._touchBy = by; await k._others(TOUCH_KEY, (v) => { v.mapData = mapData; v.by = by; }, (v) => (v && typeof v === "object" ? v : {}));
}
// AX-2b: "Lyser alltid" per lampa (rum utan rörelseautomation) – admin väljer i Koll-raden, ångrar under Detaljer; i samma nyckel
export async function touchAlways(k, e, turnedOn) {
  const s = new Set(k._touchAlways || []); if (turnedOn) s.add(e); else s.delete(e);
  await k._others(TOUCH_KEY, (v) => { v.always = [...s].sort(); }, (v) => (v && typeof v === "object" ? v : {})); k._touchAlways = [...s].sort();
}
// samma knapp i Styr (Behöver dig): märk lampan, räkna om Koll och Styr
export async function controlAlways(k, e, s, fresh) {
  try { await touchAlways(k, e, true); const o = k._fn.activeOnes.get("everythingOk"); if (o) { o.html = null; o.update(o.h, true); } if (s) s.receipt("Ingen varning för lampan – ångra under Detaljer i Koll."); fresh(); }
  catch (x) { if (s) s.receipt("Bara admin kan ändra det här."); }
}
// lampor som en rörelseautomation styr och som lyser fast sensorerna varit stilla ≥ min minuter (grupper före medlemmar)
export function touchLit(k, S, min, now) {
  const K = k._touchControl || {}, out = [], done = new Set();
  for (const l of Object.keys(K).sort((a, b) => !!(S[b] && S[b].attributes.entity_id) - !!(S[a] && S[a].attributes.entity_id))) {
    if (done.has(l) || !S[l] || S[l].state !== "on") continue;
    const s = K[l].map((e) => S[e]).filter((x) => x && (x.state === "on" || x.state === "off"));
    if (!s.length || s.some((x) => x.state === "on")) continue;
    const t = Math.max(...s.map((x) => Date.parse(x.last_changed || 0)));
    if ((now - t) / 60000 < min) continue;
    done.add(l); (S[l].attributes.entity_id || []).forEach((m) => done.add(m)); out.push({ l, t });
  }
  return out;
}
