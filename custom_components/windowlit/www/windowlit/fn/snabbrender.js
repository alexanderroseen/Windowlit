// SK-21c2 (REGISTER SK-21c-U): snabbkortets bilder, masker och tryckytor ritade i webbläsaren ur kortets egen scen –
// port av scripts/snabbkort_bilder.py, så att bilden kan förnyas i HA utan dator. Lat-laddad, bara admin (knappen i SK-21c4).
// Riktiga lampor rörs aldrig: ljuset kommer från en skrivskyddad hass-vy (samma krok som Tidsresan, k._tidFilter).
// rendera(k, set, { steg(i, n, text), signal, vanta }) → { filer: Map(namn → Blob), rum } (rum = snabbkort-<set>-rum.json).
import { THREE } from "../oversikt.js";
import { solLage } from "./sol.js";

export const VYER = { tomt: { pos: [-8.6, 23.2, 32.4], mal: [10.4, 1.2, -0.6] }, hus: { pos: [6.0, 40.0, 25.0], mal: [11.0, 0.0, 0.5] } };
// Kanvasens proportioner som Python-renderingen hade (rum.json kamera.aspekt) – samma inramning, bildrutan = mittersta 4:3/2:1
const KANVAS = { hus: 1.105, tomt: 1.5333 }, ASP = { hus: 4 / 3, tomt: 2 }, B = 1920;
const TID = { hus: "2026-06-21T12:00", tomt: "2026-12-11T12:00", kvall: "2026-12-11T19:00" };   // hus-dag = midsommar (SK-18)
const TROSKEL = 10, FORST = 6, MB = 240;

export function ruta(set) {
  const ch = Math.round(B / KANVAS[set]), h = Math.round(B / ASP[set]);
  return { cw: B, ch, x: 0, y: Math.round((ch - h) / 2), w: B, h };
}

export function holje(p) {
  const q = [...new Map(p.map(([x, y]) => [Math.round(x * 1e4) / 1e4, Math.round(y * 1e4) / 1e4]).map((a) => [a.join(), a])).values()]
    .sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (q.length < 3) return q;
  const kr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), lo = [], hi = [];
  for (const v of q) { while (lo.length >= 2 && kr(lo[lo.length - 2], lo[lo.length - 1], v) <= 0) lo.pop(); lo.push(v); }
  for (const v of [...q].reverse()) { while (hi.length >= 2 && kr(hi[hi.length - 2], hi[hi.length - 1], v) <= 0) hi.pop(); hi.push(v); }
  return lo.slice(0, -1).concat(hi.slice(0, -1)).map(([x, y]) => [Math.min(1, Math.max(0, x)), Math.min(1, Math.max(0, y))]);
}
export const yta = (p) => Math.abs(p.reduce((s, a, i) => { const b = p[(i || p.length) - 1]; return s + a[0] * b[1] - b[0] * a[1]; }, 0)) / 2;
const r4 = (v) => Math.round(v * 1e4) / 1e4;

// Skrivskyddad vy av hass: bara de angivna lamporna tända, solen vid tiden t. Varje skrivande anrop nekas.
function vyHass(h, pa, alla, t, geo) {
  const v = Object.create(h), s = Object.assign({}, h.states);
  for (const e of alla) {
    const g = s[e] || { entity_id: e, attributes: {} }, on = pa.has(e);
    s[e] = Object.assign({}, g, { state: on ? "on" : "off", attributes: Object.assign({}, g.attributes, on ? { brightness: 220 } : {}) });
  }
  if (geo && s["sun.sun"]) { const p = solLage(new Date(t), geo.lat, geo.lon);
    s["sun.sun"] = Object.assign({}, s["sun.sun"], { state: p.elev > -0.833 ? "above_horizon" : "below_horizon", attributes: Object.assign({}, s["sun.sun"].attributes, { elevation: p.elev, azimuth: p.az }) }); }
  const nej = () => Promise.reject(new Error("Snabbkortets bild ritas: styrning är av"));
  v.states = s; v.tidsresa = t; v.callService = nej; v.callApi = nej;
  if (h.callWS) v.callWS = (m) => (m && m.type === "call_service" ? nej() : h.callWS(m));
  return v;
}

