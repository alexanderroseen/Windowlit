/* Catalogue drawings: the wall sockets of other countries than wallSocket in home-templates-power.js, and a network socket. */
import { N, model } from "./home-templates-base.js";
import { placesIn } from "./sockets.js";

const { PI, sin, cos } = Math;

/* A plate and what is on it, in the millimetres of one socket: the middle is 0, 0, u to the right and y up. face(q, n) draws one place. A larger plate that holds several repeats it. */
const plate = (type, W, H, face) => model((f, b, d, h) => {
  const { n, tall } = placesIn(type, [b, d, h]), B = tall ? b : b / n, T = tall ? h / n : h, x = B / W, y = T / H; f.box("a", 0, b, d * 0.35, d, 0, h);
  for (const k of N(n, (i) => i)) {
    const u0 = tall ? b / 2 : (k + 0.5) * B, y0 = tall ? (k + 0.5) * T : h / 2, shape = (c, P, w1, w2) => f.loft(c, [w1, w2].map((w) => P.map(([p, q]) => [u0 + p * x, w * d, y0 + q * y])));
    const ring = (p, q, r, m = 14) => N(m, (i) => [p + r * cos(2 * PI * i / m), q + r * sin(2 * PI * i / m)]);
    // turn: degrees. low: how far out from the wall it ends, 0 is the front
    const rect = (p, q, w, t, turn = 0) => { const c = cos(turn * PI / 180), s = sin(turn * PI / 180); return [[-w, -t], [w, -t], [w, t], [-w, t]].map(([i, j]) => [p + (i * c - j * s) / 2, q + (i * s + j * c) / 2]); };
    face({ raise: (c, P) => shape(c, P, 0.1, 0.5), hole: (P, c = "hole") => shape(c, P, 0, 0.2), ring, rect });   // each goes a little into what it sits on, so that no two sides lie in the same plane
  }
});

export const drawings = () => ({
  /* Three flat holes, the one for earth upright and on top. BS 1363: 22.2 mm between them both ways. */
  britishSocket: plate("britishSocket", 86, 86, (q) => {
    q.raise("b", q.rect(0, 0, 58, 58)); q.hole(q.rect(0, 11.1, 4.8, 8.8)); for (const s of [-1, 1]) q.hole(q.rect(s * 11.1, -11.1, 7.2, 4.8));
  }),
  /* Two places above each other. NEMA 5-15: two upright slots 12.7 mm apart and a round one 11.9 mm below them. */
  americanSocket: plate("americanSocket", 69.85, 114.3, (q) => {
    for (const y of [-18, 18]) { q.raise("b", q.rect(0, y, 34, 31)); for (const s of [-1, 1]) q.hole(q.rect(s * 6.35, y + 4.5, 2, 7)); q.hole(q.ring(0, y - 7.4, 2.6, 10)); }
  }),
  /* A round well with two holes 19 mm apart and a pin for earth 10 mm above them. CEE 7/5. */
  frenchSocket: plate("frenchSocket", 87, 87, (q) => {
    q.raise("b", q.ring(0, 0, 21, 20)); for (const s of [-1, 1]) q.hole(q.ring(s * 9.5, 0, 2.8, 10)); q.hole(q.ring(0, 10, 2.4, 10), "metal");
  }),
  /* Three places wide with the socket in the middle one: a round hole between two that are two holes in one, for 10 A and 16 A. CEI 23-50, P17/11. */
  italianSocket: plate("italianSocket", 120, 82, (q) => {
    for (const s of [-1, 0, 1]) q.raise("b", q.rect(s * 22.6, 0, 21.6, 44)); q.hole(q.ring(0, 0, 2.5, 10));
    for (const s of [-1, 1]) q.hole([[-2.2, s * 9.5 - s * 2.2], [2.2, s * 9.5 - s * 2.2], [2.2, s * 9.5 + s], [2.7, s * 13], [1.4, s * 15.6], [-1.4, s * 15.6], [-2.7, s * 13], [-2.2, s * 9.5 + s]]);
  }),
  /* A well with six sides, two holes 19 mm apart and the third 5 mm below the line between them. SN 441011, type 13. */
  swissSocket: plate("swissSocket", 88, 88, (q) => {
    q.raise("b", [[-18.25, 0], [-11, -10.5], [11, -10.5], [18.25, 0], [11, 10.5], [-11, 10.5]]); for (const s of [-1, 1]) q.hole(q.ring(s * 9.5, 0, 2.25, 10)); q.hole(q.ring(0, -5, 2.25, 10));
  }),
  /* Two round holes 19 mm apart and half a round one 13 mm below them. DS 107-2-D1. */
  danishSocket: plate("danishSocket", 50, 50, (q) => {
    q.raise("b", q.ring(0, 0, 20, 20)); for (const s of [-1, 1]) q.hole(q.ring(s * 9.5, 3, 2.8, 10)); q.hole([...N(7, (i) => [3.4 * cos(PI + PI * i / 6), -10 + 3.4 * sin(PI + PI * i / 6)])]);
  }),
  /* Two slots that lean towards each other and an upright one below. AS/NZS 3112. */
  australianSocket: plate("australianSocket", 117, 77, (q) => {
    q.raise("b", q.rect(0, 0, 50, 50)); for (const s of [-1, 1]) q.hole(q.rect(s * 7.92, 4, 2, 6.6, s * 30)); q.hole(q.rect(0, -6.3, 2, 6.6));
  }),
  /* A plate with two places for a network cable. */
  networkSocket: plate("networkSocket", 86, 86, (q) => {
    for (const s of [-1, 1]) { q.raise("b", q.rect(s * 13, 0, 20, 24)); q.hole(q.rect(s * 13, -1, 12, 9)); q.hole(q.rect(s * 13, -6.6, 5, 2.2)); }
  }),
});

