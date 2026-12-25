

import { icon } from "./icons.js";
import { esc } from "./text.js";
import { t, byNumber } from "./lang.js";
import { areaOf } from "./quick-badges.js";
import { partLight } from "./light-parts.js";

export const DRAG_PX = 10, STEP = 10;
export const CSS = `
  .ark .lampor.lb-lista{grid-template-columns:repeat(auto-fill,minmax(min(100%,12.5rem),1fr));grid-auto-rows:max-content}
  .ark .lampor li.lb{display:grid;padding:0;overflow:hidden}
  .lb .lb-t{position:relative;display:flex;align-items:center;gap:8px;min-height:56px;padding:6px 10px;box-sizing:border-box;cursor:pointer;touch-action:pan-y;user-select:none;-webkit-user-select:none;border-radius:var(--sg-r)}
  .lb .lb-t:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:-3px}
  .lb .lb-f{position:absolute;left:0;top:0;bottom:0;width:0;background:var(--sg-tand);opacity:.28;pointer-events:none}
  .lb .lb-t>*{position:relative}.lb .lb-t>.lb-f{position:absolute}
  .lb .ln{display:flex;flex-direction:column;line-height:1.2;min-width:0;flex:1;text-align:left}.lb .ln small{font-variant-numeric:tabular-nums}
  .wd{display:inline-block;max-width:100%;overflow-wrap:break-word}
  .lb.drag .lb-t{cursor:ew-resize}
  .ark .panel.rm{display:flex;flex-direction:column;overflow:hidden auto}.ark :is(.lst,.rm) .topp{flex:none;flex-wrap:wrap}.ark :is(.lst,.rm) .topp>*{flex:none;max-width:100%}.ark :is(.lst,.rm) .topp h3{flex:1 0 auto}.rm>*{flex:none}.rm .utsnitt{flex:0 100 auto;min-height:48px}.rm .lampor{flex:0 1 auto;min-height:96px;overflow-y:auto;overscroll-behavior:contain}
  @media (prefers-reduced-motion:no-preference){.lb .lb-f{transition:width .15s ease-out}.lb.drag .lb-f{transition:none}}
`;


export function roomLights(h, rooms) {
  const ex = rooms.map((l) => { const o = [], s = new Set(), add = (e, d) => { if (s.has(e)) return; s.add(e); const m = h.states[e] && h.states[e].attributes.entity_id; if (Array.isArray(m) && d < 4 && m.some((x) => h.states[x])) m.forEach((x) => add(x, d + 1)); else o.push(e); }; l.forEach((e) => add(e, 0)); return o; });
  const yearNo = ex.map((o) => { const n = {}; let b = null; o.forEach((e) => { const a = areaOf(h, e); if (a && (n[a] = (n[a] || 0) + 1) > (n[b] || 0)) b = a; }); return b; }), taken = new Set(ex.flat());
  return ex.map((o, i) => (yearNo[i] && yearNo.filter((x) => x === yearNo[i]).length === 1 ? [...o, ...Object.keys(h.entities || {}).filter((e) => e.startsWith("light.") && !taken.has(e) && !partLight(h, e) && areaOf(h, e) === yearNo[i] && h.states[e] && h.states[e].state !== "unavailable" && !Array.isArray(h.states[e].attributes.entity_id))] : o));
}

const VOWEL = /[aeiouyåäöæøéèü]/i, LETTER = /\p{L}/u;
/** A name as markup that breaks between words. Only a word too long for a whole line is divided, with a hyphen, before a consonant that a vowel follows. */
export const words = (n) => String(n).split(/(\s+)/).map((w) => (w.length < 9 ? esc(w) : `<span class="wd">${[...w].map((c, i, a) => {
  const cut = i > 2 && i < a.length - 2 && LETTER.test(c) && !VOWEL.test(c) && VOWEL.test(a[i + 1]) && LETTER.test(a[i - 1]) && LETTER.test(a[i - 2]) && !(/h/i.test(c) && !VOWEL.test(a[i - 1])) && !(/k/i.test(c) && /[cs]/i.test(a[i - 1]));
  return (cut ? "\u00ad" : "") + esc(c); }).join("")}</span>`)).join("");