// Ritar scenen i storleken R och kopierar bildrutan till en 2D-kanvas i samma uppgift (ingen preserveDrawingBuffer behövs).
function fanga(k, R) {
  const r = k._renderer, c = k._composer, cam = k._cam, pr = r.getPixelRatio(), st = r.getSize(new THREE.Vector2()), fa = [cam.aspect, cam.fov];
  try {
    r.setPixelRatio(1); r.setSize(R.cw, R.ch, false);
    if (c) { if (c.setPixelRatio) c.setPixelRatio(1); c.setSize(R.cw, R.ch); }
    cam.aspect = R.cw / R.ch; cam.fov = 30; cam.updateProjectionMatrix();
    if (c) c.render(); else r.render(k._scen, cam);
    const ut = document.createElement("canvas"); ut.width = R.w; ut.height = R.h;
    ut.getContext("2d").drawImage(r.domElement, R.x, R.y, R.w, R.h, 0, 0, R.w, R.h);
    return ut;
  } finally {
    r.setPixelRatio(pr); r.setSize(st.x, st.y, false);
    if (c) { if (c.setPixelRatio) c.setPixelRatio(pr); c.setSize(st.x, st.y); }
    [cam.aspect, cam.fov] = fa; cam.updateProjectionMatrix();
  }
}

// Punkter i världen → bildrutan (0–1), med samma kamera som fanga()
function projektor(k, R) {
  const cam = k._cam, fa = [cam.aspect, cam.fov];
  cam.aspect = R.cw / R.ch; cam.fov = 30; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  const v = new THREE.Vector3();
  const p = (x, y, z) => { v.set(x, y, z).project(cam); return v.z > 1 ? null : [((v.x + 1) / 2 * R.cw - R.x) / R.w, ((1 - v.y) / 2 * R.ch - R.y) / R.h]; };
  p.klar = () => { [cam.aspect, cam.fov] = fa; cam.updateProjectionMatrix(); };
  return p;
}

function rumPunkter(k, g, proj) {
  const md = k._modellData || k._data, th = md.takhojd || 2.4, pts = [], kalla = [];
  for (const id of g.rum || []) { const r = (md.rum || []).find((x) => x.id === id); if (!r) continue;
    let [x0, z0, x1, z1] = r.box, y = 0; const m = r.golv && k._scen.getObjectByName(r.golv);
    if (m && m.geometry) { m.updateMatrixWorld(true); m.geometry.computeBoundingBox(); const b = m.geometry.boundingBox;
      const a = new THREE.Vector3(b.min.x, b.max.y, b.min.z).applyMatrix4(m.matrixWorld), c = new THREE.Vector3(b.max.x, b.max.y, b.max.z).applyMatrix4(m.matrixWorld);
      x0 = Math.min(a.x, c.x); x1 = Math.max(a.x, c.x); z0 = Math.min(a.z, c.z); z1 = Math.max(a.z, c.z); y = Math.max(a.y, c.y); kalla.push("golv"); } else kalla.push("box");
    for (const X of [x0, x1]) for (const Z of [z0, z1]) for (const Y of [y, y + th]) { const q = proj(X, Y, Z); if (q) pts.push(q); } }
  return { pts, kalla: [...new Set(kalla)].sort() };
}

const pixlar = (cv) => cv.getContext("2d").getImageData(0, 0, cv.width, cv.height).data;
function skala(src, w, h) { const c = document.createElement("canvas"); c.width = w; c.height = h; const x = c.getContext("2d"); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = "high"; x.drawImage(src, 0, 0, w, h); return c; }
function maxRad(a, w, h, r, ut) {   // 1D-max längs x (ut = ny array); anropas även transponerat för y
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let m = 0; for (let i = Math.max(0, x - r); i <= Math.min(w - 1, x + r); i++) if (a[y * w + i] > m) m = a[y * w + i]; ut[y * w + x] = m; }
}
function lada(a, w, h, r, ut) {   // 1D-medel (box) längs x
  for (let y = 0; y < h; y++) { let s = 0; const o = y * w;
    for (let i = -r; i <= r; i++) s += a[o + Math.min(w - 1, Math.max(0, i))];
    for (let x = 0; x < w; x++) { ut[o + x] = s / (2 * r + 1); s += a[o + Math.min(w - 1, x + r + 1)] - a[o + Math.max(0, x - r)]; } }
}
function transp(a, w, h) { const t = new Float32Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) t[x * h + y] = a[y * w + x]; return t; }
function separabel(a, w, h, f, r) { const t1 = new Float32Array(w * h); f(a, w, h, r, t1); const t = transp(t1, w, h), t2 = new Float32Array(w * h); f(t, h, w, r, t2); return transp(t2, h, w); }

