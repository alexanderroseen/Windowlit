// "Line up with the picture": the still image of a camera lies on the ground while its direction, tilt, field of view and height are changed, until the
// paths and the edges in the picture lie on those in the drawing. Or the same spots are tapped in the picture and in the drawing, and camera-fit.js works the values out. Fetched when the button under Position is pressed. Nothing is saved before Save.
import { THREE, axes, character, cloth, esc, geom, release, styleEl } from "../overview.js";
import { directionTo, towards, turn } from "./camera-aim.js";
import { APART, MOST as SPOTS, judged, landing, least, ray } from "./camera-fit.js";
import { indoors } from "./camera-coverage.js";
import { lengthText } from "./dimensions.js";
import { t as tr } from "./lang.js";

export { ray };
export const TILT = 20;   // degrees down, until somebody has lined the camera up
const RAD = Math.PI / 180, COLS = 32, ROWS = 48, MOST = 1280, CELL = 0.5, TOP = 64, LOW = 600, AWAY = 170;   // TOP: pixels of buttons over the house · LOW: a house lower than this has no room for the picture and the ground at once · AWAY: the panel with a small picture

/** The picture on the ground: { pos, uv, idx, edge }, or null when no part of it shows the ground nearer than far. ground(x, z): the height there. */
export function onGround(c, aspect, ground, far) {
  const base = c.height - ground(...c.modeKey); if (!(base > 0.05)) return null;
  const reach = (u, v) => { const [f, r, y] = ray(c, aspect, u, v); return y < -1e-6 ? base * Math.hypot(f, r) / -y : Infinity; };
  const spot = landing(c, Math.atan2(c.goal[1] - c.modeKey[1], c.goal[0] - c.modeKey[0]) / RAD, aspect, ground);
  const pos = [], uv = [], idx = [], columns = [];
  for (let i = 0; i <= COLS; i++) {
    const u = 2 * i / COLS - 1; if (reach(u, -1) > far) { columns.push(null); continue; }
    let lo = -1, hi = 1; if (reach(u, 1) <= far) lo = 1; else for (let n = 0; n < 24; n++) { const m = (lo + hi) / 2; if (reach(u, m) <= far) lo = m; else hi = m; }
    const first = pos.length / 3; columns.push(first);
    for (let j = 0; j <= ROWS; j++) { const v = -1 + (lo + 1) * j / ROWS; pos.push(...spot(u, v)); uv.push((u + 1) / 2, (v + 1) / 2); }
    const before = columns[i - 1]; if (before != null) for (let j = 0; j < ROWS; j++) idx.push(before + j, first + j, before + j + 1, first + j, first + j + 1, before + j + 1);
  }
  if (!idx.length) return null;
  const on = columns.filter((n) => n != null), edge = [...on, ...Array.from({ length: ROWS }, (_, j) => on.at(-1) + j + 1), ...on.slice(0, -1).reverse().map((n) => n + ROWS), ...Array.from({ length: ROWS - 1 }, (_, j) => on[0] + ROWS - 1 - j)];
  return { pos, uv, idx, edge };
}

/** The height of the ground, read once per half metre and evened out between: a slider asks for it a thousand times. */
export function evened(ground) {
  const seen = new Map(), at = (i, j) => { const n = i + "," + j; let v = seen.get(n); if (v === undefined) seen.set(n, (v = ground(i * CELL, j * CELL))); return v; };
  return (x, z) => { const i = Math.floor(x / CELL), j = Math.floor(z / CELL), p = x / CELL - i, q = z / CELL - j; return (at(i, j) * (1 - p) + at(i + 1, j) * p) * (1 - q) + (at(i, j + 1) * (1 - p) + at(i + 1, j + 1) * p) * q; };
}

const round = (v, n = 10) => Math.round(v * n) / n;
/** A direction in the plan as degrees of the compass, and back. */
export const toCompass = ({ N, O }, dir) => { const x = Math.cos(dir * RAD), z = Math.sin(dir * RAD); return ((Math.round(Math.atan2(x * O[0] + z * O[1], x * N[0] + z * N[1]) / RAD) % 360) + 360) % 360; };
export const fromCompass = ({ N, O }, deg) => { const s = Math.sin(deg * RAD), k = Math.cos(deg * RAD); return round(Math.atan2(N[1] * k + O[1] * s, N[0] * k + O[0] * s) / RAD); };

