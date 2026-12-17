// N15 / REGISTER PRODUKT-I48 (förebild bild 37, 39): väggvy för möblering mot en vägg – 2D bredvid 3D medan man möblerar i Inred.
// - Knappen Väggvy när en möbel är i handen: väggen den står mot ritas rakt framifrån (sett från rummet) i en panel bredvid bilden.
//   Väggbitarna ur modellen (luckor = dörrar och fönster), golv och tak, möblerna som står mot väggen och den i handen (+ de som följer med).
// - Mått: fritt till vänster och höger (till granne eller väggens slut), höjd och avstånd till väggen. Uppdateras när möbeln flyttas i 3D.
// - Dra möbeln i väggvyn eller använd pilarna (1 cm, Skift 10 cm): den flyttas längs väggen, snäpper kant i kant mot grannar och väggens ände.
// - Inget sparas här: allt ändrar utkastet, som Spara/Avbryt i Inred. Låst möbel kan inte flyttas. Bara med nya designen.
// Laddas av fn/inredmodul.js; this.m = Inred-modulen, this.k = kortet.
import { esc } from "./text.js";
import { icon } from "./ikoner.js";
import { styleEl, THREE } from "../oversikt.js";
import { wallSurfaces } from "./inred.js";
import { family, furnitureOf } from "./byggsats.js";

const CSS = `
  .sgvv{position:absolute;right:8px;top:64px;z-index:3;width:min(46%,560px);box-sizing:border-box;padding:10px 12px;border:1px solid var(--sg-kant-svag);border-radius:var(--sg-r-m,10px);
    background:var(--sg-yta-panel);color:var(--sg-text);font-size:var(--sg-fs);box-shadow:var(--sg-skugga-1);pointer-events:auto}
  .sgvv[hidden]{display:none}
  .sgvv header{display:flex;align-items:center;gap:8px}.sgvv h3{flex:1;margin:0;font-size:inherit}
  .sgvv button{min-width:44px;min-height:44px;border:1px solid var(--sg-kant);border-radius:var(--sg-r,8px);background:var(--sg-yta-rad);color:var(--sg-text);font:inherit;cursor:pointer}
  .sgvv button:focus-visible,.sgvv svg .hand:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:2px}
  .sgvv svg{display:block;width:100%;height:auto;margin:6px 0;touch-action:none}
  .sgvv .vagg{fill:var(--sg-yta-rad);stroke:var(--sg-text-3);stroke-width:1.5}
  .sgvv .golv{stroke:var(--sg-text-2);stroke-width:2}
  .sgvv .mob{fill:none;stroke:var(--sg-text-2);stroke-width:1.5;stroke-dasharray:5 3}
  .sgvv .hand{fill:var(--sg-aktiv);fill-opacity:.25;stroke:var(--sg-aktiv);stroke-width:2.5;cursor:ew-resize}
  .sgvv .med{fill:var(--sg-aktiv);fill-opacity:.12;stroke:var(--sg-aktiv);stroke-width:1.5}
  .sgvv .matt{stroke:var(--sg-text);stroke-width:1}.sgvv text{fill:var(--sg-text);font-size:12px}.sgvv text.namn{fill:var(--sg-text-2)}
  .sgvv p{margin:4px 0}.sgvv .rad{display:flex;flex-wrap:wrap;gap:6px}
  @media (max-width:640px){.sgvv{left:8px;right:8px;top:auto;bottom:8px;width:auto;max-height:55%;overflow:auto}}`;
const cm = (v) => `${(Math.round(v * 100) / 100).toFixed(2).replace(".", ",")} m`;
const MOB = /^(mobel_|fm_|dack_altan_mobel_)/;