export function lampName(h, e, room) {
  const S = h.states[e]; let n = (S && S.attributes.friendly_name) || e;
  if (room && n.toLowerCase().startsWith(room.toLowerCase()) && /^[\s:\-–·]/.test(n.slice(room.length)) && n.slice(room.length).replace(/^[\s:\-–·]+/, "").length > 0) n = n.slice(room.length).replace(/^[\s:\-–·]+/, "");
  return n.charAt(0).toUpperCase() + n.slice(1);
}
export const isOn = (S) => !!S && S.state === "on";
export const canDim = (S) => !!S && !(S.attributes.supported_color_modes || []).every((m) => m === "onoff");
export const pctOf = (S) => (isOn(S) ? Math.max(1, Math.min(100, Math.round((Number(S.attributes.brightness) || 255) / 2.55))) : 0);

export function sortLamps(h, list, room) {
  return list.filter((e) => h.states[e]).map((e) => [e, isOn(h.states[e]), lampName(h, e, room)])
    .sort((a, b) => b[1] - a[1] || byNumber(a[2], b[2])).map((x) => x[0]);
}

export const roomLevel = (h, list) => Math.max(0, ...list.filter((e) => h.states[e]).map((e) => pctOf(h.states[e])));

export function maskCss(h, r, fa, url) {
  const lit = r.lights.filter((e) => isOn(h.states[e])), at = Object.fromEntries((r.lamps || []).map((l) => [l.entity, l.xy])), m = `url('${url}')`;
  const whole = `-webkit-mask-image:${m};mask-image:${m}`;
  if (!lit.length || lit.length >= r.lights.length || lit.some((e) => !at[e])) return whole;
  const b = r.box || [0, 0, 0.5, 0.5], size = Math.max(b[2] - b[0], (b[3] - b[1]) / fa), dark = r.lights.filter((e) => at[e] && !lit.includes(e)).map((e) => at[e]);
  // the picture has every lamp lit: a lamp's pool ends before the nearest lamp that is off, or that one's light would show as well
  const reach = (p) => Math.max(0.22 * size, Math.min(0.55 * size, 1.1 * Math.min(9, ...dark.map((q) => Math.hypot(p[0] - q[0], (p[1] - q[1]) / fa))))), top = Math.max(...lit.map((e) => pctOf(h.states[e])), 1);
  const g = lit.map((e) => { const R = reach(at[e]); return `radial-gradient(ellipse ${(R * 100).toFixed(1)}% ${(R * fa * 100).toFixed(1)}% at ${(at[e][0] * 100).toFixed(1)}% ${(at[e][1] * 100).toFixed(1)}%,rgba(0,0,0,${(pctOf(h.states[e]) / top).toFixed(2)}) 25%,transparent)`; });
  const img = [m, ...g].join(","), n = g.length;
  return `-webkit-mask-image:${img};mask-image:${img};-webkit-mask-composite:source-in${",source-over".repeat(n)};mask-composite:intersect${",add".repeat(n)}`;
}


export function tile(h, e, room, side = "") {
  const S = h.states[e], on = isOn(S), dim = canDim(S), p = pctOf(S), n = lampName(h, e, room);
  const state = on ? (dim ? `${p} %` : t(h, "On (light)")) : t(h, S.state === "unknown" ? "Unknown state" : "Off (light)");
  const role = dim ? `role="slider" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${p}" aria-valuetext="${esc(on ? `${p} %` : state)}"` : `role="button" aria-pressed="${on}"`;
  return `<li class="lb${on ? " pa" : ""}${side ? " lb-gr" : ""}"><div class="lb-t" tabindex="0" ${role} data-sheet="lamp" data-e="${esc(e)}"${dim ? ` data-dim="${esc(e)}"` : ""} aria-label="${esc(n)}">
    <span class="lb-f" style="width:${dim ? p : on ? 100 : 0}%"></span>${icon("lightBulb")}<span class="ln"><b>${words(n)}</b><small>${esc(state)}</small></span></div>${side}</li>`;
}

/** U: the rows from lamp-view.js, open: the groups that are unfolded. Without them every lamp has a tile. */
export function tiles(h, list, room, prev, U = null, open = null) {
  if (U) return U.rows.length + U.rest.length ? grouped(h, U, room, prev, open || new Set()) : "";
  if (!list.length) return "";
  let o = sortLamps(h, list, room); if (prev && prev.length === o.length && o.every((e) => prev.includes(e))) o = prev;
  return `<ul class="lampor lb-lista">${o.map((e) => tile(h, e, room)).join("")}</ul>`;
}


