import { imageSet } from "./snabbfil.js";
import { translateData } from "./sv2en.js";
// SK-21c2 (REGISTER SK-21c-U): snabbkortets bilder, masker och tryckytor ritade i webbläsaren ur kortets egen scen –
// port av scripts/snabbkort_bilder.py, så att bilden kan förnyas i HA utan dator. Lat-laddad, bara admin (knappen i SK-21c4).
// Riktiga lampor rörs aldrig: ljuset kommer från en skrivskyddad hass-vy (samma krok som Tidsresan, k._tidFilter).
// rendera(k, set, { steg(i, n, text), signal, vanta }) → { filer: Map(namn → Blob), rum } (rum = snabbkort-<set>-rum.json).
import { THREE } from "../oversikt.js";
import { sunMode } from "./sol.js";

export const VIEWS = { plot: { pos: [-8.6, 23.2, 32.4], goal: [10.4, 1.2, -0.6] }, house: { pos: [6.0, 40.0, 25.0], goal: [11.0, 0.0, 0.5] } };
// Kanvasens proportioner som Python-renderingen hade (rum.json kamera.aspekt) – samma inramning, bildrutan = mittersta 4:3/2:1
const CANVAS = { house: 1.105, plot: 1.5333 }, ASP = { house: 4 / 3, plot: 2 }, B = 1920;
const TIME = { house: "2026-06-21T12:00", plot: "2026-12-11T12:00", evening: "2026-12-11T19:00" };   // hus-dag = midsommar (SK-18)
const THRESHOLD = 10, FIRST = 6, MB = 240;

export function cell(set) {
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

// Skrivskyddad vy av hass: bara de angivna lamporna tända, solen vid tiden t. Varje skrivande anrop nekas.
function viewHass(h, turnedOn, alla, t, geo) {
  const v = Object.create(h), s = Object.assign({}, h.states);
  for (const e of alla) {
    const g = s[e] || { entity_id: e, attributes: {} }, on = turnedOn.has(e);
    s[e] = Object.assign({}, g, { state: on ? "on" : "off", attributes: Object.assign({}, g.attributes, on ? { brightness: 220 } : {}) });
  }
  if (geo && s["sun.sun"]) { const p = sunMode(new Date(t), geo.lat, geo.lon);
    s["sun.sun"] = Object.assign({}, s["sun.sun"], { state: p.elev > -0.833 ? "above_horizon" : "below_horizon", attributes: Object.assign({}, s["sun.sun"].attributes, { elevation: p.elev, azimuth: p.az }) }); }
  const no = () => Promise.reject(new Error("Snabbkortets bild ritas: styrning är av"));
  v.states = s; v.timeTravel = t; v.callService = no; v.callApi = no;
  if (h.callWS) v.callWS = (m) => (m && m.type === "call_service" ? no() : h.callWS(m));
  return v;
}

// Ritar scenen i storleken R och kopierar bildrutan till en 2D-kanvas i samma uppgift (ingen preserveDrawingBuffer behövs).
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

// Punkter i världen → bildrutan (0–1), med samma kamera som fanga()
function projector(k, R) {
  const cam = k._cam, fa = [cam.aspect, cam.fov];
  cam.aspect = R.cw / R.ch; cam.fov = 30; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  const v = new THREE.Vector3();
  const p = (x, y, z) => { v.set(x, y, z).project(cam); return v.z > 1 ? null : [((v.x + 1) / 2 * R.cw - R.x) / R.w, ((1 - v.y) / 2 * R.ch - R.y) / R.h]; };
  p.done = () => { [cam.aspect, cam.fov] = fa; cam.updateProjectionMatrix(); };
  return p;
}

function roomPoints(k, g, proj) {
  const md = k._modelRefData || k._data, th = md.ceilHeight || 2.4, pts = [], source = [];
  for (const id of g.room || []) { const r = (md.room || []).find((x) => x.id === id); if (!r) continue;
    let [x0, z0, x1, z1] = r.box, y = 0; const m = r.floor && k._scen.getObjectByName(r.floor);
    if (m && m.geometry) { m.updateMatrixWorld(true); m.geometry.computeBoundingBox(); const b = m.geometry.boundingBox;
      const a = new THREE.Vector3(b.min.x, b.max.y, b.min.z).applyMatrix4(m.matrixWorld), c = new THREE.Vector3(b.max.x, b.max.y, b.max.z).applyMatrix4(m.matrixWorld);
      x0 = Math.min(a.x, c.x); x1 = Math.max(a.x, c.x); z0 = Math.min(a.z, c.z); z1 = Math.max(a.z, c.z); y = Math.max(a.y, c.y); source.push("floor"); } else source.push("box");
    for (const X of [x0, x1]) for (const Z of [z0, z1]) for (const Y of [y, y + th]) { const q = proj(X, Y, Z); if (q) pts.push(q); } }
  return { pts, source: [...new Set(source)].sort() };
}

const pixels = (cv) => cv.getContext("2d").getImageData(0, 0, cv.width, cv.height).data;
function scale(src, w, h) { const c = document.createElement("canvas"); c.width = w; c.height = h; const x = c.getContext("2d"); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = "high"; x.drawImage(src, 0, 0, w, h); return c; }
function maxRow(a, w, h, r, out) {   // 1D-max längs x (ut = ny array); anropas även transponerat för y
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let m = 0; for (let i = Math.max(0, x - r); i <= Math.min(w - 1, x + r); i++) if (a[y * w + i] > m) m = a[y * w + i]; out[y * w + x] = m; }
}
function drawer(a, w, h, r, out) {   // 1D-medel (box) längs x
  for (let y = 0; y < h; y++) { let s = 0; const o = y * w;
    for (let i = -r; i <= r; i++) s += a[o + Math.min(w - 1, Math.max(0, i))];
    for (let x = 0; x < w; x++) { out[o + x] = s / (2 * r + 1); s += a[o + Math.min(w - 1, x + r + 1)] - a[o + Math.max(0, x - r)]; } }
}
function transp(a, w, h) { const t = new Float32Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) t[x * h + y] = a[y * w + x]; return t; }
function separable(a, w, h, f, r) { const t1 = new Float32Array(w * h); f(a, w, h, r, t1); const t = transp(t1, w, h), t2 = new Float32Array(w * h); f(t, h, w, r, t2); return transp(t2, h, w); }

