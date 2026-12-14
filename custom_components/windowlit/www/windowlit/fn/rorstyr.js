// AX-2a (ägaren 2026-12-11): "Tänt utan rörelse" gäller lampan som en rörelseautomation styr, inte hela rummet.
// Kopplingen räknas fram ur husets egna automationer när admin öppnar kortet (automationernas config) och sparas
// härledd i sg_rorstyr ({ lampa: [rörelsesensorer] }) så att alla skärmar ser den. Generell regel, ingen lista per hus:
// vanlig automation = rörelsesensor bland UTLÖSARNA och lampa/brytare bland ÅTGÄRDERNA; blueprint = rörelsesensor och
// lampa bland indata (utom förbikoppling/villkor). Automationer som bara nämner en sensor i villkor räknas inte.
export const ROR_KEY = "sg_rorstyr", ROR_DC = ["motion", "occupancy", "presence"];
const ids = (v, ut = []) => { if (typeof v === "string") ut.push(...v.split(/[\s,]+/)); else if (v && typeof v === "object") for (const [n, x] of Object.entries(v)) if (!/bypass|condition|förbi/i.test(n)) ids(x, ut); return ut; };
export async function rorLas(k) {
  if (k._rorStyr) return; k._rorStyr = {};
  try { const v = await k._lasa(ROR_KEY); if (v && v.karta) k._rorStyr = v.karta; k._rorAlltid = (v && v.alltid) || []; } catch (e) { /* utan koppling gäller rummets regel */ }
  if (k.arAdmin() && !k._rorHarl) { k._rorHarl = 1; rorHarled(k).catch(() => {}); }
}
async function rorHarled(k) {
  const h = k._hass, S = h.states, ror = (e) => S[e] && e.startsWith("binary_sensor.") && ROR_DC.includes(S[e].attributes.device_class);
  const lmp = (e) => /^(light|switch)\./.test(e) && S[e], karta = {};
  for (const a of Object.keys(S).filter((e) => e.startsWith("automation.") && S[e].state === "on")) {
    let c; try { c = (await h.callWS({ type: "automation/config", entity_id: a })).config; } catch (e) { continue; }
    if (!c) continue;
    const b = c.use_blueprint, ut = b ? ids(b.input) : ids(c.triggers || c.trigger), sen = ut.filter(ror);
    if (!sen.length) continue;
    for (const l of (b ? ut : ids(c.actions || c.action)).filter(lmp))
      for (const x of [l, ...(S[l].attributes.entity_id || [])]) karta[x] = [...new Set([...(karta[x] || []), ...sen])].sort();
  }
  if (JSON.stringify(karta) === JSON.stringify(k._rorStyr)) return;
  k._rorStyr = karta; await k._andra(ROR_KEY, (v) => { v.karta = karta; }, (v) => (v && typeof v === "object" ? v : {}));
}
// AX-2b: "Lyser alltid" per lampa (rum utan rörelseautomation) – admin väljer i Koll-raden, ångrar under Detaljer; i samma nyckel
export async function rorAlltid(k, e, pa) {
  const s = new Set(k._rorAlltid || []); if (pa) s.add(e); else s.delete(e);
  await k._andra(ROR_KEY, (v) => { v.alltid = [...s].sort(); }, (v) => (v && typeof v === "object" ? v : {})); k._rorAlltid = [...s].sort();
}
// samma knapp i Styr (Behöver dig): märk lampan, räkna om Koll och Styr
export async function styrAlltid(k, e, s, ny) {
  try { await rorAlltid(k, e, true); const o = k._fn.aktiva.get("alltOk"); if (o) { o.html = null; o.uppdatera(o.h, true); } if (s) s.kvitto("Ingen varning för lampan – ångra under Detaljer i Koll."); ny(); }
  catch (x) { if (s) s.kvitto("Bara admin kan ändra det här."); }
}
// lampor som en rörelseautomation styr och som lyser fast sensorerna varit stilla ≥ min minuter (grupper före medlemmar)
export function rorTanda(k, S, min, nu) {
  const K = k._rorStyr || {}, ut = [], klar = new Set();
  for (const l of Object.keys(K).sort((a, b) => !!(S[b] && S[b].attributes.entity_id) - !!(S[a] && S[a].attributes.entity_id))) {
    if (klar.has(l) || !S[l] || S[l].state !== "on") continue;
    const s = K[l].map((e) => S[e]).filter((x) => x && (x.state === "on" || x.state === "off"));
    if (!s.length || s.some((x) => x.state === "on")) continue;
    const t = Math.max(...s.map((x) => Date.parse(x.last_changed || 0)));
    if ((nu - t) / 60000 < min) continue;
    klar.add(l); (S[l].attributes.entity_id || []).forEach((m) => klar.add(m)); ut.push({ l, t });
  }
  return ut;
}
