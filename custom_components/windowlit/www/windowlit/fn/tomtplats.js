// R6 (R-12): Inred på tomten – var en ny utesak hamnar och vad den står på (marken, altanen, golvet). Metoder i fn/foremal.js (this = modulen).
import { family } from "./byggsats.js";
import { surfaceUnder } from "./placering.js";

export const PLOT = {
  outdoorPlace(u) {   // R6: ett träd hamnar aldrig i vardagsrummet – närmaste gräsyta där saken får plats
    const k = this.k, [b, d] = u.m.map((v) => v / 200 + 0.2), T = k._data.mark && k._data.mark.plot; if (!T) return {};
    const B = [...k._objBox()].filter(([n]) => !/^(mark|sno|glas|sockel)/.test(n)).map(([, q]) => q), free = (x, z) => !B.some((q) => q.min.x < x + b && q.max.x > x - b && q.min.z < z + d && q.max.z > z - d);
    for (let r = 1; r < 40; r++) for (let v = 0; v < 24; v++) {
      const x = u.x + r * Math.cos(v * 0.2618), z = u.z + r * Math.sin(v * 0.2618);
      if (x - b < T[0] || x + b > T[2] || z - d < T[1] || z + d > T[3] || !free(x, z)) continue;
      const y = surfaceUnder(k, x, z, { floor: true, deck: true }); if (y && y.turnedOn === "ground_plot") return { x, z };
    }
    return {};
  },
  underlay(u) { return u.mark ? "marken" : u.deck ? "altanen" : "golvet"; },
  assignUnderlay(u, g = surfaceUnder(this.k, u.x, u.z, { floor: true, deck: true, without: u.modelRef ? family(this.k._data, u.modelRef).flatMap((n) => this.k._meshPerName[n] || []) : [] })) { u.mark = !!g && /^(mark|utekok_golv)/.test(g.turnedOn); u.deck = !!g && /^dack_/.test(g.turnedOn); },
};