export class WallView {
  constructor(m) {
    this.m = m; this.k = m.k; this.turnedOn = false;
    const el = this.el = document.createElement("section"); el.className = "sgvv"; el.hidden = true; el.setAttribute("aria-label", "Väggvy");
    el.append(styleEl(CSS)); this.k._frame_el.append(el);
    el.addEventListener("click", (e) => { const b = e.target.closest("button[data-vv]"); if (b) this.button(b.dataset.vv); });
    el.addEventListener("keydown", (e) => {
      if (e.key === "Escape") { e.stopPropagation(); return this.close(true); }
      if (!e.target.classList || !e.target.classList.contains("hand") || !/^Arrow(Left|Right)$/.test(e.key)) return;
      e.preventDefault(); e.stopPropagation(); this.relocate((e.key === "ArrowLeft" ? -1 : 1) * (e.shiftKey ? 0.1 : 0.01), true);
    });
  }
  teardown() { this.el.remove(); }
  openUp() { this.turnedOn = true; this.wall = null; this.draw(); const h = this.el.querySelector(".hand") || this.el.querySelector("button"); if (h) h.focus({ preventScroll: true }); }
  close(focus) { this.turnedOn = false; this.el.hidden = true; this.m.draw(); if (focus) { const b = this.m.panel && this.m.panel.querySelector("[data-fm=wall]"); if (b) b.focus(); } }

  // ---------- väggen ----------
  drawer() { const f = this.m.ratio; return f ? new THREE.Box3().setFromObject(f) : null; }
  chooseWall(B) {   // väggytan närmast möbelns mitt, vänd mot den och framför den; sedan alla bitar i samma plan intill (dörrar/fönster = luckor)
    const Y = wallSurfaces(this.k._data), c = B.getCenter(new THREE.Vector3());
    let bestOf = null, bd = 2.5;
    for (const v of Y) {
      const d = (c.x - v.a[0]) * v.n[0] + (c.z - v.a[1]) * v.n[1]; if (d < -0.05 || d > bd || v.y1 > B.min.y + 0.3) continue;
      const r = [v.n[1], -v.n[0]], s = (c.x - v.a[0]) * r[0] + (c.z - v.a[1]) * r[1], sb = (v.b[0] - v.a[0]) * r[0] + (v.b[1] - v.a[1]) * r[1];
      if (s < Math.min(0, sb) - 0.3 || s > Math.max(0, sb) + 0.3) continue;
      bd = d; bestOf = v;
    }
    if (!bestOf) return null;
    const n = bestOf.n, r = [n[1], -n[0]], o = bestOf.a, off = o[0] * n[0] + o[1] * n[1], S = (p) => (p[0] - o[0]) * r[0] + (p[1] - o[1]) * r[1];
    let pieces = Y.filter((v) => v.n[0] * n[0] + v.n[1] * n[1] > 0.999 && Math.abs(v.a[0] * n[0] + v.a[1] * n[1] - off) < 0.03)
      .map((v) => ({ s1: Math.min(S(v.a), S(v.b)), s2: Math.max(S(v.a), S(v.b)), y1: v.y1, y2: v.y2 })).sort((a, b) => a.s1 - b.s1);
    const i0 = pieces.findIndex((b) => b.s1 <= S([bestOf.a[0], bestOf.a[1]]) + 0.01 && b.s2 >= S([bestOf.b[0], bestOf.b[1]]) - 0.01);
    let lo = Math.max(0, i0), hi = lo, s2 = pieces[lo].s2, s1 = pieces[lo].s1;   // sammanhängande: glapp högst 1,3 m (dörr), annars annan vägg
    while (hi + 1 < pieces.length && pieces[hi + 1].s1 <= s2 + 1.3) { hi++; s2 = Math.max(s2, pieces[hi].s2); }
    for (let j = lo - 1; j >= 0; j--) { if (pieces[j].s2 >= s1 - 1.3) { lo = j; s1 = Math.min(s1, pieces[j].s1); } else break; }
    pieces = pieces.slice(lo, hi + 1);
    const room = this.k._roomAt(c.x, c.z), rb = room && room.box;   // bara den del av väggen som hör till möbelns rum
    if (rb) {
      const ss = [[rb[0], rb[1]], [rb[2], rb[1]], [rb[0], rb[3]], [rb[2], rb[3]]].map(S), a = Math.min(...ss) - 0.05, b = Math.max(...ss) + 0.05;
      pieces = pieces.filter((x) => x.s2 > a && x.s1 < b).map((x) => ({ ...x, s1: Math.max(x.s1, a), s2: Math.min(x.s2, b) }));
      if (pieces.length) { s1 = Math.min(...pieces.map((x) => x.s1)); s2 = Math.max(...pieces.map((x) => x.s2)); }
    }
    if (!pieces.length) return null;
    return { n, r, o, s1, s2, y1: Math.min(...pieces.map((b) => b.y1)), y2: Math.max(...pieces.map((b) => b.y2)), pieces, room };
  }
  proj(V, B) {   // Box3 → { s1, s2, y1, y2, d } i väggens plan
    let s1 = Infinity, s2 = -Infinity, d = Infinity;
    for (const x of [B.min.x, B.max.x]) for (const z of [B.min.z, B.max.z]) {
      const s = (x - V.o[0]) * V.r[0] + (z - V.o[1]) * V.r[1]; s1 = Math.min(s1, s); s2 = Math.max(s2, s); d = Math.min(d, (x - V.o[0]) * V.n[0] + (z - V.o[1]) * V.n[1]);
    }
    return { s1, s2, y1: B.min.y, y2: B.max.y, d };
  }
  neighbours(V) {   // möblerna som står mot väggen (inom 1 m), utom gruppen i handen; en låda per möbel
    const m = this.m, k = this.k, u = m.draft, custom = new Set(), per = new Map();
    for (const id of [u.id, u.modelRef, ...m.withIds()]) if (id) { custom.add(id); for (const n of family(k._data, id) || []) custom.add(n); }
    for (const [n, b] of k._objBox()) {
      if (custom.has(n) || !(MOB.test(n) || k._plotItem(n)) || /matta|golvskydd/.test(n) || b.max.y - b.min.y < 0.03) continue;
      const p = this.proj(V, b); if (p.d < -0.1 || p.d > 1 || p.s2 < V.s1 || p.s1 > V.s2) continue;
      if (V.room && k._roomAt((b.min.x + b.max.x) / 2, (b.min.z + b.max.z) / 2) !== V.room) continue;   // inte grannrummets möbler
      const id = furnitureOf(k._data, n) || n, f = per.get(id);
      if (f) { f.s1 = Math.min(f.s1, p.s1); f.s2 = Math.max(f.s2, p.s2); f.y1 = Math.min(f.y1, p.y1); f.y2 = Math.max(f.y2, p.y2); f.d = Math.min(f.d, p.d); }
      else per.set(id, { ...p, nameLabel: k._itemsName(id) });
    }
    return [...per.values()];
  }

