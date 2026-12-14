// BETA-7: snabbkortets planbild ur husritningen (sg_planritning) när snabbkort-plan.json saknas (ny installation).
// Samma form som snabbkort-plan.json (format 1: box + grupper) men varje rum bär sin polygon (pp), så L-formade rum ritas rätt.
// Lamporna per rum härleds generellt: light.* vars område (entitetens eller enhetens) är rummets area_id. Lat-laddad av fn/snabbkort.js.
import { las } from "./halager.js";
import { normPlan, planAnvands, PLAN_NYCKEL } from "./planbygge.js";
import { arSv } from "./sprak.js";

function lampor(h, area) {
  if (!area || !h || !h.entities) return [];
  const d = h.devices || {};
  return Object.values(h.entities).filter((e) => e.entity_id.startsWith("light.") && !e.hidden && (e.area_id || (d[e.device_id] || {}).area_id) === area).map((e) => e.entity_id);
}

export function planUrRitning(ra, h) {
  const p = normPlan(ra || {});
  if (!planAnvands(p)) return null;
  const van = Math.min(...p.rum.map((r) => r.van || 0)), en = !arSv(h), raMap = new Map((ra.rum || []).map((r) => [r && r.id, r]));
  const rum = p.rum.filter((r) => (r.van || 0) === van && r.p.length >= 3);   // entréplanet; fler våningar visas i 3D
  if (!rum.length) return null;
  const xs = rum.flatMap((r) => r.p.map((q) => q[0])), zs = rum.flatMap((r) => r.p.map((q) => q[1]));
  const box = [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)];
  if (box[2] - box[0] < 0.5 || box[3] - box[1] < 0.5) return null;
  const grupper = rum.map((r) => {
    const x = r.p.map((q) => q[0]), z = r.p.map((q) => q[1]), o = raMap.get(r.id) || {};
    return { id: r.id, namn: (en && typeof o.namn_en === "string" && o.namn_en) || r.namn || r.id, ljus: lampor(h, r.area_id), rum: [[Math.min(...x), Math.min(...z), Math.max(...x), Math.max(...z)]], pp: [r.p] };
  });
  return { format: 1, box, grupper, kalla: "ritning" };
}

export async function lasRitningsPlan(h) {
  try { return planUrRitning(await las(h, PLAN_NYCKEL), h); } catch (e) { return null; }
}
