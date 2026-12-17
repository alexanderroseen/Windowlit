// ID-KOMPASS (REGISTER, ägaren 2026-12-07): en liten kompass i bildens nedre vänstra hörn som visar var norr är och följer kameran.
// Tryck = kameran vrids runt det den tittar på så att norr är uppåt i bilden (samma höjd och avstånd). Bakom lagret "Kompass" (av från början).
// Norr ur husets geo (axlar), samma som norrpilen i Säkerhetsöversikten och solens väderstreck. Bara bilden ändras; inget i HA.
import { styleEl, axes, THREE } from "../oversikt.js";
import { t, isSv } from "./sprak.js";   // HX-3b

const CSS = `
  .sgkmp{position:absolute;left:8px;bottom:calc(8px + var(--sg-lagh,0px));z-index:1;height:48px;min-width:48px;padding:0 12px 0 48px;border-radius:24px;
    border:1px solid var(--sg-kant-svag);background:var(--sg-yta-panel);color:var(--sg-text);box-shadow:var(--sg-skugga-1);cursor:pointer;font:inherit}
  .sgkmp[hidden]{display:none}
  .sgkmp:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:2px}
  .sgkmp svg{position:absolute;left:0;top:0;width:48px;height:48px;display:block;pointer-events:none}
  .sgkmp .rikt{font-weight:700;font-size:var(--sg-fs-s);white-space:nowrap}
  .sgkmp .nal-n{fill:var(--sg-text)}
  .sgkmp .nal-s{fill:none;stroke:var(--sg-text);stroke-width:1.5}
  .sgkmp text{fill:var(--sg-text);font:700 9px/1 system-ui,sans-serif;text-anchor:middle}`;
const SVG = `<svg viewBox="0 0 48 48" aria-hidden="true"><g class="ros">
  <path class="nal-n" d="M24 13 28.5 25H19.5z"/><path class="nal-s" d="M24 37 28.5 25H19.5z"/></g>
  <text class="nn" x="24" y="10">N</text></svg>`;

export default {
  start(ctx) {
    const k = (this.k = ctx.card);
    this.st = styleEl(CSS); k.shadowRoot.appendChild(this.st);
    const b = (this.b = document.createElement("button")); b.type = "button"; b.className = "sgkmp";
    b.innerHTML = SVG + '<span class="rikt"></span>';
    b.setAttribute("aria-label", "Kompass: norr är uppåt. Tryck för att vrida bilden så att norr är uppåt.");
    b.title = "Tryck: norr uppåt";
    (k._canvas || k.shadowRoot.firstChild).after(b);
    this.rose = b.querySelector(".ros"); this.nn = b.querySelector(".nn"); this.rk = b.querySelector(".rikt");
    b.addEventListener("click", () => this.northUp());
    this.listening = () => this.draw();
    this.c = k._controls; if (this.c) this.c.addEventListener("change", this.listening);
    this.draw();
  },
  // grader medurs som norr ligger från "rakt uppåt i bilden" (kamerans blickriktning i planet)
  angle() {
    const k = this.k, c = k._controls, cam = k._cam; if (!c || !cam) return 0;
    const fx = c.target.x - cam.position.x, fz = c.target.z - cam.position.z, L = Math.hypot(fx, fz) || 1;
    const f = [fx / L, fz / L], r = [-f[1], f[0]], N = axes(k).N;
    return Math.atan2(N[0] * r[0] + N[1] * r[1], N[0] * f[0] + N[1] * f[1]) * 180 / Math.PI;
  },
  draw() {
    if (!this.b) return;
    const v = this.angle(), northUp = Math.abs(v) < 1;
    const h = this.k._hass, R = isSv(h) ? ["N", "NO", "Ö", "SO", "S", "SV", "V", "NV"] : ["N", "NE", "E", "SE", "S", "SW", "W", "NW"], rk = R[Math.round(((360 - v) % 360 + 360) % 360 / 45) % 8];
    this.rk.textContent = t(h, "Mot {a}", { a: rk });
    this.rose.setAttribute("transform", `rotate(${v.toFixed(1)} 24 24)`);
    // "N" följer med pilspetsen utanför rosen så att den alltid går att läsa
    const a = v * Math.PI / 180; this.nn.setAttribute("x", (24 + 17 * Math.sin(a)).toFixed(1)); this.nn.setAttribute("y", (24 - 17 * Math.cos(a) + 3).toFixed(1));
    this.b.setAttribute("aria-label", t(h, "Du tittar mot {a}. ", { a: rk }) + (northUp ? t(h, "Kompass: norr är uppåt i bilden.") : t(h, "Kompass: norr är åt " + (v > 0 ? "höger" : "vänster") + (Math.abs(v) < 90 ? " uppåt" : " nedåt") + ". Tryck för att vrida bilden så att norr är uppåt.")));
  },
  northUp() {
    const k = this.k, c = k._controls, cam = k._cam; if (!c || !cam || k._gaOn) return;
    const t = c.target, p = cam.position, d = Math.hypot(p.x - t.x, p.z - t.z) || 1, N = axes(k).N, n = Math.hypot(N[0], N[1]) || 1;
    const pos = new THREE.Vector3(t.x - (N[0] / n) * d, p.y, t.z - (N[1] / n) * d);   // kameran söder om målet, tittar norrut
    k._fly(t.clone(), pos);
  },
  stop() {
    if (this.c && this.listening) this.c.removeEventListener("change", this.listening);
    if (this.b) this.b.remove(); if (this.st) this.st.remove();
    this.b = null; this.c = null;
  },
};
