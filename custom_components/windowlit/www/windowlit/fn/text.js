

export const esc = (t) => String(t == null ? "" : t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

export const WORD = { on: "På", off: "Av", unavailable: "Svarar inte", unknown: "Okänt", locked: "Låst", unlocked: "Olåst", locking: "Låser", unlocking: "Låser upp", jammed: "Har fastnat",
  open: "Öppen", closed: "Stängd", opening: "Öppnar", closing: "Stänger", playing: "Spelar", paused: "Pausad", idle: "Väntar", standby: "Viloläge", buffering: "Laddar", docked: "I dockan", cleaning: "Städar", returning: "På väg hem" };
export const stateWord = (h, s) => { try { if (h && h.formatEntityState) return h.formatEntityState(s); } catch {} return WORD[s.state] || (s.state === "home" ? "Hemma" : s.state === "not_home" ? "Borta" : s.state === "heat" ? "Värme" : s.state === "cool" ? "Kyla" : s.state); };
