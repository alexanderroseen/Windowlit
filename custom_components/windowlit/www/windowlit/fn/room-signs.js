// Input polygons, text measurements and obstacles use screen pixels. Every room
// keeps its accessible name even when its visual sign has no safe position.
export function roomSigns(rooms, measure, obstacles = []) {
  const taken = obstacles.slice();
  return rooms.map(({ id, nameLabel, temp, polygon, centre }) => {
    const name = String(nameLabel || "").trim(), result = { id, name, sign: null };
    if (!name || !polygon || polygon.length < 3 || !polygon.every(([x, y]) => Number.isFinite(x) && Number.isFinite(y))) return result;
    const [left, top, right, bottom] = roomBounds(polygon), width = right - left, height = bottom - top;
    const [cx, cy] = centre || [left + width / 2, top + height / 2];
    const points = [[cx, cy]];
    for (let i = 1; i < 14; i++) for (let j = 1; j < 14; j++) points.push([left + width * i / 14, top + height * j / 14]);
    const distance = ([x, y]) => (x - cx) ** 2 + (y - cy) ** 2;
    points.sort((a, b) => distance(a) - distance(b));
    for (const [lines, over] of ways(name)) {
      const text = lines.join(" "), sizes = lines.map((l) => measure(l)), step = sizes[0].height * 1.2;
      const first = { width: Math.max(...sizes.map((m) => m.width)), height: sizes[0].height + step * (lines.length - 1) };
      if (first.width + 12 > width + 2 * over || (over && first.width + 12 <= width)) continue;
      for (const extra of temp ? [temp, ""] : [""]) {
        const second = extra && measure(extra, true);
        const w = Math.ceil(Math.max(first.width, second ? second.width : 0)) + 12;
        const h = Math.ceil(first.height + (second ? second.height + sizes[0].height / 4 : 0)) + 8;
        if (w > width + 2 * over || h > height) continue;
        for (const [x, y] of points) {
          const box = [x - w / 2, y - h / 2, x + w / 2, y + h / 2], own = over ? [box[0] + over, box[1], box[2] - over, box[3]] : box;
          if (taken.some(([l, t, r, b]) => box[0] < r + 2 && box[2] > l - 2 && box[1] < b + 2 && box[3] > t - 2)) continue;
          if (!contains(polygon, own)) continue;
          taken.push(box);
          return { ...result, sign: { text, ...(lines.length > 1 ? { lines } : {}), temp: extra, x, y, w, h } };
        }
      }
    }
    return result;
  });
}

const OVER = 10;   // px a whole name may reach over the wall on each side, in a room that is too narrow for it
// The whole name comes first: on one line, on two, and a little over the walls. Only then is it cut short.
function* ways(name) {
  const cuts = [...name.matchAll(/ /g)].map((m) => m.index), mid = name.length / 2;
  const cut = cuts.sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid))[0], two = cut > 0 ? [name.slice(0, cut), name.slice(cut + 1)] : null;
  for (const over of [0, OVER]) { yield [[name], over]; if (two) yield [two, over]; }
  for (const text of alternatives(name)) if (text !== name) yield [[text], 0];
}

// Keep words intact where possible and never split a grapheme cluster.
function* alternatives(name) {
  yield name;
  const chars = typeof Intl.Segmenter === "function"
    ? Array.from(new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(name), (x) => x.segment) : Array.from(name);
  for (const n of [12, 8, 5, 3]) if (chars.length > n + 1) {
    const prefix = chars.slice(0, n).join("").trimEnd();
    const word = prefix.lastIndexOf(" ");
    yield (word >= 3 && chars[n] !== " " ? prefix.slice(0, word) : prefix) + "…";
  }
}

// A centre inside the polygon and no edge crossing the box also handles
// narrow notches between the corners of a sign.
function contains(poly, [left, top, right, bottom]) {
  const x = (left + right) / 2, y = (top + bottom) / 2;
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [a, b] = poly[j], [c, d] = poly[i];
    if ((b > y) !== (d > y) && x < a + (c - a) * (y - b) / (d - b)) inside = !inside;
    if (Math.max(a, c) <= left || Math.min(a, c) >= right || Math.max(b, d) <= top || Math.min(b, d) >= bottom) continue;
    if (a === c || b === d) return false;
    const x0 = (left - a) / (c - a), x1 = (right - a) / (c - a), y0 = (top - b) / (d - b), y1 = (bottom - b) / (d - b);
    if (Math.max(0, Math.min(x0, x1), Math.min(y0, y1)) < Math.min(1, Math.max(x0, x1), Math.max(y0, y1))) return false;
  }
  return inside;
}

// Projected rooms use the same bounds on both the live and saved plans.
export function roomBounds(polygon) {
  const x = polygon.map(([a]) => a), y = polygon.map(([, b]) => b);
  return [Math.min(...x), Math.min(...y), Math.max(...x), Math.max(...y)];
}
