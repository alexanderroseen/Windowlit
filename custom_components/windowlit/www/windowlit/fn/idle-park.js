

export const PARK_MS = 30 * 60e3;
let parked = null;

export default function park(v) {
  v.park = (teardown) => {
    if (parked) parked.end();
    const p = (parked = { v, end: () => { clearTimeout(p.t); if (parked === p) parked = null; if (!v.k.isConnected) teardown(); } });
    p.t = setTimeout(p.end, PARK_MS);
    return true;
  };
  v.leave = () => { if (parked && parked.v === v) parked.end(); };   // another card stands in its place
  v.back = () => {
    if (!parked || parked.v !== v) return false;
    clearTimeout(parked.t); parked = null;
    if (v.el) v.idling ? v.update() : v.fallAsleep(true);
    return true;
  };
}
