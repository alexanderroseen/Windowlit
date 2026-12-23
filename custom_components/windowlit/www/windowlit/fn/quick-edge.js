// The picture of the house does not always fill its frame. What is left beside it gets the colour of the picture's own edge, so there is no dark bar.
//   edgeColours(frame, img, f, lift)   f: where the picture lies in the frame, as shares. lift: the brightness filter that lies on the picture
const SIDES = 24, seen = new WeakMap();

/** The mean colour of the outermost pixels on each side of an RGBA picture that is n × n. null: see-through or nothing to read. */
export function sideColours(d, n = SIDES) {
  const mean = (at) => { let r = 0, g = 0, b = 0; for (let i = 0; i < n; i++) { const p = at(i) * 4; if (d[p + 3] < 250) return null; r += d[p]; g += d[p + 1]; b += d[p + 2]; } return [r / n, g / n, b / n]; };
  const s = { left: mean((i) => i * n), right: mean((i) => i * n + n - 1), top: mean((i) => i), bottom: mean((i) => (n - 1) * n + i) };
  return s.left && s.right && s.top && s.bottom ? s : null;
}
const css = (c, k) => `rgb(${c.map((v) => Math.min(255, Math.round(v * k))).join(",")})`;
/** Beside the picture: left and right colour, above and below: top and bottom. "": the picture fills the frame. */
export function edgeBackground(s, f, lift = "") {
  if (!s || !f) return "";
  const x = Math.max(f.ox, 1 - f.ox - f.w), y = Math.max(f.oy, 1 - f.oy - f.h); if (Math.max(x, y) < 0.002) return "";
  const m = /brightness\(([\d.]+)\)/.exec(lift || ""), k = m ? Number(m[1]) : 1;
  return x >= y ? `linear-gradient(90deg,${css(s.left, k)} 50%,${css(s.right, k)} 50%)` : `linear-gradient(${css(s.top, k)} 50%,${css(s.bottom, k)} 50%)`;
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
  const put = () => { if (img.complete && img.naturalWidth) { const v = edgeBackground(read(img), img._edge.f, img._edge.lift); if (frame.style.backgroundImage !== v) frame.style.backgroundImage = v; } };
  if (!img._edgeOn) { img._edgeOn = true; img.addEventListener("load", put); }
  put();
}
