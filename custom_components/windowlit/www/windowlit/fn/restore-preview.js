/* What a restore or a twin file moves, shown in the house while the question is open. Only the picture changes: nothing is moved, nothing is saved, and
   show() gives back what takes the marks away and puts the view, the floor and the mode back. Fetched when there is something to show (fn/restore.js, light()). */
import { THREE, character, cloth, geom, styleEl, textSign } from "../overview.js";
import { groundAt } from "./ground-height.js";
import { icon } from "./icons.js";
import { t as tr } from "./lang.js";
import { roomAt } from "./room-at.js";
import { storeyNames } from "./storey-name.js";

const CSS = `
  .tvdialog.rp{left:auto;right:10px;top:10px;transform:none;width:min(360px,calc(45% - 10px));background:linear-gradient(var(--sg-yta-panel),var(--sg-yta-panel)),var(--sg-bakgrund)}
  .tvdialog.rp.rp-sheet{left:0;right:0;top:auto;bottom:0;width:auto;max-height:50%;border-width:1px 0 0;border-radius:var(--sg-r-stor) var(--sg-r-stor) 0 0}
  .tvdialog.rp .tvknappar{position:sticky;bottom:-12px;z-index:1;margin:10px -12px -12px;padding:8px 12px 12px;background:linear-gradient(var(--sg-yta-panel),var(--sg-yta-panel)),var(--sg-bakgrund);border-top:1px solid var(--sg-linje)}
  .tvdialog.rp{scroll-padding:64px 0 76px}
  .tvdialog .rp-fold{display:none;min-width:44px;min-height:44px;margin-left:auto;border:1px solid var(--sg-kant);border-radius:var(--sg-r)}.tvdialog.rp-sheet .rp-fold{display:inline-flex;align-items:center;justify-content:center}
  .tvdialog.rp-sheet.rp-shut .tvinne{display:none}
  .tvpunkter .rp-row{display:flex;flex:1;gap:10px;align-items:center;justify-content:space-between;width:100%;min-width:0;padding:6px 10px;font:inherit;text-align:left;cursor:pointer}
  .rp-row span{min-width:0;overflow-wrap:anywhere}.rp-row[aria-pressed=true]{outline:2px solid var(--sg-aktiv);outline-offset:-2px;font-weight:600}
  .rp-row:focus-visible,.tvdialog .rp-fold:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:2px}
  @media (max-width:640px){.tvdialog.rp.rp-sheet{position:fixed;z-index:6;max-height:46vh;padding-bottom:max(12px,env(safe-area-inset-bottom))}}`;
const NARROW = 640, TURN = 0.8, LIFT = 0.15;   // px; metres from the middle to the marks of a turn; metres over the floor

const DRAW = {   // each kind has a shape of its own: the colour only helps
  now: (x) => { x.beginPath(); x.arc(32, 32, 19, 0, Math.PI * 2); },
  after: (x) => { x.beginPath(); x.moveTo(32, 8); x.lineTo(56, 32); x.lineTo(32, 56); x.lineTo(8, 32); x.closePath(); },
  away: (x) => { x.beginPath(); x.moveTo(14, 14); x.lineTo(50, 50); x.moveTo(50, 14); x.lineTo(14, 50); },
  back: (x) => { x.beginPath(); x.moveTo(32, 9); x.lineTo(32, 55); x.moveTo(9, 32); x.lineTo(55, 32); },
};
const COLOUR = { now: "#ffffff", after: "#ffd23d", away: "#ffa58c", back: "#9fe3a8" };
function picture(kind) {
  const c = cloth(64), x = c.getContext("2d"); x.lineCap = "round"; x.lineJoin = "round";
  for (const [w, colour] of [[16, "#171512"], [8, COLOUR[kind]]]) { DRAW[kind](x); x.lineWidth = w; x.strokeStyle = colour; x.stroke(); if (kind === "after") { x.fillStyle = colour; x.fill(); } }
  return character(c);
}

/** Where a move is in the picture: { marks: [{ kind, at: [x, y, z], storey }], line: [a, b] or null, text }. storey is null outdoors, which belongs to every floor.
 *  A height that is not saved is that of the thing as it stands now, and it stays on its floor. now(m) = how high it stands, or null. */
