/* The edge of a roof, the joints of a facade and a kerb: the fields in a drawing, kept within limits. A drawing without them comes out as it went in.
 * The shapes are built in edge-build.js, which is only fetched when a drawing has an edge or joints, and in kerb.js. */
const HEX = /^#[0-9a-f]{6}$/i;
export const EDGE = { h: 0.2, out: 0.05, colour: "#fdfbf6" }, EDGE_MAX = { h: [0.05, 1], out: [0, 1] }, JOINTS = { step: [0.05, 2], from: [0, 5] }, JOINT = 0.025;   // metres
export const KERB = { w: 0.12, h: 0.1 }, KERB_MAX = { w: [0.05, 1], h: [0.01, 0.5], stone: [0.1, 5] }, STONE = 1;   // STONE: how long each stone is in a kerb that is drawn now. One without the field is whole
const metres = (v, [lo, hi], std) => { const n = v == null || v === "" || typeof v === "boolean" ? NaN : Number(v); return Number.isFinite(n) ? Math.round(Math.min(hi, Math.max(lo, n)) * 1000) / 1000 : std; };
const colour = (v, std) => (HEX.test(v) ? v.toLowerCase() : std), given = (v) => !!v && typeof v === "object" && !Array.isArray(v);

/** v: the edge of a roof as it was read. Null when there is none. */
export const roofEdge = (v) => (given(v) ? { h: metres(v.h, EDGE_MAX.h, EDGE.h), out: metres(v.out, EDGE_MAX.out, EDGE.out), colour: colour(v.colour, EDGE.colour) } : null);
/** The lying joints of a wall: how far apart they are, how far up they begin, and their colour. Null without a distance. */
export function wallJoints(v) {
  const step = given(v) ? metres(v.step, JOINTS.step, null) : null; if (step == null) return null;
  const from = metres(v.from, JOINTS.from, 0), own = colour(v.colour, null); return { step, ...(from ? { from } : {}), ...(own ? { colour: own } : {}) };
}
/** What a kerb has besides its points. stone: how long each stone is, left out for a whole kerb. */
export const kerbFields = (v) => { const own = colour(v.colour, null), stone = Number(v.stone) > 0 ? metres(v.stone, KERB_MAX.stone, null) : null; return { ...(stone ? { stone } : {}), h: metres(v.h, KERB_MAX.h, KERB.h), w: metres(v.w, KERB_MAX.w, KERB.w), ...(own ? { colour: own } : {}) }; };
/** How far the top of a flat roof is above the ceiling, in metres. Null when it is as usual. */
export const FLAT_UP = 0.2, UP_MAX = [0.1, 2];
export const roofUp = (v) => { const n = metres(v, UP_MAX, FLAT_UP); return n === FLAT_UP ? null : n; };
export const hasEdges = (p) => !!p && ((p.bodyList || []).some((k) => k.roof?.edge || (k.roof?.form === "flat" && k.roof.up > FLAT_UP)) || (p.wallList || []).some((w) => w.joints));
