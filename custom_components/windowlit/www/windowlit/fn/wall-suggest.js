

import { say } from "./lang.js";
import { number } from "../overview.js";
import { LIMIT } from "./planbuild.js";
import { OPENING_STD } from "./opening-type.js";
import { acrossGaps, holesOf, trueWall } from "./wall-openings.js";

const MAXF = 80;
const m2 = (v) => number(v, 2);
const cm = (v) => Math.round(v * 100) / 100;

export const VF_CSS = `
  .rtvf .rtvfl{max-height:18rem;overflow:auto;border:1px solid var(--sg-kant-svag);border-radius:var(--sg-r);padding:2px 8px}
  .rtvf .rtvfl label{display:flex;align-items:center;gap:8px;min-height:44px;cursor:pointer}
  .rtvf .rtvfl label.av{color:var(--sg-text-gra)}
  @media (max-width:700px){.rtvf .rtvfl{max-height:none}}
  .rtvf label.rtrad{flex-wrap:nowrap;min-height:44px}
  .rtvf label.rtrad span{min-width:0}
`;

function otsu(hist, n) {
  let sum = 0; for (let i = 0; i < 256; i++) sum += i * hist[i];
  let sB = 0, wB = 0, bestOf = 0, T = 128;
  for (let i = 0; i < 256; i++) {
    wB += hist[i]; if (!wB) continue; const wF = n - wB; if (!wF) break;
    sB += i * hist[i]; const mB = sB / wB, mF = (sum - sB) / wF, v = wB * wF * (mB - mF) ** 2;
    if (v > bestOf) { bestOf = v; T = (mB + mF) / 2; }
  }
  return T;
}

