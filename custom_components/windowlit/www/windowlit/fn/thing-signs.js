import { offline } from "./contact-state.js";
/* The signs above things that work: a small round plate with a figure in it, turned towards the viewer. What a state means is in fn/item-state.js.
   Every sign has an outline of its own, so that it can be told apart without its colour, and the same is said in words when the thing is tapped.
   One draw call for each sign that is shown, and none for a thing at rest. Nothing moves: a sign is drawn when the state changes. */
import { isPot, plantReadings } from "./indoor-plant.js";
import { THREE, esc, heedSign, release, signsMade, tagSign } from "../overview.js";
import { phHtml } from "./icons.js";
import { linked } from "./inred-ha.js";
import { cardOf, houseCar, timeText, workOf, workState, workText } from "./item-state.js";
import { HANGS_HIGH } from "./kit.js";
import { t } from "./lang.js";
import { updateTub } from "./tub.js";

const { PI, sin, cos } = Math, DARK = 0x1d1a17, CREAM = 0xefe4d0, WARM = 0xf5b06a, COLD = 0xa9d3ee, RED = 0xc93a26;
const arc = (x, y, r, a, b, n = 16) => Array.from({ length: n + 1 }, (_, k) => { const v = (a + (b - a) * k / n) * PI / 180; return [x + r * cos(v), y + r * sin(v)]; });
const DROP = (x, y, r) => [[x, y + 2.1 * r], ...arc(x, y, r, 35, -215, 18)];
/* The figures: fill(colour, outline seen from its first point) and line(colour, points, width). The plate is 1 high. */
const FIGURE = {
  run: ({ fill, line }) => { line(CREAM, arc(0, 0, 0.23, 60, -210, 22), 0.07); fill(CREAM, [[0.02, 0.33], [0.3, 0.27], [0.1, 0.07]]); },
  done: ({ line }) => line(DARK, [[-0.22, 0], [-0.06, -0.17], [0.24, 0.18]], 0.1),
  heat: ({ line }) => { for (const x of [-0.18, 0, 0.18]) line(WARM, Array.from({ length: 13 }, (_, k) => [x + 0.045 * sin(k * PI / 6), -0.24 + 0.04 * k]), 0.06); },
  cool: ({ line }) => { for (const v of [30, 90, 150, 210, 270, 330]) { const at = (r, w) => [r * cos((v + w) * PI / 180), r * sin((v + w) * PI / 180)]; line(COLD, [[0, 0], at(0.29, 0)], 0.045); line(COLD, [at(0.28, 24), at(0.17, 0), at(0.28, -24)], 0.04); } },
  air: ({ fill }) => { for (const v of [90, 210, 330]) fill(CREAM, [[0, 0], ...arc(0.16 * cos(v * PI / 180), 0.16 * sin(v * PI / 180), 0.13, v - 150, v + 80, 12)]); fill(CREAM, arc(0, 0, 0.05, 0, 360, 10)); },
  play: ({ fill, line }) => { fill(CREAM, arc(-0.09, -0.18, 0.12, 0, 360, 16)); line(CREAM, [[0.01, -0.18], [0.01, 0.27], [0.19, 0.17], [0.19, 0.02]], 0.055); },
  print: ({ line, box }) => { box(CREAM, -0.14, 0.12, 0.14, 0.31); box(CREAM, -0.29, -0.13, 0.29, 0.08); box(DARK, -0.18, -0.31, 0.18, -0.04); box(CREAM, -0.14, -0.31, 0.14, -0.08); for (const y of [-0.15, -0.23]) line(DARK, [[-0.08, y], [0.08, y]], 0.035); },
  dry: ({ fill, line }) => { fill(COLD, DROP(-0.09, -0.06, 0.13)); line(CREAM, [[0.2, 0.2], [0.2, -0.16]], 0.05); fill(CREAM, [[0.1, -0.1], [0.3, -0.1], [0.2, -0.25]]); },
};
/* The digits, the degree sign and the arrow as lines, 0.5 high from the foot. [width, line, line …] */
const round = (x, y, rx, ry, a, b, n = 12) => Array.from({ length: n + 1 }, (_, k) => { const v = (a + (b - a) * k / n) * PI / 180; return [x + rx * cos(v), y + ry * sin(v)]; });
const SIX = [[[0.22, 0.5], [0.08, 0.32], ...round(0.15, 0.15, 0.14, 0.15, 160, 520, 16)]];
const GLYPH = {
  0: [0.3, round(0.15, 0.25, 0.14, 0.25, 0, 360, 18)], 1: [0.2, [[0.02, 0.39], [0.14, 0.5], [0.14, 0]]], 2: [0.3, [...round(0.15, 0.36, 0.14, 0.14, 165, -35), [0.01, 0], [0.29, 0]]],
  3: [0.3, [...round(0.14, 0.375, 0.125, 0.125, 150, -80), ...round(0.14, 0.13, 0.145, 0.13, 80, -150)]], 4: [0.3, [[0.21, 0], [0.21, 0.5], [0.01, 0.15], [0.3, 0.15]]], 5: [0.3, [[0.27, 0.5], [0.06, 0.5], [0.03, 0.27], ...round(0.14, 0.16, 0.15, 0.16, 125, -150)]],
  6: [0.3, ...SIX], 7: [0.3, [[0.01, 0.5], [0.29, 0.5], [0.1, 0]]], 8: [0.3, round(0.15, 0.375, 0.115, 0.125, 0, 360), round(0.15, 0.13, 0.14, 0.13, 0, 360)], 9: [0.3, ...SIX.map((l) => l.map(([x, y]) => [0.3 - x, 0.5 - y]))],
  "-": [0.24, [[0.02, 0.25], [0.22, 0.25]]], "°": [0.14, round(0.07, 0.43, 0.055, 0.055, 0, 360, 10)], ">": [0.38, [[0.03, 0.25], [0.34, 0.25]], [[0.23, 0.36], [0.34, 0.25], [0.23, 0.14]]],
};
const GAP = 0.1, wide = (text) => [...text].reduce((w, x) => w + GLYPH[x][0] + GAP, -GAP);
/** The triangles of a sign: { p: [x, y, …], c: [colour for each point] }, later ones on top. The plate goes from -0.5 to 0.5, and a plate with degrees is wider. level: 0 to 1, for a battery. text: the degrees, 39° or 37>39°. */
export function signShape(sign, level = 0, text = "") {
  const p = [], c = [], tri = (colour, ...q) => { for (const [x, y] of q) { p.push(x, y); c.push(colour); } };
  const fill = (colour, l) => { for (let k = 1; k < l.length - 1; k++) tri(colour, l[0], l[k], l[k + 1]); }, box = (colour, x1, y1, x2, y2) => fill(colour, [[x1, y1], [x2, y1], [x2, y2], [x1, y2]]);
  const line = (colour, l, w) => l.forEach((a, k) => {
    fill(colour, arc(...a, w / 2, 0, 360, 8)); const b = l[k + 1]; if (!b) return;
    const n = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, u = (b[1] - a[1]) / n * w / 2, v = (b[0] - a[0]) / n * w / 2; fill(colour, [[a[0] + u, a[1] - v], [b[0] + u, b[1] - v], [b[0] - u, b[1] + v], [a[0] - u, a[1] + v]]);
  });
  if (sign === "leak" || sign === "error") {   // a warning triangle, so that it is not taken for a machine at work
    const plate = (colour, r) => fill(colour, [90, 210, 330].flatMap((v) => arc((0.56 - 0.14) * cos(v * PI / 180), (0.56 - 0.14) * sin(v * PI / 180) - 0.1, r, v - 60, v + 60, 6)));
    plate(CREAM, 0.14); plate(sign === "leak" ? RED : DARK, 0.1); if (sign === "leak") fill(CREAM, DROP(0, -0.16, 0.14)); else { line(WARM, [[0, 0.14], [0, -0.08]], 0.1); fill(WARM, arc(0, -0.24, 0.06, 0, 360, 12)); }
  } else if (sign === "level") {   // a battery lying down, filled from the left
    box(CREAM, -0.5, -0.25, 0.43, 0.25); box(CREAM, 0.43, -0.1, 0.5, 0.1); box(DARK, -0.45, -0.2, 0.38, 0.2); if (level > 0) box(CREAM, -0.41, -0.16, -0.41 + 0.75 * level, 0.16);
  } else if (text) {   // degrees in a long plate, with the figure for heat first while it heats
    const heat = sign === "warming" ? 0.62 : 0, half = (wide(text) + heat) / 2, plate = (colour, r) => fill(colour, [...arc(half, 0, r, -90, 90, 16), ...arc(-half, 0, r, 90, 270, 16)]);
    plate(CREAM, 0.5); plate(DARK, 0.46); if (heat) for (const x of [-0.16, 0, 0.16]) line(WARM, Array.from({ length: 9 }, (_, k) => [x + 0.19 - half + 0.04 * sin(k * PI / 4), -0.24 + 0.06 * k]), 0.06);
    let x = heat - half; for (const g of text) { const [w, ...lines] = GLYPH[g]; for (const l of lines) line(g === ">" ? WARM : CREAM, l.map(([u, v]) => [x + u, v - 0.25]), 0.075); x += w + GAP; }
  } else {
    fill(CREAM, arc(0, 0, 0.5, 0, 360, 36)); if (sign !== "done") fill(DARK, arc(0, 0, 0.46, 0, 360, 36));
    FIGURE[sign]({ fill, line, box });
  }
  return { p, c };
}