/** What can be changed: a camera that stands as a model in the house has its place and direction there, and one whose cone follows it has its direction from itself. */
export const fieldsOf = (c, follows) => [...(c.model || follows ? [] : ["dir"]), "tilt", "fov", ...(c.model ? [] : ["height"])];

/** The image, or null when there is none to show. */
const load = (src) => new Promise((ok) => { if (!src) return ok(null); const i = new Image(); i.onload = () => ok(i.naturalWidth && i.naturalHeight ? i : null); i.onerror = () => ok(null); i.src = src; });

/** The image as large as it is needed: { cv, map, aspect }. */
function drawn(i) {
  const w = i.naturalWidth, t = i.naturalHeight, s = Math.min(1, MOST / w), cv = Object.assign(cloth(), { width: Math.round(w * s), height: Math.round(t * s) }); cv.getContext("2d").drawImage(i, 0, 0, cv.width, cv.height);
  const map = character(cv); map.anisotropy = 4; return { cv, map, aspect: w / t };
}
/** The picture as something that lies in the house: paint(map) changes the image, lay(what onGround gives) the place. */
function sheet(map, opacity) {
  const mesh = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ map, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -4 }));
  const edge = new THREE.LineLoop(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0xefe4d0, toneMapped: false })), group = new THREE.Group(); group.name = "camera_picture";
  mesh.renderOrder = 22; edge.renderOrder = 23; mesh.frustumCulled = edge.frustumCulled = false; group.add(mesh, edge);
  return { group, paint(m) { mesh.material.map.dispose(); mesh.material.map = m; },
    lay(g) { mesh.geometry.dispose(); mesh.geometry = geom(g.pos, g.idx); mesh.geometry.setAttribute("uv", new THREE.Float32BufferAttribute(g.uv, 2)); edge.geometry.dispose(); edge.geometry = geom(g.edge.flatMap((i) => g.pos.slice(i * 3, i * 3 + 3))); } };
}
/** The height of the floor or the ground below the picture: { room, height(x, z) }. */
function below(k, c, ground) { const room = indoors(k, c) ? k._roomAt(c.modeKey[0], c.modeKey[1], c.height) : null; return { room, height: room ? () => (room.y || 0) + 0.03 : evened(ground) }; }

const RENEW = 10000;
/** The picture of a camera that has been lined up stays on the ground it covers, with a new still image every ten seconds. c(): the camera as it is turned now. picture(), ground, may() as below.
 *  fits(): is it still tilted as when it was lined up? done(why): it was taken away: "none" (no image), "tilted" or nothing. Gives back { end, check }. */
export function keep(k, { c, ground, picture, may, fits, done }) {
  const scene = k._scen, first = c(), { height } = below(k, first, ground); let over = false, busy = false, lying = null, clock = 0;
  const end = (why) => { if (over) return; over = true; clearInterval(clock); if (lying) release(lying.group); k._drawNow(); done(why); };
  const check = () => { if (!over) { if (k._scen !== scene || !may()) end(); else if (!fits()) end("tilted"); } return !over; };
  const renew = async () => {
    if (!check() || busy || document.hidden) return; busy = true;
    const before = c(), i = await load(picture()); busy = false; if (!check()) return;
    if (!i) { if (!lying) end("none"); return; }   // one that is missing now and then: the last one stays
    const now = c(); if (Math.abs(turn(directionTo(now.modeKey, now.goal) - directionTo(before.modeKey, before.goal))) > 1) return;   // it turned meanwhile, the next one is right
    const d = drawn(i), g = onGround(now, d.aspect, height, now.range); if (!g) { d.map.dispose(); return end("none"); }
    if (lying) lying.paint(d.map); else { lying = sheet(d.map, 0.92); scene.add(lying.group); }
    lying.lay(g); k._drawNow();
  };
  clock = setInterval(renew, RENEW); renew(); return { end, check };
}

