import { imageSet } from "./quick-files.js";
import { info as areaInfo, imageDir } from "./datadir.js";
import { translateData } from "./field-names.js";




import { THREE } from "../overview.js";
import { sunMode } from "./sun.js";
import { startView, viewFrom } from "./house-frame.js";

// the pictures follow the size of the home: the whole plot from the front, the house from high above
export const views = (d) => ({ plot: startView(d), house: viewFrom(d, { turn: -11.5, tilt: 58, distance: 47 }) });

const CANVAS = { house: 1.105, plot: 1.5333 }, ASP = { house: 4 / 3, plot: 2 }, B = 1920;
const TIME = { house: "2026-06-21T12:00", plot: "2026-12-11T12:00", evening: "2026-12-11T19:00" };
const THRESHOLD = 10, FIRST = 6, MB = 240;



export function cell(set, orient = "landscape", fit = false) {
  if (fit) { const w = orient === "portrait" ? 1280 : B, h = Math.round(w / (orient === "portrait" ? 3 / 4 : ASP[set])); return { cw: w, ch: h, x: 0, y: 0, w, h }; }
  const ch = Math.round(B / CANVAS[set]), h = Math.round(B / ASP[set]);
  return { cw: B, ch, x: 0, y: Math.round((ch - h) / 2), w: B, h };
}

export function casing(p) {
  const q = [...new Map(p.map(([x, y]) => [Math.round(x * 1e4) / 1e4, Math.round(y * 1e4) / 1e4]).map((a) => [a.join(), a])).values()]
    .sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (q.length < 3) return q;
  const kr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), lo = [], hi = [];
  for (const v of q) { while (lo.length >= 2 && kr(lo[lo.length - 2], lo[lo.length - 1], v) <= 0) lo.pop(); lo.push(v); }
  for (const v of [...q].reverse()) { while (hi.length >= 2 && kr(hi[hi.length - 2], hi[hi.length - 1], v) <= 0) hi.pop(); hi.push(v); }
  return lo.slice(0, -1).concat(hi.slice(0, -1)).map(([x, y]) => [Math.min(1, Math.max(0, x)), Math.min(1, Math.max(0, y))]);
}
export const surface = (p) => Math.abs(p.reduce((s, a, i) => { const b = p[(i || p.length) - 1]; return s + a[0] * b[1] - b[0] * a[1]; }, 0)) / 2;
const r4 = (v) => Math.round(v * 1e4) / 1e4;


function viewHass(h, turnedOn, alla, t, geo) {
  const v = Object.create(h), s = Object.assign({}, h.states);
  for (const e of alla) {
    const g = s[e] || { entity_id: e, attributes: {} }, on = turnedOn.has(e);
    s[e] = Object.assign({}, g, { state: on ? "on" : "off", attributes: Object.assign({}, g.attributes, on ? { brightness: 220 } : {}) });
  }
  if (geo && s["sun.sun"]) { const p = sunMode(new Date(t), geo.lat, geo.lon);
    s["sun.sun"] = Object.assign({}, s["sun.sun"], { state: p.elev > -0.833 ? "above_horizon" : "below_horizon", attributes: Object.assign({}, s["sun.sun"].attributes, { elevation: p.elev, azimuth: p.az }) }); }
  const no = () => Promise.reject(new Error("The quick card image is being drawn: control is off"));
  v.states = s; v.timeTravel = t; v.callService = no; v.callApi = no;
  if (h.callWS) v.callWS = (m) => (m && m.type === "call_service" ? no() : h.callWS(m));
  return v;
}


