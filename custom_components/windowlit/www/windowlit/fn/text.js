

export const esc = (t) => String(t == null ? "" : t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

export const WORD = { on: "On", off: "Off", unavailable: "Not responding", unknown: "Unknown", locked: "Locked", unlocked: "Unlocked", locking: "Locking", unlocking: "Unlocking", jammed: "Got stuck",
  open: "Open", closed: "Closed", opening: "Opening", closing: "Closing", playing: "Playing", paused: "Paused", idle: "Idle", standby: "Standby", buffering: "Loading", docked: "Docked", cleaning: "Cleaning", returning: "Returning" };
export const stateWord = (h, s) => { try { if (h && h.formatEntityState) return h.formatEntityState(s); } catch {} return WORD[s.state] || (s.state === "home" ? "Home" : s.state === "not_home" ? "Away" : s.state === "heat" ? "Heating" : s.state === "cool" ? "Cool" : s.state); };