// Mask som i Python: diff tänd–mörk (luminans), tröskel + förstärkning, 4× maskstorlek, max 5×5, oskärpa (≈ gauss 4), MB px bred.
// Ut: PNG-kanvas vit med alfa = masken (CSS mask-image läser alfa) och andelen pixlar med alfa ≥ 32.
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

const blob = (cv, type, q) => new Promise((ok, error) => cv.toBlob((b) => (b ? ok(b) : error(new Error("bilden gick inte att spara"))), type, q));
async function webp(cv) { const b = await blob(cv, "image/webp", 0.82); return b.type === "image/webp" ? [b, "webp"] : [await blob(cv, "image/png"), "png"]; }   // Safari: png
const frame = () => new Promise((r) => requestAnimationFrame(() => r()));
const idle = (ms) => new Promise((r) => setTimeout(r, ms));

export async function render(k, set = "house", o = {}) {
  if (!k._scen || !k._renderer || !k._data) throw new Error("3D-modellen är inte laddad");
  const step = o.step || (() => {}), WAIT = o.wait != null ? o.wait : 600, P = "snabbkort-" + imageSet(set), R = cell(set), d = k._data;
  const groups = d.roomGroups || [], outdoor = set === "plot" ? d.outdoorLamps || [] : [];
  const outdoorEnt = [...new Set(outdoor.flatMap((u) => u.ent))], alla = [...new Set(groups.flatMap((g) => g.light).concat(outdoorEnt))];
  const geo = d.surroundings && d.surroundings.geo, n = groups.length + (outdoorEnt.length ? 1 : 0) + 3;
  const save = { filter: k._timeFilter, sun: k._sunTime, shown: k._displayMode || 0, pos: k._cam.position.clone(), goal: k._controls.target.clone() }, hiddenOnes = [];
  const calm = set === "house";
  let i = 0;
  const modeKey = async (turnedOn, t, text) => {
    if (o.signal && o.signal.aborted) throw new DOMException("Avbrutet", "AbortError");
    step(++i, n, text);
    k._sunTime = t; const sp = new Set(turnedOn);
    k._timeFilter = (h) => viewHass(h, sp, alla, new Date(t).getTime(), geo);
    k._timeRedraw();
    const sun = k._fn && k._fn.activeOnes && [...k._fn.activeOnes.values()].find((m) => m && m.tick && m.now && m.g); if (sun) sun.tick();
    await frame(); await idle(WAIT); await frame();
    return capture(k, R);
  };
  try {
    k._assignDisplayMode(1, false);   // tak av (Python: start inomhus)
    k._cam.position.set(...VIEWS[set].pos); k._controls.target.set(...VIEWS[set].goal); k._cam.lookAt(...VIEWS[set].goal); k._controls.update();
    k._scen.traverse((x) => { const nm = x.name || "";
      if (x.visible && (x.isSprite || /^(kameror|energi|oppet_ytor)$|skylt|^robot/.test(nm) || (calm && /^(vaxter|trad_former|alltid)$|^skog_/.test(nm)))) { x.visible = false; hiddenOnes.push(x); } });
    const filer = new Map(), add = async (nameLabel, cv) => { for (const b of [960, B]) { const [bl, ext] = await webp(b === B ? cv : scale(cv, b, Math.round(b * cv.height / cv.width))); filer.set(`${nameLabel}-${b}.${ext}`, bl); } };
    const dark = await modeKey([], TIME.evening, "kvällsbild utan ljus");
    await add(P + "-kvall-av", dark);
    const masks = {};
    for (const g of groups) { masks[g.id] = mask(await modeKey(g.light, TIME.evening, g.nameLabel || g.id), dark); filer.set(`sk-mask-${imageSet(set)}-${g.id}.png`, await blob(masks[g.id].canvas, "image/png")); }
    if (outdoorEnt.length) { masks.outdoor = mask(await modeKey(outdoorEnt, TIME.evening, "outdoorLamps"), dark); filer.set(`sk-mask-${imageSet(set)}-ute.png`, await blob(masks.outdoor.canvas, "image/png")); }
    await add(P + "-kvall-pa", await modeKey(alla, TIME.evening, "allt tänt"));
    const proj = projector(k, R), room = [];
    let outdoorPts = [];
    try {
      for (const g of groups) { const pr = roomPoints(k, g, proj), p = casing(pr.pts);
        room.push({ id: g.id, nameLabel: g.nameLabel, light: g.light, poly: p.map(([x, y]) => [r4(x), r4(y)]), surface: Math.round(surface(p) * 1e5) / 1e5, mask: `sk-mask-${imageSet(set)}-${g.id}.png`, maskShare: masks[g.id].share, source: pr.source }); }
      for (const u of outdoor) for (const q of u.p || []) { const p = proj(q[0], q[1], q[2]); if (p) outdoorPts.push(p); }
    } finally { proj.done(); }
    await add(P + "-dag", await modeKey([], TIME[set], "dagbild"));
    if (outdoorEnt.length && outdoorPts.length) {   // Ute: höljet av utelamporna, namnlappen vid ljuspunkten längst från rummens mitt
      const p = casing(outdoorPts), centre = room.map((r) => [r.poly.reduce((s, q) => s + q[0], 0) / r.poly.length, r.poly.reduce((s, q) => s + q[1], 0) / r.poly.length]);
      const indoor = outdoorPts.filter((q) => q[0] >= 0.1 && q[0] <= 0.9 && q[1] >= 0.15 && q[1] <= 0.85), known = indoor.length ? indoor : p;
      const spacing = (q) => Math.min(...centre.map((c) => ((q[0] - c[0]) * 2) ** 2 + (q[1] - c[1]) ** 2));
      const m = known.reduce((a, q) => (spacing(q) > spacing(a) ? q : a));
      room.unshift({ id: "outdoor", nameLabel: "Ute", light: outdoorEnt, poly: p.map(([x, y]) => [r4(x), r4(y)]), surface: Math.round(surface(p) * 1e5) / 1e5, mask: `sk-mask-${imageSet(set)}-ute.png`, maskShare: masks.outdoor.share, source: ["outdoorLamps"], middle: [r4(m[0]), r4(m[1])] });
    }
    const created = new Date(), z = (v) => String(v).padStart(2, "0");
    return { filer, room: { format: 1, created: `${created.getFullYear()}-${z(created.getMonth() + 1)}-${z(created.getDate())} ${z(created.getHours())}:${z(created.getMinutes())}`, modelRef: o.modelRef || null, source: "webblasare",
      view: VIEWS[set], camera: { pos: VIEWS[set].pos, aspekt: R.cw / R.ch, fov: 30 }, image: { width: set === "house" ? 4 : 2, height: set === "house" ? 3 : 1, viewBox: "0 0 1 1", preserveAspectRatio: "none", source_px: [R.w, R.h] }, room } };
  } finally {
    for (const x of hiddenOnes) x.visible = true;
    k._timeFilter = save.filter; k._sunTime = save.sun; k._timeRedraw();
    const sun = k._fn && k._fn.activeOnes && [...k._fn.activeOnes.values()].find((m) => m && m.tick && m.now && m.g); if (sun) sun.tick();
    k._cam.position.copy(save.pos); k._controls.target.copy(save.goal); k._controls.update(); k._assignDisplayMode(save.shown, false); k._drawNow();
  }
}