// Mask som i Python: diff tänd–mörk (luminans), tröskel + förstärkning, 4× maskstorlek, max 5×5, oskärpa (≈ gauss 4), MB px bred.
// Ut: PNG-kanvas vit med alfa = masken (CSS mask-image läser alfa) och andelen pixlar med alfa ≥ 32.
export function mask(tand, mork) {
  const W = tand.width, H = tand.height, A = pixlar(tand), M = pixlar(mork), d = document.createElement("canvas");
  d.width = W; d.height = H; const dx = d.getContext("2d"), id = dx.createImageData(W, H), o = id.data;
  for (let i = 0; i < A.length; i += 4) {
    const l = (Math.abs(A[i] - M[i]) * 299 + Math.abs(A[i + 1] - M[i + 1]) * 587 + Math.abs(A[i + 2] - M[i + 2]) * 114) / 1000 | 0;
    o[i] = o[i + 1] = o[i + 2] = l < TROSKEL ? 0 : Math.min(255, (l - TROSKEL) * FORST); o[i + 3] = 255;
  }
  dx.putImageData(id, 0, 0);
  const mh = Math.round(MB * H / W), w4 = MB * 4, h4 = mh * 4, s = pixlar(skala(d, w4, h4));
  let a = new Float32Array(w4 * h4); for (let i = 0; i < a.length; i++) a[i] = s[i * 4];
  a = separabel(a, w4, h4, maxRad, 2);
  for (const r of [4, 4, 3]) a = separabel(a, w4, h4, lada, r);
  const g = document.createElement("canvas"); g.width = w4; g.height = h4; const gx = g.getContext("2d"), gi = gx.createImageData(w4, h4);
  for (let i = 0; i < a.length; i++) { const v = Math.round(a[i]); gi.data.set([v, v, v, 255], i * 4); }
  gx.putImageData(gi, 0, 0);
  const sm = pixlar(skala(g, MB, mh)), ut = document.createElement("canvas"); ut.width = MB; ut.height = mh;
  const ux = ut.getContext("2d"), ui = ux.createImageData(MB, mh); let n = 0;
  for (let i = 0; i < MB * mh; i++) { const v = sm[i * 4]; ui.data.set([255, 255, 255, v], i * 4); if (v >= 32) n++; }
  ux.putImageData(ui, 0, 0);
  return { kanvas: ut, andel: r4(n / (MB * mh)) };
}

const blob = (cv, typ, q) => new Promise((ok, fel) => cv.toBlob((b) => (b ? ok(b) : fel(new Error("bilden gick inte att spara"))), typ, q));
async function webp(cv) { const b = await blob(cv, "image/webp", 0.82); return b.type === "image/webp" ? [b, "webp"] : [await blob(cv, "image/png"), "png"]; }   // Safari: png
const ram = () => new Promise((r) => requestAnimationFrame(() => r()));
const vila = (ms) => new Promise((r) => setTimeout(r, ms));

