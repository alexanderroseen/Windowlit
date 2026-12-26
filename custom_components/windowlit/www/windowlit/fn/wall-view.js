/* A wall seen from the front, as a drawing. With a thing in the hand: how far it is to what is beside it and to the floor, and it is moved along the wall and,
   when it hangs, up and down. Without one: what hangs on a wall, and a tap picks a thing up. Nothing is saved here: Save belongs to fn/furnish-module.js. */
import { esc } from "./text.js";
import { say } from "./lang.js";
import { icon } from "./icons.js";
import { styleEl, THREE } from "../overview.js";
import { onWall, reach, roomWalls, wallHit, wallOf, wallSurfaces } from "./wall-surfaces.js";
import { TYPES, FM_ID, canBeMoved, family, furnitureOf } from "./kit.js";
import { hangs, hangsAt, LOWERED } from "./wall-items.js";
import { ceilingY, floorTop, viewRoom } from "./room-at.js";

const CSS = `
  .sgvv{position:absolute;right:8px;top:64px;z-index:3;width:min(46%,560px);max-height:calc(100% - 72px);overflow:auto;box-sizing:border-box;padding:10px 12px;border:1px solid var(--sg-kant-svag);border-radius:var(--sg-r-m,10px);
    background:linear-gradient(var(--sg-yta-panel),var(--sg-yta-panel)),var(--sg-bakgrund);color:var(--sg-text);font-size:var(--sg-fs);box-shadow:var(--sg-skugga-1);pointer-events:auto}
  .sgvv[hidden],.sgvv [hidden]{display:none}
  .sgvv header{display:flex;flex-wrap:wrap;align-items:center;gap:8px}.sgvv h3{flex:1 1 7em;min-width:0;margin:0;font-size:inherit;overflow-wrap:anywhere}
  .sgvv button,.sgvv select{min-width:44px;min-height:44px;box-sizing:border-box;border:1px solid var(--sg-kant);border-radius:var(--sg-r,8px);background:var(--sg-yta-rad);color:var(--sg-text);font:inherit;cursor:pointer}
  .sgvv select{max-width:100%;padding:0 8px;color-scheme:var(--sg-schema)}
  .sgvv button:focus-visible,.sgvv select:focus-visible,.sgvv svg .vvhand:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:2px}
  .sgvv svg.bild{display:block;width:100%;height:auto;margin:6px 0}.sgvv svg.bild.grip{touch-action:none}
  .sgvv .wall{fill:var(--sg-yta-rad);stroke:var(--sg-text-3);stroke-width:1.5}
  .sgvv .golv{stroke:var(--sg-text-2);stroke-width:2}
  .sgvv .mob{fill:none;stroke:var(--sg-text-2);stroke-width:1.5;stroke-dasharray:5 3}
  .sgvv .hung{fill:var(--sg-aktiv);fill-opacity:.14;stroke:var(--sg-text);stroke-width:1.5}
  .sgvv .pick .mob,.sgvv .pick .hung{cursor:pointer}
  .sgvv .vvhand{cursor:ew-resize}.sgvv .vvhand.lift{cursor:move}.sgvv .vvhand.last{cursor:default}
  .sgvv .vvhand .thing{fill:var(--sg-aktiv);fill-opacity:.25;stroke:var(--sg-aktiv);stroke-width:2.5}.sgvv .vvhand .wide{fill:transparent}
  .sgvv .including{fill:var(--sg-aktiv);fill-opacity:.12;stroke:var(--sg-aktiv);stroke-width:1.5}
  .sgvv .matt{stroke:var(--sg-text);stroke-width:1}
  .sgvv svg.bild text{fill:var(--sg-text);font-size:.86em;paint-order:stroke;stroke:var(--sg-yta-rad);stroke-width:3px;stroke-linejoin:round;pointer-events:none}.sgvv text.namn{fill:var(--sg-text-2)}
  .sgvv p{margin:4px 0}.sgvv .vvrow:not([hidden]){display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin:6px 0 0}
  .sgvv ul{list-style:none;margin:6px 0 0;padding:0;display:grid;gap:6px}.sgvv li button{width:100%;padding:6px 10px;text-align:left}.sgvv li small{display:block;font-size:.9em;color:var(--sg-text-2)}
  @media (max-width:640px){.sgvv{position:fixed;z-index:6;left:0;right:0;top:auto;bottom:0;width:auto;max-height:46vh;border-width:1px 0 0;border-radius:var(--sg-r-stor,14px) var(--sg-r-stor,14px) 0 0;padding-bottom:max(10px,env(safe-area-inset-bottom))}}`;
