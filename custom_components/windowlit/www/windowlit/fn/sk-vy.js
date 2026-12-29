

import { t } from "./lang.js";
import { render, bind as bindPlan, CSS as PLAN_CSS } from "./sk-plan.js";
import { fmtTemp } from "./quick-badges.js";

const KEY = "sg_sk_vy", DAY = { dag: "dag", skymning: "skymning", "kvall-av": "kvall-av", natt: "natt" };
export const CSS = `${PLAN_CSS}
  .bild .vy{position:absolute;z-index:2;left:12px;bottom:12px;display:flex;border-radius:22px;overflow:hidden;border:2px solid var(--sg-p-grafit-500,#555);background:var(--sg-p-grafit-a92,#14161aeb)}
  .sk:not([data-l=image_only]) .bild .vy{top:12px;bottom:auto}
  .bild .vy button{min-width:44px;min-height:44px;padding:0 14px;border:0;background:none;color:#fff;font:600 .8125rem system-ui,sans-serif;cursor:pointer}
  .bild .vy button[aria-pressed=true]{--sg-fokus:var(--sg-p-ben-ink);background:var(--sg-p-ben);color:var(--sg-p-ben-ink)}
  .bild .vy button:focus-visible{outline:3px solid var(--sg-fokus,#fff);outline-offset:-3px}
  .bild .skpl{position:absolute;inset:0;pointer-events:none;transform:var(--zt,none);transform-origin:0 0}
  .bild .skpl .sk-plan{pointer-events:none}.bild:not(.z2) .skpl .sk-plan [data-e]{pointer-events:none}
  @media (prefers-reduced-motion:no-preference){.bild .skpl .lbl{animation:sk-namn .2s ease-out}}@keyframes sk-namn{from{opacity:0}}
`;
const store = (v) => { try { if (v) localStorage.setItem(KEY, v); else return localStorage.getItem(KEY); } catch (e) {   } return null; };

export function pick(view, plot, phoneUpright) {
  if (plot === "including") return "section";
  const v = store(); if (v === "plan" || v === "section") return v;
  return view === "plan" || view === "section" ? view : phoneUpright ? "plan" : "section";
}
export const remember = (v) => store(v);
/** A phone held upright begins with the plan, but only a home with a drawn picture of its plan has one worth beginning with.
 *  Without it, and with a picture of the house in section, that is shown. Whoever has chosen the plan, here or in the settings, keeps it. */
export const sectionInstead = (view, setting, hasSection) => view === "plan" && setting !== "plan" && store() !== "plan" && !!hasSection;
export const prefix = (view, set) => "snabbkort-" + (view === "plan" ? "plan" : set);

export function file(P, mode, view) {
  const f = DAY[mode] || "dag";
  return view === "plan" && (f === "skymning" || f === "natt") ? "dygn-" + P.replace(/^snabbkort-/, "") + "-" + f : P + "-" + f;
}
export const button = (H, view) => `<span class="vy" role="group" aria-label="${t(H, "View")}">${["section", "plan"].map((v) => `<button type="button" data-vy="${v}"${v === "plan" ? ' data-word="Plan (view)"' : ""} aria-pressed="${view === v}">${v === "plan" ? t(H, "Plan (view)") : t(H, "Section")}</button>`).join("")}</span>`;

/** Which way is north in the picture that is shown: its own room file knows (land, alt: the two ways to hold it). The common file (pj) can describe older pictures that lay another way, so it is
 *  only asked when the room file says nothing. Gives layer() its pj and orient. */
export function northOf(land, alt, portrait, pj) {
  const orient = portrait ? "portrait" : "landscape", own = ((portrait ? alt : land) || {}).north, p = pj || {};
  return [Number.isFinite(own) ? { ...p, images: { ...p.images, [orient]: { ...(p.images || {})[orient], compassDegrees: own } } } : p, orient];
}
const cornersOf = (s) => String(s || "").trim().split(/\s+/).map((q) => q.split(",").map(Number)).filter((q) => q.length === 2 && q.every(Number.isFinite));
/** temps: the signs of the rooms say the temperature too. dots, signs: false = the card hides them. outside: the lamps outside as outsideDots gives them. They have dots like the lamps in a room, but no name and no floor: "Outside" is not a room here.
 *  For the plan of the 3D card, which has buttons, cameras, a compass and a way to zoom of its own: taken = what lies on the picture there, zoom = how much larger than the whole house, compass: false. */
export function layer(h, L, b, z, pj, orient, outside = [], { temps = false, dots = true, signs = true, taken = null, zoom = z, compass = true, bulbs = 0 } = {}) {
  const W = Math.max(1, b.clientWidth), Hh = Math.max(1, b.clientHeight), I = ((pj || {}).images || {})[orient] || {};
  const rooms = L.room.filter((r) => r.surface || r.poly || r.area).map((r) => ({ id: r.id, nameLabel: r.nameLabel, lights: r.lights, lamps: r.lamps, box: r.box, poly: cornersOf(r.area || r.poly), temp: temps && r.temp !== null && r.temp !== undefined ? fmtTemp(r.temp) : "", yta: r.surface })).concat(outside.map((r) => ({ id: r.id, nameLabel: r.nameLabel, lamps: r.lamps })));
  const cams = !compass ? [] : ((pj || {}).cameras || []).filter((c) => c && Array.isArray(c.xy)).map((c) => ({ id: c.id, name: c.name, xy: c.xy }));
  const text = Math.min(2, Math.max(1, ((typeof getComputedStyle === "function" && parseFloat(getComputedStyle(document.documentElement).fontSize)) || 16) / 16)), B = b.getBoundingClientRect();
  const origin = b.querySelector?.(".skpl")?.getBoundingClientRect?.() || B;
  taken ||= [...b.querySelectorAll(".oppna,.zk,.vy,.sk-ov .pl:not(.tom)")].map((e) => { const r = e.getBoundingClientRect(); return [r.left - origin.left, r.top - origin.top, r.right - origin.left, r.bottom - origin.top].map(Math.round); }).filter((r) => r[2] > r[0]);   // buttons on top of the picture
  return render(h, rooms, { W, H: Hh, s: z, zoom, compass, dots, signs, text, taken, bulbs, cams, watts: {}, north: Number.isFinite(I.compassDegrees) ? I.compassDegrees : 0 });
}
export { bindPlan };
