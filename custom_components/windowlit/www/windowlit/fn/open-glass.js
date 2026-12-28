/** The glass of a lit room glows for the one who looks at the house from outside: it stands for the light behind it. Glass that has swung or slid away has the evening behind it,
 *  and is only glass. Returns the materials of the glass that stands open. isOn: does the sensor of an opening say that it is open? */
export function openGlass(openings, isOn) {
  const open = new Set();
  for (const o of openings || []) if (o.ent && o.pivot && isOn(o.ent)) for (const p of [o.pivot, ...(o.more || [])]) p.traverse((m) => { if (m.isMesh) open.add(m.material); });
  return open;
}
