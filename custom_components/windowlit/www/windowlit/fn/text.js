// Textverktyg utan beroenden (PR-4b): snabbkortet (fn/snabbkort.js) får inte dra in three.js via ../oversikt.js.
// Samma esc som oversikt.js – ändras den ena, ändra den andra.
export const esc = (t) => String(t == null ? "" : t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
