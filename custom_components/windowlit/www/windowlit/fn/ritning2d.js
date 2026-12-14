// VY2D-1: "2D" i visningsraden, lat-laddad. Huset utan tak rakt uppifrån (husets axlar), rummen inramade ur rummens box,
// vridning låst. Tryck igen = vyn före; Återställ vy och andra flygningar lämnar 2D (kortets _flyg/_aterstallVy → k._vy2dAv).
import { THREE } from "../oversikt.js";
const POL = 0.0012;   // inte exakt 0 (OrbitControls snurrar)

function las(k, pa) {
  const c = k._controls; if (!c) return;
  c.enableRotate = !pa; c.minPolarAngle = pa ? 0.001 : 0.08;
  c.mouseButtons.LEFT = THREE.MOUSE.PAN; c.touches.ONE = THREE.TOUCH.PAN;   // FX-e: dra flyttar vyn
}
function knapp(k, pa) {
  const b = k.shadowRoot && k.shadowRoot.querySelector(".v2d"); if (!b) return;
  b.setAttribute("aria-pressed", String(pa)); b.setAttribute("aria-label", pa ? "Visar ritning i 2D. Tillbaka till 3D" : "Visa som ritning i 2D");
}
function av(k, tyst) {   // tyst: en annan flygning tar över; ger vyn före 2D (VY2D-1-F1)
  if (!k._vy2d) return;
  const f = k._v2dFore; k._vy2d = false; k._v2dFore = null; las(k, false); knapp(k, false);
  if (!tyst && f) { if (f.vis !== 1) k._sattVisning(f.vis, !k._utanRorelse()); k._flyg(f.t, f.p); }
  return f;
}

export function ritning2d(k) {
  k._vy2dAv = (tyst) => av(k, tyst);
  if (k._vy2d) { av(k); return; }
  if (!k._controls) { if (k._igang) setTimeout(() => k._vy2d || ritning2d(k), 250); return; }
  if (k._gaPa) return;
  const fore = { p: k._cam.position.clone(), t: k._controls.target.clone(), vis: k._visning };
  let b = null;
  for (const r of k._data?.rum || []) if (r.box) b = b ? [Math.min(b[0], r.box[0]), Math.min(b[1], r.box[1]), Math.max(b[2], r.box[2]), Math.max(b[3], r.box[3])] : r.box.slice();
  if (!b) { const t = fore.t; b = [t.x - 10, t.z - 8, t.x + 10, t.z + 8]; }
  const ram = k._ram_el, asp = ram && ram.clientHeight ? ram.clientWidth / ram.clientHeight : 1.5;
  const halv = Math.max((b[3] - b[1]) / 2, (b[2] - b[0]) / 2 / asp) * 1.15 + 0.5;
  const r = halv / Math.tan((k._cam.fov * Math.PI) / 360);
  const mal = new THREE.Vector3((b[0] + b[2]) / 2, 0, (b[1] + b[3]) / 2);
  const pos = mal.clone().add(new THREE.Vector3(0, Math.cos(POL) * r, Math.sin(POL) * r));
  if (k._visning !== 1) k._sattVisning(1, !k._utanRorelse());
  k._flyg(mal, pos);   // före flaggan, annars lämnar _flyg 2D
  k._v2dFore = fore; k._vy2d = true; las(k, true); knapp(k, true);
}