const CSS = `.campic{position:absolute;left:50%;bottom:12px;transform:translateX(-50%);z-index:30;box-sizing:border-box;width:min(460px,calc(100% - 16px));display:grid;gap:6px;padding:8px 12px;border-radius:var(--sg-r-stor);background:var(--sg-bakgrund);border:1px solid var(--sg-kant-yta);color:var(--sg-text);font-size:var(--sg-fs)}
  .campic p{margin:0;overflow-wrap:anywhere}.campic>div{display:flex;flex-wrap:wrap;gap:6px;align-items:center}
  .campic button{min-height:44px;min-width:44px;flex:1 1 auto;padding:0 8px;font:inherit;border:1px solid var(--sg-kant);border-radius:var(--sg-r);background:var(--sg-kontroll);color:var(--sg-text);cursor:pointer}
  .campic button[aria-pressed=true]{background:var(--sg-aktiv);color:var(--sg-aktiv-text);border-color:var(--sg-aktiv)}.campic button:disabled{opacity:.6}
  .campic .cp-s{flex-wrap:nowrap}.campic .cp-s button{flex:0 0 44px;font-size:1.3em}.campic input{flex:1 1 auto;min-width:0;height:44px;margin:0;accent-color:var(--sg-aktiv)}.campic output{flex:0 0 4.2em;text-align:end;font-variant-numeric:tabular-nums}
  .campic [hidden]{display:none!important}.campic .cp-p{position:relative;flex:0 1 auto;margin:0 auto;padding:0;min-width:0;line-height:0;overflow:hidden;cursor:crosshair;touch-action:manipulation}.campic .cp-p canvas{position:static;display:block;width:auto;height:auto;max-width:100%;max-height:270px;touch-action:manipulation}
  .campic .cp-p i{position:absolute;box-sizing:border-box;width:22px;height:22px;margin:-11px 0 0 -11px;border-radius:50%;border:2px solid #fff;outline:1px solid #000;background:#00000073;color:#fff;font:700 12px/18px sans-serif;text-align:center;pointer-events:none}
  .campic.cp-low .cp-p canvas{max-height:190px}.campic.cp-away{grid-template-columns:auto 1fr}.campic.cp-away>div{grid-column:1/-1}.campic.cp-away>.cp-b{grid-column:1;grid-row:1}.campic.cp-away>p{grid-column:2;grid-row:1;align-self:center}
  .campic.cp-away .cp-p canvas{max-height:72px;max-width:128px}.campic.cp-away .cp-p i:not(.cp-now){display:none}
  .campic :focus-visible{outline:3px solid var(--sg-fokus);outline-offset:2px}`;

/** A spot on the ground with its number, as large on the screen however far away it is. */
function numbered(n, [x, y, z]) {
  const cv = cloth(64), g = cv.getContext("2d"); g.beginPath(); g.arc(32, 32, 28, 0, 7); g.fillStyle = "#000000b3"; g.fill(); g.lineWidth = 5; g.strokeStyle = "#fff"; g.stroke();
  g.fillStyle = "#fff"; g.font = "700 34px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(String(n), 32, 34);
  const o = new THREE.Points(geom([x, y, z]), new THREE.PointsMaterial({ map: character(cv), size: 26, sizeAttenuation: false, transparent: true, depthTest: false, depthWrite: false, toneMapped: false })); o.renderOrder = 24; o.frustumCulled = false; return o;
}

/** Lays the picture on the ground and shows the controls. c: the camera as it is turned now. picture(): the address of a new still image, or null.
 *  ground(x, z): the height outdoors. may(): may it still be seen here? save(values): a promise, true when it was saved. Gives back { end, check }. */