const metres = (v) => v.toLocaleString(globalThis.sgLoc || "en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: false }) + " m";
const ITEM = /^(mobel_|fm_|dack_altan_mobel_)/;
const NEAR = 22;   // so close to a small thing, in pixels, that the tap is meant for it

/** What is free on both sides of H, among the things and the ends of the wall: { vg, hg: the thing there or undefined, vk, hk: where it is }. */
export function gaps(V, H, things) {
  const level = things.filter((g) => g.y2 > H.y1 + 0.02 && g.y1 < H.y2 - 0.02);
  const vg = level.filter((g) => g.s2 <= H.s1 + 0.01).sort((a, b) => b.s2 - a.s2)[0], hg = level.filter((g) => g.s1 >= H.s2 - 0.01).sort((a, b) => a.s1 - b.s1)[0];
  return { vg, hg, vk: vg ? vg.s2 : V.s1, hk: hg ? hg.s1 : V.s2 };
}

export class WallView {
  constructor(m) {
    this.m = m; this.k = m.k; this.turnedOn = false; this.free = false; this.pts = new WeakMap(); this.lifts = new WeakMap();
    const el = this.el = document.createElement("section"); el.className = "sgvv"; el.hidden = true; el.setAttribute("aria-label", "Wall view");
    el.append(styleEl(CSS)); this.k._frame_el.append(el);
    el.addEventListener("click", (e) => { const b = e.target.closest("button[data-vv]"); if (b) return this.button(b.dataset.vv, b); const s = e.target.closest("svg.pick"); if (s) this.tapped(e, s); });
    el.addEventListener("change", (e) => { if (e.target.dataset.vv === "room") { this.chooseRoom((this.k._data.room || []).find((r) => r.id === e.target.value)); this.show(); } });
    el.addEventListener("keydown", (e) => this.key(e));
  }
  teardown() { if (this.drags) this.drags.ac.abort(); this.drags = null; this.outline(null); cancelAnimationFrame(this.raf); this.el.remove(); }
  openUp() {
    if (this.m.draft && !this.m.draft.type) this.m.cancel();   // nothing was chosen yet
    this.turnedOn = true; this.free = !this.m.draft; if (this.free) this.chooseRoom(); else this.draw();
    if (this.free) this.show(); else { this.showFrame(); this.reveal(); }
    const h = this.el.querySelector(this.free ? "[data-vv=fold]" : ".vvhand") || this.el.querySelector("button"); if (h) h.focus({ preventScroll: true });
  }
  close(focus) {
    this.end(); this.turnedOn = this.free = false; this.el.hidden = true; this.outline(null); this.m.draw();
    if (focus) { const b = this.m.panel && this.m.panel.querySelector("[data-fm=wall]"); if (b) b.focus(); }
  }
  /* The house is built again after Save, and this view with it: which wall it was. */
  keep() { return this.turnedOn && this.free && this.mark ? { ...this.mark, fold: this.fold } : null; }
  resume(at) {
    const room = this.k._roomAt(at.x + at.n[0] * 0.3, at.z + at.n[1] * 0.3, at.y); if (!room) return;
    this.turnedOn = this.free = true; this.fold = at.fold; this.chooseRoom(room, at); this.draw();
  }

  // ---------- which wall ----------
  roomOf() { return (x, z, y) => this.k._roomAt(x, z, y); }
  rooms() { const k = this.k; return (k._data.room || []).filter((r) => r.box && (k._storey == null || (r.storey || 0) === k._storey)); }
  /* at: the wall it was, { x, z, n }. Otherwise the one the camera looks at. */
  chooseRoom(room, at) {
    const k = this.k, t = k._controls && k._controls.target, all = this.rooms();
    if (!room && t) { const far = (r) => Math.hypot(Math.max(r.box[0] - t.x, 0, t.x - r.box[2]), Math.max(r.box[1] - t.z, 0, t.z - r.box[3])); room = viewRoom(k) || all.slice().sort((a, b) => far(a) - far(b))[0]; }
    this.room = room || all[0] || null; this.walls = this.room ? roomWalls(wallSurfaces(k._data), this.room, this.roomOf()) : [];
    const c = k._cam && t ? [k._cam.position.x - t.x, k._cam.position.z - t.z] : [0, 1];
    const worth = (V) => { if (!at) return V.n[0] * c[0] + V.n[1] * c[1]; const [x, z] = onWall(V, (V.s1 + V.s2) / 2); return (V.n[0] * at.n[0] + V.n[1] * at.n[1]) * 100 - Math.hypot(x - at.x, z - at.z); };
    this.nr = this.walls.reduce((b, V, i) => (worth(V) > worth(this.walls[b]) + 1e-6 ? i : b), 0);
  }
  chooseWall(c, bottom) {
    let best = null, bd = 2.5;
    for (const v of wallSurfaces(this.k._data)) {
      const d = (c.x - v.a[0]) * v.n[0] + (c.z - v.a[1]) * v.n[1]; if (d < -0.05 || d > bd || v.y1 > bottom + 0.3) continue;
      const r = [v.n[1], -v.n[0]], s = (c.x - v.a[0]) * r[0] + (c.z - v.a[1]) * r[1], sb = (v.b[0] - v.a[0]) * r[0] + (v.b[1] - v.a[1]) * r[1];
      if (s < Math.min(0, sb) - 0.3 || s > Math.max(0, sb) + 0.3) continue;
      bd = d; best = v;
    }
    return best && wallOf(wallSurfaces(this.k._data), best, this.k._roomAt(c.x, c.z, c.y));
  }
  /* A tap in the house while no thing is held. True when it was meant for a wall. */
  press(tr) {
    const k = this.k; if (!this.turnedOn || !this.free || this.m.draft || !k._ray) return false;
    if (tr && (FM_ID.test(tr.object.name || "") || k._isItems(tr.object.name))) return false;
    const o = k._ray.ray.origin, d = k._ray.ray.direction, hit = wallHit(wallSurfaces(k._data), [o.x, o.y, o.z], [d.x, d.y, d.z], k._e > 0.5 ? LOWERED : 1); if (!hit || (tr && tr.distance < hit.distance - 0.3)) return false;
    const x = o.x + d.x * hit.distance, y = o.y + d.y * hit.distance, z = o.z + d.z * hit.distance, room = k._roomAt(x + hit.v.n[0] * 0.15, z + hit.v.n[1] * 0.15, y); if (!room) return false;
    this.chooseRoom(room, { x, z, n: hit.v.n }); this.show(false); return true;
  }

  // ---------- what is there ----------
  drawer() { const f = this.m.ratio; return f ? new THREE.Box3().setFromObject(f) : null; }
  /* The points of something that is held, where it is now. */
  held(o, V) { const out = [], v = new THREE.Vector3(); o.updateMatrixWorld(true); o.traverse((x) => { const p = x.isMesh && x.geometry.attributes.position; if (p) for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(x.matrixWorld); out.push(v.x, v.y, v.z); } }); return reach(V, out); }
  points(n) {
    const d = this.k._data; let per = this.pts.get(d); if (!per) { per = new Map(); for (const o of d.object || []) if (o.n && o.d) per.set(o.n, o); this.pts.set(d, per); }
    const o = per.get(n); return o ? o.d.flatMap((part) => Array.from(part.p, (q) => q / 100)) : null;
  }
  neighbours(V) {
    const m = this.m, k = this.k, u = m.draft, custom = new Set(), per = new Map();
    for (const id of u ? [u.id, u.modelRef, u.replaces, ...m.withIds()] : []) if (id) { custom.add(id); for (const n of family(k._data, id) || []) custom.add(n); }
    for (const [n, b] of k._objBox()) {
      if (custom.has(n) || !(ITEM.test(n) || k._plotItem(n)) || /matta|golvskydd/.test(n) || b.max.y - b.min.y < 0.03) continue;
      const c = [(b.min.x + b.max.x) / 2, (b.min.z + b.max.z) / 2], half = Math.hypot(b.max.x - b.min.x, b.max.z - b.min.z) / 2, from = (c[0] - V.o[0]) * V.n[0] + (c[1] - V.o[1]) * V.n[1]; if (from < -half - 0.1 || from > half + 1) continue;
      const p = reach(V, this.points(n) || [b.min.x, b.min.y, b.min.z, b.max.x, b.max.y, b.max.z]); if (p.d < -0.1 || p.d > 1 || p.s2 < V.s1 || p.s1 > V.s2) continue;
      if (V.room && k._roomAt(c[0] + V.n[0] * 0.1, c[1] + V.n[1] * 0.1, b.min.y) !== V.room) continue;
      const id = furnitureOf(k._data, n) || n, f = per.get(id);
      if (f) { f.s1 = Math.min(f.s1, p.s1); f.s2 = Math.max(f.s2, p.s2); f.y1 = Math.min(f.y1, p.y1); f.y2 = Math.max(f.y2, p.y2); f.d = Math.min(f.d, p.d); }
      else per.set(id, { ...p, id, nameLabel: k._itemsName(id) });
    }
    return [...per.values()];
  }
  floorAt(V) { return V.room ? floorTop(this.k._data, V.room) : this.k._floorY || 0; }
  /* The small things that belong low on a wall, as a socket, are known by their type. */
  isHung(g, G, floor) { const f = this.m.layer()[g.id], t = f && TYPES[f.type]; return t && hangs(t) ? g.d < 0.3 && g.y1 > floor + 0.05 : hangsAt(g, G, floor, g.id); }
  /* Whether the thing in the hand goes up and down is settled when it is picked up, so that it does not change on the way. */
  canLift(u, H, G, floor) {
    if (!this.lifts.has(u)) {
      const t = TYPES[u.type], own = u.type === "modelRef";
      this.lifts.set(u, !u.roof && !(t && this.m.ceilHangs(u, t)) && (own ? this.isHung({ ...H, id: u.modelRef }, G, floor) : hangs(t) || t.modeKey === "height"));
    }
    return this.lifts.get(u) || this.m.raised(u);
  }

  // ---------- the drawing ----------
  drawSoon() { if (!this.turnedOn || this.drags || this.raf) return; this.raf = requestAnimationFrame(() => { this.raf = 0; if (this.turnedOn && !this.drags) this.focusReturnTo(() => this.draw()); }); }
  put(title, body) {
    const el = this.el, y = el.scrollTop, fold = !!this.fold; el.querySelector("div.inn")?.remove(); el.hidden = false;
    el.insertAdjacentHTML("beforeend", `<div class="inn"><header><h3>${title}</h3><button type="button" data-vv="fold" aria-expanded="${!fold}" aria-controls="sgvv-in" aria-label="${fold ? "Show the wall view" : "Hide the wall view"}">${icon(fold ? "pil-upp" : "pil-ned")}</button><button type="button" data-vv="close" aria-label="Close the wall view">${icon("x")}</button></header><div id="sgvv-in"${fold ? " hidden" : ""}>${body}</div></div>`);
    this.fit(); el.scrollTop = y;
  }
  /* Beside the picture it ends above the row with Save, which is higher when it says something long. */
  fit() {
    const el = this.el, b = this.m.furnish.bars.getBoundingClientRect(), r = el.getBoundingClientRect(), high = b.height && r.right > b.left && getComputedStyle(el).position !== "fixed" ? `${Math.max(180, b.top - r.top - 8)}px` : "";
    if (el.style.maxHeight !== high) el.style.maxHeight = high;
  }
  title(V, plain) { const name = V.room && say(V.room.nameLabel || V.room.id), room = plain ? name : name && esc(name); return say(room ? "Wall view · {b} · the wall {a}" : "Wall view · the wall {a}", { a: metres(V.s2 - V.s1), b: room }); }
  /* One unit of the drawing is one pixel, so the words are as large as all others. */
  scale(V, top, floor) {
    this.el.hidden = false; const W = Math.max(200, Math.min(560, (this.el.clientWidth || 584) - 24)), PAD = 24, low = Math.min(floor, V.y1), sk = Math.min((W - 2 * PAD) / Math.max(V.s2 - V.s1, 0.5), 150, (W < 420 ? 170 : 290) / Math.max(top - low, 1)), left = (W - (V.s2 - V.s1) * sk) / 2;
    const X = (s) => left + (s - V.s1) * sk, Y = (y) => PAD + (top - y) * sk;
    return { W, sk, X, Y, high: (top - low) * sk + PAD + 8, rect: (p, c, extra = "") => `<rect class="${c}" x="${X(p.s1)}" y="${Y(p.y2)}" width="${Math.max(1, (p.s2 - p.s1) * sk)}" height="${Math.max(1, (p.y2 - p.y1) * sk)}"${extra}/>` };
  }
  wallSvg(V, S, G, floor) {
    const named = (g) => { const n = Math.floor(((g.s2 - g.s1) * S.sk) / 7), t = say(g.nameLabel || ""); return n < 4 ? "" : `<text class="namn" x="${S.X((g.s1 + g.s2) / 2)}" y="${S.Y(g.y1) - 4}" text-anchor="middle">${esc(t.length > n ? t.slice(0, n - 1) + "…" : t)}</text>`; };
    return `${V.pieces.map((b) => S.rect(b, "wall")).join("")}<line class="golv" x1="${S.X(V.s1)}" x2="${S.X(V.s2)}" y1="${S.Y(floor)}" y2="${S.Y(floor)}"/>${G.map((g) => `<g>${S.rect(g, g.hung ? "hung" : "mob")}${named(g)}<title>${esc(say(g.nameLabel || ""))}</title></g>`).join("")}`;
  }
  draw() {
    const m = this.m, u = m.draft; if (this.drags) return; cancelAnimationFrame(this.raf); this.raf = 0;
    if (!m.turnedOn || (!u && !this.free)) this.turnedOn = this.free = false;
    if (!this.turnedOn || m.base || (u && !(u.type && m.ratio))) { this.el.hidden = true; this.outline(null); return; }
    if (!u) return this.drawWall();
    this.outline(null); const B = this.drawer(), V = this.wall = this.chooseWall(B.getCenter(new THREE.Vector3()), B.min.y);
    if (!V) return this.put("Wall view", "<p>No wall near the furniture. Move it towards a wall (or tap To the nearest wall).</p>");
    const H = this.held(m.ratio, V), G = this.neighbours(V), floor = this.floorAt(V), withIt = (m.including || []).map((q) => this.held(q.ratio, V)); for (const g of G) g.hung = this.isHung(g, G, floor);
    const S = this.S = this.scale(V, Math.max(V.y2, H.y2), floor), last = m.last(), lift = !last && this.canLift(u, H, G, floor), nameLabel = say(u.nameLabel || this.k._itemsName(u.modelRef || u.id)), L = V.s2 - V.s1;
    this.now = { V, H, things: [...G, ...withIt], floor, lift };
    const say5 = (v, label, text) => `<button type="button" data-vv="${v}" aria-label="${label}">${text}</button>`;
    this.put(this.title(V), `<svg class="bild${last ? "" : " grip"}" viewBox="0 0 ${S.W} ${S.high}" role="group" aria-label="${esc(say("The wall {a} long seen from the room.", { a: metres(L) }))}">${this.wallSvg(V, S, G, floor)}${withIt.map((g) => S.rect(g, "including")).join("")}
      <g class="vvhand${lift ? " lift" : ""}${last ? " last" : ""}" tabindex="${last ? -1 : 0}" role="slider" aria-label="${esc(say(lift ? "{a}: arrow keys move it along the wall, up and down" : "{a} along the wall", { a: nameLabel }))}" aria-valuemin="0" aria-valuemax="${Math.round(L * 100)}" aria-valuenow="${Math.round((H.s1 - V.s1) * 100)}"${last ? ' aria-disabled="true"' : ""}><rect class="wide"/><rect class="thing"/></g><g class="dims" aria-hidden="true"></g></svg>
      <p class="txt"></p>${last ? "<p>The furniture is locked.</p>" : ""}
      <div class="vvrow"${last ? " hidden" : ""}><span aria-hidden="true">5 cm</span>${say5("v", "Move 5 cm left along the wall", "←")}${say5("h", "Move 5 cm right along the wall", "→")}${lift ? say5("up", "Move 5 cm up on the wall", "↑") + say5("down", "Move 5 cm down on the wall", "↓") : ""}</div>
      <div class="vvrow"${last ? " hidden" : ""}><button type="button" data-vv="vkant">To the left</button><button type="button" data-vv="hkant">To the right</button><button type="button" data-vv="middle">Middle of the gap</button></div>`);
    this.measures(H);
    const h = this.el.querySelector(".vvhand"); if (h && !last) h.addEventListener("pointerdown", (e) => this.pull(e));
  }
  /* Where the thing is now, in the drawing and in words. The only part that changes while it is dragged. */
  measures(H) {
    const { V, things, floor } = this.now, { X, Y, sk } = this.S, E = gaps(V, H, things), vf = Math.max(0, H.s1 - E.vk), hf = Math.max(0, E.hk - H.s2), over = H.y1 - floor, q = (s) => this.el.querySelector(s), hand = q(".vvhand"); this.now.H = H; this.edges = E;
    const upTo = (g) => (g ? say("(to {a})", { a: say(g.nameLabel || "the group") }) : say("(end of wall)"));
    const txt = say(over > 0.05 ? "Free on the left {a} {b}, to the right {c} {d}. Height {e}, {f} above the floor, distance to the wall {g}." : "Free on the left {a} {b}, to the right {c} {d}. Height {e}, distance to the wall {g}.", { a: metres(vf), b: upTo(E.vg), c: metres(hf), d: upTo(E.hg), e: metres(H.y2 - H.y1), f: metres(over), g: metres(Math.max(0, H.d)) });
    const w = Math.max(1, (H.s2 - H.s1) * sk), h = Math.max(1, (H.y2 - H.y1) * sk), W = Math.max(44, w), T = Math.max(44, h), set = (el, x, y, a, b) => Object.entries({ x, y, width: a, height: b }).forEach(([n, v]) => el.setAttribute(n, v));
    set(q(".vvhand .thing"), X(H.s1), Y(H.y2), w, h); set(q(".vvhand .wide"), X(H.s1) - (W - w) / 2, Y(H.y2) - (T - h) / 2, W, T);
    hand.setAttribute("aria-valuenow", Math.round((H.s1 - V.s1) * 100)); hand.setAttribute("aria-valuetext", txt); q(".txt").textContent = txt;
    const my = Y(H.y1) - Math.min(h / 2, 12), side = (from, to, v) => (v > 0.005 ? `<line class="matt" x1="${X(from)}" x2="${X(to)}" y1="${my}" y2="${my}"/><text x="${X((from + to) / 2)}" y="${my - 5}" text-anchor="middle">${metres(v)}</text>` : "");
    const mid = X((H.s1 + H.s2) / 2), right = mid < this.S.W - 80;
    q(".dims").innerHTML = side(E.vk, H.s1, vf) + side(H.s2, E.hk, hf) + (over > 0.05 ? `<line class="matt" x1="${mid}" x2="${mid}" y1="${Y(H.y1)}" y2="${Y(floor)}"/><text data-mark="floor" x="${mid + (right ? 5 : -5)}" y="${(Y(H.y1) + Y(floor)) / 2 + 5}" text-anchor="${right ? "start" : "end"}">${metres(over)}</text>` : "");
  }
  drawWall() {
    const rooms = this.rooms(), V = this.wall = this.walls[this.nr], choice = rooms.length > 1 ? `<label>${say("Room")} <select data-vv="room">${rooms.map((r) => `<option value="${esc(r.id)}"${r === this.room ? " selected" : ""}>${esc(say(r.nameLabel || r.id))}</option>`).join("")}</select></label>` : "";
    if (!V) { this.mark = null; this.outline(null); return this.put("Wall view", `<p>${this.room ? "This room has no wall to show." : "There is no room to show."}</p><div class="vvrow">${choice}</div>`); }
    const floor = this.floorAt(V), G = this.neighbours(V), [x, z] = onWall(V, (V.s1 + V.s2) / 2); for (const g of G) g.hung = this.isHung(g, G, floor);
    this.things = G.sort((a, b) => b.hung - a.hung || a.s1 - b.s1); this.mark = { x, z, n: V.n, y: floor + 0.1 }; this.outline(V, floor);
    const S = this.S = this.scale(V, V.y2, floor), n = G.filter((g) => g.hung).length, last = (g) => this.k._isLast("fm", g.id);
    this.put(this.title(V), `<svg class="bild pick" viewBox="0 0 ${S.W} ${S.high}" role="img" aria-label="${esc(say("The wall {a} long seen from the room.", { a: metres(V.s2 - V.s1) }))}">${this.wallSvg(V, S, G, floor)}</svg>
      <p>${esc(this.wallText(n))}</p>${G.length ? `<ul>${G.map((g) => `<li><button type="button" data-vv="take" data-id="${esc(g.id)}">${esc(say(g.nameLabel))}<small>${esc([g.y1 - floor > 0.05 ? say("{h} over the floor", { h: metres(g.y1 - floor) }) : say("stands on the floor"), ...(last(g) ? [say("locked")] : [])].join(" · "))}</small></button></li>`).join("")}</ul>` : ""}
      <div class="vvrow"><button type="button" data-vv="previous">Previous wall</button><button type="button" data-vv="next">Next wall</button>${choice}</div>`);
  }
  wallText(n) { return `${say("Wall {a} of {b}.", { a: this.nr + 1, b: this.walls.length })} ${say(n ? "Hanging here: {n}. Tap a thing to move it." : "Nothing hangs here.", { n })}`; }
  /* A frame around the chosen wall in the house. */
  outline(V, floor) {
    const k = this.k; if (this.line) { k._scen && k._scen.remove(this.line); this.line.geometry.dispose(); this.line.material.dispose(); this.line = null; if (!V && k._drawNow) k._drawNow(); }
    if (!V || !k._scen) return;
    const top = Math.min(V.y2, ceilingY(k._data, V.room)), P = [[V.s1, floor], [V.s2, floor], [V.s2, top], [V.s1, top]].map(([s, y]) => { const [x, z] = onWall(V, s, 0.02); return new THREE.Vector3(x, y, z); });
    this.line = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(P), new THREE.LineBasicMaterial({ color: 0xefe4d0, depthTest: false })); this.line.renderOrder = 999; this.line.raycast = () => {}; k._scen.add(this.line); k._drawNow && k._drawNow();
  }

  // ---------- the view of the house ----------
  /* What is left of the picture beside this view and the row of buttons: { C: the picture, x1, y1, x2, y2 }. */
  freePart() {
    const C = this.k._canvas.getBoundingClientRect(), F = { C, x1: C.left, y1: Math.max(C.top, 0), x2: C.right, y2: Math.min(C.bottom, innerHeight) };
    for (const el of [this.el, this.m.furnish.bars]) {
      const r = el.getBoundingClientRect(); if (!r.width || Math.min(r.right, F.x2) <= Math.max(r.left, F.x1) || Math.min(r.bottom, F.y2) <= Math.max(r.top, F.y1)) continue;
      if (el === this.el && r.left - F.x1 > C.width * 0.35) F.x2 = r.left; else F.y2 = Math.max(F.y1 + 60, r.top);
    }
    return F;
  }
  /* The picture is brought into sight when this view lies at the bottom of the screen. */
  showFrame() {
    const f = this.k._frame_el, s = this.el.getBoundingClientRect(), r = f.getBoundingClientRect(); if (getComputedStyle(this.el).position !== "fixed") return;
    if (r.top < 0 || r.bottom > s.top + 8) f.scrollIntoView({ block: "start", behavior: "auto" });
  }
  /* Moves the camera so that the point is in the middle of what is free. */
  aim(p, { a, p: tilt, r }) {
    const k = this.k, F = this.freePart(), C = F.C, tan = Math.tan((k._cam.fov * Math.PI) / 360), up = 1 - (F.y1 + F.y2 - 2 * C.top) / C.height, side = (F.x1 + F.x2 - 2 * C.left) / C.width - 1, sa = Math.sin(a), ca = Math.cos(a), sp = Math.sin(tilt), cp = Math.cos(tilt);
    const U = new THREE.Vector3(-cp * sa, sp, -cp * ca), R = new THREE.Vector3(ca, 0, -sa); k._fmView ||= { p: k._cam.position.clone(), t: k._controls.target.clone(), shown: k._displayMode };
    this.m.furnish.fly({ t: p.clone().addScaledVector(U, -up * r * tan).addScaledVector(R, -side * r * tan * (C.width / C.height)), a, p: tilt, r });
  }
  /* The thing in the hand is not left under this view. */
  reveal() {
    const k = this.k, m = this.m; if (!k._cam || !k._controls || k._gaOn || !m.ratio || this.el.hidden) return;
    const c = this.drawer().getCenter(new THREE.Vector3()), F = this.freePart(), q = c.clone().project(k._cam), x = F.C.left + ((q.x + 1) / 2) * F.C.width, y = F.C.top + ((1 - q.y) / 2) * F.C.height;
    if (q.z < 1 && x > F.x1 + 30 && x < F.x2 - 30 && y > F.y1 + 30 && y < F.y2 - 30) return;
    this.aim(c, m.furnish.sphere());
  }
  look(V) {
    const k = this.k; if (!k._cam || !k._controls || k._gaOn) return; const F = this.freePart(), tan = Math.tan((k._cam.fov * Math.PI) / 360), [x, z] = onWall(V, (V.s1 + V.s2) / 2);
    if (k._fmUp) { k._fmUp = false; this.m.furnish.read(false); this.m.furnish.drawBars(); }
    this.m.furnish.indoors();
    this.aim(new THREE.Vector3(x, this.floorAt(V) + 1.1, z), { a: Math.atan2(V.n[0], V.n[1]), p: 0.95, r: Math.min(26, Math.max(4, ((V.s2 - V.s1 + 0.6) / 2 / tan) * (F.C.height / Math.max(60, F.x2 - F.x1)), (1.7 / tan) * (F.C.height / Math.max(60, F.y2 - F.y1)))) });
  }
  /* Another wall: drawn, looked at and said. */
  show(turn = true) {
    this.el.scrollTop = 0; this.focusReturnTo(() => this.draw()); this.showFrame(); const V = this.walls[this.nr]; if (!V) return;
    this.m.notify(`${this.title(V, true)}. ${this.wallText(this.things.filter((g) => g.hung).length)}`); this.fit(); if (turn) this.look(V);
  }

  // ---------- moving ----------
  focusReturnTo(fn) {
    const a = this.k.shadowRoot.activeElement, mine = a && this.el.contains(a), hand = mine && a.classList.contains("vvhand"), dv = mine && a.dataset.vv, id = mine && a.dataset.id; fn(); if (!mine) return;
    const n = hand ? this.el.querySelector(".vvhand") : [...this.el.querySelectorAll("[data-vv]")].find((x) => x.dataset.vv === dv && x.dataset.id === id) || this.el.querySelector(".vvhand") || this.el.querySelector("[data-vv=fold]"); if (n) n.focus({ preventScroll: true });
  }
  key(e) {
    if (e.key === "Escape") { e.stopPropagation(); e.preventDefault(); if (this.drags) return this.end(true); return this.close(true); }
    const by = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key]; if (!by || this.drags || !e.target.classList.contains("vvhand") || e.ctrlKey || e.metaKey || e.altKey) return;
    if (by[1] && !(this.now && this.now.lift)) return;
    e.preventDefault(); e.stopPropagation(); const step = e.shiftKey ? 0.1 : 0.01; this.relocate(by[0] * step, by[1] * step);
  }
  from() { const u = this.m.draft, H = this.now.H; return { x: u.x, z: u.z, y: u.y, height: u.height, turnedOn: u.turnedOn, cm: this.now.lift ? this.m.hangAt(u) : 0, tall: H.y2 - H.y1, H }; }
  /* ds metres to the right and dy up, counted from where it was in from(). */
  go(b, ds, dy) {
    const m = this.m, u = m.draft, { V, lift } = this.now; u.x = b.x + V.r[0] * ds; u.z = b.z + V.r[1] * ds;
    if (lift) m.hangTo(u, b.cm + dy * 100, b.tall, b.cm);
    m.land(true); m.showRatio(); this.k._finShow && this.k._finShow("fm", u.id); this.k._drawNow();
  }
  relocate(ds, dy) {
    const m = this.m; if (!m.draft || !this.wall || !this.now || m.last() || m.busy()) return;
    this.go(this.from(), ds, dy); this.settle();
  }
  settle() { this.m.draw(); this.focusReturnTo(() => this.draw()); this.m.notify(this.m.placeText()); this.fit(); this.reveal(); }
  button(a, b) {
    if (a === "close") return this.close(true);
    if (a === "fold") { this.fold = !this.fold; this.focusReturnTo(() => this.draw()); return; }
    if (a === "previous" || a === "next") { const n = this.walls.length; this.nr = (this.nr + (a === "next" ? 1 : n - 1)) % n; return this.show(); }
    if (a === "take") return this.take(b.dataset.id);
    const K = this.edges, H = this.now && this.now.H; if (!K || !H || !this.m.draft) return;
    if (a === "up" || a === "down") return this.relocate(0, a === "up" ? 0.05 : -0.05);
    const ds = { v: -0.05, h: 0.05, vkant: K.vk - H.s1, hkant: K.hk - H.s2, middle: (K.vk + K.hk - H.s1 - H.s2) / 2 }[a]; if (ds) this.relocate(ds, 0);
  }
  tapped(e, svg) {
    const r = svg.getBoundingClientRect(), f = this.S.W / r.width, x = (e.clientX - r.left) * f, y = (e.clientY - r.top) * f, { X, Y } = this.S; let best = null, bd = NEAR * f;
    for (const g of this.things) { const d = Math.hypot(Math.max(X(g.s1) - x, 0, x - X(g.s2)), Math.max(Y(g.y2) - y, 0, y - Y(g.y1))), size = (g.s2 - g.s1) * (g.y2 - g.y1); if (d < bd - 0.01 || (d <= bd && best && size < best.size)) { bd = d; best = { id: g.id, size }; } }
    if (best) this.take(best.id);
  }
  take(id) {
    const m = this.m; if (m.busy()) return;
    if (FM_ID.test(id) && m.layer()[id]) m.openUp(id); else if (canBeMoved(this.k._data, id)) m.chooseBase(id); else return m.notify("It cannot be moved.");
    this.draw(); this.reveal(); const h = this.el.querySelector(".vvhand"); if (h) (m.last() ? this.el.querySelector("[data-vv=fold]") : h).focus({ preventScroll: true });
  }
  pull(e) {
    if (this.drags || (e.pointerType === "mouse" && e.button) || this.m.last() || this.m.busy()) return;
    e.preventDefault(); const t = e.currentTarget, ac = new AbortController(), o = { signal: ac.signal }, base = this.from(), { H, things, lift, V } = { ...this.now }, box = this.el.querySelector("svg.bild").getBoundingClientRect(), scale = this.S.sk * (box.width / this.S.W), x0 = e.clientX, y0 = e.clientY;
    t.focus({ preventScroll: true }); try { t.setPointerCapture(e.pointerId); } catch (er) {}
    this.drags = { ac, base, moved: false };
    t.addEventListener("pointermove", (ev) => {
      if (ev.pointerId !== e.pointerId) return; let ds = (ev.clientX - x0) / scale, dy = lift ? (y0 - ev.clientY) / scale : 0;
      if (!this.drags.moved && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 4) return; this.drags.moved = true;
      if (!ev.altKey) {
        const at = { ...H, y1: H.y1 + dy, y2: H.y2 + dy }, K = gaps(V, at, things);   // what is beside it at this height
        if (Math.abs(H.s1 + ds - K.vk) < 0.04) ds = K.vk - H.s1; else if (Math.abs(H.s2 + ds - K.hk) < 0.04) ds = K.hk - H.s2; else ds = Math.round(ds * 100) / 100;
        dy = Math.round(dy * 100) / 100;
      }
      this.go(base, ds, dy); this.measures(this.held(this.m.ratio, V));
    }, o);
    t.addEventListener("pointerup", (ev) => { if (ev.pointerId === e.pointerId) this.end(); }, o);
    for (const n of ["pointercancel", "lostpointercapture"]) t.addEventListener(n, (ev) => { if (ev.pointerId === e.pointerId) this.end(true); }, o);
  }
  /* The end of a drag. back: it was broken off, so the thing is where it was. */
  end(back) {
    const d = this.drags; if (!d) return; this.drags = null; d.ac.abort(); const m = this.m, u = m.draft; if (!u || !d.moved || !m.ratio) return;
    if (back) { const { x, z, y, height, turnedOn } = d.base; Object.assign(u, { x, z, y, height, turnedOn }); m.showRatio(); }
    this.settle(); if (back) m.notify("The move was cancelled.");
  }
}
