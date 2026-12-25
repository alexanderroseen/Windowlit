

import { esc } from "./text.js";
import { t } from "./lang.js";
import { isOn, lampName } from "./quick-lamp-sheet.js";

export const ZOOM_DOTS = 2, LONG_MS = 500, MOVE_PX = 12;
export const zoomedIn = (z) => !!z && z.s >= ZOOM_DOTS;
export const CSS = `
  .bild .prick{position:absolute;inset:0;pointer-events:none;transform:var(--zt,none);transform-origin:0 0;--zs:1}
  .bild .prick button{position:absolute;display:none;place-items:center;width:calc(44px / var(--zs,1));height:calc(44px / var(--zs,1));margin:calc(-22px / var(--zs,1)) 0 0 calc(-22px / var(--zs,1));padding:0;border:0;background:none;cursor:pointer;pointer-events:none;touch-action:none}
  .bild .prick button.pa{display:grid}.bild.z2 .prick{z-index:1}.bild.z2 .prick button{display:grid;pointer-events:auto}
  .bild .prick i{display:block;box-sizing:border-box;width:calc(11px / var(--zs,1));height:calc(11px / var(--zs,1));min-width:5px;min-height:5px;border-radius:50%;pointer-events:none}
  .bild.z2 .prick i{width:calc(16px / var(--zs,1));height:calc(16px / var(--zs,1))}
  .bild .prick .pa i{background:var(--sg-tand);border:2px solid #fff;box-shadow:0 0 0 1.5px rgba(0,0,0,.6)}
  .bild .prick button:not(.pa) i{background:transparent;border:2px solid #fff;box-shadow:0 0 0 1.5px rgba(0,0,0,.6),inset 0 0 0 1.5px rgba(0,0,0,.6)}
  .bild .prick button:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:-2px;border-radius:50%}
`;

/** One dot for each lamp in the picture: [key, markup]. */
export function dotList(h, room) {
  return room.flatMap((r) => (r.lamps || []).filter((l) => l && l.entity && h.states[l.entity] && Array.isArray(l.xy) && l.xy.length === 2).map((l, i) => {
    const on = isOn(h.states[l.entity]), n = lampName(h, l.entity, r.nameLabel);
    return [`${r.id}|${l.entity}|${i}`, `<button type="button" class="${on ? "pa" : ""}" style="left:${(l.xy[0] * 100).toFixed(2)}%;top:${(l.xy[1] * 100).toFixed(2)}%" data-e="${esc(l.entity)}" data-r="${esc(r.id)}" aria-pressed="${on}" aria-label="${esc(`${r.nameLabel}: ${n}, ${t(h, on ? "on (light)" : "off (light)")}`)}" tabindex="-1" aria-hidden="true"><i></i></button>`];
  }));
}
export const dots = (h, room) => dotList(h, room).map((x) => x[1]).join("");

export function applyZoom(b, s) {
  const z2 = s >= ZOOM_DOTS; b.classList.toggle("z2", z2);
  const p = b.querySelector(".prick"); if (!p) return; p.style.setProperty("--zs", String(s));
  p.querySelectorAll("button").forEach((x) => { x.tabIndex = z2 ? 0 : -1; x.setAttribute("aria-hidden", String(!z2)); });
}

export function bind(root, act) {
  let g = null;
  const stop = () => { if (g) clearTimeout(g.t); g = null; };
  root.addEventListener("pointerdown", (ev) => { const b = ev.target.closest && ev.target.closest("button"); if (!b) return; stop(); g = { b, x: ev.clientX, y: ev.clientY, long: false, t: setTimeout(() => { const pic = b.closest(".bild"); if (g && !(pic && pic._fingers > 1)) { g.long = true; b._long = true; act.room(b.dataset.r); } }, LONG_MS) }; });
  root.addEventListener("pointermove", (ev) => { if (g && Math.hypot(ev.clientX - g.x, ev.clientY - g.y) > MOVE_PX) stop(); });
  root.addEventListener("pointerup", () => { if (g) clearTimeout(g.t); });
  root.addEventListener("pointercancel", stop);
  root.addEventListener("click", (ev) => {
    const b = ev.target.closest && ev.target.closest("button"); if (!b) return; ev.stopPropagation(); ev.preventDefault();
    if (b._long) { b._long = false; g = null; return; }
    g = null; act.toggle(b.dataset.e);
  });
}