export const rows = {
  britishSocket: {"group":"Other","m":[8.6,1,8.6],"f":["#f6f6f2","#e4e5df"],"modeKey":"floor","mount":"wall","up":20,"template":"britishSocket","pal":{"hole":"#50525b"}},
  americanSocket: {"group":"Other","m":[7,1,11.4],"f":["#f6f6f2","#e4e5df"],"modeKey":"floor","mount":"wall","up":20,"template":"americanSocket","pal":{"hole":"#50525b"}},
  frenchSocket: {"group":"Other","m":[8.7,1,8.7],"f":["#f6f6f2","#e4e5df"],"modeKey":"floor","mount":"wall","up":20,"template":"frenchSocket","pal":{"hole":"#50525b","metal":"#b9bec3"}},
  italianSocket: {"group":"Other","m":[12,0.9,8.2],"f":["#f6f6f2","#e4e5df"],"modeKey":"floor","mount":"wall","up":20,"template":"italianSocket","pal":{"hole":"#50525b"}},
  swissSocket: {"group":"Other","m":[8.8,1,8.8],"f":["#f6f6f2","#e4e5df"],"modeKey":"floor","mount":"wall","up":20,"template":"swissSocket","pal":{"hole":"#50525b"}},
  danishSocket: {"group":"Other","m":[5,1,5],"f":["#f6f6f2","#e4e5df"],"modeKey":"floor","mount":"wall","up":20,"template":"danishSocket","pal":{"hole":"#50525b"}},
  australianSocket: {"group":"Other","m":[11.7,1.7,7.7],"f":["#f6f6f2","#e4e5df"],"modeKey":"floor","mount":"wall","up":20,"template":"australianSocket","pal":{"hole":"#50525b"}},
  networkSocket: {"group":"Other","m":[8.6,1.1,8.6],"f":["#f6f6f2","#e4e5df"],"modeKey":"floor","mount":"wall","up":20,"template":"networkSocket","pal":{"hole":"#50525b"}},
};
