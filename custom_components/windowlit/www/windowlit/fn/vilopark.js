// SL-16: HA kopplar bara loss kortet vid vybyte och sätter tillbaka samma kort. Ett vilokort behåller därför scenen i 30 min
// i stället för att ladda om modellen. Bara ett parkerat kort åt gången (annars ligger en WebGL-kontext kvar per omritning).
// Lat: laddas av fn/vilokort.js första gången kortet vilar.
export const PARK_MS = 30 * 60e3;
let parkerad = null;

export default function park(v) {
  v.parkera = (riv) => {
    if (parkerad) parkerad.slut();
    const p = (parkerad = { v, slut: () => { clearTimeout(p.t); if (parkerad === p) parkerad = null; if (!v.k.isConnected) riv(); } });
    p.t = setTimeout(p.slut, PARK_MS);
    return true;
  };
  v.ater = () => {
    if (!parkerad || parkerad.v !== v) return false;
    clearTimeout(parkerad.t); parkerad = null;
    if (v.el) v.vilar ? v.uppdatera() : v.somna(true);   // rätt klocka direkt; väckt kort vilar igen
    return true;
  };
}