export function marksOf(d, m, now = () => null) {
  const rooms = d.room || [], room = (p, how) => roomAt(rooms, p[0], p[2], how), num = Number.isFinite;
  const h = m.from && (num(m.from[1]) ? m.from[1] : now(m)), was = m.from && room(m.from, num(h) ? { y: h } : {}), storey = was ? was.storey || 0 : 0;
  const put = (p, kind, own) => {
    const r = room(p, num(own) ? { y: own } : { storey });
    const over = num(h) && !num(own) ? h - (was ? was.y || 0 : groundAt(d, m.from[0], m.from[2])) : 0;
    return { kind, at: [p[0], num(own) ? own + LIFT : (r ? r.y || 0 : groundAt(d, p[0], p[2])) + Math.max(0, over) + LIFT, p[2]], storey: r ? r.storey || 0 : null };
  };
  if (m.what === "turned") {
    const c = put(m.from, "now", h), to = (deg, kind) => ({ ...c, kind, at: [c.at[0] + Math.sin(deg * Math.PI / 180) * TURN, c.at[1], c.at[2] + Math.cos(deg * Math.PI / 180) * TURN] }), [a, b] = (m.aim || [0, 0]).map((deg) => deg || 0);
    const l = [to(a, "now"), to(b, "after")]; return { marks: l, line: [l[0].at, c.at, l[1].at] };
  }
  const from = m.from && put(m.from, m.what === "away" ? "away" : "now", h), to = m.to && put(m.to, m.what === "back" ? "back" : "after", m.to[1]);
  return { marks: [from, to].filter(Boolean), line: from && to ? [from.at, to.at] : null };
}

/** A line as wide as it is asked for: the lines of the graphics card are one pixel, and that is not seen on a wall. */
function ribbon(lines, width) {
  const p = [], ix = [];
  for (const l of lines) for (let i = 1; i < l.length; i++) {
    const [a, b] = [l[i - 1], l[i]], dx = b[0] - a[0], dz = b[2] - a[2], n = Math.hypot(dx, dz), sx = n > 0.01 ? (-dz / n) * width / 2 : width / 2, sz = n > 0.01 ? (dx / n) * width / 2 : 0, k = p.length / 3;
    p.push(a[0] + sx, a[1], a[2] + sz, a[0] - sx, a[1], a[2] - sz, b[0] + sx, b[1], b[2] + sz, b[0] - sx, b[1], b[2] - sz); ix.push(k, k + 1, k + 2, k + 2, k + 1, k + 3);
  }
  return geom(p, ix);
}

/** How high the thing stands now, for the places that are saved without a height. */
function standsAt(card, m) {
  const mesh = (map) => { const o = map && map.get && map.get(m.id); return o && o.position ? o.position.y : null; };
  if (m.key === "sg_lampor_pos" || m.key === "sg_utelampor_pos") { const L = card._lampM && card._lampM.get(m.id); return L && L.c0 ? L.c0.y + ((L.meshes && L.meshes[0] && L.meshes[0].position.y) || 0) : null; }
  return m.key === "sg_enheter_pos" ? mesh(card._entMesh) : m.key === "sg_zigbee_pos" ? mesh(card._zbMesh) : null;
}

const storeysOf = (card) => { for (const f of (card._fn && card._fn.activeOnes && card._fn.activeOnes.values()) || []) if (f && f.vn) return f.vn; return null; };

