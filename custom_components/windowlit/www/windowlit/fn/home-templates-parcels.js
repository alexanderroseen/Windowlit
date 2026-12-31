/* Catalogue drawings: parcels and mailboxes. */
import { N, model, disc } from "./home-templates-base.js";

const { min, max, round } = Math;

/* A cardboard box with tape along the middle of the top and down the ends, and a label. turned = the tape goes the other way. */
const carton = (f, c, u1, u2, w1, w2, y1, y2, turned) => {
  const o = 0.0015, t = 0.025; f.box(c, u1, u2, w1, w2, y1, y2); const [m, n] = [(u1 + u2) / 2, (w1 + w2) / 2], l = min(0.12, (u2 - u1) * 0.4), k = min(0.08, (w2 - w1) * 0.32, (y2 - y1) * 0.6), y = y2 - min(0.09, (y2 - y1) * 0.35);
  f.sheet("b", turned ? [[[m - t, w1, y2 + o], [m + t, w1, y2 + o], [m + t, w2, y2 + o], [m - t, w2, y2 + o]], ...[w1 - o, w2 + o].map((w) => [[m - t, w, y], [m + t, w, y], [m + t, w, y2], [m - t, w, y2]])] : [[[u1, n - t, y2 + o], [u2, n - t, y2 + o], [u2, n + t, y2 + o], [u1, n + t, y2 + o]], ...[u1 - o, u2 + o].map((u) => [[u, n - t, y], [u, n + t, y], [u, n + t, y2], [u, n - t, y2]])], [0, 1]);
  const a = turned ? u1 + 0.02 : u2 - l - 0.03, e = turned ? w1 + 0.02 : w1 + 0.012, v = y2 + 2 * o; f.sheet("label", [[[a, e, v], [a + l, e, v], [a + l, e + k, v], [a, e + k, v]]], [0, 1]); f.sheet("ink", N(3, (j) => [[a + l * 0.1, e + k * (0.2 + j * 0.25), v + o], [a + l * (0.8 - j * 0.15), e + k * (0.2 + j * 0.25), v + o], [a + l * (0.8 - j * 0.15), e + k * (0.28 + j * 0.25), v + o], [a + l * 0.1, e + k * (0.28 + j * 0.25), v + o]]), [0, 1]);
};

