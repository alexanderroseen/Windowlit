// YT-4c (design/yt-4/DESIGN-SKARMSLACKARE.md): skärmsläckarens kamera pendlar ±30° kring tavlans vinkel (SL-10, fn/vilotavla.js)
// (sinus; reducerad rörelse: triangel i hopp om 6°). Vinkel, mål och avstånd ur modellen eller ur sparade vyer. this = Vilokort.
import { valdVy, avstand, ryms } from "./vilotavla.js";

export default function pendel(lugn, varv) {   // YT-4f: varv = hela varv (samma tid per varv som en pendel)
  const k = this.k; if (k._kam) return;   // vänta tills kameran flugit hem till startvyn (fn/vila.js hem)
  const ny = !this.b; if (ny) { this.b = valdVy(k, this.vyer); this.fas = 0; }
  const c = k._cam, { m, e } = this.b, f = this.fas % 1, l0 = avstand(k, this.b);   // bredden räknas om varje gång (bildförhållandet ändras när vilan tar hela skärmen)
  const a = this.b.a + (varv ? 2 * Math.PI * f : (Math.PI / 6) * (lugn ? 1 - 4 * Math.abs(((f + 0.25) % 1) - 0.5) : Math.sin(2 * Math.PI * f)));
  const l = this.b.sparad || !this.tv || !this.tv.P ? l0 : Math.max(l0, Math.min(1.1 * l0, ryms(k, this.tv.P, m, a, e)));   // SL-19
  c.position.set(m.x + l * Math.cos(e) * Math.sin(a), m.y + l * Math.sin(e), m.z + l * Math.cos(e) * Math.cos(a));
  k._controls.target.copy(m); c.lookAt(m); k._controls.update(); k._ritaNu();
  if (ny) { this.symb(); this.tavlan(); }   // kamerahoppet till pendelns start kan visa nya lappar: göm igen
}
