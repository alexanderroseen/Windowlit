// The room's lamps one by one: a group in Home Assistant stands for the lamps in it, or they would have no place in the picture.
export function lampsOf(list, states, depth = 0) {
  return [...new Set((list || []).flatMap((e) => { const m = ((states && states[e]) || {}).attributes, l = m && m.entity_id; return Array.isArray(l) && l.length && depth < 4 ? [e, ...lampsOf(l, states, depth + 1)] : [e]; }))];
}