// SK-21c3: lagra i HA. Filerna i local/sgbild med modell + tid i namnet (en ny rendering skriver aldrig över den som visas), rum +
// media-id:n i systemdata sg_snabbkort_<set> (admin skriver, alla läser – sg-snabbkort läser den före bild/-filerna). Går något fel
// tas det nyss uppladdade bort och det gamla står kvar; de gamla filerna tas bort först när den nya posten är skriven.
export async function save(k, set, res) {
  const M = await import("./media.js"), h = k._hassLive || k._hass, pre = `snabbkort-${imageSet(set)}-${res.room.modelRef || "x"}-${Date.now().toString(36)}-`, filer = {};
  let old = null;
  try {
    for (const [n, bl] of res.filer) filer[n] = await M.loadUp(h, "sgbild", bl, pre + n);
    await k._others("sg_snabbkort_" + imageSet(set), (v) => { old = v; return { write: { format: 1, modelRef: res.room.modelRef, created: res.room.created, room: res.room, filer } }; });
  } catch (e) { for (const m of Object.values(filer)) await M.takeAway(h, m); throw e; }
  const freshOnes = new Set(Object.values(filer));
  for (const m of Object.values((old && old.filer) || {})) if (!freshOnes.has(m)) await M.takeAway(h, m);
  return filer;
}

