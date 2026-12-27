








import { geom, THREE, cloth, character, textSign } from "../overview.js";
import { FM_ID, canBeMoved, furnitureMeasure, normLayer } from "./kit.js";
import { roomAt, viewRoom } from "./room-at.js";
import { say, byName } from "./lang.js";

let tex = null;
function image() {
  if (tex) return tex;
  const c = cloth(64), x = c.getContext("2d");
  for (const [b, f] of [[12, "#1a1408"], [5, "#fff"]]) { x.beginPath(); x.arc(32, 32, 22, 0, Math.PI * 2); x.lineWidth = b; x.strokeStyle = f; x.stroke(); }
  for (const [r, f] of [[10, "#1a1408"], [6, "#fff"]]) { x.beginPath(); x.arc(32, 32, r, 0, Math.PI * 2); x.fillStyle = f; x.fill(); }
  return (tex = character(c));
}


export function longPress(on, off, ms = 600, tol = 10) {
  let t = 0, id = null, x = 0, y = 0, down = false;
  const cancel = () => { clearTimeout(t); id = null; if (down) { down = false; off(); } };
  return {
    start(e) { if (id !== null) return cancel(); id = e.pointerId; x = e.clientX; y = e.clientY; t = setTimeout(() => { down = true; on(); }, ms); },
    move(e) { if (e.pointerId === id && !down && Math.hypot(e.clientX - x, e.clientY - y) > tol) cancel(); },
    end(e) { if (e.pointerId === id) cancel(); },
    cancel,
  };
}

