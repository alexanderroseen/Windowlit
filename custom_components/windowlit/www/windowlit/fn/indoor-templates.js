import { carParts } from "./car-template.js";


export const indoorTemplates = ({ drawer, cyl }) => {
  const foot = (b, d, h, sock = 0.08) => [drawer(0, 0, -0.03, b - 0.02, sock, d - 0.06, "b"), drawer(0, sock, -0.01, b, h - sock, d - 0.02)];
  const fronter = (b, d, y0, y1) => {
    const n = Math.max(1, Math.round(b / 0.6)), w = b / n, out = [];
    for (let k = 0; k < n; k++) { const x = -b / 2 + (k + 0.5) * w; out.push(drawer(x, y0, d / 2 - 0.015, w - 0.012, y1 - y0, 0.01), drawer(x, y1 - 0.06, d / 2 - 0.005, w * 0.5, 0.012, 0.01, "b")); }
    return out;
  };

  const front = (b, d, h) => [drawer(0, 0, -0.01, b, h, d - 0.02), drawer(0, h * 0.82, d / 2 - 0.01, b - 0.03, h * 0.14, 0.02, "b"), ...[drawer(0, h * 0.12, d / 2 - 0.01, b - 0.08, h * 0.58, 0.016, "b"), drawer(0, h * 0.73, d / 2 - 0.005, b * 0.6, 0.014, 0.01, "b")].map((p) => ({ ...p, move: "down" }))];

  // A built-in dishwasher: a plain door like those beside it, with a bar to pull. No window and no row of buttons, they are hidden in the edge of the door.
  const integrated = (b, d, h) => [drawer(0, 0, -0.016, b, h, d - 0.032, "b"), ...[drawer(0, 0.003, d / 2 - 0.009, b - 0.006, h - 0.006, 0.016), drawer(0, h * 0.88, d / 2 + 0.008, b * 0.45, 0.014, 0.014, "b")].map((p) => ({ ...p, move: "down" }))];
  const laundry = (b, d, h) => {
    const r = Math.min(b, h) * 0.3, out = [drawer(0, 0, -0.012, b, h, d - 0.024), drawer(0, h * 0.83, d / 2 - 0.016, b - 0.03, h * 0.14, 0.008, "b")];
    for (let k = -3; k <= 3; k++) { const s = 2 * r * Math.sqrt(1 - (k / 3.5) ** 2); out.push(drawer(0, h * 0.42 + (k - 0.5) * (r / 3.5), d / 2 - 0.012, s, r / 3.5, 0.024, "b")); }
    return out;
  };
  return {
    kitchenRow(b, d, h) {
      /* The sink is a bowl of its own in a hole through the worktop and into the cabinet. */
      const t = 0.035, top = h - 0.005, x = b >= 1 ? b / 4 : 0, W = Math.min(0.56, b * 0.9), D = d * 0.75, e = 0.03, c = b >= 1 ? "a" : "b", w = W / 2 - e, q = D / 2 - e, low = Math.max(0.12, top - 0.16), out = [drawer(0, 0, -0.03, b - 0.02, 0.1, d - 0.06, "b"), ...fronter(b, d, 0.12, h - t - 0.015)];
      // The first front opposite the sink belongs to the built-in dishwasher.
      for (const front of out.slice(1, 3)) front.move = "down";
      const round = (y1, y2, bb, dd, z, col) => { for (const [p1, p2, q1, q2] of [[-bb / 2, x - w, z - dd / 2, z + dd / 2], [x + w, bb / 2, z - dd / 2, z + dd / 2], [x - w, x + w, z - dd / 2, -q], [x - w, x + w, q, z + dd / 2]]) if (p2 - p1 > 1e-4 && q2 - q1 > 1e-4) out.push(drawer((p1 + p2) / 2, y1, (q1 + q2) / 2, p2 - p1, y2 - y1, q2 - q1, col)); };
      if (w > 0.05 && q > 0.05 && low < h - t - 0.02) {
        const g = 0.004; out.push(drawer(0, 0.1, -0.01, b, low - 0.1, d - 0.02)); round(low, h - t, b, d - 0.02, -0.01); round(h - t, top, b, d, 0, "b"); out.push(drawer(x, low, 0, 2 * w, 0.004, 2 * q, c), cyl(x, low + 0.004, 0, 0.04, 0.04, 0.005, c === "a" ? "b" : "a", 20));
        for (const s of [-1, 1]) out.push(drawer(x + s * (w - g / 2), low + 0.004, 0, g, h - low - 0.004, 2 * q, c), drawer(x, low + 0.004, s * (q - g / 2), 2 * (w - g), h - low - 0.004, g, c), drawer(x + s * (w + e / 2), top, 0, e, 0.005, D, c), drawer(x, top, s * (q + e / 2), 2 * w, 0.005, e, c));
        if (b >= 1) out.push(drawer(-b / 4, top, 0, Math.min(0.5, b / 3), 0.005, d * 0.65, "a"));
        return out;
      }
      out.push(...foot(b, d, h - t, 0.1).slice(1), drawer(0, h - t, 0, b, t - 0.005, d, "b"));
      if (b >= 1) out.push(drawer(-b / 4, h - 0.005, 0, Math.min(0.5, b / 3), 0.005, d * 0.65, "a"));
      out.push(drawer(b >= 1 ? b / 4 : 0, h - 0.005, 0, Math.min(0.56, b * 0.9), 0.005, d * 0.75, b >= 1 ? "a" : "b"));
      return out;
    },
    fridge(b, d, h) {
      const out = [drawer(0, 0, -0.015, b, h, d - 0.03)], sharing = h > 1.5 ? h * 0.38 : 0;
      const hatch = (y0, y1) => out.push(drawer(0, y0, d / 2 - 0.022, b - 0.008, y1 - y0, 0.014), drawer(-b / 2 + 0.07, y0 + (y1 - y0) * 0.35, d / 2 - 0.009, 0.025, (y1 - y0) * 0.3, 0.018, "b"));
      hatch(0.04, sharing ? sharing - 0.006 : h - 0.005);
      if (sharing) hatch(sharing + 0.006, h - 0.005);
      return out;
    },
    front, integrated,
    stove: (b, d, h) => [...front(b, d, h - 0.012), drawer(0, h - 0.012, 0, b, 0.012, d, "b")],
    washbasin(b, d, h) {
      const sk = 0.12, sock = h - sk;
      const out = [drawer(0, 0.2, -0.015, b - 0.04, sock - 0.2, d - 0.05, "b"), ...fronter(b - 0.04, d - 0.03, 0.22, sock - 0.02).filter((x, i) => !(i % 2))];
      for (const s of [-1, 1]) out.push(drawer(s * (b / 2 - 0.05), 0, -0.02, 0.03, 0.2, 0.03, "b"));
      out.push(drawer(0, sock, 0, b, sk - 0.04, d), drawer(-(b / 2 - 0.03), h - 0.04, 0, 0.06, 0.04, d), drawer(b / 2 - 0.03, h - 0.04, 0, 0.06, 0.04, d), drawer(0, h - 0.04, d / 2 - 0.025, b - 0.12, 0.04, 0.05), drawer(0, h - 0.04, -d / 2 + 0.06, b - 0.12, 0.04, 0.12), drawer(0, h - 0.04, -d / 2 + 0.14, 0.025, 0.04, 0.1, "b"));
      return out;
    },
    toilet(b, d, h) {
      const sits = Math.min(0.44, h * 0.55), think = d * 0.3, r = Math.min(b, d - think) / 2, z = d / 2 - r;
      return [cyl(0, 0, z - 0.03, r * 0.55, r * 0.75, sits * 0.55), cyl(0, sits * 0.55, z, r * 0.75, r, sits * 0.45 - 0.03), cyl(0, sits - 0.03, z, r, r, 0.03, "b"),
        drawer(0, 0, -d / 2 + think / 2, b * 0.6, sits, think), drawer(0, sits, -d / 2 + think / 2, b, h - sits - 0.02, think), drawer(0, h - 0.02, -d / 2 + think / 2, b * 0.3, 0.02, think * 0.4, "b")];
    },
    shower(b, d, h) {
      const t = 0.03, out = [drawer(0, 0, 0, b, 0.02, d), drawer(0, 0.02, 0, 0.12, 0.005, 0.12, "b")];
      for (const [x, z] of [[-1, 1], [1, 1], [1, -1]]) out.push(drawer(x * (b / 2 - t / 2), 0.02, z * (d / 2 - t / 2), t, h - 0.02, t, "b"));
      for (const y of [0.02, h - t]) out.push(drawer(0, y, d / 2 - t / 2, b - 2 * t, t, t, "b"), drawer(b / 2 - t / 2, y, 0, t, t, d - 2 * t, "b"));
      out.push(drawer(-b / 2 + t / 2, 0.02, -d / 2 + t / 2, t, h - 0.02, t, "b"), drawer(-b / 2 + 0.1, h - 0.1, -d / 2 + t / 2, 0.14, 0.03, t, "b"));
      return out;
    },
    bathtub(b, d, h) {
      const k = 0.07, out = [drawer(0, 0, 0, b - 0.06, 0.1, d - 0.06, "b"), drawer(0, 0.1, 0, b, 0.05, d)];
      for (const s of [-1, 1]) out.push(drawer(0, 0.15, s * (d / 2 - k / 2), b, h - 0.15, k), drawer(s * (b / 2 - k / 2), 0.15, 0, k, h - 0.15, d - 2 * k));
      out.push(drawer(-b / 2 + k / 2, h - 0.001, 0, 0.03, 0.001, 0.12, "b"));
      return out;
    },
    laundry,
    towelRail(b, d, h) {
      const y = 0.8, out = [], n = Math.max(3, Math.round(h / 0.14));
      for (const s of [-1, 1]) out.push(drawer(s * (b / 2 - 0.015), y, -d / 2 + 0.02, 0.03, h, 0.04));
      for (let k = 0; k < n; k++) out.push(drawer(0, y + 0.03 + (k * (h - 0.09)) / (n - 1), d / 2 - 0.02, b, 0.025, 0.04, "b"));
      return out;
    },

    wardrobe(b, d, h) {
      const n = Math.max(1, Math.round(b / 0.6)), w = b / n, sock = 0.06, ly = Math.min(0.4, h * 0.2), out = [drawer(0, 0, -0.02, b, h, d - 0.04), drawer(0, 0.02, d / 2 - 0.015, b - 0.04, 0.02, 0.012, "l")];
      for (let k = 0; k < n; k++) {
        const x = -b / 2 + (k + 0.5) * w, move = k ? undefined : "left";   // the first door is the one that opens
        out.push({ ...drawer(x, sock + ly, d / 2 - 0.02, w - 0.012, h - sock - ly - 0.012, 0.02, "b"), move }, drawer(x, sock, d / 2 - 0.02, w - 0.012, ly - 0.01, 0.02, "b"),
          { ...drawer(x + (k % 2 ? -1 : 1) * (w / 2 - 0.05), h * 0.5, d / 2 - 0.012, 0.012, 0.18, 0.012), move }, drawer(x, sock + ly * 0.7, d / 2 - 0.012, w * 0.4, 0.012, 0.012));
      }
      return out;
    },
    crib(b, d, h) {
      const leg = 0.12, frame = 0.04, madr = 0.12, t = 0.04, out = [drawer(0, leg, 0, b - 2 * t, frame, d - 2 * t, "b"), drawer(0, leg + frame, 0, b - 2 * t - 0.02, madr, d - 2 * t - 0.02, "a")];
      for (const sz of [-1, 1]) out.push(drawer(0, leg, sz * (d / 2 - t / 2), b, h - leg, t, "b"));
      for (const sx of [-1, 1]) {
        out.push(drawer(sx * (b / 2 - t / 2), leg, 0, t, 0.05, d - 2 * t, "b"), drawer(sx * (b / 2 - t / 2), h - 0.04, 0, t, 0.04, d - 2 * t, "b"));
        const n = Math.max(3, Math.round((d - 2 * t) / 0.08));
        for (let k = 0; k < n; k++) out.push(drawer(sx * (b / 2 - t / 2), leg + 0.05, -(d - 2 * t) / 2 + 0.03 + k * ((d - 2 * t - 0.06) / (n - 1)), 0.02, h - leg - 0.09, 0.02, "b"));
        for (const sz of [-1, 1]) out.push(drawer(sx * (b / 2 - t / 2), 0, sz * (d / 2 - t / 2), t, leg, t, "b"));
      }
      return out;
    },
    hallBench(b, d, h) {
      const n = Math.max(1, Math.round(b / 0.5)), w = b / n, dyn = 0.06, out = [];
      for (let k = 0; k < n; k++) out.push(drawer(-b / 2 + (k + 0.5) * w, h - dyn, 0, w - 0.01, dyn, d - 0.02, "b"));
      out.push(drawer(0, h - dyn - 0.04, 0, b, 0.04, d), drawer(0, 0.12, 0, b - 0.06, 0.025, d - 0.04));
      for (const sx of [-1, 1]) out.push(drawer(sx * (b / 2 - 0.02), 0, 0, 0.04, h - dyn - 0.04, d));
      return out;
    },
    stairs(b, d, h) {
      const n = Math.max(2, Math.round(h / 0.18)), r = h / n, l = d / n, out = [];
      for (let k = 0; k < n; k++) out.push(drawer(0, 0, d / 2 - (k + 0.5) * l, b, (k + 1) * r - 0.035, l), drawer(0, (k + 1) * r - 0.035, d / 2 - (k + 0.5) * l, b, 0.035, l, "b"));
      return out;
    },
    stairPost(b, d, h) {
      const w = Math.min(0.9, b / 2, d / 2), n1 = Math.max(2, Math.round(h / 2 / 0.18)), n2 = Math.max(2, Math.round(h / 2 / 0.18)), r1 = h / 2 / n1, r2 = h / 2 / n2, l1 = (d - w) / n1, l2 = (b - w) / n2, out = [];
      const x0 = -b / 2 + w / 2, zv = -d / 2 + w / 2;
      for (let k = 0; k < n1; k++) out.push(drawer(x0, 0, d / 2 - (k + 0.5) * l1, w, (k + 1) * r1 - 0.035, l1), drawer(x0, (k + 1) * r1 - 0.035, d / 2 - (k + 0.5) * l1, w, 0.035, l1, "b"));
      out.push(drawer(x0, 0, zv, w, h / 2 - 0.035, w), drawer(x0, h / 2 - 0.035, zv, w, 0.035, w, "b"));
      for (let k = 0; k < n2; k++) out.push(drawer(-b / 2 + w + (k + 0.5) * l2, 0, zv, l2, h / 2 + (k + 1) * r2 - 0.035, w), drawer(-b / 2 + w + (k + 0.5) * l2, h / 2 + (k + 1) * r2 - 0.035, zv, l2, 0.035, w, "b"));
      return out;
    },
    fireplace(b, d, h) {
      const sock = 0.1, kh = Math.min(h * 0.6, h - 0.5), r = Math.min(0.08, b * 0.22), out = [drawer(0, 0, 0, b - 0.06, sock, d - 0.06, "b"), drawer(0, sock, 0, b, kh - sock, d)];
      out.push(drawer(0, sock + 0.06, d / 2 - 0.005, b * 0.68, kh - sock - 0.2, 0.012, "b"), drawer(0, kh - 0.07, d / 2 - 0.005, b * 0.5, 0.025, 0.014, "b"), drawer(0, kh, 0, b - 0.04, 0.03, d - 0.04, "b"));
      out.push(cyl(0, kh + 0.03, -d * 0.15, r, r, h - kh - 0.03, "a", 12));
      return out;
    },
    curtain(b, d, h) {
      const n = Math.max(4, Math.round(b / 0.11)), w = b / n, out = [drawer(0, h - 0.03, 0, b, 0.03, 0.03, "b")];
      for (let k = 0; k < n; k++) out.push(drawer(-b / 2 + (k + 0.5) * w, 0, (k % 2 ? -1 : 1) * (d / 2 - 0.02), w - 0.002, h - 0.035, 0.04));
      for (const sx of [-1, 1]) out.push(drawer(sx * (b / 2 - 0.015), h - 0.05, 0, 0.03, 0.05, d, "b"));
      return out;
    },
    slidingPanel(b, d, h) {
      const pw = b * 0.55, out = [drawer(0, h - 0.03, 0, b, 0.03, d, "b")];
      out.push(drawer(-b / 2 + pw / 2, 0, d / 2 - 0.01, pw, h - 0.035, 0.02, "p1"), drawer(b / 2 - pw / 2, 0, -d / 2 + 0.01, pw, h - 0.035, 0.02, "p2"));
      for (const [x, z] of [[-1, 1], [1, -1]]) out.push(drawer(x * (b / 2 - pw / 2), h - 0.07, z * (d / 2 - 0.01), pw - 0.006, 0.04, 0.025, "b"));
      return out;
    },
    tvWall(b, d, h) {
      const p = Math.min(0.04, d * 0.5);
      return [drawer(0, 0, d / 2 - p / 2, b, h, p, "a"), drawer(0, h * 0.35, 0, Math.min(0.3, b * 0.3), h * 0.3, d - p, "b"), drawer(0, h * 0.3, -d / 2 + 0.01, Math.min(0.45, b * 0.5), h * 0.4, 0.02, "b")];
    },
    hotTub(b, d, h) {
      const k = 0.1, out = [drawer(0, 0, 0, b, 0.05, d)];
      for (const sz of [-1, 1]) out.push(drawer(0, 0.05, sz * (d / 2 - k / 2), b, h - 0.05, k));
      for (const sx of [-1, 1]) out.push(drawer(sx * (b / 2 - k / 2), 0.05, 0, k, h - 0.05, d - 2 * k));
      out.push(drawer(0, h - 0.15, 0, b - 2 * k, 0.01, d - 2 * k, "b"), drawer(0, 0.05, -d / 2 + k + 0.1, b - 2 * k, 0.4, 0.2, "b"), drawer(0, h, 0, b, 0.04, d, "q1"));
      return out;
    },
    car: (b, d, h) => carParts(b, d, h),
    wasteBin(b, d, h) {
      return [drawer(0, 0, 0, b, h * 0.9, d, "b"), drawer(0, h * 0.9, 0, b + 0.02, h * 0.1, d + 0.02, "b"), drawer(0, h * 0.9, -d / 2 - 0.005, b * 0.7, h * 0.1, 0.012, "q1"), drawer(0, h * 0.5, d / 2 + 0.005, b * 0.6, h * 0.25, 0.012, "q1")];
    },
    grill(b, d, h) {
      return [drawer(0, h * 0.45, 0, b, h * 0.3, d, "b"), drawer(0, h * 0.75, -d / 2 + 0.02, b, h * 0.2, 0.04, "b"), drawer(0, h * 0.74, 0, b - 0.08, 0.02, d - 0.08, "q1"), ...[[-1, -1], [-1, 1], [1, -1], [1, 1]].map(([x, z]) => drawer(x * (b / 2 - 0.04), 0, z * (d / 2 - 0.04), 0.04, h * 0.45, 0.04, "b"))];
    },
    pool(b, d, h) {
      const k = 0.1;
      return [drawer(0, 0, 0, b, 0.05, d), ...[-1, 1].map((s) => drawer(0, 0.05, s * (d / 2 - k / 2), b, h - 0.05, k)), ...[-1, 1].map((s) => drawer(s * (b / 2 - k / 2), 0.05, 0, k, h - 0.05, d - 2 * k)), drawer(0, h * 0.8, 0, b - 2 * k, 0.01, d - 2 * k, "b"), drawer(0, h, 0, b, 0.03, d, "q1")];
    },
    mirror: (b, d, h) => [drawer(0, 1.1, -0.005, b, h, d - 0.01, "b"), drawer(0, 1.12, 0.005, b - 0.04, h - 0.04, d - 0.01)],
  };
};
