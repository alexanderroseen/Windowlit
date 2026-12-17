// SL-16: HA kopplar bara loss kortet vid vybyte och sätter tillbaka samma kort. Ett vilokort behåller därför scenen i 30 min
// i stället för att ladda om modellen. Bara ett parkerat kort åt gången (annars ligger en WebGL-kontext kvar per omritning).
// Lat: laddas av fn/vilokort.js första gången kortet vilar.
export const PARK_MS = 30 * 60e3;
let parked = null;

export default function park(v) {
  v.park = (teardown) => {
    if (parked) parked.end();
    const p = (parked = { v, end: () => { clearTimeout(p.t); if (parked === p) parked = null; if (!v.k.isConnected) teardown(); } });
    p.t = setTimeout(p.end, PARK_MS);
    return true;
  };
  v.back = () => {
    if (!parked || parked.v !== v) return false;
    clearTimeout(parked.t); parked = null;
    if (v.el) v.idling ? v.update() : v.fallAsleep(true);   // rätt klocka direkt; väckt kort vilar igen
    return true;
  };
}