export async function rendera(k, set = "hus", o = {}) {
  if (!k._scen || !k._renderer || !k._data) throw new Error("3D-modellen är inte laddad");
  const steg = o.steg || (() => {}), VANTA = o.vanta != null ? o.vanta : 600, P = "snabbkort-" + set, R = ruta(set), d = k._data;
  const grupper = d.rumgrupper || [], ute = set === "tomt" ? d.utelampor || [] : [];
  const uteEnt = [...new Set(ute.flatMap((u) => u.ent))], alla = [...new Set(grupper.flatMap((g) => g.ljus).concat(uteEnt))];
  const geo = d.omgivning && d.omgivning.geo, n = grupper.length + (uteEnt.length ? 1 : 0) + 3;
  const spara = { filter: k._tidFilter, sol: k._solTid, vis: k._visning || 0, pos: k._cam.position.clone(), mal: k._controls.target.clone() }, dolda = [];
  const lugn = set === "hus";
  let i = 0;
  const lage = async (pa, t, text) => {
    if (o.signal && o.signal.aborted) throw new DOMException("Avbrutet", "AbortError");
    steg(++i, n, text);
    k._solTid = t; const sp = new Set(pa);
    k._tidFilter = (h) => vyHass(h, sp, alla, new Date(t).getTime(), geo);
    k._tidOmrita();
    const sol = k._fn && k._fn.aktiva && [...k._fn.aktiva.values()].find((m) => m && m.tick && m.nu && m.g); if (sol) sol.tick();
    await ram(); await vila(VANTA); await ram();
    return fanga(k, R);
  };
  try {
    k._sattVisning(1, false);   // tak av (Python: start inomhus)
    k._cam.position.set(...VYER[set].pos); k._controls.target.set(...VYER[set].mal); k._cam.lookAt(...VYER[set].mal); k._controls.update();
    k._scen.traverse((x) => { const nm = x.name || "";
      if (x.visible && (x.isSprite || /^(kameror|energi|oppet_ytor)$|skylt|^robot/.test(nm) || (lugn && /^(vaxter|trad_former|alltid)$|^skog_/.test(nm)))) { x.visible = false; dolda.push(x); } });
    const filer = new Map(), lagg = async (namn, cv) => { for (const b of [960, B]) { const [bl, ext] = await webp(b === B ? cv : skala(cv, b, Math.round(b * cv.height / cv.width))); filer.set(`${namn}-${b}.${ext}`, bl); } };
    const mork = await lage([], TID.kvall, "kvällsbild utan ljus");
    await lagg(P + "-kvall-av", mork);
    const masker = {};
    for (const g of grupper) { masker[g.id] = mask(await lage(g.ljus, TID.kvall, g.namn || g.id), mork); filer.set(`sk-mask-${set}-${g.id}.png`, await blob(masker[g.id].kanvas, "image/png")); }
    if (uteEnt.length) { masker.ute = mask(await lage(uteEnt, TID.kvall, "utelampor"), mork); filer.set(`sk-mask-${set}-ute.png`, await blob(masker.ute.kanvas, "image/png")); }
    await lagg(P + "-kvall-pa", await lage(alla, TID.kvall, "allt tänt"));
    const proj = projektor(k, R), rum = [];
    let utePts = [];
    try {
      for (const g of grupper) { const pr = rumPunkter(k, g, proj), p = holje(pr.pts);
        rum.push({ id: g.id, namn: g.namn, ljus: g.ljus, poly: p.map(([x, y]) => [r4(x), r4(y)]), yta: Math.round(yta(p) * 1e5) / 1e5, mask: `sk-mask-${set}-${g.id}.png`, maskandel: masker[g.id].andel, kalla: pr.kalla }); }
      for (const u of ute) for (const q of u.p || []) { const p = proj(q[0], q[1], q[2]); if (p) utePts.push(p); }
    } finally { proj.klar(); }
    await lagg(P + "-dag", await lage([], TID[set], "dagbild"));
    if (uteEnt.length && utePts.length) {   // Ute: höljet av utelamporna, namnlappen vid ljuspunkten längst från rummens mitt
      const p = holje(utePts), mitter = rum.map((r) => [r.poly.reduce((s, q) => s + q[0], 0) / r.poly.length, r.poly.reduce((s, q) => s + q[1], 0) / r.poly.length]);
      const inne = utePts.filter((q) => q[0] >= 0.1 && q[0] <= 0.9 && q[1] >= 0.15 && q[1] <= 0.85), kand = inne.length ? inne : p;
      const avst = (q) => Math.min(...mitter.map((c) => ((q[0] - c[0]) * 2) ** 2 + (q[1] - c[1]) ** 2));
      const m = kand.reduce((a, q) => (avst(q) > avst(a) ? q : a));
      rum.unshift({ id: "ute", namn: "Ute", ljus: uteEnt, poly: p.map(([x, y]) => [r4(x), r4(y)]), yta: Math.round(yta(p) * 1e5) / 1e5, mask: `sk-mask-${set}-ute.png`, maskandel: masker.ute.andel, kalla: ["utelampor"], mitt: [r4(m[0]), r4(m[1])] });
    }
    const skapad = new Date(), z = (v) => String(v).padStart(2, "0");
    return { filer, rum: { format: 1, skapad: `${skapad.getFullYear()}-${z(skapad.getMonth() + 1)}-${z(skapad.getDate())} ${z(skapad.getHours())}:${z(skapad.getMinutes())}`, modell: o.modell || null, kalla: "webblasare",
      vy: VYER[set], kamera: { pos: VYER[set].pos, aspekt: R.cw / R.ch, fov: 30 }, bild: { bredd: set === "hus" ? 4 : 2, hojd: set === "hus" ? 3 : 1, viewBox: "0 0 1 1", preserveAspectRatio: "none", kalla_px: [R.w, R.h] }, rum } };
  } finally {
    for (const x of dolda) x.visible = true;
    k._tidFilter = spara.filter; k._solTid = spara.sol; k._tidOmrita();
    const sol = k._fn && k._fn.aktiva && [...k._fn.aktiva.values()].find((m) => m && m.tick && m.nu && m.g); if (sol) sol.tick();
    k._cam.position.copy(spara.pos); k._controls.target.copy(spara.mal); k._controls.update(); k._sattVisning(spara.vis, false); k._ritaNu();
  }
}