export function begin(k, { c, follows, ground, picture, may, save, done }) {
  const h = () => k._hassLive || k._hass, T = (s, o) => tr(h(), s, o), north = axes(k), scene = k._scen, bar = document.createElement("div"), fields = fieldsOf(c, follows), LEAST = least(fields);
  const { room, height } = below(k, c, ground), foot = height(c.modeKey[0], c.modeKey[1]) - (room ? 0.03 : 0.06);
  const now = { ...c, tilt: c.tilt ?? TILT }, far = Math.max(12, c.range * 1.5);
  const F = {
    dir: { text: "Direction", lo: 0, hi: 359, step: 1, turns: true, read: () => toCompass(north, directionTo(now.modeKey, now.goal)), put: (v) => { now.goal = towards(now, fromCompass(north, v)).goal; }, say: (v) => `${v}°` },
    tilt: { text: "Tilt", lo: -10, hi: 89, step: 1, read: () => now.tilt, put: (v) => { now.tilt = v; }, say: (v) => `${v}°` },
    fov: { text: "Field of view", lo: 20, hi: 180, step: 1, read: () => now.fov, put: (v) => { now.fov = v; }, say: (v) => `${v}°` },
    height: { text: "Height", lo: 0.3, hi: Math.max(0.4, Math.min(8, round(8 - foot))), step: 0.1, read: () => round(now.height - foot), put: (v) => { now.height = Math.min(8, Math.max(0.2, round(v + foot, 100))); }, say: (v) => lengthText(h(), v) },
  };
  let field = fields[0], lying = null, aspect = 16 / 9, over = false, busy = false, nr = 0, start = null, half = null, spots = [], taken = true, off = 0, adding = false, why = "", stray = 0;   // start: the values before the first spot · half: a spot tapped in the picture only · adding: the picture is wanted large again
  const marks = new THREE.Group(); scene.add(marks);
  const say = (s, o) => { bar.querySelector("p").textContent = T(s, o); };
  const draw = () => {
    if (!lying) return;
    const g = onGround(now, aspect, height, far); lying.group.visible = !!g && !(start && (half || spots.length < LEAST || !taken));
    if (g) lying.lay(g);
    if (start) tell(); else say(g ? (fields.includes("dir") ? "Change the values until the picture lies on the drawing. Tap the ground to turn the camera there." : "Change the values until the picture lies on the drawing.") : "The camera looks above the ground. Tilt it down.");
    k._drawNow();
  };
  const tell = () => {
    const n = spots.length, full = n >= SPOTS;
    if (half) return say("Now tap the same spot in the drawing.");
    if (n < LEAST) return n ? say("{n} of {m} spots. Tap the next one in the picture.", { n, m: LEAST }) : say("Tap a spot on the ground in the picture that is also in the drawing, such as the corner of a path.");
    if (why === "unsure") return full ? say("The spots still say too little. Undo some and choose others that are further apart.") : say("The spots say too little yet. Add one far from the others.");
    if (why) return stray ? say("Spot {n} does not fit with the others.", { n: stray }) : full ? say("The spots do not agree. Undo those that may be wrong.") : say("The spots do not agree yet. Add one more, or undo one that is wrong.");
    const d = lengthText(h(), Math.max(0.1, round(off))); return full ? say("The spots fit within {d}. Save if the picture fits.", { d }) : say("The spots fit within {d}. Save if the picture fits, or add a spot for a closer fit.", { d });
  };
  // The values that the spots give, always worked out from those before the first spot.
  const work = () => {
    Object.assign(now, start, { goal: [...start.goal] }); taken = true; why = ""; stray = 0;
    if (spots.length >= LEAST) {
      const r = judged({ ...now, dir: directionTo(now.modeKey, now.goal) }, spots, { fields, aspect, ground: height, limits: { tilt: [F.tilt.lo, F.tilt.hi], fov: [F.fov.lo, F.fov.hi], height: [F.height.lo + foot, F.height.hi + foot] } });
      taken = !!r.values; off = r.off; why = r.why || ""; stray = r.nr || 0;
      if (taken) { const { dir, ...rest } = r.values; if (dir != null) now.goal = towards(now, dir).goal; for (const [f, v] of Object.entries(rest)) now[f] = round(v, f === "height" ? 100 : 10); }
    }
    marked();
  };
  const marked = () => {
    const box = bar.querySelector(".cp-p"); box.querySelectorAll("i").forEach((i) => i.remove());
    [...spots, ...(half ? [half] : [])].forEach((s, n) => { const i = document.createElement("i"); i.textContent = n + 1; if (s === half) i.className = "cp-now"; i.style.left = (s.u + 1) * 50 + "%"; i.style.top = (1 - s.v) * 50 + "%"; box.append(i); });
    for (const o of [...marks.children]) release(o); spots.forEach((s, n) => marks.add(numbered(n + 1, [s.x, height(s.x, s.z), s.z])));
    const low = !!start && (k._frame_el.clientHeight || LOW) < LOW, done3 = spots.length >= LEAST, away = low && (!!half || (done3 && !adding));
    bar.classList.toggle("cp-low", low); bar.classList.toggle("cp-away", away); box.setAttribute("aria-label", T(away ? "Show the picture larger" : "The picture from {a}", { a: c.nameLabel }));
    for (const [a, on] of [["add", away && !half && spots.length < SPOTS], ["values", !half], ["save", !half]]) bar.querySelector(`[data-a="${a}"]`).hidden = !(a === "save" ? !start || on : start && on);
    bar.querySelector('[data-a="undo"]').textContent = stray && !half ? T("Remove spot {n}", { n: stray }) : T("Undo"); bar.querySelector('[data-a="undo"]').disabled = !spots.length && !half; bar.querySelector('[data-a="save"]').disabled = !lying || (!!start && (!!half || spots.length < LEAST || !taken)); draw();
  };
  // From the values to the spots and back. The values that the spots gave stay.
  const pointing = (on) => {
    if (on) { start = { goal: [...now.goal], tilt: now.tilt, fov: now.fov, height: now.height }; } else { if (!taken || spots.length < LEAST) Object.assign(now, start); start = null; }
    half = null; adding = false; spots = []; taken = true; why = ""; stray = 0; for (const e of bar.querySelectorAll("[data-in]")) e.hidden = (e.dataset.in === "spots") !== on;
    marked(); show(); above(); bar.focus({ preventScroll: true });
  };
  const show = () => {
    const f = F[field], v = f.read(), i = bar.querySelector("input"), o = bar.querySelector("output");
    for (const b of bar.querySelectorAll("[data-f]")) b.setAttribute("aria-pressed", String(b.dataset.f === field));
    Object.assign(i, { min: f.lo, max: f.hi, step: f.step }); i.value = v; i.setAttribute("aria-label", T(f.text)); i.setAttribute("aria-valuetext", f.say(v)); o.textContent = f.say(v);
    for (const b of bar.querySelectorAll("[data-d]")) b.setAttribute("aria-label", `${T(f.text)}: ${T(b.dataset.d === "1" ? "More" : "Less")}`);
  };
  const put = (v) => { const f = F[field]; f.put(f.turns ? ((v % 360) + 360) % 360 : Math.min(f.hi, Math.max(f.lo, round(v)))); show(); draw(); };
  const fetchPicture = async () => {
    const mine = ++nr, src = picture(); say("Fetching the picture…");
    const i = await load(src); if (over || mine !== nr || !may()) return; if (!i) return say("No image from {a} right now.", { a: c.nameLabel });
    const d = drawn(i), old = bar.querySelector(".cp-p canvas"); if (old) old.replaceWith(d.cv); else bar.querySelector(".cp-p").prepend(d.cv);
    aspect = d.aspect; if (lying) lying.paint(d.map); else { lying = sheet(d.map, 0.78); scene.add(lying.group); }
    bar.querySelector('[data-a="save"]').disabled = bar.querySelector('[data-a="spots"]').disabled = false; draw();
  };
  const hook = (e) => {
    if (!check()) return false;
    const p = k._groundPoint(e, room ? room.y || 0 : undefined); if (!p || busy) return true;
    if (start) {
      if (!half) { if (spots.length < SPOTS) say("Tap the spot in the picture first."); return true; }
      if (spots.some((s) => Math.hypot(s.x - p.x, s.z - p.z) < APART)) { say("Choose a spot at least {d} from the others.", { d: lengthText(h(), APART) }); return true; }
      spots.push({ ...half, x: p.x, z: p.z }); half = null; adding = false; work(); return true;
    }
    if (!fields.includes("dir")) return true;
    if (Math.hypot(p.x - now.modeKey[0], p.z - now.modeKey[1]) > 0.3) { field = "dir"; put(toCompass(north, directionTo(now.modeKey, [p.x, p.z]))); }
    return true;
  };
  function end() {
    if (over) return; over = true; if (k._pressHook === hook) k._pressHook = null;
    const focus = bar.contains(k.shadowRoot?.activeElement); if (lying) release(lying.group); release(marks); bar.remove(); k._drawNow(); done(focus);
  }
  function check() { if (!over && (k._scen !== scene || !may())) end(); return !over; }

  bar.className = "campic"; bar.tabIndex = -1; bar.setAttribute("role", "group"); bar.setAttribute("aria-label", T("Line up {a} with its picture", { a: c.nameLabel }));
  bar.innerHTML = `<p role="status"></p><div data-in="values">${fields.map((f) => `<button type="button" data-f="${f}">${esc(T(F[f].text))}</button>`).join("")}</div>
    <div class="cp-s" data-in="values"><button type="button" data-d="-1" aria-label="${esc(T("Less"))}">−</button><input type="range" aria-label="${esc(T(F[field].text))}"><button type="button" data-d="1" aria-label="${esc(T("More"))}">+</button><output aria-live="off"></output></div>
    <div class="cp-b" data-in="spots" hidden><button type="button" class="cp-p" data-a="spot" aria-label="${esc(T("The picture from {a}", { a: c.nameLabel }))}"></button></div>
    <div data-in="values"><button type="button" data-a="spots" disabled>${esc(T("Tap the same spots instead"))}</button></div>
    <div><button type="button" data-a="undo" data-in="spots" hidden disabled>${esc(T("Undo"))}</button><button type="button" data-a="add" hidden>${esc(T("Add a spot"))}</button><button type="button" data-a="values" data-in="spots" hidden>${esc(T("Change the values"))}</button><button type="button" data-a="save" disabled>${esc(T("Save"))}</button><button type="button" data-a="new" data-in="values">${esc(T("New picture"))}</button><button type="button" data-a="end">${esc(T("Cancel"))}</button></div>`;
  bar.append(styleEl(CSS));
  bar.addEventListener("input", (e) => { if (e.target.type === "range" && !busy) put(Number(e.target.value)); });
  bar.addEventListener("keydown", (e) => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); end(); } });
  bar.addEventListener("click", async (e) => {
    const b = e.target.closest("button"); if (!b || busy || !check()) return;
    if (b.dataset.f) { field = b.dataset.f; return show(); }
    if (b.dataset.d) return put(F[field].read() + Number(b.dataset.d) * F[field].step);
    if (b.dataset.a === "end") return end();
    if (b.dataset.a === "new") return fetchPicture();
    if (b.dataset.a === "spots" || b.dataset.a === "values") return pointing(b.dataset.a === "spots");
    if (b.dataset.a === "undo") { if (half) half = null; else if (stray) spots.splice(stray - 1, 1); else spots.pop(); adding = false; return work(); }
    if (b.dataset.a === "add" || (b.dataset.a === "spot" && bar.classList.contains("cp-away"))) { if (spots.length >= SPOTS) return; half = null; adding = true; marked(); return bar.focus({ preventScroll: true }); }
    if (b.dataset.a === "spot") {
      if (!e.detail) return say("With the keyboard: choose Change the values.");
      if (!half && spots.length >= SPOTS) return;
      const q = b.querySelector("canvas").getBoundingClientRect(), u = (e.clientX - q.left) / q.width * 2 - 1, v = 1 - (e.clientY - q.top) / q.height * 2;
      if (Math.abs(u) <= 1 && Math.abs(v) <= 1) { half = { u, v }; marked(); } return;
    }
    busy = true; b.disabled = true;
    const ok = await save({ tilt: now.tilt, fov: now.fov, ...(fields.includes("dir") ? { goal: now.goal.map((v) => round(v, 100)) } : {}), ...(fields.includes("height") ? { height: now.height } : {}) }, say);
    busy = false; b.disabled = false; if (ok) end();
  });
  // From above, with the way the camera looks upwards as in the picture. What it sees fills what is left between the buttons at the top and the controls.
  function above() {
    if (!k._fly) return;
    const [x, z] = now.modeKey, a = directionTo(now.modeKey, now.goal) * RAD, all = k._frame_el.clientHeight || 1, low = ((start && all < LOW ? AWAY : bar.offsetHeight) + 12) / all, free = Math.max(0.25, 1 - low - TOP / all);
    const tall = Math.min(40, now.range / free), d = tall * (0.5 - low), up = tall / 2 / Math.tan(k._cam.fov * RAD / 2), goal = new THREE.Vector3(x + Math.cos(a) * d, foot, z + Math.sin(a) * d);
    k._fly(goal, new THREE.Vector3(goal.x - Math.cos(a) * up * 0.02, foot + up, goal.z - Math.sin(a) * up * 0.02));
  }
  k._frame_el.append(bar); k._pressHook = hook; show(); fetchPicture(); bar.focus({ preventScroll: true }); above();
  return { end, check };
}
