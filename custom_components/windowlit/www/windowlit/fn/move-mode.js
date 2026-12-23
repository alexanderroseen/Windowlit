






import { moveMarker, keyDelay } from "./move-mark.js";
import { t as tr } from "./lang.js";
import { THREE } from "../overview.js";
import { FM_ID, canBeMoved, furnitureMeasure, normLayer } from "./kit.js";
const FM = (k) => k._fn && k._fn.activeOnes && k._fn.activeOnes.get("items");
const SORTER = [

  { id: "furnishings", nameLabel: "Furniture", button: '.ovrad[data-fn=items] [data-fm=toggle]', fn: "items", assign: (k, p) => { const m = FM(k); if (m && !!m.turnedOn !== p) m.assign(p); } },
  { id: "lamps", nameLabel: "Lights", button: ".lpf", assign: (k, p) => k._lampMoveMode(p) },
  { id: "plants", nameLabel: "Plants", button: ".vxf", fn: "plants", assign: (k, p) => k._plantMoveMode(p) },
  { id: "zigbee", nameLabel: "Zigbee devices", button: ".zbf", fn: "zigbee", assign: (k, p) => k._zbMoveMode(p) },
  { id: "symboler", nameLabel: "Sensors and devices", button: ".lagerflytt", assign: (k, p) => k._entMoveMode(p) },
];




const TEXT_FIELD = /^(INPUT|TEXTAREA|SELECT)$/;

const RING_PX = 22, MAX_NAMES = 12, SAME = 0.3;
/** What the ring at [x, y, z] moves: the plant or piece of furniture that move-mark.js drew it above. */
export function ringName(card, [x, y, z]) {
  let best = SAME, name = ""; const b = new THREE.Box3();
  const take = (px, py, pz, n) => { const d = Math.hypot(px - x, py - y, pz - z); if (d < best) { best = d; name = n; } };
  const boxed = (list, air, n) => { b.makeEmpty(); for (const m of list) b.expandByObject(m); if (b.isEmpty()) return false; take((b.min.x + b.max.x) / 2, b.max.y + air, (b.min.z + b.max.z) / 2, n); return true; };
  const thing = (n) => (card._itemsName && card._itemsName(n)) || "Furniture";
  if (card._plantOn && card._plantMesh) for (const [id, part] of card._plantMesh) boxed([part], 0.15, ((card._plantData || {})[id] || {}).nameLabel || "Plant");
  const d = card._data; if (!d) return name;
  const layer = normLayer(card._fmStorage);
  for (const g of Object.keys(d.furnishings || {})) {
    const f = layer[g], m = !(f && f.hidden) && canBeMoved(d, g) && furnitureMeasure(d, g); if (!m) continue;
    const p = f && "aimDir" in f ? f : m; take(p.x, p.y + m.h + 0.12, p.z, (f && f.nameLabel) || thing(g));
  }
  for (const [id, f] of Object.entries(layer)) {
    if (!FM_ID.test(id) || f.hidden) continue;
    const mesh = card._meshPerName && card._meshPerName[id];
    if (!(mesh && boxed([].concat(mesh), 0.12, f.nameLabel || thing(id))) && Number.isFinite(f.x) && Number.isFinite(f.z)) take(f.x, (f.y || 0) + 0.6, f.z, f.nameLabel || thing(id));
  }
  return name;
}

