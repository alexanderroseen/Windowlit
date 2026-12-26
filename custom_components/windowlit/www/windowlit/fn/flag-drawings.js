/* The flags, as flat pieces of colour: { ratio, shapes: [[colour, corners], …] }. A corner is [x, y] with the height of the flag as 1, from the top at the pole. A country that is not here has no flag in the screensaver.
   The measures are those of each country: the crosses NO Forskrift 9733/1927 § 1, SE lag 1982:269, FI laki 380/1978, IS lög 34/1944, DK 12:4:12 × 12:4:21; the stars US Executive Order 10834, AU Flags Act 1953 (schedule 1; the large star 3/10, after the booklet of the Prime Minister's department, 2024);
   the maple leaf after the drawing of the Canadian government, with its small roundings cut straight; CH Wappenschutzgesetz, annex 2. */
const rect = (colour, x0, y0, x1, y1) => [colour, [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]];
const scaled = (n, ratio, shapes) => ({ ratio, shapes: shapes.map(([c, p]) => [c, p.map(([x, y]) => [x / n, y / n])]) });
/* A Nordic cross: width and height in units, then each cross as [colour, from the pole, from the top, how broad]. */
const cross = (w, h, field, ...arms) => scaled(h, w / h, [rect(field, 0, 0, w, h), ...arms.flatMap(([c, x, y, b]) => [rect(c, x, 0, x + b, h), rect(c, 0, y, w, y + b)])]);
const lying = (ratio, colours) => ({ ratio, shapes: colours.map((c, i) => rect(c, 0, i / colours.length, ratio, (i + 1) / colours.length)) });
const standing = (ratio, colours) => ({ ratio, shapes: colours.map((c, i) => rect(c, (i * ratio) / colours.length, 0, ((i + 1) * ratio) / colours.length, 1)) });
const star = (colour, x, y, r, points, inner) => [colour, Array.from({ length: points * 2 }, (_, i) => { const a = (Math.PI * i) / points, d = i % 2 ? r * inner : r; return [x + d * Math.sin(a), y - d * Math.cos(a)]; })];

/* The Union Jack, 60 × 30: the red of the diagonals lies on one side of the middle, the other way round on the other half. */
function union() {
  const white = [[0, 0], [6.708, 0], [60, 26.646], [60, 30], [53.292, 30], [0, 3.354]], turn = (p) => p.map(([x, y]) => [60 - x, 30 - y]), across = (p) => p.map(([x, y]) => [60 - x, y]);
  const down = [[0, 0], [30, 15], [30, 17.236], [0, 2.236]], up = [[0, 30], [30, 15], [30, 17.236], [4.472, 30]];
  return [rect("#012169", 0, 0, 60, 30), ["#ffffff", white], ["#ffffff", across(white)], ...[down, turn(down), up, turn(up)].map((p) => ["#c8102e", p]), rect("#ffffff", 25, 0, 35, 30), rect("#ffffff", 0, 10, 60, 20), rect("#c8102e", 27, 0, 33, 30), rect("#c8102e", 0, 12, 60, 18)];
}
function stars() {   // the United States
  const shapes = Array.from({ length: 13 }, (_, i) => rect(i % 2 ? "#ffffff" : "#b31942", 0, i / 13, 1.9, (i + 1) / 13)); shapes.push(rect("#0a3161", 0, 0, 0.76, 7 / 13));
  for (let row = 0; row < 9; row++) for (let i = 0; i < 6 - (row % 2); i++) shapes.push(star("#ffffff", 0.76 / 12 * (2 * i + 1 + (row % 2)), (7 / 130) * (row + 1), 0.0308, 5, 0.382));
  return { ratio: 1.9, shapes };
}
function leaf() {   // Canada: the right half from the foot of the stalk to the top, and the same mirrored. 4 800 units are the height.
  const steps = [-45, -863, 111, -98, 859, 151, -116, -320, 20, -73, 941, -762, -212, -99, -34, -79, 186, -572, -542, 115, -73, -38, -105, -247, -423, 454, -111, -57, 204, -1052, -327, 189, -91, -27, -332, -652], right = [[4890, 4430]];
  for (let i = 0; i < steps.length; i += 2) { const [x, y] = right.at(-1); right.push([x + steps[i], y + steps[i + 1]]); }
  return scaled(4800, 2, [rect("#ffffff", 2400, 0, 7200, 4800), rect("#d80621", 0, 0, 2400, 4800), rect("#d80621", 7200, 0, 9600, 4800), ["#d80621", [...right, ...right.slice(0, -1).reverse().map(([x, y]) => [9600 - x, y])]]]);
}
function south() {   // Australia
  const seven = (x, y, r) => star("#ffffff", x, y, r, 7, 4 / 9);
  return { ratio: 2, shapes: [rect("#012169", 0, 0, 2, 1), ...scaled(60, 1, union()).shapes, seven(0.5, 0.75, 0.15), seven(1.5, 5 / 6, 1 / 14), seven(1.25, 7 / 16, 1 / 14), seven(1.5, 1 / 6, 1 / 14), seven(1.5 + 2 / 9, 0.5 - 31 / 240, 1 / 14), star("#ffffff", 1.6, 0.5 + 1 / 24, 1 / 24, 5, 4 / 9)] };
}
function greenland() {   // the upper half of the disc is red, the lower white
  const disc = (from) => Array.from({ length: 25 }, (_, i) => { const a = from + (Math.PI * i) / 24; return [7 + 4 * Math.cos(a), 6 + 4 * Math.sin(a)]; });
  return scaled(12, 1.5, [rect("#ffffff", 0, 0, 18, 6), rect("#d00c33", 0, 6, 18, 12), ["#d00c33", disc(Math.PI)], ["#ffffff", disc(0)]]);
}

export const FLAGS = {
  SE: cross(16, 10, "#006aa7", ["#fecc02", 5, 4, 2]), NO: cross(22, 16, "#ba0c2f", ["#ffffff", 6, 6, 4], ["#00205b", 7, 7, 2]), DK: cross(37, 28, "#c8102e", ["#ffffff", 12, 12, 4]),
  FI: cross(18, 11, "#ffffff", ["#003580", 5, 4, 3]), IS: cross(25, 18, "#02529c", ["#ffffff", 7, 7, 4], ["#dc1e35", 8, 8, 2]), FO: cross(22, 16, "#ffffff", ["#0065bd", 6, 6, 4], ["#ed2939", 7, 7, 2]), GL: greenland(),
  DE: lying(5 / 3, ["#000000", "#dd0000", "#ffcc00"]), NL: lying(1.5, ["#ae1c28", "#ffffff", "#21468b"]), AT: lying(1.5, ["#c8102e", "#ffffff", "#c8102e"]),
  FR: standing(1.5, ["#000091", "#ffffff", "#e1000f"]), BE: standing(15 / 13, ["#000000", "#fdda24", "#ef3340"]), IT: standing(1.5, ["#008c45", "#f4f5f0", "#cd212a"]),
  CH: scaled(32, 1, [rect("#da291c", 0, 0, 32, 32), rect("#ffffff", 13, 6, 19, 26), rect("#ffffff", 6, 13, 26, 19)]), US: stars(), CA: leaf(), AU: south(), GB: scaled(30, 2, union()),
};
