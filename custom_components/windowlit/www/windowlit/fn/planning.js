

import { esc, number, textSign, release, THREE, ovStatus, ovIndoor } from "../overview.js";
import { ask } from "./style.js";
import { say } from "./lang.js";
import { groundAt } from "./ground-height.js";

const KEY = "sg_utkast", SOURCE = () => import(new URL("../datasource.js" + new URL(import.meta.url).search, import.meta.url).href);
const ICON = '<svg class="ovi" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 17.3 17.3 3l3.7 3.7L6.7 21zM6.7 18.4l1-1-1.4-1.4 1-1 1.4 1.4 1-1-2.1-2.1 1-1 2.1 2.1 1-1-1.4-1.4 1-1 1.4 1.4 1-1-2.1-2.1 1-1 2.1 2.1 1-1-1.4-1.4 1-1 1.4 1.4 1-1L17.3 5.8z"/></svg>';
const CATALOG = [
  ["outdoorKitchen", "Outdoor kitchen (bench)", 3.0, 0.7, 0.9], ["grill", "Grill", 1.3, 0.6, 1.1], ["table", "Dining table for six", 1.8, 0.9, 0.75],
  ["sofa", "Sofa", 2.2, 0.9, 0.8], ["bed", "Bed 180", 1.8, 2.1, 0.5], ["hotTub", "Hot tub", 2.2, 2.2, 0.9],
  ["shed", "Shed", 2.5, 2.0, 2.3], ["pergola", "Pergola/roof", 4.0, 3.0, 2.5], ["motion", "Motion sensor (planned)", 0.12, 0.12, 0.12],
  ["own", "Own box (give size)", 1, 1, 1],
];
const CAT = Object.fromEntries(CATALOG.map((k) => [k[0], k]));
const ND = new THREE.Vector2();
const cellOfOn = () => { try { return localStorage.sg_rutnat === "1"; } catch { return false; } };
const number_ = (v, d = 0) => { const x = Number(v); return isFinite(x) ? x : d; };
function norm(v) {
  const out = { v: 1, active: v && typeof v.active === "string" ? v.active : null, draft: [] };
  for (const u of (v && Array.isArray(v.draft) ? v.draft : [])) {
    if (!u || typeof u.id !== "string") continue;
    const move = {};
    for (const [st, e] of Object.entries(u.move || {})) if (e && typeof e === "object") move[st] = { dx: number_(e.dx), dz: number_(e.dz), rotation: number_(e.rotation), away: !!e.away };
    const freshOnes = (Array.isArray(u.freshOnes) ? u.freshOnes : []).filter((x) => x && typeof x.id === "string" && (CAT[x.type] || x.type === "copyOf")).map((x) => ({ id: x.id, type: x.type, nameLabel: String(x.nameLabel || "Item").slice(0, 60), trunk: typeof x.trunk === "string" ? x.trunk : undefined,
      x: number_(x.x), z: number_(x.z), y: number_(x.y), b: number_(x.b, 1), d: number_(x.d, 1), h: number_(x.h, 1), rotation: number_(x.rotation) }));
    out.draft.push({ id: u.id, nameLabel: String(u.nameLabel || "Draft").slice(0, 40), move, freshOnes });
  }
  return out;
}

/** The things of the house that a draft moves, removes or copies. What is only added says nothing about which house it is for. */
const refs = (u) => [...Object.keys(u.move), ...u.freshOnes.map((x) => x.trunk).filter(Boolean)];
const inNames = (names, trunk) => names.some((n) => n === trunk || n.startsWith(trunk + "_"));
/** The names of everything in a house that is not shown: its drawing, or the house file of the main house, and what has been added. Throws when it cannot be read. */
async function namesIn(k, source) {
  const { readPlan, planIsUsed, buildHouseEverything } = await import("./planbuild.js"), plan = await readPlan(await source.readOut("sg_planritning")), added = Object.keys((await source.readOut("sg_foremal")) || {});
  let d = null, file = null;
  if (!source.house) try { file = await k._retrieveHouse(); } catch (e) { if (e.message != 404) throw e; }
  if (planIsUsed(plan)) d = await buildHouseEverything(plan, {}); else { d = file; file = null; }
  return [...((d && d.object) || []).map((o) => o.n), ...((file && file.drawing && file.object) || []).map((o) => o.n), ...added];   // a drawing out of the house file is shown on top of that file
}
/** Until 26 December 2026 the drafts of all houses were saved together, under the name that is now the main house's. Those whose things are only in another house:
 *  [{ draft, id, nameLabel }] with the house that has them. Nothing is moved here. In a home with one house only the drafts themselves are read, or the list of houses too when a thing in one of them is gone. */
export async function strayDrafts(k) {
  const raw = await k._source(); if (!raw.inHouse) return [];
  const { adaptSource } = await import("./new-source.js"), of = (id) => (id === (raw.house || "") ? raw : adaptSource(raw.inHouse(id))), names = new Map();
  const shown = () => [...((k._data && k._data.object) || []).map((o) => o.n), ...Object.keys(k._fmStorage || {}), ...(k._fmHiddenOnes || [])];
  const namesOf = async (id) => { if (!names.has(id)) names.set(id, id === (raw.house || "") ? shown() : await namesIn(k, of(id))); return names.get(id); };
  const only = async (l, id, there) => { if (!l.length) return l; const n = await namesOf(id); return l.filter((u) => refs(u).some((t) => inNames(n, t)) === there); };
  let list = norm(await of("").readOut(KEY)).draft.filter((u) => refs(u).length);
  if (raw.house) list = await only(list, raw.house, true);   // the cheapest first: the house on the page is already built
  list = await only(list, "", false); if (!list.length) return [];
  const houses = ((await raw.readOut("sg_hus_lista")) || []).filter((h) => h && typeof h.id === "string" && h.id && (!raw.house || h.id === raw.house)), out = [];
  for (const h of houses) try { for (const draft of await only(list, h.id, true)) out.push({ draft, id: h.id, nameLabel: String(h.nameLabel || h.id) }); } catch (e) { console.warn("sg-hus-3d: a house could not be read for its drafts", e); }
  return out;
}
/** Moves a draft from the main house's list to the house it is for: saved there first, taken away here last, and only if nobody has changed it in between. False: it was changed, and is in both. */
export async function moveDraft(k, id, house) {
  const { adaptSource } = await import("./new-source.js"), { readAndWrite } = await SOURCE(), raw = await k._source(), of = (h) => adaptSource(raw.inHouse(h)), main = of("");
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b), u = norm(await main.readOut(KEY)).draft.find((x) => x.id === id); if (!u) return true;   // another screen has already moved it
  await readAndWrite(of(house), KEY, (v) => {
    if (v.draft.some((x) => same({ ...x, id }, u))) return { write: null };   // from a try that did not get further
    let own = id; for (let n = 2; v.draft.some((x) => x.id === own); n++) own = id + "_" + n;
    v.draft.push({ ...u, id: own }); v.active ||= own;
  }, norm);
  let gone = true;
  await readAndWrite(main, KEY, (v) => {
    const now = v.draft.find((x) => x.id === id); gone = !now || same(now, u); if (!now || !gone) return { write: null };
    v.draft = v.draft.filter((x) => x !== now); if (v.active === id) v.active = v.draft[0] ? v.draft[0].id : null;
  }, norm);
  return gone;
}