/* The height of a sign in metres, near by. Further away it keeps a part of the height of the picture, but never grows to more than the last number. */
const SIZE = [0.26, 0.026, 0.6], LEAK = [0.36, 0.05, 3];
/* How high a part of the home the picture may show, in metres, for degrees that only are said near by. */
const NEAR_BY = 9;
function build(sign, level, text) {
  const { p, c } = signShape(sign, level, text), g = new THREE.BufferGeometry(), rgb = new THREE.Color(), leak = sign === "leak", [near, part, most] = leak ? LEAK : SIZE;
  g.setAttribute("position", new THREE.Float32BufferAttribute(Array.from({ length: p.length / 2 }, (_, k) => [p[2 * k], p[2 * k + 1], 0]).flat(), 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(c.flatMap((hex) => rgb.setHex(hex).toArray()), 3));
  // a leak is seen through the furniture and the walls in front of it
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true, depthWrite: false, depthTest: !leak, side: THREE.DoubleSide, forceSinglePass: true })), at = new THREE.Vector3();   // one pass: with two, the figures that are wound the other way lie under the plate
  m.name = "thing_sign"; m.raycast = () => {}; m.renderOrder = leak ? 34 : 22; m.frustumCulled = false;
  m.onBeforeRender = (r, s, cam) => {
    const h = cam.isPerspectiveCamera ? cam.position.distanceTo(m.getWorldPosition(at)) * Math.tan(cam.fov * PI / 360) * 2 : 15;
    m.quaternion.copy(cam.quaternion); m.scale.setScalar(sign === "degrees" && h > NEAR_BY ? 1e-6 : Math.min(most, Math.max(near, h * part))); m.updateMatrixWorld();
  };
  return m;
}