function grouped(h, U, room, prev, open) {
  const by = new Map(U.rows.map((u) => [u.entity, u.members])), o = keepOrder(sortLamps(h, [...by.keys()], room), prev), more = U.rest.length ? open.has(REST) : false;
  return `<ul class="lampor lb-lista">${o.map((e) => { const m = by.get(e); if (!m) return tile(h, e, room); const on = open.has(e);
    return tile(h, e, room, unfold(h, e, m, on, lampName(h, e, room))) + (on ? sortLamps(h, m, room).map((x) => tile(h, x, room)).join("") : ""); }).join("")}${more ? sortLamps(h, U.rest, room).map((e) => tile(h, e, room)).join("") : ""}</ul>${U.rest.length ? restButton(h, U.rest, more) : ""}`;
}
// the places from before are kept, also when the row of a group has been unfolded in between
const keepOrder = (o, prev) => { const was = prev ? prev.filter((e) => o.includes(e)) : []; return was.length === o.length ? was : o; };
export const REST = "rest";
export const unfold = (h, e, members, open, n) => `<button type="button" class="lv-u" data-sheet="unfold" data-e="${esc(e)}" aria-expanded="${open}" aria-label="${esc(t(h, "{n}: {m} lights one by one", { n, m: members.length }))}"><i aria-hidden="true"></i></button>`;
/** The lamps that a list of one's own leaves out: never hidden without a word, and least of all when one of them is lit. */
export function restButton(h, rest, open) {
  const on = rest.filter((e) => isOn(h.states[e])).length, n = rest.length;
  return `<div class="knappar"><button type="button" data-sheet="unfold" data-e="${REST}" aria-expanded="${open}">${esc(on ? t(h, "Other lights: {n}, {a} on", { n, a: on }) : t(h, "Other lights: {n}", { n }))}</button></div>`;
}

export function bind(root, getH, act) {
  root.querySelectorAll(".lb-t").forEach((el) => {
    if (el._sk) return; el._sk = true;
    const E = () => el.dataset.e, D = () => el.hasAttribute("data-dim"), li = el.parentElement, F = () => el.querySelector(".lb-f");
    let g = null, last = 0, sent = -1;
    const show = (p) => {
      const text = p > 0 ? `${p} %` : t(getH(), "Off (light)"), small = el.querySelector("small");
      F().style.width = p + "%"; el.setAttribute("aria-valuenow", String(p)); el.setAttribute("aria-valuetext", text);
      if (small) small.textContent = text;
    };
    const send = (p, force) => { if (p === sent) return; const now = Date.now(); if (!force && now - last < 200) return; last = now; sent = p; act.dim(E(), p); };
    el.addEventListener("pointerdown", (ev) => { if (ev.button > 0) return; sent = -1; g = { x: ev.clientX, p0: pctOf(getH().states[E()]), moved: false, w: el.getBoundingClientRect().width || 200 }; });
    el.addEventListener("pointermove", (ev) => {
      if (!g || !D()) return; const dx = ev.clientX - g.x;
      if (!g.moved && Math.abs(dx) < DRAG_PX) return;
      if (!g.moved) { g.moved = true; li.classList.add("drag"); act.busy(true); try { el.setPointerCapture(ev.pointerId); } catch (x) {   } }
      const p = Math.max(0, Math.min(100, Math.round(g.p0 + (dx / g.w) * 100)));
      show(p); send(Math.max(1, p), false);
    });
    const end = (ev) => {
      if (!g) return; const m = g.moved; g = null;
      if (m) { li.classList.remove("drag"); el._drag = true; const p = Number(el.getAttribute("aria-valuenow")); if (p <= 0) act.toggle(E(), false); else send(p, true); setTimeout(() => { el._drag = false; act.busy(false); }, 60); }
    };
    el.addEventListener("pointerup", end); el.addEventListener("pointercancel", () => { if (g && g.moved) { li.classList.remove("drag"); act.busy(false); } g = null; });
    el.addEventListener("click", (ev) => { ev.stopPropagation(); if (el._drag) { ev.preventDefault(); return; } act.toggle(E()); });
    el.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); return act.toggle(E()); }
      const d = { ArrowRight: STEP, ArrowUp: STEP, ArrowLeft: -STEP, ArrowDown: -STEP, PageUp: 2 * STEP, PageDown: -2 * STEP, Home: -110, End: 110 }[ev.key]; if (!d || !D()) return;
      ev.preventDefault(); const cur = Number(el.getAttribute("aria-valuenow")), next = Math.max(0, Math.min(100, Math.round(cur / STEP) * STEP + d));
      if (next === cur) return;
      sent = -1; show(next); if (next <= 0) act.toggle(E(), false); else send(next, true);
    });
  });
}