function capture(k, R) {
  const r = k._renderer, c = k._composer, cam = k._cam, pr = r.getPixelRatio(), st = r.getSize(new THREE.Vector2()), fa = [cam.aspect, cam.fov];
  try {
    r.setPixelRatio(1); r.setSize(R.cw, R.ch, false);
    if (c) { if (c.setPixelRatio) c.setPixelRatio(1); c.setSize(R.cw, R.ch); }
    cam.aspect = R.cw / R.ch; cam.fov = 30; cam.updateProjectionMatrix();
    if (c) c.render(); else r.render(k._scen, cam);
    const out = document.createElement("canvas"); out.width = R.w; out.height = R.h;
    out.getContext("2d").drawImage(r.domElement, R.x, R.y, R.w, R.h, 0, 0, R.w, R.h);
    return out;
  } finally {
    r.setPixelRatio(pr); r.setSize(st.x, st.y, false);
    if (c) { if (c.setPixelRatio) c.setPixelRatio(pr); c.setSize(st.x, st.y); }
    [cam.aspect, cam.fov] = fa; cam.updateProjectionMatrix();
  }
}


function projector(k, R) {
  const cam = k._cam, fa = [cam.aspect, cam.fov];
  cam.aspect = R.cw / R.ch; cam.fov = 30; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  const v = new THREE.Vector3();
  const p = (x, y, z) => { v.set(x, y, z).project(cam); return v.z > 1 ? null : [((v.x + 1) / 2 * R.cw - R.x) / R.w, ((1 - v.y) / 2 * R.ch - R.y) / R.h]; };
  p.done = () => { [cam.aspect, cam.fov] = fa; cam.updateProjectionMatrix(); };
  return p;
}

function roomPoints(k, g, proj, cut) {
  const md = k._modelRefData || k._data, th = cut || md.ceilHeight || 2.4, pts = [], source = [];
  for (const id of g.room || []) { const r = (md.room || []).find((x) => x.id === id || translateData(x.id) === id); if (!r) continue;
    let [x0, z0, x1, z1] = r.box, y = 0; const m = r.floor && k._scen.getObjectByName(r.floor);
    if (m && m.geometry) { m.updateMatrixWorld(true); m.geometry.computeBoundingBox(); const b = m.geometry.boundingBox;
      const a = new THREE.Vector3(b.min.x, b.max.y, b.min.z).applyMatrix4(m.matrixWorld), c = new THREE.Vector3(b.max.x, b.max.y, b.max.z).applyMatrix4(m.matrixWorld);
      x0 = Math.min(a.x, c.x); x1 = Math.max(a.x, c.x); z0 = Math.min(a.z, c.z); z1 = Math.max(a.z, c.z); y = Math.max(a.y, c.y); source.push("floor"); } else source.push("box");
    for (const X of [x0, x1]) for (const Z of [z0, z1]) for (const Y of [y, y + th]) { const q = proj(X, Y, Z); if (q) pts.push(q); } }
  return { pts, source: [...new Set(source)].sort() };
}

function lampCentres(k) {
  const by = new Map((k._lamps || []).filter((l) => l.ent && l.m).map((l) => [l.m, l.ent])), acc = {}, bx = new THREE.Box3(), c = new THREE.Vector3();
  k._scen.updateMatrixWorld(true);
  k._scen.traverse((o) => { if (!o.isMesh || !o.geometry) return; const e = [].concat(o.material || []).map((m) => by.get(m)).find(Boolean); if (!e) return;
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); bx.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld); bx.getCenter(c);
    const a = acc[e] || (acc[e] = [0, 0, 0, 0]); a[0] += c.x; a[1] += c.y; a[2] += c.z; a[3]++; });
  return Object.fromEntries(Object.entries(acc).map(([e, a]) => [e, [a[0] / a[3], a[1] / a[3], a[2] / a[3]]]));
}

function lampsIn(centres, g, proj, cut) {
  return (g.light || []).filter((e) => centres[e]).map((e) => [e, proj(centres[e][0], Math.min(centres[e][1], cut || 1e9), centres[e][2])]).filter(([, q]) => q)
    .map(([entity, q]) => ({ entity, xy: [r4(Math.min(1, Math.max(0, q[0]))), r4(Math.min(1, Math.max(0, q[1])))] }));
}
const boxOf = (p) => p.length ? [r4(Math.min(...p.map((q) => q[0]))), r4(Math.min(...p.map((q) => q[1]))), r4(Math.max(...p.map((q) => q[0]))), r4(Math.max(...p.map((q) => q[1])))] : null;