/** Shows, changes or takes away the sign of a thing. item: with ent. Returns true when something changed. */
export function updateSign(k, id, item) {
  const meshes = (k._meshPerName || {})[id] || [], on = meshes.find((m) => !m.userData.r) || meshes[0]; if (!on) return false;
  const { sign, level = 0, from, to } = offline(k._hass) ? { sign: "" } : isPot(item.type)
    ? { sign: plantReadings(k._hass, item, e => !e || !k._hides?.(e)).dry ? "dry" : "" }
    : workState(item.type, k._stat(item.ent), undefined, k._hass), text = /^(warming|degrees)$/.test(sign) ? `${from}${to === undefined ? "" : `>${to}`}°` : "", step = Math.ceil(level * 10 - 0.5) / 10, key = sign && `${sign} ${text || step}`, old = on.userData.sign;
  const tub = workOf(item.type) === "bath" && updateTub(k, on, item);
  if ((old?.userData.key || "") === key) return tub;
  if (old) { release(old); delete on.userData.sign; }
  if (!key) return true;
  const box = new THREE.Box3(); for (const m of meshes) { m.geometry.boundingBox || m.geometry.computeBoundingBox(); box.union(m.geometry.boundingBox); }
  const m = build(sign, step, text), turn = (item.aimDir || 0) * PI / 180, d = item.m[1] / 100, tall = workOf(item.type) === "fire" && box.max.y - box.min.y > 1.9, out = tall ? d / 2 + 0.16 : d < 0.4 && item.m[0] > 1.5 * item.m[1] ? d / 2 + 0.12 : 0, low = HANGS_HIGH.has(item.type);   // in front of what is flat, so that the wall behind does not cut it, and of a stove up to the ceiling; below what hangs under the ceiling
  box.getCenter(m.position);
  if (item.type === "kitchenRow") {
    const width = item.m[0] / 100, left = width * (1 / Math.max(1, Math.round(width / 0.6)) - 1) / 2;
    m.position.x += left * cos(turn) + d / 2 * sin(turn);
    m.position.z += -left * sin(turn) + d / 2 * cos(turn);
  }
  m.position.x += out * sin(turn); m.position.z += out * cos(turn); m.position.y = tall ? box.min.y + 1.7 : low ? box.min.y - 0.18 : box.max.y + (sign === "leak" ? 0.3 : 0.18);
  m.userData.key = key; m.userData.ent = item.ent; if (sign !== "leak" && sign !== "error") tagSign(m, "work", id); else heedSign(m);   // a warning is never hidden
  on.userData.sign = m; on.add(m); return true;
}

