



import { esc } from "./text.js";
import { t } from "./lang.js";
import { isOn, lampName } from "./quick-lamp-sheet.js";

export const ZOOM_DETAIL = 2, HIT = 44, FONT = 13, LONG_MS = 500, MOVE_PX = 12, MAX_PILLS = 3;
export const CSS = `
  .sk-plan{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;overflow:visible;font:600 ${FONT}px system-ui,sans-serif}
  .sk-plan [data-e],.sk-plan [data-cam]{pointer-events:auto;cursor:pointer;touch-action:none}
  .sk-plan .hit{fill:transparent}
  .sk-plan [data-e]:focus-visible .hit,.sk-plan [data-cam]:focus-visible .hit{stroke:var(--sg-fokus,#fff);stroke-width:3;vector-effect:non-scaling-stroke}
  .sk-plan [data-e]:focus-visible,.sk-plan [data-cam]:focus-visible{outline:none}
  .sk-plan .lbl rect,.sk-plan .wt rect{fill:#14161a;fill-opacity:.88}.sk-plan .lbl text,.sk-plan .wt text{fill:#fff}
  .sk-plan .pd-on{fill:var(--sg-tand);stroke:#14161a;stroke-width:1;vector-effect:non-scaling-stroke}
  .sk-plan .pd-off{fill:none;stroke:#e6e6e6;stroke-width:2;vector-effect:non-scaling-stroke}
  .sk-plan .pd-edge{fill:none;stroke:#14161a;stroke-width:4.5;vector-effect:non-scaling-stroke}
  .sk-pill-rad{display:flex;gap:8px;flex-wrap:wrap}
  .sk-pill-rad .pl{display:inline-flex;align-items:center;gap:6px;min-height:44px;padding:0 14px;border-radius:999px;border:2px solid var(--sg-p-grafit-500,#555);background:var(--sg-p-grafit-a92,#14161aeb);color:#fff;font:600 ${FONT / 16}rem system-ui,sans-serif}
  .sk-pill-rad .pl.act{border-color:var(--sg-bild-oppen)}
  .sk-pill-rad button.pl{cursor:pointer}.sk-pill-rad button.pl:focus-visible{outline:3px solid var(--sg-fokus,#fff);outline-offset:2px}
`;

const n1 = (v) => (Math.round(v * 10) / 10).toString();
const finite = (a) => Array.isArray(a) && a.length === 2 && a.every(Number.isFinite);


export function inscribed(r, W, H, N = 24) {
  const P = (r.poly && r.poly.length >= 3 ? r.poly : r.box ? [[r.box[0], r.box[1]], [r.box[2], r.box[1]], [r.box[2], r.box[3]], [r.box[0], r.box[3]]] : null);
  if (!P) return null;
  const pts = P.map(([x, y]) => [x * W, y * H]), xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const inside = (x, y) => { let c = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) if ((pts[i][1] > y) !== (pts[j][1] > y) && x < ((pts[j][0] - pts[i][0]) * (y - pts[i][1])) / (pts[j][1] - pts[i][1]) + pts[i][0]) c = !c; return c; };
  const dist = (x, y) => { let d = Infinity; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [ax, ay] = pts[j], [bx, by] = pts[i], dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy || 1, u = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L)); d = Math.min(d, Math.hypot(x - ax - u * dx, y - ay - u * dy)); } return d; };
  let best = null;
  for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) { const x = x0 + ((x1 - x0) * i) / N, y = y0 + ((y1 - y0) * j) / N; if (!inside(x, y)) continue; const d = dist(x, y); if (!best || d > best.r) best = { x, y, r: d }; }
  return best;
}


/** `k` = the text size chosen on the device (1–2). A label that does not fit its room at that size is tried smaller, never below 13 px. */
export function layoutLabels(h, rooms, W, H, s, taken = [], k = 1) {
  const lit = (r) => (r.lights || (r.lamps || []).map((l) => l.entity)).some((e) => isOn(h.states[e]));
  const order = rooms.filter((r) => r && r.nameLabel).map((r) => ({ r, lit: lit(r), a: r.yta || 0 })).sort((p, q) => q.lit - p.lit || q.a - p.a);
  const placed = taken.slice(), out = [];
  for (const { r } of order) {
    const c = inscribed(r, W, H); if (!c) continue;
    const cx = c.x * s, cy = c.y * s;
    for (const f of k > 1 ? [k, (1 + k) / 2, 1] : [1]) {
      const w = r.nameLabel.length * 7.4 * f + 12, hh = FONT * f + 8;
      if (w > 2 * c.r * s * 0.92) continue;
      const b = [cx - w / 2, cy - hh / 2, cx + w / 2, cy + hh / 2];
      if (placed.some((p) => b[0] < p[2] + 2 && p[0] < b[2] + 2 && b[1] < p[3] + 2 && p[1] < b[3] + 2)) continue;
      placed.push(b); out.push({ id: r.id, text: r.nameLabel, x: c.x, y: c.y, w: w / s, h: hh / s, f }); break;
    }
  }
  return out;
}