  // ---------- rita ----------
  drawSoon() { if (!this.turnedOn || this.drags || this.raf) return; this.raf = requestAnimationFrame(() => { this.raf = 0; this.focusReturnTo(() => this.draw()); }); }
  draw() {
    const m = this.m, u = m.draft, B = this.turnedOn && u && u.type && this.drawer();
    if (!B) { if (this.turnedOn && !u) this.turnedOn = false; this.el.hidden = true; return; }
    const V = this.wall = this.chooseWall(B);
    this.el.hidden = false;
    if (!V) { this.el.querySelector("div.inn")?.remove(); this.el.insertAdjacentHTML("beforeend", `<div class="inn"><header><h3>Väggvy</h3><button type="button" data-vv="close" aria-label="Stäng väggvyn">${icon("x")}</button></header><p>Ingen vägg nära möbeln. Flytta den mot en vägg (eller tryck Mot närmaste vägg).</p></div>`); return; }
    const H = this.proj(V, B), G = this.neighbours(V), including = (m.including || []).map((q) => this.proj(V, new THREE.Box3().setFromObject(q.ratio)));
    const W = 560, PAD = 24, L = V.s2 - V.s1, raise = Math.max(V.y2, H.y2) - Math.min(0, V.y1), sk = Math.min((W - 2 * PAD) / Math.max(L, 0.5), 150), Hh = raise * sk + 2 * PAD + 18;
    const X = (s) => PAD + (s - V.s1) * sk, Yp = (y) => PAD + (Math.max(V.y2, H.y2) - y) * sk, rect = (p, c, extra = "") => `<rect class="${c}" x="${X(p.s1)}" y="${Yp(p.y2)}" width="${Math.max(1, (p.s2 - p.s1) * sk)}" height="${Math.max(1, (p.y2 - p.y1) * sk)}"${extra}/>`;
    // fritt till vänster/höger: närmaste granne eller väggens ände
    const obstacle = [...G, ...including].filter((g) => g.y2 > H.y1 + 0.02 && g.y1 < H.y2 - 0.02);
    const vg = obstacle.filter((g) => g.s2 <= H.s1 + 0.01).sort((a, b) => b.s2 - a.s2)[0], hg = obstacle.filter((g) => g.s1 >= H.s2 - 0.01).sort((a, b) => a.s1 - b.s1)[0];
    const vk = vg ? vg.s2 : V.s1, hk = hg ? hg.s1 : V.s2, vf = Math.max(0, H.s1 - vk), hf = Math.max(0, hk - H.s2);
    this.edges = { vk, hk, H };
    const my = Yp(H.y1) + 12, txt = `Fritt till vänster ${cm(vf)}${vg ? ` (till ${vg.nameLabel || "gruppen"})` : " (väggens slut)"}, till höger ${cm(hf)}${hg ? ` (till ${hg.nameLabel || "gruppen"})` : " (väggens slut)"}. Höjd ${cm(H.y2 - H.y1)}, ${H.y1 > 0.05 ? `${cm(H.y1)} över golvet, ` : ""}avstånd till väggen ${cm(Math.max(0, H.d))}.`;
    const last = m.last(), nameLabel = u.nameLabel || this.k._itemsName(u.modelRef || u.id);
    const svg = `<svg viewBox="0 0 ${W} ${Hh}" role="img" aria-label="Väggen ${cm(L)} lång sedd från rummet. ${esc(txt)}">
      ${V.pieces.map((b) => rect(b, "wall")).join("")}<line class="golv" x1="${X(V.s1)}" x2="${X(V.s2)}" y1="${Yp(0)}" y2="${Yp(0)}"/>
      ${G.map((g) => { const w = (g.s2 - g.s1) * sk, n = Math.floor(w / 7), t = (g.nameLabel || "").length > n ? (g.nameLabel || "").slice(0, Math.max(0, n - 1)) + "…" : g.nameLabel || ""; return "<g>" + rect(g, "mob") + (n >= 4 ? `<text class="namn" x="${X((g.s1 + g.s2) / 2)}" y="${Yp(g.y1) - 4}" text-anchor="middle">${esc(t)}</text>` : "") + `<title>${esc(g.nameLabel || "")}</title></g>`; }).join("")}
      ${including.map((g) => rect(g, "including")).join("")}
      ${rect(H, "hand", ` tabindex="${last ? -1 : 0}" role="slider" aria-label="${esc(nameLabel)} längs väggen" aria-valuemin="0" aria-valuemax="${Math.round(L * 100)}" aria-valuenow="${Math.round((H.s1 - V.s1) * 100)}" aria-valuetext="${esc(txt)}"`)}
      ${vf > 0.005 ? `<line class="matt" x1="${X(vk)}" x2="${X(H.s1)}" y1="${my}" y2="${my}"/><text x="${X((vk + H.s1) / 2)}" y="${my + 14}" text-anchor="middle">${cm(vf)}</text>` : ""}
      ${hf > 0.005 ? `<line class="matt" x1="${X(H.s2)}" x2="${X(hk)}" y1="${my}" y2="${my}"/><text x="${X((H.s2 + hk) / 2)}" y="${my + 14}" text-anchor="middle">${cm(hf)}</text>` : ""}
    </svg>`;
    const room = V.room ? ` · ${esc(V.room.nameLabel || V.room.id)}` : "";
    this.el.querySelector("div.inn")?.remove();
    this.el.insertAdjacentHTML("beforeend", `<div class="inn"><header><h3>Väggvy${room} · väggen ${cm(L)}</h3><button type="button" data-vv="close" aria-label="Stäng väggvyn">${icon("x")}</button></header>${svg}
      <p aria-live="polite">${esc(txt)}${last ? " Möbeln är låst." : ""}</p>
      <div class="rad"${last ? " hidden" : ""}><button type="button" data-vv="v" aria-label="Flytta 5 cm åt vänster längs väggen">← 5 cm</button><button type="button" data-vv="h" aria-label="Flytta 5 cm åt höger längs väggen">5 cm →</button>
      <button type="button" data-vv="vkant">Mot vänster</button><button type="button" data-vv="hkant">Mot höger</button><button type="button" data-vv="middle">Mitt i luckan</button></div></div>`);
    const h = this.el.querySelector(".hand"); if (h && !last) h.addEventListener("pointerdown", (e) => this.pull(e, sk));
  }
  focusReturnTo(fn) { const a = this.k.shadowRoot.activeElement, hand = a && a.classList && a.classList.contains("hand"), dv = a && a.dataset && a.dataset.vv; fn(); const n = hand ? this.el.querySelector(".hand") : dv && this.el.querySelector(`[data-vv="${dv}"]`); if (n) n.focus({ preventScroll: true }); }