export function findSegment(data, W, H, p, barrel) {
  const n = W * H, dark = new Uint8Array(n), hist = new Uint32Array(256), lum = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const l = data[4 * i + 3] < 128 ? 255 : (data[4 * i] * 77 + data[4 * i + 1] * 150 + data[4 * i + 2] * 29) >> 8;
    lum[i] = l; hist[l]++;
  }
  const T = Math.min(170, Math.max(50, otsu(hist, n)));
  for (let i = 0; i < n; i++) dark[i] = lum[i] < T ? 1 : 0;
  const minL = Math.max(8, Math.round(0.4 / p)), slit = Math.max(1, Math.round(0.02 / p)), maxT = 0.6 / p;
  const band = (o) => {
    const A = o === "h" ? H : W, B = o === "h" ? W : H, step = o === "h" ? 1 : W;
    let activeOnes = []; const completed = [];
    for (let a = 0; a < A; a++) {
      const lopn = [], base = o === "h" ? a * W : a; let s = -1, last = -99;
      for (let b = 0; b < B; b++) {
        if (!dark[base + b * step]) continue;
        if (s < 0 || b - last > slit + 1) { if (s >= 0 && last - s + 1 >= minL) lopn.push([s, last]); s = b; }
        last = b;
      }
      if (s >= 0 && last - s + 1 >= minL) lopn.push([s, last]);
      const freshOnes = [];
      for (const [s0, s1] of lopn) {
        const m = activeOnes.find((k) => !k.taken && Math.min(k.s1, s1) - Math.max(k.s0, s0) >= 0.6 * Math.max(k.s1 - k.s0, s1 - s0));   // a line along a window runs over the ends of the walls too: it is its own
        if (m) { m.taken = true; m.a1 = a; m.n++; m.sum0 += s0; m.sum1 += s1; m.s0 = s0; m.s1 = s1; freshOnes.push(m); }
        else freshOnes.push({ a0: a, a1: a, n: 1, sum0: s0, sum1: s1, s0, s1, taken: true });
      }
      for (const k of activeOnes) if (!k.taken) completed.push(k);
      for (const k of freshOnes) k.taken = false;
      activeOnes = freshOnes;
      if (completed.length > 20000) return null;
    }
    completed.push(...activeOnes);
    return completed.filter((k) => k.a1 - k.a0 + 1 <= maxT).map((k) => {
      const t = k.a1 - k.a0 + 1;
      return { o, c: (k.a0 + k.a1 + 1) / 2, t, s0: k.sum0 / k.n, s1: k.sum1 / k.n + 1, lin: t * p < 0.07 || t <= 2 };
    });
  };
  const out = [];
  for (const o of ["h", "v"]) {
    const S = band(o); if (!S) return null;

    const lin = S.filter((s) => s.lin).sort((x, y) => x.c - y.c), wall = S.filter((s) => !s.lin), usr = new Set();
    for (let i = 0; i < lin.length; i++) for (let j = i + 1; j < lin.length; j++) {
      const a = lin[i], b = lin[j], d = b.c - a.c; if (d > 0.45 / p) break; if (d < 0.05 / p) continue;
      if (Math.min(a.s1, b.s1) - Math.max(a.s0, b.s0) < 0.6 * Math.min(a.s1 - a.s0, b.s1 - b.s0)) continue;
      wall.push({ o, c: (a.c + b.c) / 2, t: d + (a.t + b.t) / 2, s0: Math.min(a.s0, b.s0), s1: Math.max(a.s1, b.s1), lin: false }); usr.add(a); usr.add(b);
    }
    const rest = lin.filter((s) => !usr.has(s));

    const strikeTogether = (L, gap) => {
      L.sort((x, y) => x.c - y.c || x.s0 - y.s0);
      for (let swap = true; swap;) {
        swap = false;
        for (let i = 0; i < L.length && !swap; i++) for (let j = i + 1; j < L.length; j++) {
          const a = L[i], b = L[j]; if (b.c - a.c > Math.max(0.04 / p, Math.max(a.t, b.t) / 2)) break;
          const apart = Math.max(a.s0, b.s0) - Math.min(a.s1, b.s1); if (apart > gap || (apart > 0 && Math.max(a.t, b.t) > 1.6 * Math.min(a.t, b.t) && Math.min(a.s1 - a.s0, b.s1 - b.s0) * p > 0.5)) continue;
          const la = a.s1 - a.s0, lb = b.s1 - b.s0;
          L[i] = { o, c: (a.c * la + b.c * lb) / (la + lb), t: Math.max(a.t, b.t), s0: Math.min(a.s0, b.s0), s1: Math.max(a.s1, b.s1), lin: a.lin };
          L.splice(j, 1); swap = true; break;
        }
      }
      return L;
    };
    const V = acrossGaps(strikeTogether(wall, 1.0 / p).map((w) => trueWall(w, dark, W, H, p)), dark, W, H, p);

    const R = barrel ? strikeTogether(rest, 0.1 / p).filter((s) => s.s1 - s.s0 >= 1.0 / p && !V.some((w) => Math.abs(w.c - s.c) <= w.t / 2 + 0.03 / p && Math.min(w.s1, s.s1) - Math.max(w.s0, s.s0) > 0.5 * (s.s1 - s.s0))) : [];
    out.push(...V, ...R);
  }

  const tol = 0.4 / p;
  for (const [o1, o2] of [["h", "v"], ["v", "h"]]) {
    const P = out.filter((s) => s.o === o2);
    for (const w of out) {
      if (w.o !== o1) continue;
      for (const k of ["s0", "s1"]) {
        let bestOf = null, bd = tol;
        for (const v of P) { const d = Math.abs(v.c - w[k]); if (d <= bd && w.c >= v.s0 - tol && w.c <= v.s1 + tol) { bd = d; bestOf = v; } }
        if (!bestOf) continue;
        w[k] = bestOf.c; if (w.c < bestOf.s0) bestOf.s0 = w.c; if (w.c > bestOf.s1) bestOf.s1 = w.c;
      }
    }
  }
  return out.filter((s) => (s.s1 - s.s0) * p >= 0.3).map((s) => (s.filled ? { ...s, holes: holesOf(s, dark, W, H, p) } : s));
}