/** Names beside the rings: the one under the mouse, or all in the room while the list Rings in has keyboard focus. Shift and a long press are in move-mark.js. */
export function ringLabels(card, list) {
  const L = { el: null, active: () => false }; let canvas = null, all = false, frame = 0, marks = null, names = new Map();
  const rings = () => {
    const o = card._scen && card._scen.getObjectByName("flyttmark"); if (!o) return [];
    if (o !== marks) { marks = o; names = new Map(); }   // move-mark.js makes a new object when something has moved
    const a = o.geometry.getAttribute("position"); return Array.from({ length: a.count }, (_, i) => new THREE.Vector3(a.getX(i), a.getY(i), a.getZ(i)));
  };
  const nameOf = (p, i) => { if (!names.has(i)) names.set(i, ringName(card, p.toArray())); return names.get(i); };
  function draw(found) {
    if (!found.length) { if (L.el) L.el.hidden = true; return; }
    if (!L.el || !L.el.isConnected) { L.el = document.createElement("div"); L.el.className = "plnamn"; L.el.setAttribute("aria-hidden", "true"); }
    if (canvas.nextSibling !== L.el) canvas.after(L.el);
    L.el.hidden = false;
    L.el.replaceChildren(...found.map(({ n, at }) => { const s = document.createElement("span"); s.textContent = n; s.style.transform = `translate(${at[0].toFixed(1)}px,${at[1].toFixed(1)}px) translate(-50%,-190%)`; return s; }));
  }
  const seen = () => rings().map((p, i) => ({ p, i, at: card._handDisplay(p) })).filter((r) => r.at);
  const stop = () => { all = false; cancelAnimationFrame(frame); draw([]); list.removeAttribute("aria-description"); };
  function drawAll() {
    if (!all) return;
    const c = card._controls && card._controls.target, near = (r) => (c ? Math.hypot(r.p.x - c.x, r.p.z - c.z) : r.i);
    const found = seen().sort((a, b) => near(a) - near(b)).slice(0, MAX_NAMES).map((r) => ({ n: nameOf(r.p, r.i), at: r.at })).filter((r) => r.n), said = found.map((r) => r.n).join(", ");
    draw(found); if (said !== L.said) { L.said = said; list.setAttribute("aria-description", said); }
    frame = requestAnimationFrame(drawAll);
  }
  const move = (e) => {
    if (all) return;
    if (!L.active() || e.pointerType === "touch" || e.buttons) return draw([]);
    const r = canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; let best = null, far = RING_PX;
    for (const q of seen()) { const d = Math.hypot(q.at[0] - x, q.at[1] - y); if (d <= far) { far = d; best = q; } }
    const n = best && nameOf(best.p, best.i); draw(n ? [{ n, at: best.at }] : []);
  };
  const leave = () => { if (!all) draw([]); };
  list.addEventListener("focus", () => { if (L.active() && list.matches(":focus-visible")) { all = true; L.said = null; drawAll(); } });
  list.addEventListener("blur", stop);
  L.sync = () => {
    if (canvas !== card._canvas) { if (canvas) { canvas.removeEventListener("pointermove", move); canvas.removeEventListener("pointerleave", leave); } canvas = card._canvas; if (canvas) { canvas.addEventListener("pointermove", move); canvas.addEventListener("pointerleave", leave); } }
    if (!L.active() && L.el && !L.el.hidden) stop();
  };
  return L;
}