/** moves: what restoredMoves gave, with name. el: the dialog. end: called when the dialog or the card is gone. Gives back what puts everything back. */
export function show(card, el, moves, end) {
  const scene = card._scen, T = (s, v) => tr(card._hass, s, v), all = moves.map((m) => marksOf(card._data, m, (x) => standsAt(card, x)));
  const floors = Math.max(0, ...((card._data && card._data.room) || []).map((r) => r.storey || 0)) > 0, group = new THREE.Group(), maps = {}; group.name = "restore_preview";
  let over = false, picked = -1, was = null, storeys = null, plan = null, said = "";
  const alive = () => !over && card._scen === scene, still = () => card._withoutMotion();
  const onFloor = (i) => all[i].marks.some((q) => q.storey == null || card._storey == null || q.storey === card._storey);
  const floorOf = (i) => { const q = all[i].marks.filter((x) => x.storey != null).pop(); return q ? q.storey : null; };

  // ---------- the dialog beside the picture ----------
  const frame = card._frame_el, style = styleEl(CSS), fold = document.createElement("button"); fold.type = "button"; fold.className = "rp-fold"; el.append(style);
  const inner = el.querySelector(".tvinne"); inner.id ||= "tvinne"; fold.setAttribute("aria-controls", inner.id);
  const folded = (v) => { el.classList.toggle("rp-shut", v); fold.setAttribute("aria-expanded", String(!v)); fold.setAttribute("aria-label", T(v ? "Show the list" : "Hide the list")); fold.innerHTML = icon(v ? "pil-upp" : "pil-ned"); };
  folded(false); el.querySelector(".ph .x").before(fold);
  const shape = () => { el.classList.add("rp"); el.classList.toggle("rp-sheet", frame.clientWidth < NARROW); };
  const list = [...el.querySelectorAll(".rp-list>li")], rows = list.map((li, i) => {
    if (!all[i] || !all[i].marks.length) return null;
    const b = document.createElement("button"); b.type = "button"; b.className = "rp-row"; b.dataset.rp = i; b.setAttribute("aria-pressed", "false"); b.append(...li.childNodes); li.append(b);
    if (floors && floorOf(i) != null) b.lastElementChild.append(` · ${storeyNames(card._data, card._hass, T)(floorOf(i))}`);
    return b;
  });
  const kinds = new Set(all.flatMap((a) => a.marks.map((q) => q.kind))), words = { now: "ring = now", after: "diamond = after", away: "cross = goes away", back: moves.every((m) => m.what !== "back" || m.fresh) ? "plus = is added" : "plus = comes back" };
  if (kinds.size && list.length) { const p = document.createElement("p"); p.className = "sam rp-key"; p.textContent = T("In the picture: {a}.", { a: Object.keys(words).filter((k) => kinds.has(k)).map((k) => T(words[k])).join(", ") }); list[0].parentNode.before(p); }

  // ---------- the marks ----------
  function clear() {
    for (const o of [...group.children]) { group.remove(o); if (o.isSprite) o.material.map.dispose(); else o.geometry.dispose(); o.material.dispose(); }
  }
  const add = (o, order) => { o.renderOrder = order; o.frustumCulled = false; o.raycast = () => {}; o.material.clippingPlanes = []; group.add(o); };   // planes of its own: the cut between the floors leaves it alone
  function draw(cam = card._cam) {
    clear(); const shown = all.map((a, i) => i).filter((i) => all[i].marks.length && onFloor(i) && (picked < 0 || i === picked));
    const tan = Math.tan((cam.fov * Math.PI) / 360), high = Math.max(1, card._canvas.clientHeight), lines = shown.filter((i) => all[i].line).map((i) => all[i].line);
    if (lines.length) {
      const p = lines[0][0], px = (2 * tan * Math.hypot(cam.position.x - p[0], cam.position.y - p[1], cam.position.z - p[2])) / high;
      for (const [w, color, order] of [[7, 0x171512, 29], [3, 0xffffff, 30]]) add(new THREE.Mesh(ribbon(lines, w * px), new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, depthTest: false, depthWrite: false, toneMapped: false })), order);
    }
    for (const kind of Object.keys(DRAW)) {
      const p = shown.flatMap((i) => all[i].marks.filter((q) => q.kind === kind).flatMap((q) => q.at)); if (!p.length) continue;
      add(new THREE.Points(geom(p), new THREE.PointsMaterial({ map: (maps[kind] ||= picture(kind)), size: picked < 0 ? 24 : 32, sizeAttenuation: false, transparent: true, depthTest: false, depthWrite: false, toneMapped: false })), 31);
    }
    const one = picked >= 0 ? picked : shown.length === 1 ? shown[0] : -1; if (one < 0) { if (group.parent !== scene) scene.add(group); card._drawNow(); return; }
    // One sign for a turn, else one at each end: the end that is higher in the picture has it above, so that they never lie on each other.
    const turn = moves[one].what === "turned", ends = turn ? [{ ...all[one].marks[0], at: all[one].line[1], kind: "turn" }] : all[one].marks, y = ends.map((q) => new THREE.Vector3(...q.at).project(cam).y), first = y.length < 2 || y[0] >= y[1] ? 0 : 1;
    ends.forEach((q, n) => {
      const m = moves[one], name = [...String(m.name || m.id)], text = q.kind === "away" ? "Goes away" : q.kind === "back" ? (m.fresh ? "Is added" : "Comes back") : q.kind === "turn" ? "Turns" : q.kind === "now" ? "Now" : "After";
      const s = textSign([name.length > 18 ? name.slice(0, 17).join("") + "…" : name.join(""), T(text)], { width: 120, height: 120, scale: 1 }), k = (46 * 2 * tan) / high;   // 46 px high wherever it stands
      s.scale.set(k * (s.scale.x / s.scale.y), k, 1); s.material.sizeAttenuation = false; s.position.set(...q.at); s.center.set(0.5, n !== first ? 1.5 : turn ? -0.9 : -0.5); add(s, 32);
    });
    if (group.parent !== scene) scene.add(group);
    card._drawNow();
  }

  // ---------- the view ----------
  /** The part of the picture that the dialog does not cover, inside the window. */
  function free() {
    const C = card._canvas.getBoundingClientRect(), D = el.getBoundingClientRect(), F = { C, x1: C.left, y1: Math.max(C.top, 0), x2: C.right, y2: Math.min(C.bottom, globalThis.innerHeight || C.bottom) };
    if (D.width && D.bottom > F.y1 && D.top < F.y2) { if (el.classList.contains("rp-sheet")) F.y2 = Math.max(F.y1 + 60, D.top); else F.x2 = Math.max(F.x1 + 60, D.left); }
    for (const [part, side] of [[".sgvn", "right"], [".topp", "bottom"]]) {   // the floors at the left and the row of buttons at the top
      const b = frame.querySelector(part), q = b && !b.hidden && b.getBoundingClientRect(); if (!q || !q.width) continue;
      if (side === "right" && q.right < F.x1 + F.C.width * 0.4) F.x1 = Math.max(F.x1, q.right); if (side === "bottom" && q.bottom < F.y1 + F.C.height * 0.3) F.y1 = Math.max(F.y1, q.bottom);
    }
    return F;
  }
  function seen(cam, points, F) {
    const mx = Math.min(picked < 0 ? 24 : 80, (F.x2 - F.x1) / 4), my = Math.min(picked < 0 ? 24 : 66, (F.y2 - F.y1) / 4), v = new THREE.Vector3(); cam.updateMatrixWorld();
    return points.every((p) => { v.set(...p).project(cam); const x = F.C.left + ((v.x + 1) / 2) * F.C.width, y = F.C.top + ((1 - v.y) / 2) * F.C.height; return v.z < 1 && x > F.x1 + mx && x < F.x2 - mx && y > F.y1 + my && y < F.y2 - my; });
  }
  /** Turns to what is shown. The direction one looks from is kept, and the view stops as soon as everything fits in the free part. */
  function look(always) {
    const points = all.filter((a, i) => onFloor(i) && (picked < 0 || i === picked)).flatMap((a) => a.marks.map((q) => q.at)); if (!points.length || !card._controls || card._gaOn) return draw();
    const F = free(); if (!always && seen(card._cam, points, F)) return draw();
    const box = new THREE.Box3().setFromPoints(points.map((p) => new THREE.Vector3(...p))), c = box.getCenter(new THREE.Vector3()), r = card._cam.position.clone().sub(card._controls.target).normalize();
    r.y = Math.max(r.y, 0.55); r.normalize();
    const cam = card._cam.clone(), tan = Math.tan((cam.fov * Math.PI) / 360), up = 1 - (F.y1 + F.y2 - 2 * F.C.top) / F.C.height, side = (F.x1 + F.x2 - 2 * F.C.left) / F.C.width - 1;
    const right = new THREE.Vector3(r.z, 0, -r.x).normalize(), over = r.clone().cross(right), ray = r.clone().negate().addScaledVector(over, up * tan).addScaledVector(right, side * tan * cam.aspect);
    const goal = new THREE.Vector3(), y = Math.max(0, c.y); let far = 8;
    for (const most = card._controls.maxDistance || 120; ; far = Math.min(most, far * 1.15)) {
      cam.position.copy(c).addScaledVector(ray, (y + r.y * far - c.y) / Math.min(-0.05, ray.y)); goal.copy(cam.position).addScaledVector(r, -far); cam.lookAt(goal);
      if (far >= most || seen(cam, points, F)) break;
    }
    card._fly(goal, cam.position.clone()); draw(cam);
  }
  const hush = () => { const text = card._withT; said = text; setTimeout(() => { if (said && card._withT === said) card._message(""); }, 3000); };
  /** The floor and the mode that a thing is seen in. Outdoors nothing is changed. */
  function goTo(i) {
    const f = i >= 0 ? floorOf(i) : null; if (f == null || card._gaOn) return;
    if (floors && storeys) { if (card._storey !== f) { storeys.choose(f); hush(); } }
    else if (card._displayMode !== 1) card._assignDisplayMode(1, !still());
  }
  function pick(i) {
    picked = picked === i ? -1 : i; rows.forEach((b, n) => b && b.setAttribute("aria-pressed", String(n === picked)));
    goTo(i); look(picked >= 0);
  }

  const press = (e) => {
    if (e.target.closest(".rp-fold")) { folded(!el.classList.contains("rp-shut")); if (alive() && was) look(false); return; }
    const b = e.target.closest(".rp-row"); if (b && alive() && was) pick(Number(b.dataset.rp));
  };
  el.addEventListener("click", press);
  let size = "";
  const watch = new ResizeObserver(() => {   // it also hears that the dialog, or the card with it, is no longer in the page
    if (!el.isConnected || !card.isConnected) return end();
    const s = `${frame.clientWidth}x${frame.clientHeight}`; if (s === size) return; const first = !size; size = s; shape(); if (!first && was && alive()) look(false);
  });
  shape(); watch.observe(el); watch.observe(frame);

  (async () => {
    storeys = await storeysOf(card); if (card._view2d) plan = await import(new URL("./drawing2d.js" + new URL(import.meta.url).search, import.meta.url).href);
    if (!alive()) return;
    const apart = !!(storeys && storeys.apart); if (apart) storeys.together();
    was = { t: card._controls && card._controls.target.clone(), p: card._cam.position.clone(), mode: card._displayMode, floor: storeys ? storeys.selected : -1, apart, plan: card._view2d ? card._v2dBefore : null };
    if (frame.getBoundingClientRect().top < 0 || free().y2 - free().y1 < 160) frame.scrollIntoView({ block: "start" });
    goTo(all.findIndex((a) => a.marks.length)); look(false);
  })().catch((e) => console.error("sg-hus-3d: restore preview", e));

  return () => {
    if (over) return; over = true; watch.disconnect(); el.removeEventListener("click", press); el.classList.remove("rp", "rp-sheet", "rp-shut"); style.remove(); fold.remove();
    clear(); group.removeFromParent(); for (const m of Object.values(maps)) m.dispose();
    if (card._scen !== scene || !was) return;
    if (!card._gaOn && was.t) {
      const quick = !card.isConnected || was.apart || card._view2d, moved = was.floor !== (storeys ? storeys.selected : -1) || !card._controls.target.equals(was.t) || !card._cam.position.equals(was.p) || !!card._cctv;
      if (storeys && !storeys.stopped && storeys.selected !== was.floor) { storeys.choose(was.floor); hush(); }
      if (was.plan && !card._view2d) {   // back to the plan, with the 3D view that waits behind it
        card._assignDisplayMode(was.plan.shown, false); card._cctv = null; card.assignView(was.plan.p.toArray(), was.plan.t.toArray()); plan.drawing2d(card); card._cctv = null; card._plan2d?.settle(); card.assignView(was.p.toArray(), was.t.toArray());
      } else {
        if (card._displayMode !== was.mode) card._assignDisplayMode(was.mode, !quick && !still());
        if (quick) { card._cctv = null; card.assignView(was.p.toArray(), was.t.toArray()); } else if (moved) card._fly(was.t, was.p);
      }
      if (was.apart && card.isConnected && !storeys.stopped) storeys.toggleApart();
    }
    card._drawNow();
  };
}