function dot(h, r, l, W, H, s, on_) {
  const S = h.states[l.entity], on = isOn(S), n = lampName(h, l.entity, r.nameLabel), x = l.xy[0] * W, y = l.xy[1] * H, u = 1 / s, d = (on ? 6 : 6.5) * u;
  const lab = `${r.nameLabel}: ${n}, ${t(h, on ? "on (light)" : "off (light)")}`;
  const tab = on_ ? 0 : -1;
  return `<g data-e="${esc(l.entity)}" data-r="${esc(r.id)}" role="button" aria-pressed="${on}" aria-label="${esc(lab)}" tabindex="${tab}"${on_ ? "" : ' aria-hidden="true"'}>`
    + `<rect class="hit" x="${n1(x - HIT * u / 2)}" y="${n1(y - HIT * u / 2)}" width="${n1(HIT * u)}" height="${n1(HIT * u)}"/>`
    + (on ? `<circle class="pd-on" cx="${n1(x)}" cy="${n1(y)}" r="${n1(d)}"/>` : `<circle class="pd-edge" cx="${n1(x)}" cy="${n1(y)}" r="${n1(d)}"/><circle class="pd-off" cx="${n1(x)}" cy="${n1(y)}" r="${n1(d)}"/>`) + `</g>`;
}

const camGlyph = (x, y, u) => `<path d="M${n1(x - 8 * u)} ${n1(y - 4 * u)}h${n1(11 * u)}v${n1(8 * u)}h${n1(-11 * u)}zM${n1(x + 3 * u)} ${n1(y - 1 * u)}l${n1(5 * u)} ${n1(-3 * u)}v${n1(8 * u)}l${n1(-5 * u)} ${n1(-3 * u)}z" fill="#fff" stroke="#14161a" stroke-width="1" vector-effect="non-scaling-stroke"/>`;


/** Top right, or below what already lies there. taken: boxes [x0, y0, x1, y1] on the screen. */
export function compassTop(W, s, taken = []) {
  let y = 20; const x = W * s - 20;
  for (const [x0, y0, x1, y1] of taken.slice().sort((a, b) => a[1] - b[1])) if (x + 14 > x0 && x - 14 < x1 && y + 14 > y0 && y - 14 < y1) y = y1 + 18;
  return y;
}
export function compass(W, s, north = 0, h, top = 20) {
  const u = 1 / s, c = 24 * u, x = W - 20 * u, y = top * u;
  return `<g class="kompass" role="img" aria-label="${t(h, "North")}" transform="rotate(${n1(north)} ${n1(x)} ${n1(y)})"><circle cx="${n1(x)}" cy="${n1(y)}" r="${n1(c / 2)}" fill="#14161a" fill-opacity=".88" stroke="#fff" stroke-width="1" vector-effect="non-scaling-stroke"/>`
    + `<path d="M${n1(x)} ${n1(y - c / 2 + 3 * u)}l${n1(4 * u)} ${n1(c / 2)}h${n1(-8 * u)}z" fill="#fff"/><text x="${n1(x)}" y="${n1(y + c / 2 - 2 * u)}" font-size="${n1(8 * u)}" text-anchor="middle" fill="#fff">N</text></g>`;
}



