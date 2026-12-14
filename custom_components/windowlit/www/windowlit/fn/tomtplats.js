// R6 (R-12): Inred på tomten – var en ny utesak hamnar och vad den står på (marken, altanen, golvet). Metoder i fn/foremal.js (this = modulen).
import { familj } from "./byggsats.js";
import { ytaUnder } from "./placering.js";

export const TOMT = {
  utePlats(u) {   // R6: ett träd hamnar aldrig i vardagsrummet – närmaste gräsyta där saken får plats
    const k = this.k, [b, d] = u.m.map((v) => v / 200 + 0.2), T = k._data.mark && k._data.mark.tomt; if (!T) return {};
    const B = [...k._objBox()].filter(([n]) => !/^(mark|sno|glas|sockel)/.test(n)).map(([, q]) => q), fri = (x, z) => !B.some((q) => q.min.x < x + b && q.max.x > x - b && q.min.z < z + d && q.max.z > z - d);
    for (let r = 1; r < 40; r++) for (let v = 0; v < 24; v++) {
      const x = u.x + r * Math.cos(v * 0.2618), z = u.z + r * Math.sin(v * 0.2618);
      if (x - b < T[0] || x + b > T[2] || z - d < T[1] || z + d > T[3] || !fri(x, z)) continue;
      const y = ytaUnder(k, x, z, { golv: true, dack: true }); if (y && y.pa === "mark_tomt") return { x, z };
    }
    return {};
  },
  underlag(u) { return u.mark ? "marken" : u.dack ? "altanen" : "golvet"; },
  sattUnderlag(u, g = ytaUnder(this.k, u.x, u.z, { golv: true, dack: true, utan: u.modell ? familj(this.k._data, u.modell).flatMap((n) => this.k._meshPerNamn[n] || []) : [] })) { u.mark = !!g && /^(mark|utekok_golv)/.test(g.pa); u.dack = !!g && /^dack_/.test(g.pa); },
};