export function moveMarker(card, atDraw) {
  let obj = null, sig = "", t = 0, want = { plants: false, furnishings: false }, base = null;
  const box = new THREE.Box3();

  function furnitureBase(d) {
    if (base && base.d === d) return base.l;
    const l = [];
    for (const g of Object.keys((d && d.furnishings) || {})) { if (!canBeMoved(d, g)) continue; const m = furnitureMeasure(d, g); if (m) l.push([g, m]); }
    base = { d, l }; return l;
  }

  const rv = ([x, , z, , y]) => (card._data ? roomAt(card._data.room, x, z, { y }) : null), middle = () => card._controls && card._controls.target;
  const thing = (n) => (card._itemsName && card._itemsName(n)) || "Furniture";

  let held = false; const signs = [];
  const clearSigns = () => { for (const sp of signs.splice(0)) { if (sp.parent) sp.parent.remove(sp); if (sp.material.map) sp.material.map.dispose(); sp.material.dispose(); } };
  function showSigns() {
    clearSigns(); if (!held || !card._scen) return;
    const c = middle();
    for (const q of nearest(points(), c ? [c.x, c.z] : null)) {
      const width = Math.max(200, q[3].length * 24 + 48), sp = textSign([q[3]], { width, height: 72, scale: (1.5 * width) / 320 });
      sp.position.set(q[0], q[1] + 0.3, q[2]); sp.raycast = () => {}; sp.renderOrder = 31; card._scen.add(sp); signs.push(sp);
    }
    if (card._drawNow) card._drawNow();
  }
  const shift = (e) => { if (e.key !== "Shift") return; const down = e.type === "keydown"; if (down !== held) { held = down; showSigns(); if (!down && card._drawNow) card._drawNow(); } };
  const blur = () => { if (held) { held = false; clearSigns(); if (card._drawNow) card._drawNow(); } };

  let fade = 0;
  const press = longPress(
    () => { clearTimeout(fade); held = true; showSigns(); },
    () => { fade = setTimeout(() => { held = false; clearSigns(); if (card._drawNow) card._drawNow(); }, 2500); });
  const touch = {
    pointerdown: (e) => { if (e.pointerType === "touch" && e.composedPath()[0] === card._canvas) press.start(e); },
    pointermove: (e) => press.move(e), pointerup: (e) => press.end(e), pointercancel: (e) => press.end(e),
  };
  let listening = false;
  const listen = (on) => { if (on === listening || typeof window === "undefined") return; listening = on; const f = on ? "addEventListener" : "removeEventListener"; window[f]("keydown", shift); window[f]("keyup", shift); window[f]("blur", blur); for (const [n, h] of Object.entries(touch)) window[f](n, h, { capture: true, passive: true }); if (!on) { press.cancel(); clearTimeout(fade); held = false; clearSigns(); } };

  function alla() {
    const out = [];
    if (want.plants && card._plantOn && card._plantMesh) {
      for (const [id, part] of card._plantMesh) {
        box.setFromObject(part); if (box.isEmpty()) continue;
        const v = card._plantData && card._plantData[id];
        out.push([(box.min.x + box.max.x) / 2, box.max.y + 0.15, (box.min.z + box.max.z) / 2, (v && (v.nameLabel || v.type)) || "Plant", box.min.y]);
      }
    }
    if (want.furnishings && card._data) {
      const layer = normLayer(card._fmStorage);
      for (const [g, m] of furnitureBase(card._data)) {
        const f = layer[g]; if (f && f.hidden) continue;
        const p = f && "aimDir" in f ? f : m;
        out.push([p.x, p.y + m.h + 0.12, p.z, (f && f.nameLabel) || thing(g), p.y]);
      }
      for (const [id, f] of Object.entries(layer)) {
        if (!FM_ID.test(id) || f.hidden) continue;
        const mesh = card._meshPerName && card._meshPerName[id];
        if (mesh) { box.makeEmpty(); for (const x of [].concat(mesh)) box.expandByObject(x);
           if (!box.isEmpty()) { out.push([(box.min.x + box.max.x) / 2, box.max.y + 0.12, (box.min.z + box.max.z) / 2, f.nameLabel || thing(id), f.y ?? box.min.y]); continue; } }
        if (Number.isFinite(f.x) && Number.isFinite(f.z)) out.push([f.x, (f.y || 0) + 0.6, f.z, f.nameLabel || thing(id), f.y || 0]);
      }
    }
    return out.filter((q) => { const r = card._storey != null && rv(q); return !r || (r.storey || 0) === card._storey; });   // the garden belongs to every floor
  }
  function points() { const c = middle(), hasKey = c ? viewRoom(card) : null; return alla().filter((q) => !c || rv(q) === hasKey); }
  const roomId = () => { const r = viewRoom(card); return r ? r.id : ""; };

  function places() {
    const m = new Map(), add = (r) => { const id = r ? r.id : ""; return m.get(id) || m.set(id, { id, nameLabel: r ? r.nameLabel || say("The room") : say("The garden"), n: 0, r }).get(id); };
    for (const q of alla()) add(rv(q)).n++;
    if (middle()) add(viewRoom(card));
    const l = [...m.values()].sort((a, b) => (a.id ? 1 : 0) - (b.id ? 1 : 0) || byName(a.nameLabel, b.nameLabel)), nr = {};
    for (const p of l) { nr[p.nameLabel] = (nr[p.nameLabel] || 0) + 1; if (nr[p.nameLabel] > 1) p.nameLabel += " " + nr[p.nameLabel]; }
    return l;
  }
  function ga(id) {
    const r = id && ((card._data && card._data.room) || []).find((q) => q.id === id);
    if (r && r.box) {
      const b = r.box;
      if (card._displayMode !== 1 && card._assignDisplayMode) card._assignDisplayMode(1, !card._withoutMotion());
      card._flyTo((b[0] + b[2]) / 2, (b[1] + b[3]) / 2, Math.max(8, Math.max(b[2] - b[0], b[3] - b[1]) * 2.4));
      return;
    }
    const u = alla().filter((q) => !rv(q)); if (!u.length) return;
    const mx = u.reduce((a, q) => a + q[0], 0) / u.length, mz = u.reduce((a, q) => a + q[2], 0) / u.length;
    const n = u.reduce((a, q) => (Math.hypot(q[0] - mx, q[2] - mz) < Math.hypot(a[0] - mx, a[2] - mz) ? q : a));
    let sp = 0; for (const q of u) sp = Math.max(sp, Math.hypot(q[0] - n[0], q[2] - n[2]));
    card._flyTo(n[0], n[2], Math.max(14, Math.min(40, sp * 1.3)));
  }

  function release() {
    if (!obj) return;
    if (obj.parent) obj.parent.remove(obj);
    obj.geometry.dispose(); obj.material.dispose(); obj = null;
  }

  function draw() {
    if (!card._scen) return;
    if (atDraw) atDraw();
    const p = points(), s = p.map((q) => q.slice(0, 3).map((v) => v.toFixed(2)).join(",")).join(";");
    if (s === sig && obj && obj.parent === card._scen) return;
    sig = s; release();
    if (p.length) {
      const geo = geom(p.flatMap((q) => q.slice(0, 3)));
      obj = new THREE.Points(geo, new THREE.PointsMaterial({ map: image(), size: 16, sizeAttenuation: false, transparent: true, depthWrite: false, toneMapped: false }));
      obj.name = "flyttmark"; obj.frustumCulled = false; obj.renderOrder = 30; obj.raycast = () => {};
      card._scen.add(obj);
    }
    if (held) showSigns();
    if (card._drawNow) card._drawNow();
  }

  return {
    show(v) {
      want = { plants: !!v.plants, furnishings: !!v.furnishings };
      if (want.plants || want.furnishings) { listen(true); draw(); if (!t) t = setInterval(draw, 600); }
      else { listen(false); clearInterval(t); t = 0; sig = ""; if (obj) { release(); if (card._drawNow) card._drawNow(); } }
    },
    places, ga, roomId,
    room: () => { const r = viewRoom(card); return r ? r.nameLabel || "rummet" : "outdoor"; },
    count: () => (obj ? obj.geometry.getAttribute("position").count : 0),
  };
}


export const nearest = (list, c, max = 12) => (c ? [...list].sort((a, b) => Math.hypot(a[0] - c[0], a[2] - c[1]) - Math.hypot(b[0] - c[0], b[2] - c[1])) : list).slice(0, max);


export function keyDelay(sel, go, ms = 600) {
  let keys = false, t = 0;
  const run = () => { if (!t) return; clearTimeout(t); t = 0; go(); };
  sel.addEventListener("keydown", (e) => { if (/^Arrow|^Page|^Home$|^End$/.test(e.key) || e.key.length === 1) keys = true; else if (e.key === "Enter" && t) { e.preventDefault(); run(); } });   // the choice may move the focus to a button, and the same Enter would press it
  sel.addEventListener("pointerdown", () => { keys = false; });
  sel.addEventListener("blur", run);
  sel.addEventListener("change", () => { clearTimeout(t); t = 0; if (keys) t = setTimeout(run, ms); else go(); });
}
