// The snow of the screensaver in a thread of its own (idle-snow.js starts it). Says once a second how many pictures it has drawn, and how long they let themselves be waited for.
import { FLAKES, LATE, PACE, drawSnow, flake } from "./idle-snow.js";

const flakes = Array.from({ length: FLAKES }, () => flake());
const next = self.requestAnimationFrame ? (f) => self.requestAnimationFrame(f) : (f) => setTimeout(() => f(performance.now()), PACE);
let c = null, g = null, s = { w: 0, h: 0, r: 1, colour: "#fff" }, last = 0, told = 0, n = 0, late = 0;
function step(now) {
  next(step); if (now - last < PACE) return; if (last) { n++; late += Math.max(0, now - last - LATE); } last = now;
  if (s.w && s.h) drawSnow(g, flakes, now / 1000, s.w, s.h, s.colour);
  if (now - told > 1000) { self.postMessage({ n, ms: now - told, late }); told = now; n = late = 0; }
}
self.onmessage = ({ data }) => {
  const first = !c; if (data.canvas) { c = data.canvas; g = c.getContext("2d"); }
  s = data; const W = Math.round(s.w * s.r), H = Math.round(s.h * s.r);
  if (c.width !== W || c.height !== H) { c.width = W; c.height = H; g.setTransform(s.r, 0, 0, s.r, 0, 0); }
  if (first) next(step);
};
