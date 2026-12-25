/* The signs above things that work: a small round plate with a figure in it, turned towards the viewer. What a state means is in fn/item-state.js.
   Every sign has an outline of its own, so that it can be told apart without its colour, and the same is said in words when the thing is tapped.
   One draw call for each sign that is shown, and none for a thing at rest. Nothing moves: a sign is drawn when the state changes. */
import { THREE, esc, release, tagSign } from "../overview.js";
import { phHtml } from "./icons.js";
import { linked } from "./inred-ha.js";
import { hasTime, timeText, workOf, workState, workText } from "./item-state.js";
import { HANGS_HIGH } from "./kit.js";
import { t } from "./lang.js";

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
/** The triangles of a sign: { p: [x, y, …], c: [colour for each point] }, later ones on top. The plate goes from -0.5 to 0.5. level: 0 to 1, for a battery. */
export function signShape(sign, level = 0) {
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
  } else {
    fill(CREAM, arc(0, 0, 0.5, 0, 360, 36)); if (sign !== "done") fill(DARK, arc(0, 0, 0.46, 0, 360, 36));
    FIGURE[sign]({ fill, line, box });
  }
  return { p, c };
}

/* The height of a sign in metres, near by. Further away it keeps a part of the height of the picture, but never grows to more than the last number. */
const SIZE = [0.26, 0.026, 0.6], LEAK = [0.36, 0.05, 3];
function build(sign, level) {
  const { p, c } = signShape(sign, level), g = new THREE.BufferGeometry(), rgb = new THREE.Color(), leak = sign === "leak", [near, part, most] = leak ? LEAK : SIZE;
  g.setAttribute("position", new THREE.Float32BufferAttribute(Array.from({ length: p.length / 2 }, (_, k) => [p[2 * k], p[2 * k + 1], 0]).flat(), 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(c.flatMap((hex) => rgb.setHex(hex).toArray()), 3));
  // a leak is seen through the furniture and the walls in front of it
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true, depthWrite: false, depthTest: !leak, side: THREE.DoubleSide, forceSinglePass: true })), at = new THREE.Vector3();   // one pass: with two, the figures that are wound the other way lie under the plate
  m.name = "thing_sign"; m.raycast = () => {}; m.renderOrder = leak ? 34 : 22; m.frustumCulled = false;
  m.onBeforeRender = (r, s, cam) => {
    const h = cam.isPerspectiveCamera ? cam.position.distanceTo(m.getWorldPosition(at)) * Math.tan(cam.fov * PI / 360) * 2 : 15;
    m.quaternion.copy(cam.quaternion); m.scale.setScalar(Math.min(most, Math.max(near, h * part))); m.updateMatrixWorld();
  };
  return m;
}

/** Shows, changes or takes away the sign of a thing. item: with ent. Returns true when something changed. */
export function updateSign(k, id, item) {
  const meshes = (k._meshPerName || {})[id] || [], on = meshes.find((m) => !m.userData.r) || meshes[0]; if (!on) return false;
  const { sign, level = 0 } = workState(item.type, k._stat(item.ent), undefined, k._hass), step = Math.ceil(level * 10 - 0.5) / 10, key = sign && `${sign} ${step}`, old = on.userData.sign;
  if ((old?.userData.key || "") === key) return false;
  if (old) { release(old); delete on.userData.sign; }
  if (!key) return true;
  const box = new THREE.Box3(); for (const m of meshes) { m.geometry.boundingBox || m.geometry.computeBoundingBox(); box.union(m.geometry.boundingBox); }
  const m = build(sign, step), turn = (item.aimDir || 0) * PI / 180, d = item.m[1] / 100, out = d < 0.4 && item.m[0] > 1.5 * item.m[1] ? d / 2 + 0.12 : 0, low = HANGS_HIGH.has(item.type);   // in front of what is flat, so that the wall behind does not cut it; below what hangs under the ceiling
  box.getCenter(m.position); m.position.x += out * sin(turn); m.position.z += out * cos(turn); m.position.y = low ? box.min.y - 0.18 : box.max.y + (sign === "leak" ? 0.3 : 0.18);
  m.userData.key = key; if (sign !== "leak" && sign !== "error") tagSign(m, "work", id);   // a warning is never hidden
  on.userData.sign = m; on.add(m); return true;
}

const thingOf = (k, ent) => Object.values({ ...k._data?.planItems, ...k._fmStorage }).map(linked).find((f) => f.ent === ent && (workOf(f.type) || hasTime(f.type)));
/** What a thing is doing, in words, when it is tapped. False when the entity belongs to nothing that works. */
export function showThing(k, ent) {
  const f = thingOf(k, ent), left = !!f && timeText(k._hass, f.type, k._stat(ent)); if (!f || !k._panel || !(left || workOf(f.type))) return false;
  const h = k._hass; k._closePanel(false); k._panel.setAttribute("aria-label", f.nameLabel);
  k._panel.innerHTML = `${phHtml(esc(f.nameLabel))}
      <div class="vx"><dl><dt>${esc(t(h, "State"))}</dt><dd role="status" data-thing="${esc(ent)}">${esc(workText(h, f.type, k._stat(ent)))}</dd></dl></div>
      <button type="button" class="alla" data-act="info" data-e="${esc(ent)}" data-key="ti">${esc(t(h, "More info"))}</button>`;
  clearInterval(k._thingT); if (left) k._thingT = setInterval(() => updateThing(k), 10e3);   // the minutes go on also when nothing in the home changes
  k._panel.hidden = false; k._panel.querySelector(".x")?.focus({ preventScroll: true }); return true;
}
/** Keeps the words up to date while the panel is open. */
export function updateThing(k) {
  const dd = k._panel && !k._panel.hidden && k._panel.querySelector?.("[data-thing]"), f = dd && thingOf(k, dd.dataset.thing); if (!f) { clearInterval(k._thingT); return; }
  const text = workText(k._hass, f.type, k._stat(f.ent)); if (dd.textContent !== text) dd.textContent = text;
}