/** What has the keyboard, told apart from its neighbours: a heading by what it folds out. */
const focusKey = (x) => (x.id || x.dataset.act || x.tagName) + "|" + (x.dataset.n || (x.parentElement && x.parentElement.dataset.d) || "");
function geoOutOf(parts, cx, cz) {
  let n = 0; for (const d of parts) n += d.i.length;
  const pos = new Float32Array(n * 3); let o = 0;
  for (const d of parts) for (let t = 0; t < d.i.length; t++) { const j = d.i[t] * 3; pos[o++] = d.p[j] / 100 - cx; pos[o++] = d.p[j + 1] / 100; pos[o++] = d.p[j + 2] / 100 - cz; }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.computeVertexNormals(); g.computeBoundingSphere();
  return g;
}
function dashDrawer(b, crosshair) {
  const s = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3());
  const geo = new THREE.EdgesGeometry(new THREE.BoxGeometry(s.x + 0.04, s.y + 0.04, s.z + 0.04));
  const l = new THREE.LineSegments(geo, new THREE.LineDashedMaterial({ color: 0xff6b6b, dashSize: 0.15, gapSize: 0.1, depthTest: false, transparent: true }));
  l.computeLineDistances(); l.position.copy(c); l.renderOrder = 28;
  const g = new THREE.Group(); g.add(l);
  if (crosshair) {
    const y = b.max.y + 0.03, p = [b.min.x, y, b.min.z, b.max.x, y, b.max.z, b.max.x, y, b.min.z, b.min.x, y, b.max.z];
    const k = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(p, 3)), new THREE.LineBasicMaterial({ color: 0xff6b6b, depthTest: false }));
    k.renderOrder = 28; g.add(k);
  }
  return g;
}