const FINGER = 22, FRONT = 0.4;   // pixels from the middle of a sign that a finger always hits, and metres that the thing itself may lie in front of it
/** The entity of the sign that is tapped, or null. A sign behind a wall is not seen, so it cannot be tapped either. */
export function pickSign(k, e) {
  if (!k._cam || !k._scen) return null;
  const r = k._canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, v = new THREE.Vector3(); let best = null, near = Infinity;
  for (const m of signsMade()) {
    if (m.name !== "thing_sign" || !m.userData.ent) continue;
    let top = m; while (top.visible && top.parent) top = top.parent; if (top !== k._scen || !top.visible) continue;
    const far = m.getWorldPosition(v).distanceTo(k._cam.position); v.project(k._cam); if (v.z > 1 || v.z < -1 || m.scale.y < 1e-3) continue;
    const half = m.scale.y / 2 * r.height / (2 * Math.tan(k._cam.fov * PI / 360) * far) * (k._cam.zoom || 1), d = Math.hypot((v.x + 1) / 2 * r.width - x, (1 - v.y) / 2 * r.height - y);
    if (d <= Math.max(FINGER, half) && d < near) { near = d; best = { ent: m.userData.ent, far, through: !m.material.depthTest }; }
  }
  if (!best) return null; const house = best.through ? null : k._pickUp(e); return house && house.distance < best.far - FRONT ? null : best.ent;
}

/** What is placed in the drawing and connected to this entity: the first that a tap can tell something about. */
export const thingOf = (k, ent) => Object.values({ ...k._data?.planItems, ...k._fmStorage }).map(linked).find((f) => f.ent === ent && cardOf(f.type, f.ent)) || houseCar(k, ent);
/** The panel of a thing, the same for every kind: its name, how it is, the values, the buttons, and More info. rows and under: html. */
export const panelHtml = (h, { name, ent, state, rows = "", under = "", info = true }) => `${phHtml(esc(name))}
      <div class="vx"><dl><dt>${esc(t(h, "State"))}</dt><dd role="status" data-thing="${esc(ent)}">${esc(state)}</dd>${rows}</dl></div>${under}
      ${info ? `<button type="button" class="alla" data-act="info" data-e="${esc(ent)}" data-key="ti">${esc(t(h, "More info"))}</button>` : ""}`;
/** What a thing is doing, in words, when it is tapped and its device has nothing more to say (fn/thing-card.js). False when the entity belongs to nothing that works. */
export function showThing(k, ent) {
  const f = thingOf(k, ent), left = !!f && timeText(k._hass, f.type, k._stat(ent)); if (!f || !k._panel || !(left || workOf(f.type))) return false;
  const h = k._hass; k._closePanel(false); k._panel.setAttribute("aria-label", f.nameLabel);
  k._panel.innerHTML = panelHtml(h, { name: f.type === "kitchenRow" ? t(h, "Dishwasher") : f.nameLabel, ent, state: workText(h, f.type, k._stat(ent)) });
  clearInterval(k._thingT); if (left) k._thingT = setInterval(() => updateThing(k), 10e3);   // the minutes go on also when nothing in the home changes
  k._panel.hidden = false; k._panel.querySelector(".x")?.focus({ preventScroll: true }); return true;
}
/** Keeps the words up to date while the panel is open. */
export function updateThing(k) {
  if (k._thingCard?.()) return;   // a card with values keeps itself up to date
  const dd = k._panel && !k._panel.hidden && k._panel.querySelector?.("[data-thing]"), f = dd && thingOf(k, dd.dataset.thing); if (!f) { clearInterval(k._thingT); return; }
  const text = workText(k._hass, f.type, k._stat(f.ent)); if (dd.textContent !== text) dd.textContent = text;
}