export function moveModeInit(card, rotation) {
  const peak = rotation.querySelector(".topp"), lpf = rotation.querySelector(".lpf");
  if (!peak || !lpf || rotation.querySelector(".plk")) return;
  const mark = moveMarker(card, () => roomRow());
  const st = document.createElement("style");
  st.textContent = `.lpf,.vxf,.zbf,.lagerflytt{display:none!important}
    .plk{border-radius:var(--sg-r-stor);background:var(--sg-yta);border:1px solid var(--sg-kant-yta)}
    .plk[aria-expanded="true"],.plk.aktiv{background:var(--sg-aktiv);color:var(--sg-aktiv-text)}
    .plk[hidden],.plval[hidden]{display:none}
    .plval{display:flex;flex-wrap:wrap;gap:6px}
    .plval button{border-radius:var(--sg-r-stor);background:var(--sg-yta);border:1px solid var(--sg-kant-yta)}
    .plval button[aria-pressed="true"]{background:var(--sg-aktiv);color:var(--sg-aktiv-text)}
    .plval button[hidden]{display:none}
    .plrum{display:inline-flex;align-items:center;gap:6px}.plrum[hidden]{display:none}
    .plnamn{position:absolute;inset:0;overflow:hidden;pointer-events:none}.plnamn[hidden]{display:none}
    .plnamn span{position:absolute;left:0;top:0;padding:1px 6px;border-radius:var(--sg-r-s,6px);background:#111;color:#fff;border:1px solid #fff;font-size:var(--sg-fs-s);font-weight:700;white-space:nowrap}
    .plrum select{min-height:44px;border-radius:var(--sg-r-stor);background:var(--sg-yta);color:inherit;border:1px solid var(--sg-kant-yta);padding:0 8px;font:inherit}`;
  rotation.appendChild(st);
  const button = document.createElement("button");
  button.type = "button"; button.className = "plk"; button.hidden = true;
  button.setAttribute("aria-expanded", "false"); button.setAttribute("aria-controls", "plval"); button.textContent = tr(card._hass, "Move"); button.setAttribute("aria-keyshortcuts", "F");
  const choice = document.createElement("div");
  choice.className = "plval sg-segval"; choice.id = "plval"; choice.hidden = true; choice.setAttribute("role", "group"); choice.setAttribute("aria-label", "What do you want to move?");
  const everythingB = document.createElement("button");
  everythingB.type = "button"; everythingB.dataset.pl = "allt"; everythingB.hidden = true; everythingB.setAttribute("aria-pressed", "false"); everythingB.textContent = "Everything";
  everythingB.addEventListener("click", () => chooseAll());
  choice.appendChild(everythingB);
  for (const s of SORTER) {
    const b = document.createElement("button");
    b.type = "button"; b.dataset.pl = s.id; b.hidden = true; b.setAttribute("aria-pressed", "false"); b.textContent = s.nameLabel;
    b.addEventListener("click", () => choose(s));
    choice.appendChild(b);
  }

  const roomV = document.createElement("label");
  roomV.className = "plrum"; roomV.hidden = true; roomV.innerHTML = "<span>Rings in</span><select aria-label=\"Rings in\"></select>";
  const roomS = roomV.querySelector("select");
  keyDelay(roomS, () => {
    const p = mark.places().find((x) => x.id === roomS.value);
    mark.ga(roomS.value);
    if (p) { card._message(`Showing the rings in ${p.id ? p.nameLabel : "the garden"}: ${p.n}.`); setTimeout(() => card._message(""), 3000); }
  });
  choice.appendChild(roomV);
  const labels = ringLabels(card, roomS); labels.active = () => active(SORTER[0]) || active(SORTER[2]);
  lpf.after(button, choice);

  const redB = document.createElement("button");
  redB.type = "button"; redB.className = "redk"; redB.hidden = true; redB.textContent = "Edit"; redB.setAttribute("aria-pressed", "false"); redB.setAttribute("aria-keyshortcuts", "E");
  st.textContent += `.redk{min-height:44px;border-radius:var(--sg-r-stor);background:var(--sg-yta);color:inherit;border:1px solid var(--sg-kant-yta)}.redk[aria-pressed="true"]{background:var(--sg-aktiv);color:var(--sg-aktiv-text)}.redk[hidden]{display:none}`;
  peak.appendChild(redB);
  let modeBefore = null;
  function finish() {
    gen++; card._moveAll = false;
    if (card._multi && card._multiDone) card._multiDone(); card._multi = null; card._multiOn = false;
    if (card._panel && !card._panel.hidden) card._closePanel(false);
    for (const s of SORTER) if (active(s)) s.assign(card, false);
    const to = modeBefore; modeBefore = null;
    if (to && to !== "planera" && card._mode && card._mode.modeKey === "planera") card._mode.swap(to).catch(() => {});
    card._message("Editing is finished."); setTimeout(() => card._message(""), 2500);
    sync();
  }
  async function edit() {
    if (!card.isAdmin() || !card._mode) return false;
    const before = card._mode.modeKey;
    if ((await card._mode.swap("planera", "putAt")) === false) return false;
    modeBefore = before; if (!(card._moveAll && SORTER.some(active))) chooseAll();
    return true;
  }
  redB.addEventListener("click", () => (SORTER.some(active) ? finish() : edit().catch((e) => console.error("sg-hus-3d: redigera", e))));
  let roomSig = "";
  function roomRow() {
    const turnedOn = active(SORTER[0]) || active(SORTER[2]);
    assign(roomV, "hidden", !turnedOn);
    if (!turnedOn) { roomSig = ""; return; }
    const l = mark.places(), sig = l.map((p) => p.id + ":" + p.n).join(","), now = mark.roomId();
    if (sig !== roomSig && !roomS.matches(":focus")) { roomSig = sig; roomS.replaceChildren(...l.map((p) => new Option(`${p.nameLabel} (${p.n})`, p.id))); }
    if (roomS.value !== now && !roomS.matches(":focus")) roomS.value = now;
  }

  const F = () => card._fn;
  const q = (sel) => sel && rotation.querySelector(sel);
  const visible = (el) => !!el && !el.hidden;
  const canIsLit = (s) => !!s.fn && !!F() && F().finns(s.fn) && !F().last(s.fn);
  const available = (s) => card.isAdmin() && (visible(q(s.button)) || canIsLit(s));
  const active = (s) => { const k = q(s.button); return !!k && k.getAttribute("aria-pressed") === "true"; };


  const temp = (card._moveTemp = new Set());
  let waiting = 0, backT = 0;
  function ofLayer(of) { if (Object.keys(of).length) Promise.resolve(F().assignSeveral(of)).catch((e) => console.error("sg-hus-3d: move mode, layers", e)); }
  function restore() {
    if (!temp.size) return;
    const of = {}; for (const id of temp) if (F() && F().active(id)) of[id] = false;
    temp.clear();
    ofLayer(of);
    if (card._layerChips) card._layerChips.draw();
  }
  function turnOffOthers(keep) {
    const of = {}; for (const id of [...temp]) if (id !== keep) { temp.delete(id); if (F() && F().active(id)) of[id] = false; }
    ofLayer(of);
  }
  function inspectEnd() {
    clearTimeout(backT);
    backT = setTimeout(() => { if (!waiting && !SORTER.some(active)) { card._moveAll = false; restore(); sync(); } }, 400);
  }


  const assign = (el, attr, v) => { if (attr === "hidden") { if (el.hidden !== v) el.hidden = v; } else if (el.getAttribute(attr) !== v) el.setAttribute(attr, v); };
  let var_ = false;
  function sync() {
    let someone = false, nameLabel = "", count = 0, onAll = false;
    for (const s of SORTER) {
      const b = choice.querySelector(`[data-pl="${s.id}"]`), t = available(s), a = active(s);
      assign(b, "hidden", !t); assign(b, "aria-pressed", String(a && !card._moveAll));
      if (t) { someone = true; count++; }
      if (a) { nameLabel = s.nameLabel; onAll = true; }
    }
    const alla = !!card._moveAll && (onAll || waiting > 0);
    assign(everythingB, "hidden", count < 2); assign(everythingB, "aria-pressed", String(alla));
    if (alla) nameLabel = "Everything";
    assign(button, "hidden", !someone); assign(redB, "hidden", !someone && !nameLabel); assign(redB, "aria-pressed", String(!!nameLabel));
    if (!someone) { assign(choice, "hidden", true); assign(button, "aria-expanded", "false"); }
    if (button.classList.contains("aktiv") !== !!nameLabel) button.classList.toggle("aktiv", !!nameLabel);
    const txt = nameLabel ? tr(card._hass, "Move: {a}", { a: tr(card._hass, nameLabel) }) : tr(card._hass, "Move");
    if (button.textContent !== txt) button.textContent = txt;
    if (var_ && !nameLabel) inspectEnd();
    var_ = !!nameLabel;
    screenReader(nameLabel);
    mark.show({ furnishings: active(SORTER[0]), plants: active(SORTER[2]) });
    roomRow(); labels.sync();
  }


  let spokenName = "", spokenSelected = "", srT = 0;
  let ringT = 0;
  const tale = (t) => { const el = rotation.querySelector(".nav-sr"); if (!el) return; clearTimeout(srT); el.textContent = ""; srT = setTimeout(() => { el.textContent = t; }, 40); };
  function screenReader(nameLabel) {
    if (nameLabel !== spokenName) {

      const r = active(SORTER[0]) || active(SORTER[2]) ? `Rings with a dot can be moved in ${mark.room() === "outdoor" ? "the garden" : mark.room()}. Change the room under Ringed by.` : "";
      const including = card._with && card._with.firstElementChild;
      if (nameLabel) tale(`Move mode on: ${nameLabel}. Tap what you want to move.${r && !including ? " " + r : ""}`);
      if (r && including) { card._message(r); clearTimeout(ringT); ringT = setTimeout(() => { if (card._withT === r) card._message(""); }, 6000); }
      spokenName = nameLabel; spokenSelected = ""; return;
    }
    if (!nameLabel) return;
    const p = card._panel, h = (p && !p.hidden && p.querySelector(":scope > .ph h2")) || rotation.querySelector(".fmpanel:not([hidden]) h3");
    const g = card._multiIds && card._multiIds();
    const t = g ? `grupp:${g.length}` : h ? h.textContent.trim().replace(/^(?:Move|Flytta) /, "") : "";
    if (t && t !== spokenSelected && !g) tale(`${t} selected`);
    spokenSelected = t;
  }


  let gen = 0;
  function choose(s, after) {
    if (!card.isAdmin()) return card._interlockMedd ? card._interlockMedd() : undefined;
    const k = q(s.button), nr = ++gen;
    if (card._moveAll) {
      card._moveAll = false;
      for (const a of SORTER) if (a !== s && active(a)) a.assign(card, false);
      turnOffOthers(s.fn);
      if (active(s)) { sync(); return; }
    }
    if (active(s)) { s.assign(card, false); return; }
    for (const a of SORTER) if (a !== s && active(a)) a.assign(card, false);
    turnOffOthers(s.fn);
    if (visible(k)) { s.assign(card, true); if (after) after(); return; }
    if (!canIsLit(s)) return;
    temp.add(s.fn); waiting++;
    Promise.resolve(F().assignSeveral({ [s.fn]: true })).catch((e) => console.error("sg-hus-3d: move mode", s.id, e));
    let n = 0;
    const finished = () => { waiting = Math.max(0, waiting - 1); if (card._layerChips) card._layerChips.draw(); };
    const wait = () => {
      const k2 = q(s.button);
      if (nr !== gen) return finished();
      if (visible(k2)) { finished(); if (!active(s)) s.assign(card, true); if (after) after(); }
      else if (++n < 40) setTimeout(wait, 100);
      else { finished(); inspectEnd(); card._message(`${s.nameLabel} could not be moved right now – the layer was not loaded. Try again.`); setTimeout(() => card._message(""), 4000); }
    };
    setTimeout(wait, 50);
  }


  function chooseAll() {
    if (!card.isAdmin()) return card._interlockMedd ? card._interlockMedd() : undefined;
    const nr = ++gen;
    if (card._moveAll && SORTER.some(active)) { card._moveAll = false; for (const s of SORTER) if (active(s)) s.assign(card, false); sync(); return; }
    card._moveAll = true;
    const itemList = SORTER.filter(available), lit = itemList.filter((s) => !visible(q(s.button)));
    for (const s of itemList) if (visible(q(s.button)) && !active(s)) s.assign(card, true);
    const tips = () => { card._message("Everything can be moved: tap a light, plant, device or piece of furniture and drag it."); setTimeout(() => card._message(""), 4000); };
    if (!lit.length) { setTimeout(tips, 60); sync(); return; }
    const of = {}; for (const s of lit) { temp.add(s.fn); of[s.fn] = true; }
    waiting++;
    Promise.resolve(F().assignSeveral(of)).catch((e) => console.error("sg-hus-3d: move mode, all", e));
    let n = 0, remaining = lit.slice();
    const finished = () => { waiting = Math.max(0, waiting - 1); if (card._layerChips) card._layerChips.draw(); sync(); };
    const wait = () => {
      if (nr !== gen || !card._moveAll || !iRelocate()) return finished();
      remaining = remaining.filter((s) => { if (!visible(q(s.button))) return true; if (!active(s)) s.assign(card, true); return false; });
      if (!remaining.length) { finished(); tips(); }
      else if (++n < 40) setTimeout(wait, 100);
      else { finished(); card._message(`${remaining.map((s) => s.nameLabel).join(", ")} could not be moved right now – the layer was not loaded.`); setTimeout(() => card._message(""), 4000); }
    };
    setTimeout(wait, 50);
    sync();
  }


  function furnitureRelease() {
    const m = FM(card);
    if (!m || !m.turnedOn || !(m.draft || m.base)) return true;
    if (m.busy && m.busy()) return false;
    if (m.modified && m.modified()) { m.notify(`Save or cancel ${(m.draft && m.draft.nameLabel) || "the furniture"} first.`); return false; }
    m.cancel(); return true;
  }


  async function startUp(id, ent) {
    if (!card.isAdmin() || !card._mode) return false;
    const s = SORTER.find((x) => x.id === id);
    if (!s) return edit();
    const ok = await card._mode.swap("planera", "putAt");
    if (ok === false) return false;
    if (!available(s)) return false;
    choose(s, () => {
      if (ent && s.id === "lamps" && card._showLamp) setTimeout(() => card._showLamp(ent), 60);
      if (ent && s.id === "symboler" && card._showEnt) setTimeout(() => card._showEnt(ent), 60);
    });
    return true;
  }
  card._move = { startUp, furnitureRelease, done: () => card._mode && card._mode.closeAll(), finish, sorter: () => SORTER.filter(available).map((s) => s.id) };

  button.addEventListener("click", () => {
    const turnedOn = button.getAttribute("aria-expanded") !== "true";
    if (!turnedOn) { gen++; for (const s of SORTER) if (active(s)) s.assign(card, false); }
    button.setAttribute("aria-expanded", String(turnedOn)); choice.hidden = !turnedOn;
    if (turnedOn) { const f = choice.querySelector("button:not([hidden])"); if (f) f.focus({ preventScroll: true }); }
    sync();
  });
  rotation.addEventListener("keydown", (e) => { if (e.key === "Escape" && !choice.hidden && choice.contains(e.target) && !choice.closest(".sgark")) {
    button.click(); button.focus({ preventScroll: true }); } });


  rotation.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || !card._moveAll || !SORTER.some(active) || (e.target.closest && e.target.closest(".sgark,.sgpanel,dialog"))) return;
    const m = FM(card);
    if (m && m.turnedOn && (m.draft || m.base || m.cornerEd)) { e.preventDefault(); e.stopImmediatePropagation(); m.esc(); return; }
    e.preventDefault(); e.stopImmediatePropagation();
    if (card._panel && !card._panel.hidden) { if (card._multi && card._multiDone) card._multiDone(); card._multi = null; card._multiOn = false; card._closePanel(false); card._message("Nothing selected. Press Esc again to end editing."); setTimeout(() => card._message(""), 2500); return; }
    finish();
  }, { capture: true });

  const iRelocate = () => !card._mode || card._mode.modeKey === "planera";
  card.addEventListener("sg-lage", () => { if (!iRelocate()) { gen++; if (card._moveAll) { card._moveAll = false; sync(); } } });


  rotation.addEventListener("keydown", (e) => {
    if (TEXT_FIELD.test(e.target.tagName || "") || e.target.isContentEditable) return;

    if ((e.ctrlKey || e.metaKey) && !e.altKey && SORTER.some(active) && !e.defaultPrevented && !(e.target.closest && e.target.closest("dialog"))) {
      const l = e.key.toLowerCase(), about = l === "y" || (l === "z" && e.shiftKey);
      if (l === "z" || l === "y") { e.preventDefault(); if (about ? card._doAbout : card._undo) (about ? card._doAbout() : card._undo()); return; }
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const ongoing = SORTER.find(active);
    if (e.key === "Escape" && ongoing && !e.defaultPrevented && !(e.target.closest && e.target.closest(".sgark,.sgpanel,dialog"))) { finish(); e.preventDefault(); return; }
    if ((e.key === "e" || e.key === "E") && !e.shiftKey && !redB.hidden && card.isAdmin() && !card._gaOn && !card._photoFov && !e.defaultPrevented) { e.preventDefault(); redB.click(); return; }
    if ((e.key !== "f" && e.key !== "F") || e.shiftKey || button.hidden || !card.isAdmin() || card._gaOn || card._photoFov || !card._mode) return;
    e.preventDefault();
    startUp(null).catch((err) => console.error("sg-hus-3d: move", err));
  });

  new MutationObserver(sync).observe(rotation, { subtree: true, childList: true, attributes: true, attributeFilter: ["hidden", "aria-pressed"] });
  sync();
}