const pixels = (cv) => cv.getContext("2d").getImageData(0, 0, cv.width, cv.height).data;
function scale(src, w, h) { const c = document.createElement("canvas"); c.width = w; c.height = h; const x = c.getContext("2d"); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = "high"; x.drawImage(src, 0, 0, w, h); return c; }
function maxRow(a, w, h, r, out) {
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let m = 0; for (let i = Math.max(0, x - r); i <= Math.min(w - 1, x + r); i++) if (a[y * w + i] > m) m = a[y * w + i]; out[y * w + x] = m; }
}
function drawer(a, w, h, r, out) {
  for (let y = 0; y < h; y++) { let s = 0; const o = y * w;
    for (let i = -r; i <= r; i++) s += a[o + Math.min(w - 1, Math.max(0, i))];
    for (let x = 0; x < w; x++) { out[o + x] = s / (2 * r + 1); s += a[o + Math.min(w - 1, x + r + 1)] - a[o + Math.max(0, x - r)]; } }
}
function transp(a, w, h) { const t = new Float32Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) t[x * h + y] = a[y * w + x]; return t; }
function separable(a, w, h, f, r) { const t1 = new Float32Array(w * h); f(a, w, h, r, t1); const t = transp(t1, w, h), t2 = new Float32Array(w * h); f(t, h, w, r, t2); return transp(t2, h, w); }



export function mask(turnOn, dark) {
  const W = turnOn.width, H = turnOn.height, A = pixels(turnOn), M = pixels(dark), d = document.createElement("canvas");
  d.width = W; d.height = H; const dx = d.getContext("2d"), id = dx.createImageData(W, H), o = id.data;
  for (let i = 0; i < A.length; i += 4) {
    const l = (Math.abs(A[i] - M[i]) * 299 + Math.abs(A[i + 1] - M[i + 1]) * 587 + Math.abs(A[i + 2] - M[i + 2]) * 114) / 1000 | 0;
    o[i] = o[i + 1] = o[i + 2] = l < THRESHOLD ? 0 : Math.min(255, (l - THRESHOLD) * FIRST); o[i + 3] = 255;
  }
  dx.putImageData(id, 0, 0);
  const mh = Math.round(MB * H / W), w4 = MB * 4, h4 = mh * 4, s = pixels(scale(d, w4, h4));
  let a = new Float32Array(w4 * h4); for (let i = 0; i < a.length; i++) a[i] = s[i * 4];
  a = separable(a, w4, h4, maxRow, 2);
  for (const r of [4, 4, 3]) a = separable(a, w4, h4, drawer, r);
  const g = document.createElement("canvas"); g.width = w4; g.height = h4; const gx = g.getContext("2d"), gi = gx.createImageData(w4, h4);
  for (let i = 0; i < a.length; i++) { const v = Math.round(a[i]); gi.data.set([v, v, v, 255], i * 4); }
  gx.putImageData(gi, 0, 0);
  const sm = pixels(scale(g, MB, mh)), out = document.createElement("canvas"); out.width = MB; out.height = mh;
  const ux = out.getContext("2d"), ui = ux.createImageData(MB, mh); let n = 0;
  for (let i = 0; i < MB * mh; i++) { const v = sm[i * 4]; ui.data.set([255, 255, 255, v], i * 4); if (v >= 32) n++; }
  ux.putImageData(ui, 0, 0);
  return { canvas: out, share: r4(n / (MB * mh)) };
}

const blob = (cv, type, q) => new Promise((ok, error) => cv.toBlob((b) => (b ? ok(b) : error(new Error("the image could not be saved"))), type, q));
async function webp(cv) { const b = await blob(cv, "image/webp", 0.82); return b.type === "image/webp" ? [b, "webp"] : [await blob(cv, "image/png"), "png"]; }
const frame = () => new Promise((r) => requestAnimationFrame(() => r()));
const idle = (ms) => new Promise((r) => setTimeout(r, ms));