export const drawings = () => ({
  /* Parcel box that stands on the ground: one wide flap that is pulled down, with a handle and a lock, and a sign with a parcel. */
  parcelBox: model((f, b, d, h) => {
    const t = 0.012, w = min(0.32, b * 0.84), z1 = h - 0.24, z2 = h - 0.085, flat = (c, u1, u2, y1, y2, o) => f.sheet(c, [[[u1, o, y1], [u2, o, y1], [u2, o, y2], [u1, o, y2]]], [0, 1]), m = b / 2; f.box("b", 0.02, b - 0.02, 0.03, d - 0.02, 0, 0.03); f.box("a", 0, b, t, d, 0.03, h - 0.035); f.loft("a", [0, b].map((u) => [[u, 0, h - 0.035], [u, d, h - 0.035], [u, d, h], [u, 0, h - 0.02]]));
    flat("b", m - w / 2 - 0.006, m + w / 2 + 0.006, z1 - 0.006, z2 + 0.006, t - 0.002); f.box("a", m - w / 2, m + w / 2, 0.002, t, z1, z2); f.box("metal", m - 0.07, m + 0.07, 0, 0.004, z2 - 0.035, z2 - 0.02); disc(f, "metal", m, 0, 0.004, z1 + 0.035, 0.011, 10);
    const s = min(0.07, b * 0.2), y = h * 0.5; flat("label", m - s, m + s, y - s, y + s, t - 0.002); flat("b", m - s * 0.62, m + s * 0.62, y - s * 0.55, y + s * 0.5, t - 0.0032); flat("label", m - s * 0.1, m + s * 0.1, y, y + s * 0.5, t - 0.0044); flat("label", m - s * 0.62, m + s * 0.62, y + s * 0.1, y + s * 0.15, t - 0.0044);
  }),
  /* One cardboard parcel with tape and an address label. */
  parcel: model((f, b, d, h) => { carton(f, "a", 0, b, 0, d, 0, h); }),
  /* A small heap of parcels in different sizes, as they are left at the door. */
  parcelPile: model((f, b, d, h) => {
    const x = [0, 0.66, 1], y = [0, 0.52, 0.84, 1]; carton(f, "a", 0, b * x[1], d * 0.08, d, 0, h * y[1]); carton(f, "card", b * 0.69, b, d * 0.2, d * 0.86, 0, h * 0.36); carton(f, "card", b * 0.07, b * 0.55, d * 0.18, d * 0.88, h * y[1], h * y[2], 1); carton(f, "a", b * 0.16, b * 0.44, d * 0.3, d * 0.74, h * y[2], h); f.box("bag", b * 0.72, b * 0.96, 0, d * 0.17, 0, h * 0.05); f.box("label", b * 0.79, b * 0.89, d * 0.03, d * 0.11, h * 0.05, h * 0.053);
  }),
  /* Mailboxes for a block of flats: rows of doors with flaps and name plates under a sloping roof, on two posts. */
  mailboxBank: model((f, b, d, h) => {
    const tall = h * 0.32, y0 = h - 0.05 - tall, n = min(8, max(1, round(b / 0.48))), m = min(6, max(1, round(tall / 0.16))), s = b / n, z = tall / m, p = 0.06, e = 0.018; for (const u of [b * 0.12, b * 0.88 - p]) { f.box("b", u, u + p, d * 0.55, d * 0.55 + p, 0.012, y0 + 0.02); f.box("b", u - 0.03, u + p + 0.03, d * 0.55 - 0.03, d * 0.55 + p + 0.03, 0, 0.012); }
    f.box("b", 0.004, b - 0.004, e, d - 0.02, y0, y0 + tall); f.loft("b", [0, b].map((u) => [[u, 0, y0 + tall], [u, d, y0 + tall], [u, d, h], [u, 0, h - 0.035]]));
    for (const u of N(n, (k) => k * s)) for (const y of N(m, (k) => y0 + k * z)) { f.box("a", u + 0.004, u + s - 0.004, e - 0.012, e + 0.002, y + 0.003, y + z - 0.003); const q = (c, p1, p2, q1, q2, o) => f.sheet(c, [[[u + p1, o, y + q1], [u + p2, o, y + q1], [u + p2, o, y + q2], [u + p1, o, y + q2]]], [0, 1]); q("b", s * 0.14, s * 0.86, z * 0.62, z * 0.82, 0.005); q("metal", s * 0.15, s * 0.85, z * 0.67, z * 0.84, 0.004); q("label", s * 0.14, s * 0.5, z * 0.24, z * 0.42, 0.005); q("metal", s * 0.78, s * 0.78 + 0.02, z * 0.27, z * 0.27 + 0.02, 0.004); }
  }),
});

/* The rows of catalog.json without names, search words and sources, for people who only look at the home. Written by: node tests/check-catalogue.mjs --write */
export const rows = {
  parcelBox: {"group":"Outdoor","m":[38,23,105],"f":["#3b3f44","#1f2124"],"modeKey":"floor","linking":["binary_sensor","sensor"],"template":"parcelBox","pal":{"metal":"#aeb4b9","label":"#f2f2ed"}},
  parcel: {"group":"Outdoor","m":[40,30,25],"f":["#b98d5e","#d8bd8f"],"modeKey":"floor","template":"parcel","pal":{"label":"#f7f7f3","ink":"#3a3a3a"},"linking":["binary_sensor","sensor"]},
  parcelPile: {"group":"Outdoor","m":[90,50,62],"f":["#b98d5e","#d8bd8f"],"modeKey":"floor","template":"parcelPile","pal":{"card":"#a67c4f","bag":"#6d747b","label":"#f7f7f3","ink":"#3a3a3a"},"linking":["binary_sensor","sensor"]},
  mailboxBank: {"group":"Outdoor","m":[95.5,31,150],"f":["#8f969c","#33373c"],"modeKey":"floor","linking":["binary_sensor","sensor"],"template":"mailboxBank","pal":{"metal":"#c3c8cc","label":"#f7f7f3"}},
};
