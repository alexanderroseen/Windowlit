

const LAP_MS = 8 * 60e3;
export default {
  start(ctx) {
    const k = ctx.card; this.laterT = 0;
    const step = (t) => {
      this.raf = requestAnimationFrame(step);
      const v = k._fn && k._fn.activeOnes.get("idle"), far = v && !k._rest && v.idling && v.night.hidden && !v.ring && !k._withoutMotion() && k._controls && !k._gaOn && !k._cctv && !v.unsaved() && !v.alarm().length && k.offsetParent !== null;
      if (!far) { this.laterT = 0; return; }
      if (this.laterT && t - this.laterT < 40) return;
      const dt = this.laterT ? Math.min(200, t - this.laterT) : 0; this.laterT = t;
      const c = k._cam.position, m = k._controls.target, a = (dt / LAP_MS) * 2 * Math.PI, x = c.x - m.x, z = c.z - m.z;
      c.x = m.x + x * Math.cos(a) - z * Math.sin(a); c.z = m.z + x * Math.sin(a) + z * Math.cos(a);
      k._cam.lookAt(m); k._controls.update(); k._drawNow();
    };
    this.raf = requestAnimationFrame(step);
  },
  stop() { cancelAnimationFrame(this.raf); },
};
