// The picture of the house does not always fill its frame. What is left round it gets the colours of the picture's own edge, so there is no dark bar.
//   edgeColours(frame, img, f, lift)   f: where the picture lies in the frame, as shares. lift: the brightness filter that lies on the picture
const SIDES = 48, seen = new WeakMap();

/** The colours of the outermost pixels on each side of an RGBA picture that is n × n, from the top or from the left. null: see-through or nothing to read. */
export function sideColours(d, n = SIDES) {
  const line = (at) => { const l = []; for (let i = 0; i < n; i++) { const p = at(i) * 4; if (!(d[p + 3] >= 250)) return null; l.push([d[p], d[p + 1], d[p + 2]]); } return l; };
  const s = { left: line((i) => i * n), right: line((i) => i * n + n - 1), top: line((i) => i), bottom: line((i) => (n - 1) * n + i) };
  return s.left && s.right && s.top && s.bottom ? s : null;
}
const css = (c, k, o = 1) => { const v = c.map((q) => Math.min(255, Math.round(q * k))).join(","); return o < 1 ? `rgba(${v},${o})` : `rgb(${v})`; };
const pc = (v) => `${(100 * v).toFixed(1)}%`;
/** What goes beside the picture, above and below it: the lawn, the drive and the shadows go on in their own colours at the seam, and melt together further out, so that no streaks are seen.
 *  { image, size, at }, the layers of a background, or null when the picture fills the frame. */
export function edgeBackground(s, f, lift = "") {
  if (!s || !f) return null;
  const gap = { left: f.ox, right: 1 - f.ox - f.w, top: f.oy, bottom: 1 - f.oy - f.h }, open = Object.keys(gap).filter((q) => gap[q] >= 0.002); if (!open.length) return null;
  const m = /brightness\(([\d.]+)\)/.exec(lift || ""), k = m ? Number(m[1]) : 1, all = open.flatMap((q) => s[q]), mean = [0, 1, 2].map((i) => all.reduce((n, c) => n + c[i], 0) / all.length);
  const lies = (q) => q === "left" || q === "right", at = { left: "0 0", right: "100% 0", top: "0 0", bottom: "0 100%" }, away = { left: 270, right: 90, top: 0, bottom: 180 };
  const run = (q) => { const from = lies(q) ? f.oy : f.ox, long = lies(q) ? f.h : f.w; return `linear-gradient(${lies(q) ? 180 : 90}deg,${s[q].map((c, i) => `${css(c, k)} ${pc(from + long * (i + 0.5) / s[q].length)}`).join(",")})`; };
  const melt = (q) => `linear-gradient(${away[q]}deg,${css(mean, k, 0)} 0%,${css(mean, k, 0.7)} 45%,${css(mean, k)} 100%)`;
  // the melting goes over every colour, along the whole side: then the corners fit together too
  const l = [...open.map((q) => [q, melt(q)]), ...open.filter((q) => !lies(q)).map((q) => [q, run(q)]), ...open.filter(lies).map((q) => [q, run(q)])];
  return { image: l.map((x) => x[1]).join(","), size: l.map(([q]) => (lies(q) ? `${pc(gap[q] + 0.002)} 100%` : `100% ${pc(gap[q] + 0.002)}`)).join(","), at: l.map(([q]) => at[q]).join(",") };
}
const FADE = 0.06, open = (f) => ({ left: f.ox >= 0.002, right: 1 - f.ox - f.w >= 0.002, top: f.oy >= 0.002, bottom: 1 - f.oy - f.h >= 0.002 });
/** The light of a lamp near the edge of the picture ends there, and what goes on beside it is dark: a straight line through the glow. On a side with something beside the picture the light goes out softly instead,
 *  never over a room. box: what the rooms take up of the picture, [x0, y0, x1, y1]. Gives CSS for the layer of the light, or "". */
export function edgeFade(f, box) {
  if (!f || !box) return ""; const o = open(f), room = { left: box[0], right: 1 - box[2], top: box[1], bottom: 1 - box[3] }, wide = (q) => (o[q] ? Math.max(0, Math.min(FADE, room[q])) : 0);
  const run = (deg, a, b) => (a || b ? [`linear-gradient(${deg}deg,${a ? `transparent 0%,#000 ${pc(a)}` : "#000 0%"},${b ? `#000 ${pc(1 - b)},transparent 100%` : "#000 100%"})`] : []);
  const l = [...run(90, wide("left"), wide("right")), ...run(180, wide("top"), wide("bottom"))]; if (!l.length) return "";
  return `-webkit-mask-image:${l.join(",")};mask-image:${l.join(",")};${l.length > 1 ? "-webkit-mask-composite:source-in;mask-composite:intersect;" : ""}`;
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
