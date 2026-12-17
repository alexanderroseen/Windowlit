// VY2D-1: "2D" i visningsraden, lat-laddad. Huset utan tak rakt uppifrån (husets axlar), rummen inramade ur rummens box,
// vridning låst. Tryck igen = vyn före; Återställ vy och andra flygningar lämnar 2D (kortets _flyg/_aterstallVy → k._vy2dAv).
import { THREE } from "../oversikt.js";
const POLE = 0.0012;   // inte exakt 0 (OrbitControls snurrar)

function read(k, turnedOn) {
  const c = k._controls; if (!c) return;
  c.enableRotate = !turnedOn; c.minPolarAngle = turnedOn ? 0.001 : 0.08;
  c.mouseButtons.LEFT = THREE.MOUSE.PAN; c.touches.ONE = THREE.TOUCH.PAN;   // FX-e: dra flyttar vyn
}
function button(k, turnedOn) {
  const b = k.shadowRoot && k.shadowRoot.querySelector(".v2d"); if (!b) return;
  b.setAttribute("aria-pressed", String(turnedOn)); b.setAttribute("aria-label", turnedOn ? "Visar ritning i 2D. Tillbaka till 3D" : "Visa som ritning i 2D");
}
function of(k, silent) {   // tyst: en annan flygning tar över; ger vyn före 2D (VY2D-1-F1)
  if (!k._view2d) return;
  const f = k._v2dBefore; k._view2d = false; k._v2dBefore = null; read(k, false); button(k, false);
  if (!silent && f) { if (f.shown !== 1) k._assignDisplayMode(f.shown, !k._withoutMotion()); k._fly(f.t, f.p); }
  return f;
}

export function drawing2d(k) {
  k._view2dOf = (silent) => of(k, silent);
  if (k._view2d) { of(k); return; }
  if (!k._controls) { if (k._running) setTimeout(() => k._view2d || drawing2d(k), 250); return; }
  if (k._gaOn) return;
  const before = { p: k._cam.position.clone(), t: k._controls.target.clone(), shown: k._displayMode };
  let b = null;
  for (const r of k._data?.room || []) if (r.box) b = b ? [Math.min(b[0], r.box[0]), Math.min(b[1], r.box[1]), Math.max(b[2], r.box[2]), Math.max(b[3], r.box[3])] : r.box.slice();
  if (!b) { const t = before.t; b = [t.x - 10, t.z - 8, t.x + 10, t.z + 8]; }
  const frame = k._frame_el, asp = frame && frame.clientHeight ? frame.clientWidth / frame.clientHeight : 1.5;
  const half = Math.max((b[3] - b[1]) / 2, (b[2] - b[0]) / 2 / asp) * 1.15 + 0.5;
  const r = half / Math.tan((k._cam.fov * Math.PI) / 360);
  const goal = new THREE.Vector3((b[0] + b[2]) / 2, 0, (b[1] + b[3]) / 2);
  const pos = goal.clone().add(new THREE.Vector3(0, Math.cos(POLE) * r, Math.sin(POLE) * r));
  if (k._displayMode !== 1) k._assignDisplayMode(1, !k._withoutMotion());
  k._fly(goal, pos);   // före flaggan, annars lämnar _flyg 2D
  k._v2dBefore = before; k._view2d = true; read(k, true); button(k, true);
}