export default {
  async start(ctx) {
    this.k = ctx.card; this.admin = !!ctx.admin;
    this.modeKey = null; this.matA = null; this.matList = []; this.selected = null; this.step = 0.1; this.geoCache = new Map(); this.hiddenOnes = [];
    this.U = { v: 1, active: null, draft: [] }; this.deleted = new Set(); this.base = new Map(); this.trunkC = null; this.last = false; this.readError = false; this.drag = null;
    this.rad = this.k._ovRow("planera");
    if (cellOfOn()) setTimeout(() => this.cellOfDraw(), 0);
    const style = document.createElement("style");
    style.textContent = `.planera select{font:inherit;font-size:var(--sg-fs);min-height:44px;box-sizing:border-box;border-radius:var(--sg-r);border:1px solid var(--sg-kant);background:var(--sg-kontroll);color:var(--sg-text);padding:0 8px;color-scheme:var(--sg-schema);max-width:100%}
      .planera select:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:2px}
      .planera .plgrp{flex:1 1 100%;display:flex;flex-wrap:wrap;gap:6px;align-items:center}
      .planera .plgrp>b{flex:1 1 100%;font-size:var(--sg-fs)}
      .planera .plskylt{flex:1 1 100%;border:2px dashed var(--sg-fokus);border-radius:var(--sg-r);padding:6px 10px;font-size:var(--sg-fs)}
      .plsikte{position:absolute;left:50%;top:50%;width:36px;height:36px;margin:-18px 0 0 -18px;pointer-events:none;z-index:2;
        background:linear-gradient(var(--sg-aktiv),var(--sg-aktiv)) center/2px 100% no-repeat,linear-gradient(var(--sg-aktiv),var(--sg-aktiv)) center/100% 2px no-repeat;filter:drop-shadow(0 0 2px #000)}`;
    this.indoor = ovIndoor();
    this.statusEl = ovStatus();
    this.rad.classList.add("planera"); this.rad.append(style, this.indoor, this.statusEl);
    this.rad.addEventListener("click", (e) => this.click(e));
    this.rad.addEventListener("change", (e) => this.others(e));
    this.rad.addEventListener("keydown", (e) => { if (e.key === "Escape" && this.modeKey) { e.stopPropagation(); this.esc(); } });
    this.listen();
    this.draw();
    if (this.admin) this.retrieve().then(() => { this.k._draftSensors = this.sensors(); });
  },

  notify(t) { clearTimeout(this.stm); this.statusEl.textContent = t || ""; if (t) this.stm = setTimeout(() => { this.statusEl.textContent = ""; }, 8000); },
  cellOfDraw() { import("./grid.js" + new URL(import.meta.url).search).then((m) => m.draw(this, cellOfOn())).catch((e) => this.k._error("the grid", e)); },
  level() { return (this.k._data && this.k._data.mark && this.k._data.mark.level) || 0; },
  floorY(x, z) { const r = this.k._roomAt(x, z), b = r && r.floor && this.k._itemsBox(r.floor); return b ? b.max.y : groundAt(this.k._data, x, z); },
  ndc(e) { const r = this.k._canvas.getBoundingClientRect(); return ND.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); },
  hitDraft(e) {
    if (!this.grp) return null;
    this.ray = this.ray || new THREE.Raycaster(); this.ray.setFromCamera(this.ndc(e), this.k._cam);
    const t = this.ray.intersectObjects(this.grp.children.filter((c) => c.userData.keyName), true);
    if (!t.length) return null;
    let o = t[0].object; while (o && !o.userData.keyName) o = o.parent;
    return o ? { keyName: o.userData.keyName, point: t[0].point, distance: t[0].distance } : null;
  },
  assign(modeKey) {
    const k = this.k;
    if (modeKey === this.modeKey) modeKey = null;
    this.modeKey = modeKey; this.matA = null; this.drag = null;
    if (this.sightline) { this.sightline.remove(); this.sightline = null; }
    if (modeKey) { k._pressHook = this.hook = (e) => { this.press(e); return true; }; }
    else if (k._pressHook === this.hook) k._pressHook = null;
    if (modeKey === "mat") { this.sightline = document.createElement("div"); this.sightline.className = "plsikte"; this.sightline.setAttribute("aria-hidden", "true"); k._frame_el.append(this.sightline); }
    if (modeKey === "draft") this.openUpDraft(); else { this.selected = null; this.draftDraw(); }
    this.matDraw(); this.html = null; this.draw();
    this.notify(modeKey === "mat" ? "Measure: tap the first point (Esc cancels)." : modeKey === "draft" ? "Rethink: tap an object or add something. The house does not change." : "Planning is closed.");
  },
  esc() {
    if (this.matA) { this.matA = null; this.matDraw(); this.html = null; this.draw(); this.notify("The point is removed."); }
    else if (this.selected) { this.drag = null; this.selected = null; this.draftDraw(); this.html = null; this.draw(); this.notify("Nothing selected."); }
    else this.assign(null);
  },
  press(e) {
    if (this.modeKey === "mat") return this.matPress(e);
    const u = this.hitDraft(e);
    if (u) return this.choose(u.keyName);
    const tr = this.k._pickUp(e), n = tr && (this.k._isItems(tr.object.name) ? tr.object.name : this.k._itemsAtPoint(tr.point));
    if (n && this.k._isItems(n)) { const c = this.trunks(n); this.chooseLevels = c; this.choose("f:" + c[this.standardLevel(n, c)].s); }
    else { this.selected = null; this.draftDraw(); this.html = null; this.draw(); this.notify("No object there. Tap a piece of furniture or an item, or choose in the list."); }
  },

  matPoint(e) {
    const tr = this.k._pickUp(e), u = this.modeKey === "draft" || this.grp ? this.hitDraft(e) : null;
    const t = [tr, u].filter(Boolean).sort((a, b) => a.distance - b.distance)[0];
    return t ? t.point.clone() : this.k._groundPoint(e, this.level());
  },
  matPress(e) {
    const p = this.matPoint(e);
    if (!p) return this.notify("No surface there – tap the house, an object or the ground.");
    if (!this.matA) { this.matA = p; this.matDraw(); this.notify("First point set. Tap the second point."); return; }
    if (p.distanceTo(this.matA) < 0.01) return this.notify("Same point as the first – move the view or tap another point.");
    this.matList.push({ a: this.matA, b: p }); this.matA = null;
    if (this.matList.length > 12) this.matList.shift();
    this.matDraw(); this.html = null; this.draw();
    this.notify(say("Measurement {n}: {a}.", { n: this.matList.length, a: this.matText(this.matList[this.matList.length - 1]).join(", ") }));
  },
  matText(m) {
    const d = m.b.clone().sub(m.a), v = Math.hypot(d.x, d.z);
    return [`${number(d.length(), 2)} m`, say("horizontal {a} m", { a: number(v, 2) }), say("height {a} m", { a: number(Math.abs(d.y), 2) })];
  },
  matDraw() {
    const k = this.k; if (!k._scen) return;
    if (this.matGrp) { release(this.matGrp); this.matGrp = null; }
    if (!this.matList.length && !this.matA) { k._drawNow(); return; }
    const g = this.matGrp = new THREE.Group(); g.name = "matning";
    const dot = (p) => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 8), new THREE.MeshBasicMaterial({ color: 0xefe4d0, depthTest: false })); m.position.copy(p); m.renderOrder = 31; g.add(m); };
    const line = (pts, colour, dash) => {
      const geo = new THREE.BufferGeometry().setFromPoints(pts);
      const l = new THREE.Line(geo, dash ? new THREE.LineDashedMaterial({ color: colour, dashSize: 0.12, gapSize: 0.08, depthTest: false }) : new THREE.LineBasicMaterial({ color: colour, depthTest: false }));
      if (dash) l.computeLineDistances(); l.renderOrder = 30; g.add(l);
    };
    if (this.matA) dot(this.matA);
    this.matList.forEach((m, i) => {
      dot(m.a); dot(m.b); line([m.a, m.b], 0xefe4d0);
      if (Math.abs(m.b.y - m.a.y) > 0.2) line([m.a, new THREE.Vector3(m.b.x, m.a.y, m.b.z), m.b], 0xc9d2ea, true);
      const t = this.matText(m), sk = textSign([`${i + 1}: ${t[0]}`, `${t[1]} · ${t[2]}`], { width: 520, height: 150, scale: 3, frame: "#efe4d0" });
      sk.position.copy(m.a.clone().add(m.b).multiplyScalar(0.5)).add(new THREE.Vector3(0, 0.55, 0)); g.add(sk);
    });
    k._scen.add(g); k._drawNow();
  },
  matMidpoint() { const r = this.k._canvas.getBoundingClientRect(); this.matPress({ clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 }); },

  async openUpDraft() {
    if (!this.admin) return;
    await this.retrieve();
    if (this.readError) this.notify("Could not read the drafts in HA – what you do now is not saved (so no saved drafts are overwritten).");
    if (!this.U.draft.length) this.U.draft.push(this.newItemDraft());
    if (!this.current()) this.U.active = this.U.draft[0].id;
    this.draftDraw(); this.html = null; this.draw();
    if (!this.readError) await this.findStrays();
  },
  async findStrays() {
    try { this.mainHere = !!this.k._source && !(await this.k._source()).house; this.strays = this.k._source ? await strayDrafts(this.k) : []; } catch (e) { this.strays = []; console.warn("sg-hus-3d: the drafts of other houses", e); }
    if (this.k && this.modeKey === "draft") { this.html = null; this.draw(); }
  },
  async moveStray(s) {
    const a = s.draft.nameLabel, b = s.nameLabel;
    if (!(await ask(this.k, { title: say("Move the draft {a} to {b}?", { a, b }), text: say("Its things are only in {b}. The draft goes there and is no longer in the main house.", { b }), ja: "Move the draft", no: "Cancel" }))) return;
    try {
      if (this.spT) { clearTimeout(this.spT); this.spT = 0; await this.writeDraft(this.k); }   // what was just changed goes with it
      const gone = await moveDraft(this.k, s.draft.id, s.id), here = (await this.k._source()).house || "";
      if (here) await this.retrieve(); else if (gone) {
        this.deleted.add(s.draft.id); this.base.delete(s.draft.id); this.U.draft = this.U.draft.filter((x) => x.id !== s.draft.id); if (!this.U.draft.length) this.U.draft.push(this.newItemDraft());
        if (!this.current()) { this.U.active = this.U.draft[0].id; this.selected = null; }
      }
      this.draftDraw(); await this.findStrays();
      this.notify(gone ? say("The draft {a} is now in {b}.", { a, b }) : say("The draft {a} was changed on another screen just now. It is in both houses.", { a }));
    } catch (e) { console.error("sg-hus-3d: move draft", e); this.notify("Could not move the draft. It is still in the main house."); }
  },
  strayList() {
    const l = this.strays || []; if (!l.length) return "";
    return `<div class="plgrp" role="group" aria-labelledby="plstray"><b id="plstray">${say("Drafts from an unknown house ({n})", { n: l.length })}</b><span class="ovs">Saved before each house had its own drafts. Their things are not in the main house.</span>${l.map((s, i) =>
      `<span class="ovs" style="flex:1 1 12rem">${esc(s.draft.nameLabel)} · ${say("unknown house")}</span><button type="button" data-act="stray" data-n="${i}" aria-label="${esc(say("Move the draft {a} to {b}", { a: s.draft.nameLabel, b: s.nameLabel }))}">${esc(say("Move to {a}", { a: s.nameLabel }))}</button>`).join("")}</div>`;
  },
  async retrieve() {
    try {
      const v = norm(await this.k._readOut(KEY));
      if (!this.last) { this.U = v; this.baseAssign(v); } else this.strikeTogether(v);
      this.last = true; this.readError = false;
      if (!this.U.active && v.active) this.U.active = v.active;
    } catch (e) { this.readError = true; }
  },

  baseAssign(v) { this.base = new Map(norm(v).draft.map((u) => [u.id, JSON.stringify(u)])); },
  strikeTogether(v) {
    const U = this.U, hasKey = new Map(norm(U).draft.map((u) => [u.id, JSON.stringify(u)])); let collision = "";
    for (const u of v.draft) {
      const t = JSON.stringify(u), min = hasKey.get(u.id), b = this.base.get(u.id), i = U.draft.findIndex((x) => x.id === u.id);
      if (i < 0) { if (!this.deleted.has(u.id)) { U.draft.push(u); this.base.set(u.id, t); } continue; }
      if (t === min || t === b || b === undefined) continue;
      this.base.set(u.id, t);
      if (min === b) { U.draft[i] = u; if (U.active === u.id) this.selected = null; this.swapped = true; continue; }
      const copyOf = Object.assign({}, u, { id: u.id + "_annan", nameLabel: say("{a} (other screen)", { a: u.nameLabel.slice(0, 26) }) }), j = U.draft.findIndex((x) => x.id === copyOf.id);
      if (j < 0) U.draft.push(copyOf); else U.draft[j] = copyOf; this.deleted.delete(copyOf.id); collision = copyOf.nameLabel; this.swapped = true;
    }
    // Saved before and gone now: removed on another screen. What has been changed here since then is kept.
    const there = new Set(v.draft.map((u) => u.id)), gone = new Set(U.draft.map((u) => u.id).filter((id) => !there.has(id) && this.base.has(id) && this.base.get(id) === hasKey.get(id)));
    if (gone.size) {
      U.draft = U.draft.filter((u) => !gone.has(u.id)); for (const id of gone) this.base.delete(id); if (!U.draft.length) U.draft.push(this.newItemDraft());
      if (!this.current()) { U.active = U.draft[0].id; this.selected = null; } this.swapped = true;
    }
    return collision;
  },
  async writeDraft(k) { let collision = ""; await k._others(KEY, (v) => { collision = this.strikeTogether(v) || collision; return { write: JSON.parse(JSON.stringify(this.U)) }; }, norm).then((v) => this.baseAssign(v)); return collision; },
  newItemDraft() { const n = this.U.draft.length + 1; return { id: "u" + Date.now().toString(36), nameLabel: say("Draft {n}", { n }), move: {}, freshOnes: [] }; },
  current() { return this.U.draft.find((u) => u.id === this.U.active) || null; },
  save(t) {
    this.k._draftSensors = this.sensors();
    if (!this.admin) return;
    if (this.readError || !this.last) { if (t) this.notify(`${say(t)} ${say("Not saved – HA did not respond when the drafts were read.")}`); return; }
    clearTimeout(this.spT);
    this.spT = setTimeout(async () => {
      this.spT = 0;
      try {
        const collision = await this.writeDraft(this.k);
        if (this.swapped && !this.drag) { this.swapped = false; this.draftDraw(); this.html = null; this.draw(); }
        if (collision) this.notify(say("The draft was also changed on another screen. Both are saved, the other one is called {a}.", { a: collision })); else if (t) this.notify(`${say(t)} ${say("Saved in HA.")}`);
      }
      catch (e) { console.error("sg-hus-3d: save draft", e); this.notify("Could not save the draft in HA. The change exists only here until the page is reloaded."); }
    }, 600);
  },
  sensors() {
    const u = this.last && this.current(); if (!u) return null;
    return u.freshOnes.filter((x) => x.type === "motion").map((x) => ({ id: x.id, x: x.x, z: x.z, y: x.y + 2.1, nameLabel: x.nameLabel, range: 7 }));
  },

  trunks(n) {
    const alla = [...this.k._objBox().keys()].filter((x) => this.k._isItems(x)), part = n.split("_"), out = [];
    for (let i = 1; i <= part.length; i++) {
      const s = part.slice(0, i).join("_"), nameLabel = alla.filter((x) => x === s || x.startsWith(s + "_"));
      if (nameLabel.length && (!out.length || out[out.length - 1].nameLabel.length !== nameLabel.length)) out.push({ s, nameLabel });
      else if (nameLabel.length) out[out.length - 1] = { s, nameLabel };
    }
    return out.length ? out : [{ s: n, nameLabel: [n] }];
  },
  standardLevel(n, c) { const want = n.startsWith("mobel_") ? 3 : 2; let bestOf = c.length - 1; c.forEach((x, i) => { if (x.s.split("_").length <= want) bestOf = i; }); return Math.min(bestOf, c.length - 1); },
  trunkInfo(trunk) {
    if (!this.trunkC) this.trunkC = new Map();
    if (!this.trunkC.has(trunk)) {
      const nameLabel = [...this.k._objBox().keys()].filter((x) => this.k._isItems(x) && (x === trunk || x.startsWith(trunk + "_")));
      const b = new THREE.Box3(); for (const n of nameLabel) b.union(this.k._objBox().get(n));
      this.trunkC.set(trunk, { nameLabel, box: b, c: b.getCenter(new THREE.Vector3()), text: this.k._itemsName ? this.k._itemsName(trunk) : trunk });
    }
    return this.trunkC.get(trunk);
  },
  thing(keyName) {
    const u = this.current(); if (!u || !keyName) return null;
    if (keyName.startsWith("f:")) {
      const trunk = keyName.slice(2), i = this.trunkInfo(trunk), e = u.move[trunk] || { dx: 0, dz: 0, rotation: 0 };
      return { type: "move", trunk, e, text: i.text, x: i.c.x + e.dx, z: i.c.z + e.dz, y: i.box.min.y, info: i };
    }
    const e = u.freshOnes.find((x) => "n:" + x.id === keyName);
    return e ? { type: "fresh", e, text: e.nameLabel, x: e.x, z: e.z, y: e.y } : null;
  },
  relocateTo(keyName, x, z) {
    const s = this.thing(keyName), u = this.current(); if (!s) return;
    if (s.type === "fresh") { s.e.x = x; s.e.z = z; return; }
    const e = (u.move[s.trunk] ||= { dx: 0, dz: 0, rotation: 0 }); e.dx = x - s.info.c.x; e.dz = z - s.info.c.z;
  },
  choose(keyName) {
    this.selected = keyName; const s = this.thing(keyName);
    if (keyName.startsWith("n:") || (this.current() && this.current().move[keyName.slice(2)])) this.chooseLevels = null;
    this.draftDraw(); this.html = null; this.draw();
    if (s) this.notify(say("{a} selected. Drag it, or use the arrows and the buttons in the row.", { a: say(s.text) }));
  },
  othersThing(keyName, fn, text) {
    const s = this.thing(keyName), u = this.current(); if (!s) return;
    if (s.type === "move") { const e = (u.move[s.trunk] ||= { dx: 0, dz: 0, rotation: 0 }); fn(e, s); if (!e.dx && !e.dz && !e.rotation && !e.away) delete u.move[s.trunk]; }
    else fn(s.e, s);
    this.chooseLevels = null; this.draftDraw(); this.html = null; this.draw(); this.save(text);
  },
  step_(direction) {
    const v = this.k._direction(direction), s = this.thing(this.selected); if (!s || (s.e && s.e.away)) return;
    this.relocateTo(this.selected, s.x + v.x * this.step, s.z + v.z * this.step);
    this.draftDraw(); this.html = null; this.draw(); this.save();
  },

  draftTakeAway() {
    for (const m of this.hiddenOnes) m.visible = true; this.hiddenOnes = [];
    if (this.grp) { this.grp.traverse((o) => { if (o.userData.shared) o.geometry = null; }); release(this.grp); this.grp = null; }
    this.k._draftSensors = this.sensors();
    this.k._drawNow();
  },
  draftDraw() {
    const k = this.k; if (!k._scen) return;
    this.draftTakeAway();
    const u = this.current(); if (!u || !(this.modeKey === "draft" || (this.modeKey === "mat" && this.last && this.admin))) return;
    const g = this.grp = new THREE.Group(); g.name = "draft"; this.objPer = new Map();
    const mat = (selected) => new THREE.MeshStandardMaterial({ color: selected ? 0xefe4d0 : 0xa59c8f, emissive: selected ? 0x4b453d : 0x1d1a16, roughness: 0.6, transparent: true, opacity: 0.88 });
    const sign = (rows, x, y, z, selected) => { const sp = textSign(rows, { width: 460, height: 120, scale: 1.7, frame: selected ? "#efe4d0" : "#a59c8f" }); sp.position.set(x, y, z); g.add(sp); };
    const trunkGeo = (trunk) => { if (!this.geoCache.has(trunk)) { const i = this.trunkInfo(trunk), rd = new Map((k._data.object || []).map((o) => [o.n, o])); this.geoCache.set(trunk, geoOutOf(i.nameLabel.flatMap((n) => (rd.get(n) || {}).d || []), i.c.x, i.c.z)); } return this.geoCache.get(trunk); };
    const forHide = (trunk) => { for (const n of this.trunkInfo(trunk).nameLabel) for (const m of k._meshPerName[n] || []) if (m.name === n && m.visible) { m.visible = false; this.hiddenOnes.push(m); } };
    const selectedS = this.selected && this.thing(this.selected);

    const trunks = new Set(Object.keys(u.move)); if (selectedS && selectedS.type === "move") trunks.add(selectedS.trunk);
    for (const trunk of trunks) {
      const s = this.thing("f:" + trunk), selected = this.selected === "f:" + trunk, touchedIt = s.e.dx || s.e.dz || s.e.rotation;
      if (s.e.away || touchedIt) g.add(dashDrawer(s.info.box, s.e.away));
      if (s.e.away) { sign([say(s.text), say("removed in the draft")], s.info.c.x, s.info.box.max.y + 0.6, s.info.c.z, selected); continue; }
      if (!touchedIt && !selected) continue;
      if (touchedIt) forHide(trunk);
      const m = new THREE.Mesh(trunkGeo(trunk), mat(selected)); m.userData.shared = true; m.userData.keyName = "f:" + trunk; m.position.set(s.x, 0, s.z); m.rotation.y = -s.e.rotation * Math.PI / 180; m.renderOrder = 4;
      g.add(m); this.objPer.set("f:" + trunk, m);
      if (touchedIt || selected) sign([touchedIt ? say("{a} (moved)", { a: say(s.text) }) : say(s.text)], s.x, s.info.box.max.y + 0.5, s.z, selected);
    }

    for (const e of u.freshOnes) {
      const keyName = "n:" + e.id, selected = this.selected === keyName; let o;
      if (e.trunk) { o = new THREE.Mesh(trunkGeo(e.trunk), mat(selected)); o.userData.shared = true; o.position.set(e.x, (e.y || 0) - this.trunkInfo(e.trunk).box.min.y, e.z); }
      else if (e.type === "motion") {
        o = new THREE.Group(); const s = new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 10), mat(selected)); s.position.y = 2.1; o.add(s);
        const r = new THREE.Mesh(new THREE.RingGeometry(6.9, 7, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xefe4d0, transparent: true, opacity: 0.6, depthWrite: false })); r.position.y = 0.03; o.add(r);
        o.position.set(e.x, e.y, e.z);
      } else if (e.type === "pergola") {
        o = new THREE.Group(); const m = mat(selected);
        for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.12, e.h, 0.12), m); p.position.set(sx * (e.b / 2 - 0.06), e.h / 2, sz * (e.d / 2 - 0.06)); o.add(p); }
        const t = new THREE.Mesh(new THREE.BoxGeometry(e.b, 0.08, e.d), m); t.position.y = e.h; o.add(t); o.position.set(e.x, e.y, e.z);
      } else { o = new THREE.Mesh(new THREE.BoxGeometry(e.b, e.h, e.d).translate(0, e.h / 2, 0), mat(selected)); o.position.set(e.x, e.y, e.z); }
      o.rotation.y = -(e.rotation || 0) * Math.PI / 180; o.userData.keyName = keyName; o.renderOrder = 4; g.add(o); this.objPer.set(keyName, o);
      const peak = e.trunk ? (e.y || 0) + this.trunkInfo(e.trunk).box.getSize(new THREE.Vector3()).y : e.y + (e.type === "motion" ? 2.3 : e.h);
      sign([say(e.nameLabel), e.type === "motion" ? say("range 7 m") : e.trunk ? say("copy") : `${number(e.b)} × ${number(e.d)} m`], e.x, peak + 0.5, e.z, selected);
    }
    k._scen.add(g); k._draftSensors = this.sensors(); k._drawNow();
  },

  listen() {
    const c = this.k._canvas, L = this.listening = {};
    L.downward = (e) => {
      if (this.modeKey !== "draft" || !this.current()) return;
      let keyName = (this.hitDraft(e) || {}).keyName;
      if (!keyName && this.selected && this.selected.startsWith("f:")) { const tr = this.k._pickUp(e), s = this.thing(this.selected); if (tr && s && s.info.nameLabel.includes(tr.object.name)) keyName = this.selected; }
      const s = keyName && this.thing(keyName); if (!s || (s.e && s.e.away)) return;
      e.stopImmediatePropagation(); e.preventDefault();
      try { c.setPointerCapture(e.pointerId); } catch (x) {}
      const p = this.k._groundPoint(e, s.y);
      this.drag = { keyName, ox: p ? s.x - p.x : 0, oz: p ? s.z - p.z : 0, y: s.y, moved: false };
      if (this.selected !== keyName) this.choose(keyName);
    };
    L.move = (e) => {
      const d = this.drag; if (!d) return;
      e.stopImmediatePropagation();
      const p = this.k._groundPoint(e, d.y); if (!p) return;
      this.relocateTo(d.keyName, p.x + d.ox, p.z + d.oz); d.moved = true; c.style.cursor = "grabbing";
      const o = this.objPer && this.objPer.get(d.keyName), s = this.thing(d.keyName);
      if (o && s) { o.position.x = s.x; o.position.z = s.z; this.k._drawNow(); } else this.draftDraw();
    };
    L.up = (e) => {
      const d = this.drag; if (!d) return;
      e.stopImmediatePropagation(); this.drag = null; c.style.cursor = "";
      if (d.moved) { this.draftDraw(); this.html = null; this.draw(); this.save(say("{a} moved.", { a: say((this.thing(d.keyName) || {}).text || "Item") })); }
    };
    L.tang = (e) => {
      if (!this.modeKey || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === "Escape") { e.stopImmediatePropagation(); return this.esc(); }
      if (this.modeKey === "mat" && e.key === "Enter") { e.stopImmediatePropagation(); e.preventDefault(); return this.matMidpoint(); }
      if (this.modeKey !== "draft" || !this.selected) return;
      const map = { ArrowUp: "forward", ArrowDown: "rear", ArrowLeft: "left", ArrowRight: "right" };
      if (map[e.key]) { e.stopImmediatePropagation(); e.preventDefault(); const st = this.step; if (e.shiftKey) this.step = 0.5; this.step_(map[e.key]); this.step = st; }
      else if (e.key === "r" || e.key === "R") { e.stopImmediatePropagation(); this.othersThing(this.selected, (x) => { x.rotation = ((x.rotation || 0) + (e.key === "R" ? -15 : 15) + 360) % 360; }, "Rotated."); }
      else if (e.key === "Delete") { e.stopImmediatePropagation(); this.takeAwayThing(this.selected); }
    };
    c.addEventListener("pointerdown", L.downward, { capture: true });
    c.addEventListener("pointermove", L.move, { capture: true });
    c.addEventListener("pointerup", L.up, { capture: true });
    c.addEventListener("pointercancel", L.up, { capture: true });
    c.addEventListener("keydown", L.tang, { capture: true });
  },
  takeAwayThing(keyName) {
    const s = this.thing(keyName), u = this.current(); if (!s) return;
    if (s.type === "fresh") { u.freshOnes = u.freshOnes.filter((x) => x !== s.e); this.selected = null; this.draftDraw(); this.html = null; this.draw(); this.save(say("{a} removed from the draft.", { a: say(s.text) })); }
    else this.othersThing(keyName, (x) => { x.away = !x.away; }, say(s.e.away ? "{a} is back." : "{a} removed from the draft only.", { a: say(s.text) }));
  },

  draw() {
    const L = this.modeKey, u = this.current(), s = L === "draft" && this.thing(this.selected);
    const pressed = (x) => `aria-pressed="${L === x}"`;
    let h = ICON + `<span class="ovt">${say("Planning")} <b>${L === "mat" ? `· ${say(this.matA ? "tap the second point" : "tap the first point")}` : L === "draft" && u ? `· ${say("draft: {a}", { a: esc(u.nameLabel) })}` : ""}</b></span>` +
      `<span class="ovk"><button type="button" data-act="mat" ${pressed("mat")}>Measure</button><button type="button" data-act="rutnat" aria-pressed="${cellOfOn()}">Grid</button>${this.admin ? `<button type="button" data-act="draft" ${pressed("draft")}>Rethink</button><button type="button" data-act="extension" aria-expanded="false">Try an extension</button>` : ""}</span>`;
    if (L === "mat") {
      h += `<div class="plgrp"><button type="button" data-act="mitten">Place point in the middle of the image</button>${this.matList.length ? `<button type="button" data-act="clear">Clear measurements</button>` : ""}
        <span class="ovs">Tap two points: on the house, an item or the ground. With keyboard: aim with the arrows (the view moves) and press Enter. Esc removes a half measurement.</span></div>`;
      if (this.matList.length) h += `<details class="ovlista" open><summary>${say("Measurements ({a})", { a: this.matList.length })}</summary><ul>` + this.matList.map((m, i) => { const t = this.matText(m);
        return `<li><button type="button" class="ovpost" data-act="matvisa" data-n="${i}">${say("Measurement {n}: {a}", { n: i + 1, a: t[0] })}<span class="kat">${t[1]} · ${t[2]}</span></button><button type="button" data-act="matbort" data-n="${i}" aria-label="${say("Remove measurement {n}", { n: i + 1 })}">Remove</button></li>`; }).join("") + `</ul></details>`;
    }
    if (L === "draft" && u) {
      h += `<p class="plskylt"><b>Draft – the house is unchanged.</b> ${say(this.readError ? "What you move, add and remove here is saved only in the draft (HA not responding – not saved now)." : "What you move, add and remove here is saved only in the draft (in HA, for all admin screens).")}</p>`;
      const many = this.U.draft.length > 1;   // what is chosen comes first, then what can be added, what has changed, and last the draft itself
      if (many) h += `<div class="plgrp"><b>Draft</b><label class="ovs" for="plutk">Choose:</label><select id="plutk" data-act="valjutk">${this.U.draft.map((x) => `<option value="${esc(x.id)}"${x.id === u.id ? " selected" : ""}>${esc(x.nameLabel)}${this.mainHere && (this.strays || []).some((s) => s.draft.id === x.id) ? ` · ${say("unknown house")}` : ""}</option>`).join("")}</select></div>`;
      h += this.strayList();
      if (s) {
        const e = s.e, away = !!e.away, niv = this.chooseLevels && s.type === "move" ? this.chooseLevels : null, ni = niv ? niv.findIndex((x) => x.s === s.trunk) : -1;
        h += `<div class="plgrp"><b>${say("Selected: {a}", { a: esc(say(s.text)) })}${s.type === "move" ? ` – ${away ? say("removed in the draft") : e.dx || e.dz ? say("moved {a} m", { a: number(Math.hypot(e.dx, e.dz), 2) }) : say("stays where it is in the house")}` : ""}${e.rotation ? `, ${say("rotated {a}°", { a: e.rotation })}` : ""}</b>` +
          (niv && niv.length > 1 ? `<button type="button" data-act="level" data-n="${ni - 1}"${ni <= 0 ? " disabled" : ""}>${ni > 0 ? say(niv[ni - 1].nameLabel.length === 1 ? "Larger part ({n} part)" : "Larger part ({n} parts)", { n: niv[ni - 1].nameLabel.length }) : say("Larger part")}</button><button type="button" data-act="level" data-n="${ni + 1}"${ni >= niv.length - 1 ? " disabled" : ""}>Smaller part</button><span class="ovs">${say(s.info.nameLabel.length === 1 ? "{n} part selected" : "{n} parts selected", { n: s.info.nameLabel.length })}</span>` : "") +
          (away ? "" : `<button type="button" data-act="arrow" data-n="left" aria-label="Move left">←</button><button type="button" data-act="arrow" data-n="forward" aria-label="Move away from you">↑</button><button type="button" data-act="arrow" data-n="rear" aria-label="Move towards you">↓</button><button type="button" data-act="arrow" data-n="right" aria-label="Move right">→</button>
          <button type="button" data-act="step" aria-pressed="${this.step === 0.5}">${say("Step {a} cm", { a: this.step === 0.5 ? "50" : "10" })}</button><button type="button" data-act="turn" data-n="-15" aria-label="Rotate 15 degrees anticlockwise">⟲ 15°</button><button type="button" data-act="turn" data-n="15" aria-label="Rotate 15 degrees clockwise">⟳ 15°</button><button type="button" data-act="turn" data-n="90">Rotate 90°</button><button type="button" data-act="copy">Copy</button>`) +
          `<button type="button" data-act="away">${s.type === "fresh" ? "Remove" : away ? "Undo removal" : "Remove in the draft"}</button>${s.type === "move" && (e.dx || e.dz || e.rotation || away) ? `<button type="button" data-act="restore">Reset as in the house</button>` : ""}<button type="button" data-act="avvalj">Done</button>
          <span class="ovs">Drag the thing in 3D, or use the arrows (Shift = 50 cm); R rotates, Delete removes, Esc lets go.</span></div>`;
      }
      h += `<div class="plgrp"><b>Add</b><label class="ovs" for="plkat">Item:</label><select id="plkat" data-act="cat">${CATALOG.map(([t, n]) => `<option value="${t}"${t === (this.catChoice || "outdoorKitchen") ? " selected" : ""}>${esc(n)}</option>`).join("")}</select>` +
        ((this.catChoice || "outdoorKitchen") === "own" ? `<span class="ovform" style="margin:0;flex:1 1 100%"><label>Width (m)<input id="plb" inputmode="decimal" min="0.1" max="30" step="0.1" value="${this.own ? this.own[0] : 1}"></label><label>Depth (m)<input id="pld" inputmode="decimal" min="0.1" max="30" step="0.1" value="${this.own ? this.own[1] : 1}"></label><label>Height (m)<input id="plh" inputmode="decimal" min="0.05" max="10" step="0.05" value="${this.own ? this.own[2] : 1}"></label><label>Name<input id="pln" maxlength="30" value="${esc(this.own ? this.own[3] : "Box")}"></label></span>` : "") +
        `<button type="button" data-act="add">Add in the middle of the view</button></div>`;
      const move = Object.keys(u.move), rows = [...move.map((st) => ({ n: "f:" + st, s: this.thing("f:" + st) })), ...u.freshOnes.map((e) => ({ n: "n:" + e.id, s: this.thing("n:" + e.id) }))];
      h += `<details class="ovlista"${this.listOpen === false ? "" : " open"} data-d="utk"><summary>${say("Changes in the draft ({a})", { a: rows.length })}</summary>` + (rows.length ? `<ul>` + rows.map(({ n, s: x }) => `<li><button type="button" class="ovpost${n === this.selected ? " viktig" : ""}" data-act="sakvisa" data-n="${esc(n)}">${esc(say(x.text))}<span class="kat">${x.type === "fresh" ? say(x.e.trunk ? "copy" : "new") : x.e.away ? say("removed") : [x.e.dx || x.e.dz ? say("moved {a} m", { a: number(Math.hypot(x.e.dx, x.e.dz), 2) }) : "", x.e.rotation ? say("rotated {a}°", { a: x.e.rotation }) : ""].filter(Boolean).join(", ")}</span></button></li>`).join("") + `</ul>` : `<p class="ovs">Nothing changed yet. Tap a piece of furniture or a thing in 3D, or add something.</p>`) +
        `<p class="ovs">Light = the draft's things (with names), dashed red box = where the thing is in the house, cross = removed. Measure works on the draft's things too.</p></details>`;
      h += `<details class="ovlista"${this.draftOpen ? " open" : ""} data-d="draft"><summary>${say("Draft")}: ${esc(u.nameLabel)}</summary><div class="plgrp"><span class="ovform" style="margin:0;flex:1 1 200px"><label>Name<input id="plnamn" maxlength="40" value="${esc(u.nameLabel)}" autocomplete="off"></label></span>
        <button type="button" data-act="dop">Save name</button><button type="button" data-act="nytt">New draft</button><button type="button" data-act="taborturk">Remove the draft</button><button type="button" data-act="load">Download (JSON)</button></div></details>`;
    }
    if (h === this.html) return;
    const current = this.k.shadowRoot.activeElement, focus = current && this.indoor.contains(current) ? focusKey(current) : null;
    this.indoor.innerHTML = h; this.html = h;
    if (focus) { const el = [...this.indoor.querySelectorAll("button,summary,select,input")].find((x) => focusKey(x) === focus); if (el && !el.disabled) el.focus(); else { const f = this.indoor.querySelector("button"); if (f) f.focus(); } }
    for (const [d, open] of [["utk", "listOpen"], ["draft", "draftOpen"]]) { const el = this.indoor.querySelector(`details[data-d="${d}"]`); if (el) el.addEventListener("toggle", () => { this[open] = el.open; }); }
  },
  others(e) {
    const t = e.target;
    if (t.id === "plutk") { this.U.active = t.value; this.selected = null; this.draftDraw(); this.html = null; this.draw(); this.save(); this.notify(say("Draft {a} shown.", { a: this.current().nameLabel })); }
    else if (t.id === "plkat") { this.catChoice = t.value; this.html = null; this.draw(); }
  },
  takeAwayDraft(u) {
      this.deleted.add(u.id); this.U.draft = this.U.draft.filter((x) => x !== u); if (!this.U.draft.length) this.U.draft.push(this.newItemDraft());
      this.U.active = this.U.draft[0].id; this.selected = null; this.draftDraw(); this.html = null; this.draw(); this.save(say("Draft {a} has been removed.", { a: u.nameLabel }));
  },
  click(e) {
    const b = e.target.closest("button"); if (!b || !this.rad.contains(b) || b.disabled) return;
    const a = b.dataset.act, n = b.dataset.n, k = this.k, u = this.current();
    if (a === "mat" || a === "draft") return this.assign(a);
    if (a === "rutnat") { try { localStorage.sg_rutnat = cellOfOn() ? "" : "1"; } catch {} this.cellOfDraw(); this.html = null; this.draw(); return this.notify(cellOfOn() ? "Grid: 1 square = 1 m." : "The grid is off."); }
    if (a === "extension") { if (this.modeKey) this.assign(null); return void import("./extension.js" + new URL(import.meta.url).search).then((m) => m.tryExtension(k, this.rad.querySelector("[data-act=extension]"))).catch((x) => { k._error("the extension", x); this.notify("Could not open the tool. Try again."); }); }   // UTB-1: a layer of its own, the house is not changed
    if (a === "mitten") return this.matMidpoint();
    if (a === "clear") { this.matList = []; this.matA = null; this.matDraw(); this.html = null; this.draw(); return this.notify("The measurements are gone."); }
    if (a === "matbort") { this.matList.splice(Number(n), 1); this.matDraw(); this.html = null; this.draw(); return this.notify("The measurement is removed."); }
    if (a === "matvisa") { const m = this.matList[Number(n)]; if (m) k._flyTo((m.a.x + m.b.x) / 2, (m.a.z + m.b.z) / 2, Math.max(6, m.a.distanceTo(m.b) * 1.6)); return; }
    if (!u) return;
    if (a === "dop") { const v = this.indoor.querySelector("#plnamn").value.trim(); if (!v) return this.notify("Enter a name first."); u.nameLabel = v.slice(0, 40); this.html = null; this.draw(); return this.save(say("Draft renamed to {a}.", { a: u.nameLabel })); }
    if (a === "nytt") { const x = this.newItemDraft(); this.draftOpen = true; this.U.draft.push(x); this.U.active = x.id; this.selected = null; this.draftDraw(); this.html = null; this.draw(); this.save(say("{a} created.", { a: x.nameLabel })); const f = this.indoor.querySelector("#plnamn"); if (f) { f.focus(); f.select(); } return; }
    if (a === "taborturk") {
      ask(this.k, { title: say("Remove the draft {a}?", { a: u.nameLabel }), text: "This cannot be undone. The house is not affected.", ja: "Remove the draft", dangerous: true }).then((ja) => { if (ja && this.U.draft.includes(u)) this.takeAwayDraft(u); });
      return;
    }
    if (a === "stray") { const s = (this.strays || [])[Number(n)]; if (s) this.moveStray(s); return; }
    if (a === "load") return this.load(u);
    if (a === "add") return this.add(u);
    if (a === "sakvisa") { this.choose(n); const s = this.thing(n); if (s) k._flyTo(s.x, s.z, 9); return; }
    if (a === "level") { const x = this.chooseLevels && this.chooseLevels[Number(n)]; if (x) { const nv = this.chooseLevels; this.choose("f:" + x.s); this.chooseLevels = nv; this.html = null; this.draw(); } return; }
    if (!this.selected) return;
    if (a === "arrow") return this.step_(n);
    if (a === "step") { this.step = this.step === 0.5 ? 0.1 : 0.5; this.html = null; return this.draw(); }
    if (a === "turn") return this.othersThing(this.selected, (x) => { x.rotation = ((x.rotation || 0) + Number(n) + 360) % 360; }, say("Rotated {a}°.", { a: n }));
    if (a === "away") return this.takeAwayThing(this.selected);
    if (a === "restore") return this.othersThing(this.selected, (x) => { x.dx = 0; x.dz = 0; x.rotation = 0; x.away = false; }, "Restored as in the house.");
    if (a === "avvalj") { this.selected = null; this.draftDraw(); this.html = null; this.draw(); return; }
    if (a === "copy") {
      const s = this.thing(this.selected), id = "n" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
      const x = s.type === "move" ? { id, type: "copyOf", trunk: s.trunk, nameLabel: say("{a} (copy)", { a: s.text }), x: s.x + 1, z: s.z + 1, y: s.y, rotation: s.e.rotation || 0 } : Object.assign({}, s.e, { id, nameLabel: say("{a} (copy)", { a: s.e.nameLabel }), x: s.e.x + 1, z: s.e.z + 1 });
      u.freshOnes.push(x); this.choose("n:" + id); this.save(say("{a} added 1 m away.", { a: say(x.nameLabel) }));
    }
  },
  add(u) {
    const type = this.catChoice || "outdoorKitchen", [, name0, b0, d0, h0] = CAT[type], k = this.k;
    let b = b0, d = d0, h = h0, nameLabel = name0;
    if (type === "own") {
      const v = (id, lo, hi) => { const x = parseFloat(String(this.indoor.querySelector(id).value).replace(",", ".")); return isFinite(x) && x >= lo && x <= hi ? x : null; };
      b = v("#plb", 0.1, 30); d = v("#pld", 0.1, 30); h = v("#plh", 0.05, 10); nameLabel = (this.indoor.querySelector("#pln").value || "Box").trim().slice(0, 30);
      if (b == null || d == null || h == null) return this.notify("Enter width and depth 0.1–30 m and height 0.05–10 m.");
      this.own = [b, d, h, nameLabel];
    }
    const t = k._controls.target, id = "n" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
    const x = { id, type, nameLabel: type === "motion" ? say("Planned motion sensor {n}", { n: Math.max(0, ...u.freshOnes.filter((q) => q.type === "motion").map((q) => number_(/\d+$/.exec(q.nameLabel) || 0))) + 1 }) : nameLabel, x: t.x, z: t.z, y: this.floorY(t.x, t.z), b, d, h, rotation: 0 };
    u.freshOnes.push(x); this.choose("n:" + id); this.save(say("{a} added in the middle of the image – drag it where it belongs.", { a: say(x.nameLabel) }));
  },
  load(u) {
    const freshOnes = u.freshOnes.map((x) => ({ nameLabel: x.nameLabel, type: x.type, copy_of: x.trunk || undefined, x: +x.x.toFixed(3), z: +x.z.toFixed(3), y: +(x.y || 0).toFixed(3), width: x.b, depth: x.d, height: x.h, turnAngle: x.rotation || 0 }));
    const move = Object.entries(u.move).map(([st, e]) => ({ items: st, nameLabel: this.trunkInfo(st).text, parts: this.trunkInfo(st).nameLabel, dx: +e.dx.toFixed(3), dz: +e.dz.toFixed(3), turnAngle: e.rotation || 0, removed: !!e.away }));
    const json = { format: "sg-hus-utkast", version: 1, nameLabel: u.nameLabel, created: new Date().toISOString(), device: "m", coordinates: "same as the house model (house.json / .glb): x, z on the ground, y up; rotation in degrees clockwise seen from above", relocated: move, freshOnes };
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(json, null, 2)], { type: "application/json" }));
    a.download = `draft-${u.nameLabel.replace(/[^\wåäöÅÄÖ-]+/g, "-")}.json`; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    this.notify("The draft is downloaded as JSON.");
  },

  stop() {
    if (this.cellOfGrp) { this.k._scen.remove(this.cellOfGrp); this.cellOfGrp = null; }
    clearTimeout(this.stm); if (!this.k) return;
    if (this.spT) { clearTimeout(this.spT); if (this.admin && this.last && !this.readError) { const k = this.k; this.writeDraft(k).catch((e) => k._error("Design (save)", e)); } }
    this.drag = null; const c = this.k._canvas, L = this.listening || {};
    if (c) { c.removeEventListener("pointerdown", L.downward, { capture: true }); c.removeEventListener("pointermove", L.move, { capture: true }); c.removeEventListener("pointerup", L.up, { capture: true }); c.removeEventListener("pointercancel", L.up, { capture: true }); c.removeEventListener("keydown", L.tang, { capture: true }); }
    if (this.k._pressHook === this.hook) this.k._pressHook = null;
    if (this.sightline) this.sightline.remove();
    this.modeKey = null; this.draftTakeAway(); if (this.matGrp) release(this.matGrp); this.matGrp = null;
    for (const g of this.geoCache.values()) g.dispose(); this.geoCache.clear();
    this.trunkC = null; this.k._draftSensors = null; this.k._ovTakeAway("planera"); this.k._drawNow();
  },
};
