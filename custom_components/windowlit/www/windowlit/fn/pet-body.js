// A dog and a cat, drawn as one soft shape each with legs, head and tail that move. Metres, the nose towards +x, the feet on y = 0.
// One material with the colours in the corners: seven parts to draw for each pet, whatever its coat.
import { THREE } from "../overview.js";

const COLOUR = { brown: [0x7a4e2c, 0xb98a5e], black: [0x24211f, 0x4a4542], white: [0xe9e5dc, 0xffffff], grey: [0x70737a, 0xb4b6bb], ginger: [0xc06a2a, 0xf0d2ac], cream: [0xd3b483, 0xf1e2c4] };
const DARK = 0x15110f, PINK = 0xb9807a, EYE = { dog: 0x1a120c, cat: 0x6d8a2c }, TURN = Math.PI * 2;

/** A tube along rings [x, y, half height, half width, z = 0]: each ring stands across the way it goes. under: another colour on the lower side. */
function tube(rings, colour, { under = colour, sides = 12 } = {}) {
  const p = [], c = [], idx = [], A = new THREE.Color(colour), B = new THREE.Color(under), n = rings.length;
  rings.forEach(([x, y, h, w, z = 0], i) => {
    const a = rings[Math.max(0, i - 1)], b = rings[Math.min(n - 1, i + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ux = -(b[1] - a[1]) / L, uy = (b[0] - a[0]) / L;
    for (let s = 0; s < sides; s++) {
      const t = s / sides * TURN, v = Math.cos(t) * h, k = Math.min(1, Math.max(0, -Math.cos(t) * 1.6 - 0.3)), q = A.clone().lerp(B, k);
      p.push(x + ux * v, y + uy * v, z + Math.sin(t) * w); c.push(q.r, q.g, q.b);
    }
  });
  for (let i = 0; i + 1 < n; i++) for (let s = 0; s < sides; s++) { const a = i * sides + s, b = i * sides + (s + 1) % sides; idx.push(a, b, a + sides, b, b + sides, a + sides); }
  for (const [i, turn] of [[0, 1], [n - 1, 0]]) { const m = p.length / 3, r = rings[i], q = A; p.push(r[0], r[1], r[4] || 0); c.push(q.r, q.g, q.b); for (let s = 0; s < sides; s++) { const a = i * sides + s, b = i * sides + (s + 1) % sides; idx.push(...(turn ? [m, b, a] : [m, a, b])); } }
  return { p, c, idx };
}
/** A little ball, for eyes and nose. */
const ball = (x, y, z, r, colour) => tube([[x - r, y, r * 0.1, r * 0.1, z], [x - r * 0.6, y, r * 0.8, r * 0.8, z], [x, y, r, r, z], [x + r * 0.6, y, r * 0.8, r * 0.8, z], [x + r, y, r * 0.1, r * 0.1, z]], colour, { sides: 8 });
function mesh(parts, mat, name) {
  const p = [], c = [], idx = []; for (const q of parts) { const from = p.length / 3; p.push(...q.p); c.push(...q.c); idx.push(...q.idx.map((i) => i + from)); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(c, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat); m.name = name; m.castShadow = true; m.receiveShadow = true; return m;
}

/* Each kind: where the hip is, how far it is to the shoulder, and the shapes seen from the hip (body, tail), the neck (head) and the top of the leg. */
const SHAPE = {
  dog: {
    hip: 0.44, length: 0.45, wide: 0.085, leg: 0.42, low: 0.13, speed: 1.1, sign: 1.05, neck: [0.6, 0.23],
    body: (a, b) => [tube([[-0.13, 0.03, 0.01, 0.01], [-0.12, 0.02, 0.07, 0.06], [-0.05, 0, 0.115, 0.1], [0.08, 0.005, 0.11, 0.098], [0.2, -0.005, 0.12, 0.108], [0.34, -0.015, 0.145, 0.122], [0.45, 0.005, 0.13, 0.112], [0.52, 0.02, 0.085, 0.08], [0.55, 0.03, 0.01, 0.01]], a, { under: b, sides: 14 }),
      tube([[0.38, 0.03, 0.1, 0.075], [0.47, 0.1, 0.09, 0.072], [0.55, 0.18, 0.075, 0.065], [0.61, 0.25, 0.06, 0.055]], a, { under: b })],
    head: (a, b) => [tube([[-0.07, 0.03, 0.015, 0.015], [-0.05, 0.035, 0.065, 0.06], [0.02, 0.04, 0.083, 0.075], [0.09, 0.03, 0.074, 0.066], [0.13, 0.005, 0.05, 0.046], [0.19, -0.008, 0.042, 0.038], [0.24, -0.012, 0.035, 0.032], [0.258, -0.012, 0.008, 0.008]], a, { under: b, sides: 14 }),
      ball(0.255, 0.008, 0, 0.018, DARK), ...[-1, 1].flatMap((s) => [ball(0.105, 0.055, s * 0.045, 0.011, EYE.dog), tube([[-0.005, 0.1, 0.03, 0.012, s * 0.05], [-0.015, 0.07, 0.038, 0.012, s * 0.078], [-0.012, 0.01, 0.036, 0.01, s * 0.088], [0, -0.05, 0.02, 0.008, s * 0.086]], a, { sides: 8 })])],
    front: (a, b) => [tube([[0, 0.02, 0.05, 0.035], [0, -0.1, 0.045, 0.034], [-0.005, -0.2, 0.03, 0.026], [0, -0.36, 0.024, 0.022], [0.004, -0.395, 0.03, 0.028], [0.004, -0.42, 0.034, 0.03]], a, { sides: 10 }), tube([[-0.02, -0.4, 0.02, 0.026], [0.03, -0.402, 0.022, 0.03], [0.055, -0.408, 0.008, 0.016]], b, { sides: 8 })],
    hind: (a, b) => [tube([[0, 0.03, 0.08, 0.045], [0.01, -0.07, 0.075, 0.048], [0, -0.16, 0.045, 0.034], [-0.05, -0.25, 0.026, 0.024], [-0.035, -0.36, 0.023, 0.021], [-0.03, -0.42, 0.03, 0.028]], a, { sides: 10 }), tube([[-0.05, -0.4, 0.02, 0.025], [0, -0.402, 0.022, 0.03], [0.028, -0.408, 0.008, 0.016]], b, { sides: 8 })],
    tail: (a, b) => [tube([[0.02, 0, 0.03, 0.03], [-0.07, 0.05, 0.03, 0.028], [-0.16, 0.14, 0.026, 0.024], [-0.21, 0.24, 0.018, 0.017], [-0.215, 0.3, 0.005, 0.005]], a, { under: b, sides: 8 })],
  },
  cat: {
    hip: 0.215, length: 0.24, wide: 0.042, leg: 0.2, low: 0.068, speed: 0.8, sign: 0.75, neck: [0.31, 0.085],
    body: (a, b) => [tube([[-0.075, 0.015, 0.006, 0.006], [-0.065, 0.01, 0.04, 0.036], [-0.02, 0, 0.062, 0.056], [0.06, 0, 0.06, 0.056], [0.15, -0.002, 0.063, 0.057], [0.225, 0.003, 0.064, 0.054], [0.275, 0.02, 0.05, 0.044], [0.315, 0.055, 0.034, 0.034]], a, { under: b, sides: 14 })],
    head: (a, b) => [tube([[-0.05, 0.018, 0.008, 0.008], [-0.035, 0.02, 0.04, 0.042], [0.005, 0.022, 0.052, 0.054], [0.035, 0.016, 0.044, 0.046], [0.057, 0.006, 0.026, 0.03], [0.07, 0.003, 0.014, 0.016], [0.073, 0.003, 0.003, 0.003]], a, { under: b, sides: 14 }),
      ball(0.072, 0.009, 0, 0.0065, PINK), ...[-1, 1].flatMap((s) => [ball(0.043, 0.03, s * 0.024, 0.0095, EYE.cat), ball(0.0505, 0.03, s * 0.0255, 0.0042, DARK), tube([[-0.004, 0.055, 0.022, 0.017, s * 0.033], [-0.006, 0.08, 0.013, 0.01, s * 0.038], [-0.008, 0.106, 0.002, 0.002, s * 0.041]], a, { sides: 6 })])],
    front: (a, b) => [tube([[0, 0.01, 0.026, 0.018], [0, -0.06, 0.02, 0.016], [0, -0.16, 0.013, 0.012], [0.002, -0.2, 0.016, 0.015]], a, { sides: 8 }), tube([[-0.01, -0.19, 0.01, 0.014], [0.014, -0.191, 0.011, 0.015], [0.026, -0.194, 0.004, 0.008]], b, { sides: 8 })],
    hind: (a, b) => [tube([[0, 0.015, 0.042, 0.022], [0.006, -0.04, 0.038, 0.024], [0, -0.09, 0.022, 0.017], [-0.022, -0.13, 0.013, 0.012], [-0.014, -0.2, 0.015, 0.014]], a, { sides: 8 }), tube([[-0.024, -0.19, 0.01, 0.013], [0.002, -0.191, 0.011, 0.015], [0.014, -0.194, 0.004, 0.008]], b, { sides: 8 })],
    tail: (a, b) => [tube([[0.01, 0, 0.018, 0.018], [-0.05, 0.02, 0.015, 0.015], [-0.105, 0.07, 0.014, 0.014], [-0.13, 0.145, 0.013, 0.013], [-0.12, 0.215, 0.012, 0.012], [-0.095, 0.25, 0.004, 0.004]], a, { under: b, sides: 8 })],
  },
};
export const speedOf = (kind) => SHAPE[kind].speed;
export const signHeight = (kind) => SHAPE[kind].sign;

/* How the parts stand. Angles in radians about the side axis, up is plus. squeeze: a folded hind leg is this much shorter. */
const poseOf = (s, name) => {
  const down = (hip, leg) => Math.acos(Math.min(1, Math.max(0, (hip - s.leg * 0.07) / leg)));   // a leg along the ground, with the paw on it
  if (name === "sit") { const hip = s.low * 1.15, up = Math.asin(Math.min(0.8, (s.leg + 0.02 - hip) / s.length)); return { hip, up, front: -up, hind: down(hip, s.leg * 0.62) - up, squeeze: 0.62, head: -up * 0.8, tail: 0.9 - up }; }
  if (name === "lie") return { hip: s.low, up: 0, front: down(s.low, s.leg), hind: down(s.low, s.leg * 0.6), squeeze: 0.6, head: -0.12, tail: 1.05 };
  return { hip: s.hip, up: 0, front: 0, hind: 0, squeeze: 1, head: 0, tail: 0 };
};

export function petBody(kind, coat) {
  const s = SHAPE[kind] || SHAPE.dog, [a, b] = COLOUR[coat] || COLOUR.brown, mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0 });
  const root = new THREE.Group(), torso = new THREE.Group(), at = (part, x, y, z = 0) => { part.position.set(x, y, z); torso.add(part); return part; };
  torso.add(mesh(s.body(a, b), mat, "pet_body")); root.add(torso);
  const head = at(mesh(s.head(a, b), mat, "pet_head"), ...s.neck), tail = at(mesh(s.tail(a, b), mat, "pet_tail"), kind === "cat" ? -0.06 : -0.1, kind === "cat" ? 0.025 : 0.05);
  const front = [-1, 1].map((k) => at(mesh(s.front(a, b), mat, "pet_front"), s.length - 0.03, 0, k * s.wide)), hind = [-1, 1].map((k) => at(mesh(s.hind(a, b), mat, "pet_hind"), 0, 0, k * s.wide));
  root.userData.pet = { s, torso, head, tail, front, hind, name: "stand", from: poseOf(s, "stand"), at: poseOf(s, "stand"), k: 1 };
  pose(root, 0); return root;
}
/** Take another pose. now: at once, else it is reached by step(). */
export function take(root, name, now) {
  const u = root.userData.pet; if (u.name === name && !now) return; u.name = name; u.from = { ...u.at }; u.k = now ? 1 : 0; pose(root, 0);
}
/** Move the parts on by dt seconds. gait: how far it has walked, in metres, or null when it stands. True while something is still moving. */
export function pose(root, dt, gait = null) {
  const u = root.userData.pet, to = poseOf(u.s, u.name); u.k = Math.min(1, u.k + dt / 0.6); const e = u.k * u.k * (3 - 2 * u.k), p = u.at = {};
  for (const n of Object.keys(to)) p[n] = u.from[n] + (to[n] - u.from[n]) * e;
  const w = gait == null ? 0 : gait / (u.s.leg * 1.9) * TURN, swing = gait == null ? 0 : 0.42;
  u.torso.position.set(-u.s.length / 2, p.hip + (swing ? Math.abs(Math.sin(w)) * u.s.leg * 0.035 : 0), 0); u.torso.rotation.z = p.up;
  u.front.forEach((l, i) => { l.rotation.z = p.front + Math.sin(w + i * Math.PI) * swing; }); u.hind.forEach((l, i) => { l.rotation.z = p.hind + Math.sin(w + (1 - i) * Math.PI) * swing; l.scale.y = p.squeeze; });
  u.head.rotation.z = p.head; u.tail.rotation.set(0, Math.sin(w * 0.5) * (swing ? 0.35 : 0), p.tail);
  return u.k < 1;
}
