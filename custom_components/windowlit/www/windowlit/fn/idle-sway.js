

import { selectedView, distance, fits, houseBox, noGround } from "./idle-board.js";
import { FreeView } from "./idle-free.js";

// onlyIfNew: the picture is drawn only when the house needs another place beside the texts. held: the sway waits (snow falls), so it is as in the sway but there at once. silent: only the camera moves, whoever asked draws (idle-drift.js)
export default function pendant(calm, lap, onlyIfNew, held, silent) {
  const k = this.k; if (k._cctv) return;
  const fresh = !this.b; if (fresh) { this.b = selectedView(k, this.views); this.phase = 0; }
  const c = k._cam, { m, e } = this.b, f = this.phase % 1, l0 = distance(k, this.b);
  const a = this.b.a + (lap ? 2 * Math.PI * f : (Math.PI / 6) * (calm ? 1 - 4 * Math.abs(((f + 0.25) % 1) - 0.5) : Math.sin(2 * Math.PI * f)));
  const l1 = this.b.saved || !this.tv || !this.tv.P || noGround(k) ? l0 : Math.max(l0, Math.min(1.1 * l0, fits(k, this.tv.P, m, a, e)));
  const V = (this.free ||= new FreeView(this)), B = houseBox(k), swing = (n) => Array.from({ length: n }, (_, i) => this.b.a + (lap ? (2 * Math.PI * i) / n : (Math.PI / 6) * ((2 * i) / (n - 1) - 1)));
  const before = V.goal; V.look({ m, e, l: l1 }, calm ? [a] : swing(lap ? 8 : 5), B && B.box, B && (B.base ? [B.base, B.height] : B.height), this.b.saved);
  if (onlyIfNew && V.goal === before) return;
  const l = l1 * V.step(calm || fresh || held);
  c.position.set(m.x + l * Math.cos(e) * Math.sin(a), m.y + l * Math.sin(e), m.z + l * Math.cos(e) * Math.cos(a));
  k._controls.target.copy(m); c.lookAt(m); k._controls.update(); if (silent) return; k._drawNow(); this.beat = performance.now();
  if (fresh) { this.symb(); this.thePicture(); }
}
