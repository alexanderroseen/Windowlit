// U8 NP-3v: huset vrids långsamt medan plattan vilar (ett varv på 8 min). Av som standard: bilden ritas hela tiden.
// Kräver fn/vila.js. Står still på natten, vid reducerad rörelse och så fort någon rör skärmen.
const VARV_MS = 8 * 60e3;
export default {
  start(ctx) {
    const k = ctx.kort; this.senT = 0;
    const steg = (t) => {
      this.raf = requestAnimationFrame(steg);
      const v = k._fn && k._fn.aktiva.get("vila"), far = v && !k._vilo && v.vilar && v.natt.hidden && !v.ring && !k._utanRorelse() && k._controls && !k._gaPa && !k._kam && !v.osparat() && !v.larm().length && k.offsetParent !== null;
      if (!far) { this.senT = 0; return; }
      if (this.senT && t - this.senT < 40) return;   // högst 25 bilder/s
      const dt = this.senT ? Math.min(200, t - this.senT) : 0; this.senT = t;
      const c = k._cam.position, m = k._controls.target, a = (dt / VARV_MS) * 2 * Math.PI, x = c.x - m.x, z = c.z - m.z;
      c.x = m.x + x * Math.cos(a) - z * Math.sin(a); c.z = m.z + x * Math.sin(a) + z * Math.cos(a);
      k._cam.lookAt(m); k._controls.update(); k._ritaNu();
    };
    this.raf = requestAnimationFrame(steg);
  },
  stopp() { cancelAnimationFrame(this.raf); },
};
