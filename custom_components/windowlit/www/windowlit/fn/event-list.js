// What the home chose to see when it happens: { events: [{ kind, id, camera }] } beside the choices of the screens, which every screen already reads. No choice: nothing.
export const KINDS = { gate: /^(cover|binary_sensor)\.[a-z0-9_]+$/, car: /^(device_tracker|person)\.[a-z0-9_]+$/, parcel: /^binary_sensor\.[a-z0-9_]+$/ }, MOST = 12;
const CAMERA = /^camera\.[a-z0-9_]+$/;

/** Read again every time: another screen, or somebody by hand, may have written it. camera: null is the line of text alone. */
export function chosenEvents(data) {
  const out = [], seen = new Set();
  for (const x of Array.isArray(data?.events) ? data.events : []) {
    if (!x || !Object.hasOwn(KINDS, x.kind) || typeof x.id !== "string" || !KINDS[x.kind].test(x.id) || seen.has(x.kind + x.id)) continue;
    seen.add(x.kind + x.id); out.push({ kind: x.kind, id: x.id, camera: typeof x.camera === "string" && CAMERA.test(x.camera) ? x.camera : null });
    if (out.length === MOST) break;
  }
  return out;
}