let SN_OFF = () => {};
export async function render(k, set = "house", o = {}) {
  set = set === "hus" ? "house" : set === "tomt" ? "plot" : set;
  if (!k._scen || !k._renderer || !k._data) throw new Error("The 3D model is not loaded");
  const orient = set === "house" && o.orient === "portrait" ? "portrait" : "landscape", pt = orient === "portrait" ? "-portrait" : "";
  const rooms = ((k._modelRefData || k._data).room || []).filter((r) => r.box).map((r) => ({ id: r.id, box: r.box })), fit = set === "house" && rooms.length > 0 && o.fit !== false;
  const CUT = o.cut || 1.0, step = o.step || (() => {}), WAIT = o.wait != null ? o.wait : 600, P = "snabbkort-" + imageSet(set) + pt, MP = "sk-mask-" + imageSet(set) + pt, R = cell(set, orient, fit), d = k._data;
  const sizes = orient === "portrait" ? [960, R.w] : [960, B];
  const groups = d.roomGroups || [], outdoor = set === "plot" ? d.outdoorLamps || [] : [];
  const outdoorEnt = [...new Set(outdoor.flatMap((u) => u.ent))], alla = [...new Set(groups.flatMap((g) => g.light).concat(outdoorEnt))];
  const geo = d.surroundings && d.surroundings.geo, n = groups.length + (outdoorEnt.length ? 1 : 0) + 3;
  const save = { filter: k._timeFilter, sun: k._sunTime, shown: k._displayMode || 0, pos: k._cam.position.clone(), goal: k._controls.target.clone() }, hiddenOnes = [];
  const calm = set === "house", view = views(k._data)[set];
  let i = 0;
  const modeKey = async (turnedOn, t, text) => {
    if (o.signal && o.signal.aborted) throw new DOMException("Cancelled", "AbortError");
    step(++i, n, text);
    k._sunTime = t; const sp = new Set(turnedOn);
    k._timeFilter = (h) => viewHass(h, sp, alla, new Date(t).getTime(), geo);
    k._timeRedraw();
    const sun = k._fn && k._fn.activeOnes && [...k._fn.activeOnes.values()].find((m) => m && m.tick && m.now && m.g); if (sun) sun.tick();
    await frame(); await idle(WAIT); await frame();
    return capture(k, R);
  };
  try {
    k._assignDisplayMode(1, false);
    k._cam.position.set(...view.pos); k._controls.target.set(...view.goal); k._cam.lookAt(...view.goal); k._controls.update();
    k._scen.traverse((x) => { const nm = x.name || "";
      if (x.visible && (x.isSprite || /^(kameror|cameras|energi|energy|oppet_ytor|open_areas|robots|robotspar)$|skylt|^robot/.test(nm) || (calm && /^(vaxter|plants|trad_former|alltid|always)$|^skog_/.test(nm)))) { x.visible = false; hiddenOnes.push(x); } });

    const SN = await import("./section-cut.js"); SN_OFF = SN.snittAv; let cutOn = false;
    const S = SN.setup(k, rooms, { orient, h: CUT, aspect: R.cw / R.ch, fit, assign: (v) => { k._cam.position.set(...v.pos); k._controls.target.set(...v.mal); k._cam.lookAt(...v.mal); k._controls.update(); } });
    cutOn = !!S; const fitted = !!(S && S.view);
    const filer = new Map(), add = async (nameLabel, cv) => { for (const b of sizes) { const [bl, ext] = await webp(b === cv.width ? cv : scale(cv, b, Math.round(b * cv.height / cv.width))); filer.set(`${nameLabel}-${b}.${ext}`, bl); } };
    const dark = await modeKey([], TIME.evening, "evening picture without lights");
    await add(P + "-kvall-av", dark);
    const masks = {};
    for (const g of groups) { masks[g.id] = mask(await modeKey(g.light, TIME.evening, g.nameLabel || g.id), dark); filer.set(`${MP}-${g.id}.png`, await blob(masks[g.id].canvas, "image/png")); }
    if (outdoorEnt.length) { masks.outdoor = mask(await modeKey(outdoorEnt, TIME.evening, "outdoorLamps"), dark); filer.set(`${MP}-ute.png`, await blob(masks.outdoor.canvas, "image/png")); }
    await add(P + "-kvall-pa", await modeKey(alla, TIME.evening, "everything on"));
    const proj = projector(k, R), room = [], centres = lampCentres(k);
    let outdoorPts = [];
    try {
      for (const g of groups) { const pr = roomPoints(k, g, proj, cutOn ? CUT : 0), p = casing(pr.pts);
        room.push({ id: g.id, nameLabel: g.nameLabel, light: g.light, poly: p.map(([x, y]) => [r4(x), r4(y)]), surface: Math.round(surface(p) * 1e5) / 1e5, box: boxOf(p), lamps: lampsIn(centres, g, proj, cutOn ? CUT : 0), mask: `${MP}-${g.id}.png`, maskShare: masks[g.id].share, source: pr.source }); }
      for (const u of outdoor) for (const q of u.p || []) { const p = proj(q[0], q[1], q[2]); if (p) outdoorPts.push(p); }
    } finally { proj.done(); }
    await add(P + "-dag", await modeKey([], TIME[set], "dagbild"));
    if (outdoorEnt.length && outdoorPts.length) {
      const p = casing(outdoorPts), centre = room.map((r) => [r.poly.reduce((s, q) => s + q[0], 0) / r.poly.length, r.poly.reduce((s, q) => s + q[1], 0) / r.poly.length]);
      const indoor = outdoorPts.filter((q) => q[0] >= 0.1 && q[0] <= 0.9 && q[1] >= 0.15 && q[1] <= 0.85), known = indoor.length ? indoor : p;
      const spacing = (q) => Math.min(...centre.map((c) => ((q[0] - c[0]) * 2) ** 2 + (q[1] - c[1]) ** 2));
      const m = known.reduce((a, q) => (spacing(q) > spacing(a) ? q : a));
      room.unshift({ id: "outdoor", nameLabel: "Outside", light: outdoorEnt, poly: p.map(([x, y]) => [r4(x), r4(y)]), surface: Math.round(surface(p) * 1e5) / 1e5, mask: `${MP}-ute.png`, maskShare: masks.outdoor.share, source: ["outdoorLamps"], middle: [r4(m[0]), r4(m[1])] });
    }
    const created = new Date(), z = (v) => String(v).padStart(2, "0");
    return { filer, orient, room: { format: 2, orient, section: cutOn ? CUT : null, fitted, created: `${created.getFullYear()}-${z(created.getMonth() + 1)}-${z(created.getDate())} ${z(created.getHours())}:${z(created.getMinutes())}`, modelRef: o.modelRef || null, source: "webblasare",
      view: fitted ? { pos: S.view.pos, goal: S.view.mal } : view, camera: { pos: fitted ? S.view.pos : view.pos, aspekt: R.cw / R.ch, fov: 30 }, image: { width: orient === "portrait" ? 3 : set === "house" ? 4 : 2, height: orient === "portrait" ? 4 : set === "house" ? 3 : 1, viewBox: "0 0 1 1", preserveAspectRatio: "none", source_px: [R.w, R.h] }, room } };
  } finally {
    if (k._snitt) SN_OFF(k);
    for (const x of hiddenOnes) x.visible = true;
    k._timeFilter = save.filter; k._sunTime = save.sun; k._timeRedraw();
    const sun = k._fn && k._fn.activeOnes && [...k._fn.activeOnes.values()].find((m) => m && m.tick && m.now && m.g); if (sun) sun.tick();
    k._cam.position.copy(save.pos); k._controls.target.copy(save.goal); k._controls.update(); k._assignDisplayMode(save.shown, false); k._drawNow();
  }
}