/** Walls that are nearly in line are in line, and what ends at one of them ends there: a step of two centimetres in a picture is the picture's. */
export function inLine(S, near) {
  const lines = {};
  for (const o of ["h", "v"]) {
    const L = lines[o] = []; let last = -Infinity;
    for (const s of S.filter((x) => x.o === o).sort((x, y) => x.c - y.c)) { if (s.c - last > near) L.push([]); L.at(-1).push(s); last = s.c; }
    for (const g of L) { const all = g.reduce((n, s) => n + s.s1 - s.s0, 0); g.c = g.reduce((n, s) => n + s.c * (s.s1 - s.s0), 0) / all; }
  }
  const to = (o, v) => { const g = lines[o].find((x) => x.some((s) => Math.abs(s.c - v) < 0.01)); return g ? g.c : v; };
  return S.map((s) => { const other = s.o === "h" ? "v" : "h"; return { ...s, c: to(s.o, s.c), s0: to(other, s.s0), s1: to(other, s.s1) }; });
}

export const vfMethods = {
  vfKey(u) { return u ? [u.media, u.x, u.z, u.mpp, u.rotation, u.b].join("|") : ""; },
  vfCurrent() { const v = this.vf, u = this.ul(); return v && v.storey === this.storey && v.keyName === this.vfKey(u) ? v : null; },
  async vfFind() {
    const u = this.ul(); if (!u) return;
    const img = this.ulImage(u);
    if (!img) return this.notify("The image has not been fetched yet. Wait a moment and try again.", true);
    this.vfUp = true; this.drawVf(); this.notify("Looking for walls in the image …");
    await new Promise((ok) => setTimeout(ok, 30));
    let S;
    try {
      const W = img.naturalWidth, H = img.naturalHeight, c = document.createElement("canvas"); c.width = W; c.height = H;
      const x = c.getContext("2d", { willReadFrequently: true }); x.fillStyle = "#fff"; x.fillRect(0, 0, W, H); x.drawImage(img, 0, 0);
      S = findSegment(x.getImageData(0, 0, W, H).data, W, H, u.mpp * u.b / W, !!this.vfBarrel);
      if (S) S = this.vfToWorld(u, S, u.b / W);
    } catch (e) { S = undefined; }
    this.vfUp = false;
    if (S === undefined) { this.vf = null; this.drawVf(); return this.notify("The image could not be read. Change the image and try again.", true); }
    if (S === null) { this.vf = null; this.drawVf(); return this.notify("The image has too much pattern to find walls. Try a scanned drawing or trace it.", true); }
    this.vf = { storey: this.storey, keyName: this.vfKey(u), itemList: S.itemList.map((f) => Object.assign(f, { choice: true })), barrel: !!this.vfBarrel, without: S.without, double: S.double };
    this.vfFocus = -1; this.drawVf(); this.draw();
    const n = this.vf.itemList.length;
    if (!n) return this.notify(say(S.double ? "Found no walls in the image that are not already drawn." : this.vfBarrel ? "Found no walls in the image." : "Found no walls in the image. Try ticking Include thin lines."));
    this.notify(say(n === 1 ? "A wall suggestion is shown dashed and numbered in the drawing. Untick it if it is not a wall and choose Use all." : "{n} wall suggestions are shown dashed and numbered in the drawing. Untick those that are not walls, and choose Use all.", { n }));
    const f = this.dlg.querySelector(".rtvf [data-vf='0']"); if (f) f.focus();
  },

  vfToWorld(u, S, f) {
    const straight = Math.abs(((u.rotation % 90) + 90) % 90) < 0.05 || Math.abs(((u.rotation % 90) + 90) % 90 - 90) < 0.05;
    const q = (X, Y) => this.ulToV(u, [X * f - u.b / 2, Y * f - u.h / 2]), snap = (p) => [cm(p[0]), cm(p[1])];
    if (straight) S = inLine(S, 0.05 / (f * u.mpp));
    const finns = this.vg(), itemList = []; let double = 0;
    for (const s of S) {
      const a = snap(s.o === "h" ? q(s.s0, s.c) : q(s.c, s.s0)), b = snap(s.o === "h" ? q(s.s1, s.c) : q(s.c, s.s1));
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.3) continue;
      const t = s.lin ? this.thickness() : Math.min(0.5, Math.max(0.05, cm(s.t * f * u.mpp)));
      const ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      const lik = finns.some((w) => {
        const wl = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]) || 1, wx = (w.b[0] - w.a[0]) / wl, wz = (w.b[1] - w.a[1]) / wl;
        if (Math.abs(ux * wz - uz * wx) > 0.1) return false;
        if (Math.abs((m[0] - w.a[0]) * -wz + (m[1] - w.a[1]) * wx) > Math.max(0.15, w.t)) return false;
        const p0 = (a[0] - w.a[0]) * wx + (a[1] - w.a[1]) * wz, p1 = (b[0] - w.a[0]) * wx + (b[1] - w.a[1]) * wz;
        return Math.min(wl, Math.max(p0, p1)) - Math.max(0, Math.min(p0, p1)) > 0.5 * L;
      });
      if (lik) { double++; continue; }
      if (itemList.some((g) => Math.hypot(g.a[0] - a[0], g.a[1] - a[1]) < 0.05 && Math.hypot(g.b[0] - b[0], g.b[1] - b[1]) < 0.05)) continue;
      const holes = (s.holes || []).map((h) => {
        const m = s.o === "h" ? q((h.s0 + h.s1) / 2, s.c) : q(s.c, (h.s0 + h.s1) / 2), wide = Math.round((h.s1 - h.s0) * f * u.mpp * 20) / 20;
        // The leaf lies to the right of the wall, seen along it, or to the left (openingDraw in drawer-openings.js).
        return { type: h.type === "door" ? "door" : "windowPane", pos: cm((m[0] - a[0]) * ux + (m[1] - a[1]) * uz), width: wide, ...(h.leaf ? { out: h.leaf.side * (s.o === "h" ? 1 : -1), ...(h.leaf.end === "end" ? { handle: "start" } : {}) } : {}) };
      });
      itemList.push({ a, b, t, type: s.lin ? "line" : "wall", L, holes });
    }
    itemList.sort((x, y) => y.L - x.L);
    return { itemList: itemList.slice(0, MAXF), without: Math.max(0, itemList.length - MAXF), double };
  },
  vfAimDir(f) { return Math.abs(f.a[1] - f.b[1]) < 0.01 ? "horizontal" : Math.abs(f.a[0] - f.b[0]) < 0.01 ? "vertical" : "slanted"; },
  drawVf() {
    const fs = this.dlg && this.dlg.querySelector(".rtvf"); if (!fs) return;
    const u = this.ul(); fs.hidden = !u; if (!u) { fs.innerHTML = "<legend>Walls from the image</legend>"; return; }
    if (!fs.dataset.lyss) {
      fs.dataset.lyss = "1";
      fs.addEventListener("focusin", (e) => { const i = e.target.dataset && e.target.dataset.vf; const n = /^\d+$/.test(i || "") ? Number(i) : -1; if (n !== this.vfFocus) { this.vfFocus = n; this.draw(); } });
      fs.addEventListener("focusout", () => { if (this.vfFocus >= 0) { this.vfFocus = -1; this.draw(); } });
    }
    const v = this.vfCurrent(), up = this.vfUp ? ' disabled aria-busy="true"' : "";
    const barrel = `<label class="rtrad" for="rtvft"><input type="checkbox" id="rtvft" data-vf="barrel"${this.vfBarrel ? " checked" : ""}> <span>Include thin lines (single strokes, for example a sketch)</span></label>`;
    if (!v || !v.itemList.length) {
      fs.innerHTML = `<legend>Walls from the image</legend>
        <p class="rthj">Let the drawing tool look for straight walls in the underlay and suggest them. Set the scale first. It works best with a straight, scanned drawing; rotate the image so the walls run straight.</p>
        ${v ? `<p class="rthj">${v.double ? say(v.double === 1 ? "No new walls were found ({n} is already drawn)." : "No new walls were found ({n} are already drawn).", { n: v.double }) : say("No new walls were found.")}</p>` : ""}
        ${barrel}<div class="rtrad"><button type="button" class="rtk" data-rt="vfhitta"${up}>${this.vfUp ? "Searching …" : "Suggest walls from the image"}</button></div>`;
      return;
    }
    const n = v.itemList.length;
    fs.innerHTML = `<legend>Wall suggestions from the image</legend>
      <p class="rthj">${say(v.without ? "{n} suggestions dashed and numbered in the drawing (the {n} longest; {a} more are shown when these are done)." : n === 1 ? "One suggestion dashed and numbered in the drawing." : "{n} suggestions dashed and numbered in the drawing.", { n, a: v.without })} ${say("Untick what is not walls, for example furniture or dimension lines. Doors and windows that are seen come with their wall.")}${this.vfHolesText(v)}</p>
      ${this.vfButtons(v)}
      <div class="rtvfl" role="group" aria-label="Wall suggestions">${v.itemList.map((f, i) => `<label class="${f.choice ? "" : "av"}"><input type="checkbox" data-vf="${i}"${f.choice ? " checked" : ""}> ${say(f.type === "line" ? "Wall {n}: {a} m, {b} cm, {c} (thin line)" : "Wall {n}: {a} m, {b} cm, {c}", { n: i + 1, a: m2(f.L), b: number(f.t * 100, 0), c: say(this.vfAimDir(f)) })}</label>`).join("")}</div>
      ${barrel}<p class="rthj">If you change thin lines, scale or position: choose Not now and search again.</p>`;
  },
  // Over the list: a list of thirty walls is several screens on a phone.
  vfButtons(v) {
    const n = v.itemList.length, k = v.itemList.filter((f) => f.choice).length;
    return `<div class="rtrad rtvfk"><button type="button" class="rtk sg-knapp primar" data-rt="vfvalda"${k ? "" : ' aria-disabled="true"'}>${k === n ? say("Use all ({a})", { a: n }) : say("Use selected ({a})", { a: k })}</button><button type="button" class="rtk" data-rt="vfnej">Not now</button></div>`;
  },
  vfHolesText(v) {
    const of = (type) => v.itemList.reduce((n, f) => n + (f.holes || []).filter((h) => h.type === type).length, 0), d = of("door"), w = of("windowPane");
    return d || w ? " " + say("Found: {a}, {b}.", { a: say(d === 1 ? "one door" : "{n} doors", { n: d }), b: say(w === 1 ? "one window" : "{n} windows", { n: w }) }) : "";
  },
  /** The doors and windows of one suggestion, in the wall it became. */
  vfHoles(w, f) {
    let n = 0; const std = { door: OPENING_STD.door, windowPane: OPENING_STD.windowPane };
    for (const h of f.holes || []) {
      if (this.plan.openings.length >= LIMIT.openings) break;
      const o = this.normOpening({ ...std[h.type], out: 1, ent: null, ...h, id: this.newItemId("o", this.plan.openings), wall: w.id }, w);
      if (o && !this.collision(o)) { this.plan.openings.push(o); n++; }
    }
    return n;
  },
  vfOthers(t) {
    const f = t.dataset && t.dataset.vf; if (f == null) return false;
    if (f === "barrel") { this.vfBarrel = t.checked; return true; }
    const v = this.vfCurrent(), g = v && v.itemList[Number(f)]; if (!g) return true;
    g.choice = t.checked; t.parentElement.classList.toggle("av", !g.choice);
    const b = this.dlg.querySelector(".rtvfk"); if (b) b.outerHTML = this.vfButtons(v);
    this.draw(); return true;
  },
  vfClick(a) {
    if (!a.startsWith("vf")) return false;
    if (a === "vfhitta") { if (!this.vfUp) this.vfFind(); return true; }
    const v = this.vfCurrent();
    if (a === "vfnej") {
      this.vf = null; this.vfFocus = -1; this.drawVf(); this.draw(); this.notify("The wall suggestions are hidden.");
      const b = this.dlg.querySelector('[data-rt="vfhitta"]'); if (b) b.focus(); return true;
    }
    if (!v) return true;
    const L = v.itemList.filter((f) => a === "vfalla" || f.choice);
    if (!L.length) { this.notify("No suggestions are selected. Tick the walls you want.", true); return true; }
    const place = LIMIT.wallList - this.plan.wallList.length;
    if (place <= 0) { this.notify(say("The drawing already has {n} walls, which is the highest.", { n: LIMIT.wallList }), true); return true; }
    this.before(); let n = 0, holes = 0; for (const f of L.slice(0, place)) { const w = this.addWall(f.a, f.b, f.t); if (w) { n++; holes += this.vfHoles(w, f); } }
    this.vf = null; this.vfFocus = -1; this.after("");
    const surfaces = (this.suggestion || []).length;
    this.notify(`${L.length > n ? say(n === 1 ? "One wall added from the image ({a} did not fit, at most {b})." : "{n} walls added from the image ({a} did not fit, at most {b}).", { n, a: L.length - n, b: LIMIT.wallList }) : say(n === 1 ? "One wall added from the image." : "{n} walls added from the image.", { n })} ${holes ? say(holes === 1 ? "One door or window came with them." : "{n} doors and windows came with them.", { n: holes }) + " " : ""}${surfaces ? say(surfaces === 1 ? "The walls close one area – Make a room is under Suggested rooms." : "The walls close {n} areas – Make a room is under Suggested rooms.", { n: surfaces }) : say("Undo removes them again.")}`);
    const fb = this.dlg.querySelector(surfaces ? ".rtforslag button" : '[data-rt="vfhitta"]'); if (fb) fb.focus();
    return true;
  },
  drawVfGround(x, label) {
    const v = this.vfCurrent(); if (!v) return;
    v.itemList.forEach((f, i) => {
      const [ax, ay] = this.toSk(f.a), [bx, by] = this.toSk(f.b), fok = i === this.vfFocus;
      x.lineCap = "butt"; x.beginPath(); x.moveTo(ax, ay); x.lineTo(bx, by);
      if (fok) { x.setLineDash([]); x.strokeStyle = "#efe4d0"; x.lineWidth = Math.max(6, f.t * this.view.s + 4); x.stroke(); }
      x.setLineDash(f.choice ? [10, 6] : [4, 6]); x.strokeStyle = f.choice ? "#7ee2a8" : "#8a93a8"; x.lineWidth = f.choice ? Math.max(3, f.t * this.view.s) : 2; x.stroke(); x.setLineDash([]);
      if (f.choice) for (const h of f.holes || []) {   // a door is a gap, a window a gap with a line in it
        const k = (s) => [ax + (bx - ax) * s / f.L, ay + (by - ay) * s / f.L], [px, py] = k(h.pos - h.width / 2), [qx, qy] = k(h.pos + h.width / 2), wide = Math.max(3, f.t * this.view.s);
        const line = (colour, w) => { x.strokeStyle = colour; x.lineWidth = w; x.beginPath(); x.moveTo(px, py); x.lineTo(qx, qy); x.stroke(); };
        line("#171512", wide + 1); if (h.type === "windowPane") line("#7ee2a8", 2);
      }
      x.textAlign = "center"; label(String(i + 1), (ax + bx) / 2, (ay + by) / 2 - 8, fok ? "#efe4d0" : f.choice ? "#7ee2a8" : "#ddd5c8");
    });
  },
};