// SK-21c3: lagra i HA. Filerna i local/sgbild med modell + tid i namnet (en ny rendering skriver aldrig över den som visas), rum +
// media-id:n i systemdata sg_snabbkort_<set> (admin skriver, alla läser – sg-snabbkort läser den före bild/-filerna). Går något fel
// tas det nyss uppladdade bort och det gamla står kvar; de gamla filerna tas bort först när den nya posten är skriven.
export async function spara(k, set, res) {
  const M = await import("./media.js"), h = k._hassLive || k._hass, pre = `snabbkort-${set}-${res.rum.modell || "x"}-${Date.now().toString(36)}-`, filer = {};
  let gamla = null;
  try {
    for (const [n, bl] of res.filer) filer[n] = await M.laddaUpp(h, "sgbild", bl, pre + n);
    await k._andra("sg_snabbkort_" + set, (v) => { gamla = v; return { skriv: { format: 1, modell: res.rum.modell, skapad: res.rum.skapad, rum: res.rum, filer } }; });
  } catch (e) { for (const m of Object.values(filer)) await M.taBort(h, m); throw e; }
  const nya = new Set(Object.values(filer));
  for (const m of Object.values((gamla && gamla.filer) || {})) if (!nya.has(m)) await M.taBort(h, m);
  return filer;
}

// SK-21c4: knappen "Uppdatera snabbkortets bild" (Inställningar → Skärm, admin): båda bildseten ritas och sparas i tur och ordning,
// stämplade med planens modell-id (så att foto: auto visar dem). Avbryts mellan bilderna; det som redan visas står kvar.
export async function uppdatera(k, o = {}) {
  const p = await fetch(new URL("../bild/snabbkort-plan.json", import.meta.url).href, { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  const ut = o.steg || (() => {});
  for (const [set, namn] of [["hus", "Huset"], ["tomt", "Tomten"]]) {
    const res = await rendera(k, set, { signal: o.signal, modell: (p && p.modell) || null, steg: (i, n, t) => ut(`${namn}: ritar bild ${i} av ${n} – ${t} …`) });
    if (o.signal && o.signal.aborted) throw new DOMException("Avbrutet", "AbortError");
    ut(`${namn}: sparar i HA …`);
    await spara(k, set, res);
  }
}

// Raden i Inställningar → Skärm → Snabbkortets bild (inst = fn/installningar.js). Förloppet (role=status) följer med mellan flikarna;
// stängs dialogen avbryts ritandet (installningar stang).
export function knapp(inst, el) {
  const lop = !!inst._sab;
  el.innerHTML = `<p class="fnom">Ritar om bilderna som snabbkortet visar (huset och tomten) ur 3D-modellen och sparar dem i HA. Tar en eller ett par minuter. Huset bakom rutan växlar mellan dag, kväll och tända rum medan bilderna ritas – riktiga lampor rörs inte.</p><div class="fnval"><button type="button" data-sk="snabb"${lop ? " disabled" : ""}>Uppdatera snabbkortets bild</button><button type="button" data-sk="stopp"${lop ? "" : " hidden"}>Avbryt</button></div><p class="fnom snabbst" role="status" aria-busy="${lop}"></p>`;
  el.querySelector(".snabbst").textContent = inst._snt || "";
  el.addEventListener("click", (e) => { const b = e.target.closest("button[data-sk]"); if (!b) return; if (b.dataset.sk === "stopp") { if (inst._sab) inst._sab.abort(); } else if (!inst._sab) kor(inst); });
}
async function kor(inst) {
  const sab = (inst._sab = new AbortController()), ui = (fokus) => {
    const b = inst.q('[data-sk="snabb"]'), s = inst.q('[data-sk="stopp"]'), p = inst.q(".snabbst");
    if (b) b.disabled = !!inst._sab; if (s) s.hidden = !inst._sab; if (p) { p.textContent = inst._snt; p.setAttribute("aria-busy", String(!!inst._sab)); }
    const f = fokus && (inst._sab ? s : b); if (f) f.focus();
  };
  inst._snt = "Förbereder …"; ui(true);
  try { await uppdatera(inst.k, { signal: sab.signal, steg: (t) => { inst._snt = t; ui(); } }); inst._snt = "Klart. Snabbkortet visar de nya bilderna när sidan laddas om."; }
  catch (x) {
    const av = x && x.name === "AbortError"; if (!av) console.error("sg-hus-3d: snabbkortets bild", x);
    inst._snt = av ? "Avbrutet. Bilder som inte hann sparas är som förut." : `Kunde inte uppdatera bilden (${(x && x.message) || "fel"}). Den förra bilden finns kvar.`;
  }
  const f = !!inst.inre && inst.inre.contains(inst.k.shadowRoot.activeElement); inst._sab = null; ui(f); inst.status(inst._snt);
}