export async function save(k, set, res) {
  const M = await import("./media.js"), h = k._hassLive || k._hass, pt = res.orient === "portrait" ? "-portrait" : "", pre = `snabbkort-${imageSet(set)}${pt}-${res.room.modelRef || "x"}-${Date.now().toString(36)}-`, filer = {};
  let old = null;
  try {
    for (const [n, bl] of res.filer) filer[n] = await M.loadUp(h, "sgbild", bl, pre + n);
    await k._others("sg_snabbkort_" + imageSet(set) + (pt ? "_portrait" : ""), (v) => { old = v; return { write: { format: 1, modelRef: res.room.modelRef, created: res.room.created, room: res.room, filer } }; });
  } catch (e) { for (const m of Object.values(filer)) await M.takeAway(h, m); throw e; }
  const freshOnes = new Set(Object.values(filer));
  for (const m of Object.values((old && old.filer) || {})) if (!freshOnes.has(m)) await M.takeAway(h, m);
  return filer;
}



export async function update(k, o = {}) {
  const p = await fetch((imageDir(await areaInfo(k._hassLive || k._hass)) ? imageDir(await areaInfo(k._hassLive || k._hass)) + "quick-plan.json" : new URL("../bild/quick-plan.json", import.meta.url).href), { cache: "no-store" }).then((r) => (r.ok ? r.json().then(translateData) : null)).catch(() => null);
  const out = o.step || (() => {});
  for (const [set, nameLabel, orient] of [["house", "The house", "landscape"], ["house", "The house, portrait", "portrait"], ["plot", "The plot", "landscape"]]) {
    const res = await render(k, set, { orient, signal: o.signal, modelRef: (p && p.modelRef) || null, step: (i, n, t) => out(`${nameLabel}: draws image ${i} av ${n} – ${t} …`) });
    if (o.signal && o.signal.aborted) throw new DOMException("Cancelled", "AbortError");
    out(`${nameLabel}: saving in HA …`);
    await save(k, set, res);
  }
}