// SK-21c4: knappen "Uppdatera snabbkortets bild" (Inställningar → Skärm, admin): båda bildseten ritas och sparas i tur och ordning,
// stämplade med planens modell-id (så att foto: auto visar dem). Avbryts mellan bilderna; det som redan visas står kvar.
export async function update(k, o = {}) {
  const p = await fetch(new URL("../bild/snabbkort-plan.json", import.meta.url).href, { cache: "no-store" }).then((r) => (r.ok ? r.json().then(translateData) : null)).catch(() => null);
  const out = o.step || (() => {});
  for (const [set, nameLabel] of [["house", "Huset"], ["plot", "Tomten"]]) {
    const res = await render(k, set, { signal: o.signal, modelRef: (p && p.modelRef) || null, step: (i, n, t) => out(`${nameLabel}: ritar bild ${i} av ${n} – ${t} …`) });
    if (o.signal && o.signal.aborted) throw new DOMException("Avbrutet", "AbortError");
    out(`${nameLabel}: sparar i HA …`);
    await save(k, set, res);
  }
}

// Raden i Inställningar → Skärm → Snabbkortets bild (inst = fn/installningar.js). Förloppet (role=status) följer med mellan flikarna;
// stängs dialogen avbryts ritandet (installningar stang).
export function button(setting, el) {
  const lop = !!setting._sab;
  el.innerHTML = `<p class="fnom">Ritar om bilderna som snabbkortet visar (huset och tomten) ur 3D-modellen och sparar dem i HA. Tar en eller ett par minuter. Huset bakom rutan växlar mellan dag, kväll och tända rum medan bilderna ritas – riktiga lampor rörs inte.</p><div class="fnval"><button type="button" data-sk="snabb"${lop ? " disabled" : ""}>Uppdatera snabbkortets bild</button><button type="button" data-sk="stop"${lop ? "" : " hidden"}>Avbryt</button></div><p class="fnom snabbst" role="status" aria-busy="${lop}"></p>`;
  el.querySelector(".snabbst").textContent = setting._snt || "";
  el.addEventListener("click", (e) => { const b = e.target.closest("button[data-sk]"); if (!b) return; if (b.dataset.sk === "stop") { if (setting._sab) setting._sab.abort(); } else if (!setting._sab) run(setting); });
}
async function run(setting) {
  const sab = (setting._sab = new AbortController()), ui = (focus) => {
    const b = setting.q('[data-sk="snabb"]'), s = setting.q('[data-sk="stop"]'), p = setting.q(".snabbst");
    if (b) b.disabled = !!setting._sab; if (s) s.hidden = !setting._sab; if (p) { p.textContent = setting._snt; p.setAttribute("aria-busy", String(!!setting._sab)); }
    const f = focus && (setting._sab ? s : b); if (f) f.focus();
  };
  setting._snt = "Förbereder …"; ui(true);
  try { await update(setting.k, { signal: sab.signal, step: (t) => { setting._snt = t; ui(); } }); setting._snt = "Klart. Snabbkortet visar de nya bilderna när sidan laddas om."; }
  catch (x) {
    const of = x && x.name === "AbortError"; if (!of) console.error("sg-hus-3d: snabbkortets bild", x);
    setting._snt = of ? "Avbrutet. Bilder som inte hann sparas är som förut." : `Kunde inte uppdatera bilden (${(x && x.message) || "fel"}). Den förra bilden finns kvar.`;
  }
  const f = !!setting.inner && setting.inner.contains(setting.k.shadowRoot.activeElement); setting._sab = null; ui(f); setting.status(setting._snt);
}