  // ---------- flytta längs väggen ----------
  relocate(ds, fresh) {
    const m = this.m, u = m.draft, V = this.wall; if (!u || !V || m.last() || m.busy()) return;
    u.x += V.r[0] * ds; u.z += V.r[1] * ds; m.land(true); m.showRatio(); this.k._finShow && this.k._finShow("fm", u.id); this.k._drawNow();
    if (fresh) this.focusReturnTo(() => this.draw());
  }
  button(a) {
    if (a === "close") return this.close(true);
    const K = this.edges; if (!K) return;
    const ds = a === "v" ? -0.05 : a === "h" ? 0.05 : a === "vkant" ? K.vk - K.H.s1 : a === "hkant" ? K.hk - K.H.s2 : a === "middle" ? (K.vk + K.hk) / 2 - (K.H.s1 + K.H.s2) / 2 : 0;
    if (ds) this.relocate(ds, true);
  }
  pull(e, sk) {
    e.preventDefault(); const t = e.currentTarget, x0 = e.clientX, K0 = this.edges, ac = new AbortController(); let performed = 0;
    try { t.setPointerCapture(e.pointerId); } catch (er) {}
    const image = this.el.querySelector("svg").getBoundingClientRect(), scale = sk * (image.width / 560), x1 = Number(t.getAttribute("x")); this.drags = true;
    const move = (ev) => {
      let ds = (ev.clientX - x0) / scale;
      if (!ev.altKey) {   // kant i kant inom 4 cm (Alt = fritt)
        const vs = K0.H.s1 + ds, hs = K0.H.s2 + ds;
        if (Math.abs(vs - K0.vk) < 0.04) ds = K0.vk - K0.H.s1; else if (Math.abs(hs - K0.hk) < 0.04) ds = K0.hk - K0.H.s2;
        ds = Math.round(ds * 100) / 100;
      }
      this.relocate(ds - performed); performed = ds; t.setAttribute("x", x1 + ds * sk);
    };
    t.addEventListener("pointermove", move, { signal: ac.signal });
    const end = () => { ac.abort(); this.drags = false; this.draw(); const h = this.el.querySelector(".hand"); if (h) h.focus({ preventScroll: true }); this.m.notify(this.m.placeText()); };
    t.addEventListener("pointerup", end, { signal: ac.signal }); t.addEventListener("pointercancel", end, { signal: ac.signal });
  }
}