export function button(setting, el) {
  const lop = !!setting._sab;
  el.innerHTML = `<p class="fnom">Redraws the pictures the quick card shows (the house and the garden) from the 3D model and saves them in HA. Takes a minute or two. The house behind the box switches between day, evening and lit rooms while the pictures are drawn – real lights are not touched.</p><div class="fnval"><button type="button" data-sk="snabb"${lop ? " disabled" : ""}>Update the quick card picture</button><button type="button" data-sk="stop"${lop ? "" : " hidden"}>Cancel</button></div><p class="fnom snabbst" role="status" aria-busy="${lop}"></p>`;
  el.querySelector(".snabbst").textContent = setting._snt || "";
  el.addEventListener("click", (e) => { const b = e.target.closest("button[data-sk]"); if (!b) return; if (b.dataset.sk === "stop") { if (setting._sab) setting._sab.abort(); } else if (!setting._sab) run(setting); });
}
async function run(setting) {
  const sab = (setting._sab = new AbortController()), ui = (focus) => {
    const b = setting.q('[data-sk="snabb"]'), s = setting.q('[data-sk="stop"]'), p = setting.q(".snabbst");
    if (b) b.disabled = !!setting._sab; if (s) s.hidden = !setting._sab; if (p) { p.textContent = setting._snt; p.setAttribute("aria-busy", String(!!setting._sab)); }
    const f = focus && (setting._sab ? s : b); if (f) f.focus();
  };
  setting._snt = "Preparing …"; ui(true);
  try { await update(setting.k, { signal: sab.signal, step: (t) => { setting._snt = t; ui(); } }); setting._snt = "Done. The quick card shows the new pictures after a reload."; }
  catch (x) {
    const of = x && x.name === "AbortError"; if (!of) console.error("sg-hus-3d: the quick card's image", x);
    setting._snt = of ? "Stopped. Pictures not yet saved are unchanged." : `Could not update the image (${(x && x.message) || "fel"}). The previous image is kept.`;
  }
  const f = !!setting.inner && setting.inner.contains(setting.k.shadowRoot.activeElement); setting._sab = null; ui(f); setting.status(setting._snt);
}
