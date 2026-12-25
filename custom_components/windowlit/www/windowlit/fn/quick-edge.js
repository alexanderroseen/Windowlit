// The picture of the house does not always fill its frame. What is left beside it gets the colours of the picture's own edge, so there is no dark bar.
//   edgeColours(frame, img, f, lift)   f: where the picture lies in the frame, as shares. lift: the brightness filter that lies on the picture
const SIDES = 48, seen = new WeakMap();

/** The colours of the outermost pixels on each side of an RGBA picture that is n × n, from the top or from the left. null: see-through or nothing to read. */
export function sideColours(d, n = SIDES) {
  const line = (at) => { const l = []; for (let i = 0; i < n; i++) { const p = at(i) * 4; if (!(d[p + 3] >= 250)) return null; l.push([d[p], d[p + 1], d[p + 2]]); } return l; };
  const s = { left: line((i) => i * n), right: line((i) => i * n + n - 1), top: line((i) => i), bottom: line((i) => (n - 1) * n + i) };
  return s.left && s.right && s.top && s.bottom ? s : null;
}
const css = (c, k) => `rgb(${c.map((v) => Math.min(255, Math.round(v * k))).join(",")})`;
/** What goes beside the picture, or above and below it: the lawn, the drive and the shadows go on in their own colours, so that no seam is seen. { image, size, at }, or null when the picture fills the frame. */
export function edgeBackground(s, f, lift = "") {
  if (!s || !f) return null;
  const x = Math.max(f.ox, 1 - f.ox - f.w), y = Math.max(f.oy, 1 - f.oy - f.h); if (Math.max(x, y) < 0.002) return null;
  const m = /brightness\(([\d.]+)\)/.exec(lift || ""), k = m ? Number(m[1]) : 1, side = x >= y, from = side ? f.oy : f.ox, long = side ? f.h : f.w;
  const run = (l) => `linear-gradient(${side ? 180 : 90}deg,${l.map((c, i) => `${css(c, k)} ${(100 * (from + long * (i + 0.5) / l.length)).toFixed(1)}%`).join(",")})`;
  return side ? { image: `${run(s.left)},${run(s.right)}`, size: "50% 100%", at: "0 0,100% 0" } : { image: `${run(s.top)},${run(s.bottom)}`, size: "100% 50%", at: "0 0,0 100%" };
}
function read(img) {
  const src = img.currentSrc || img.src, old = seen.get(img); if (old && old.src === src) return old.side;
  let side = null;
  try {
    const c = document.createElement("canvas"); c.width = c.height = SIDES; const g = c.getContext("2d", { willReadFrequently: true });
    g.drawImage(img, 0, 0, SIDES, SIDES); side = sideColours(g.getImageData(0, 0, SIDES, SIDES).data);
  } catch { /* a picture from another address cannot be read: the frame keeps its own colour */ }
  seen.set(img, { src, side }); return side;
}
export function edgeColours(frame, img, f, lift) {
  img._edge = { f, lift };
  const put = () => { if (img.complete && img.naturalWidth) { const v = edgeBackground(read(img), img._edge.f, img._edge.lift), key = v ? v.image + v.size : ""; if (frame._edgeKey !== key) { frame._edgeKey = key; Object.assign(frame.style, { backgroundImage: v ? v.image : "", backgroundSize: v ? v.size : "", backgroundPosition: v ? v.at : "", backgroundRepeat: v ? "no-repeat" : "" }); } } };
  if (!img._edgeOn) { img._edgeOn = true; img.addEventListener("load", put); }
  put();
}