export function render(h, rooms, o) {
  const { W, H } = o, s = o.s || 1, u = 1 / s, z = o.zoom || 1, detail = z >= ZOOM_DETAIL, R = (rooms || []).filter((r) => r && r.id);
  const lamps = R.flatMap((r) => (r.lamps || []).filter((l) => l && l.entity && h.states[l.entity] && finite(l.xy)).map((l) => [r, l]));
  const dots = lamps.filter(([, l]) => detail || isOn(h.states[l.entity])).map(([r, l]) => dot(h, r, l, W, H, s, detail)).join("");
  const dotBoxes = lamps.filter(([, l]) => detail || isOn(h.states[l.entity])).map(([, l]) => [l.xy[0] * W * s - 12, l.xy[1] * H * s - 12, l.xy[0] * W * s + 12, l.xy[1] * H * s + 12]);
  const top = compassTop(W, s, o.taken), labels = layoutLabels(h, R, W, H, s, [...(o.taken || []), ...dotBoxes, [W * s - 34, top - 14, W * s - 6, top + 14]], o.text || 1);
  const lab = labels.map((a) => `<g class="lbl" aria-hidden="true"><rect x="${n1(a.x - a.w / 2)}" y="${n1(a.y - a.h / 2)}" width="${n1(a.w)}" height="${n1(a.h)}" rx="${n1(a.h / 2)}"/><text x="${n1(a.x)}" y="${n1(a.y + 4.5 * a.f * u)}" font-size="${n1(FONT * a.f * u)}" text-anchor="middle">${esc(a.text)}</text></g>`).join("");
  const watts = detail ? labels.filter((a) => Number.isFinite((o.watts || {})[a.id])).map((a) => { const t = `${Math.round(o.watts[a.id])} W`, w = (t.length * 7.4 + 10) * u;
    return `<g class="wt" aria-hidden="true"><rect x="${n1(a.x - w / 2)}" y="${n1(a.y + a.h / 2 + 2 * u)}" width="${n1(w)}" height="${n1(18 * u)}" rx="${n1(9 * u)}"/><text x="${n1(a.x)}" y="${n1(a.y + a.h / 2 + 15 * u)}" font-size="${n1(12 * u)}" text-anchor="middle">${t}</text></g>`; }).join("") : "";
  const cams = detail ? (o.cams || []).filter((c) => c && c.id && finite(c.xy)).map((c) => { const x = c.xy[0] * W, y = c.xy[1] * H;
    return `<g data-cam="${esc(c.id)}" role="button" tabindex="0" aria-label="${esc(c.name || c.id)}"><rect class="hit" x="${n1(x - HIT * u / 2)}" y="${n1(y - HIT * u / 2)}" width="${n1(HIT * u)}" height="${n1(HIT * u)}"/>${camGlyph(x, y, u)}</g>`; }).join("") : "";
  return `<svg class="sk-plan" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" focusable="false" role="group" aria-label="${esc(t(h, "Lights in the house"))}">${lab}${watts}${cams}${dots}${compass(W, s, o.north || 0, h, top)}</svg>`;
}


export function pills(items) {
  const L = (items || []).filter((p) => p && p.text).sort((a, b) => (b.kind === "act") - (a.kind === "act")).slice(0, MAX_PILLS);
  return `<div class="sk-pill-rad">${L.map((p) => (p.kind === "act" ? `<button type="button" class="pl act" data-pill="${esc(p.id || "")}">${p.icon || ""}${esc(p.text)}</button>` : `<span class="pl">${p.icon || ""}${esc(p.text)}</span>`)).join("")}</div>`;
}


export function bind(root, act) {
  let g = null; const stop = () => { if (g) clearTimeout(g.t); g = null; };
  const hit = (ev) => ev.target.closest && ev.target.closest("[data-e],[data-cam]");
  root.addEventListener("pointerdown", (ev) => { const b = hit(ev); if (!b || !b.dataset.e) return; stop(); g = { x: ev.clientX, y: ev.clientY, t: setTimeout(() => { if (g) { b._long = true; act.room(b.dataset.r); } }, LONG_MS) }; });
  root.addEventListener("pointermove", (ev) => { if (g && Math.hypot(ev.clientX - g.x, ev.clientY - g.y) > MOVE_PX) stop(); });
  root.addEventListener("pointerup", () => { if (g) clearTimeout(g.t); }); root.addEventListener("pointercancel", stop);
  const go = (b) => { if (b.dataset.cam) act.cam(b.dataset.cam); else if (b._long) { b._long = false; g = null; } else { g = null; act.toggle(b.dataset.e); } };
  root.addEventListener("click", (ev) => { const b = hit(ev); if (!b) return; ev.stopPropagation(); ev.preventDefault(); go(b); });
  root.addEventListener("keydown", (ev) => { const b = hit(ev); if (b && (ev.key === "Enter" || ev.key === " ")) { ev.preventDefault(); go(b); } });
}
