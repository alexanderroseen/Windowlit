/* What somebody chooses in the list Unlinked (unlinked-view.js), kept in the drawing until it is saved, so that Undo, the draft and the file have it too.
   plan.kept.withoutDevice  ["items/fm_1", "openings/o2"]: meant to be without a device
   plan.kept.linkEdits      { id: { field, from, to } }: a thing in the home that gets another entity in field. It is kept beside the drawing, so it is written when the drawing is saved, and never in the drawing itself
   A link is written only over the one that was seen when it was chosen. Has another screen changed it since, that one stays, and it is said. */
const isMap = (v) => !!v && typeof v === "object" && !Array.isArray(v), ID = /^[\w.:-]{1,120}$/, FIELDS = new Set(["ent", "entity", "entity_id"]), NEVER = /^(__proto__|constructor|prototype)$/, val = (v) => (typeof v === "string" && v ? v : null);
const setKept = (plan, name, v) => { const { [name]: _, ...kept } = plan.kept || {}; if (v) kept[name] = v; plan.kept = Object.keys(kept).length ? kept : null; };

/** Also from a drawing that has the list beside kept, as it was written before. */
export const without = (plan) => [...new Set([plan?.withoutDevice, plan?.kept?.withoutDevice].flatMap((l) => (Array.isArray(l) ? l.filter((s) => typeof s === "string" && s.length < 150) : [])))];
export function setWithout(plan, list) { delete plan.withoutDevice; setKept(plan, "withoutDevice", list.length ? list : null); }
/** The edits of a drawing, only those that can be one. */
export const editsOf = (plan) => Object.fromEntries(Object.entries(isMap(plan?.kept?.linkEdits) ? plan.kept.linkEdits : {}).filter(([id, e]) => ID.test(id) && !NEVER.test(id) && isMap(e) && FIELDS.has(e.field)));
export function setEdits(plan, edits) { setKept(plan, "linkEdits", Object.keys(edits).length ? edits : null); }
/** Another entity for a thing. q: as it is seen now, next: as it is wanted. The first from is kept: that is what is saved. */
export function choose(edits, id, q, next) {
  const field = ["entity", "entity_id", "ent"].find((f) => (q[f] || null) !== (next[f] || null)); if (!field) return edits; const from = edits[id]?.field === field ? edits[id].from : val(q[field]), to = val(next[field]), out = { ...edits };
  if (from === to) delete out[id]; else out[id] = { field, from, to }; return out;
}

/** What has to be written: the edits that are wanted now against those that are saved already. After Undo a link that was saved goes back. { id: { field, from, to } } */
export function left(want, done = {}) {
  const out = {};
  for (const id of new Set([...Object.keys(want), ...Object.keys(done)])) { const w = want[id], d = done[id]; if (w && d && w.field === d.field) { if (w.to !== d.to) out[id] = { field: w.field, from: d.to, to: w.to }; } else if (w) out[id] = w; else out[id] = { field: d.field, from: d.to, to: d.from }; }
  return out;
}
const put = (q, field, to) => { const x = { ...q }; if (to) x[field] = to; else delete x[field]; return x; };
/** The things with the edits on them, for the list and for the file. What is given is left alone. */
export function shown(items, edits) { const L = Object.entries(edits).filter(([id, e]) => isMap(items?.[id]) && val(items[id][e.field]) === e.from); return L.length ? { ...items, ...Object.fromEntries(L.map(([id, e]) => [id, put(items[id], e.field, e.to)])) } : items; }
/** Writes them in what is saved. { n: how many, lost: [id] } where lost are those that somebody else has changed or removed. One that is as it should be already is neither. */
export function write(items, edits) {
  const lost = []; let n = 0;
  for (const [id, e] of Object.entries(edits)) { const q = isMap(items?.[id]) ? items[id] : null, now = q && val(q[e.field]); if (q && now === e.to) continue; if (!q || now !== e.from) { lost.push(id); continue; } items[id] = put(q, e.field, e.to); n++; }
  return { n, lost };
}
