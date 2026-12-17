// YT-4c (design/yt-4/DESIGN-SKARMSLACKARE.md): skärmsläckarens kamera pendlar ±30° kring tavlans vinkel (SL-10, fn/vilotavla.js)
// (sinus; reducerad rörelse: triangel i hopp om 6°). Vinkel, mål och avstånd ur modellen eller ur sparade vyer. this = Vilokort.
import { selectedView, distance, fits } from "./vilotavla.js";

export default function pendant(calm, lap) {   // YT-4f: varv = hela varv (samma tid per varv som en pendel)
  const k = this.k; if (k._cctv) return;   // vänta tills kameran flugit hem till startvyn (fn/vila.js hem)
  const fresh = !this.b; if (fresh) { this.b = selectedView(k, this.views); this.phase = 0; }
  const c = k._cam, { m, e } = this.b, f = this.phase % 1, l0 = distance(k, this.b);   // bredden räknas om varje gång (bildförhållandet ändras när vilan tar hela skärmen)
  const a = this.b.a + (lap ? 2 * Math.PI * f : (Math.PI / 6) * (calm ? 1 - 4 * Math.abs(((f + 0.25) % 1) - 0.5) : Math.sin(2 * Math.PI * f)));
  const l = this.b.saved || !this.tv || !this.tv.P ? l0 : Math.max(l0, Math.min(1.1 * l0, fits(k, this.tv.P, m, a, e)));   // SL-19
  c.position.set(m.x + l * Math.cos(e) * Math.sin(a), m.y + l * Math.sin(e), m.z + l * Math.cos(e) * Math.cos(a));
  k._controls.target.copy(m); c.lookAt(m); k._controls.update(); k._drawNow();
  if (fresh) { this.symb(); this.thePicture(); }   // kamerahoppet till pendelns start kan visa nya lappar: göm igen
}
