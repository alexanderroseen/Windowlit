// Lightning and aircraft on the map of the area. Lightning comes from the Blitzortung integration when the home has it, else from DMI's open data in the Nordic countries.
// Aircraft only from sensors that Home Assistant already has: nothing is asked for.
import { command } from "./commands.js";
import { styleEl } from "../overview.js";
import { aircraftKind, Tracks, nearest } from "./flight-track.js";
import { Aircraft, listIn, title, homeAt, seen, height, speed, distance } from "./aircraft-data.js";
import { hhmm, say } from "./lang.js";
import { icon } from "./icons.js";
import { hidden } from "./entity-names.js";
import { worldOf } from "./area-math.js";
import { strikes } from "./rain-now.js";

const EVERY = 2 * 60e3, OLD_S = 30 * 60, TICK = 10e3;
const BOLT = [[2, -9], [-6, 2], [-0.5, 2], [-2, 9], [6, -2], [0.5, -2]];
const shape = (points) => { const p = new window.Path2D(); points.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y))); p.closePath(); return p; };
/** How clear a flash is: the last five minutes fully, then paler, and gone after half an hour. */
export const age = (now, t) => { const s = now - t; return s < 0 || s > OLD_S ? (s < 0 && s > -120 ? 1 : 0) : s < 300 ? 1 : 1 - 0.65 * (s - 300) / (OLD_S - 300); };

const outlines = {
  jet: "M0 -13 Q2 -12 2 -5 L12 3 12 6 2 3 1 8 5 11 5 12 0 11 -5 12 -5 11 -1 8 -2 3 -12 6 -12 3 -2 -5 Q-2 -12 0 -13",
  propeller: "M-6 -11 H6 V-9 H2 L3 -4 12 -3 12 1 2 1 1 8 5 9 5 11 -5 11 -5 9 -1 8 -2 1 -12 1 -12 -3 -3 -4 -2 -9 H-6Z",
  helicopter: "M-4 -1 Q-5 -11 0 -11 Q5 -11 4 -1 L1 4 1 9 5 9 5 11 -5 11 -5 9 -1 9 -1 4Z M-12 -5 H12 V-3 H-12Z M-8 -12 L9 4 8 5 -9 -11Z",
  unknown: "M0 -11 L11 0 0 11 -11 0Z M-2 -6 H2 V2 H-2Z M-2 4 H2 V7 H-2Z"
};
const styles = `
.sgam .flights{position:absolute;inset:0;pointer-events:none}
.sgam .flights button{pointer-events:auto;top:0;left:0;padding:0;width:48px;height:48px;border:0;border-radius:50%;background:transparent;color:var(--sg-text)}
.sgam .flights button:focus-visible{outline:3px solid var(--sg-yta-panel);box-shadow:0 0 0 6px var(--sg-text);z-index:2}
.sgam .flights svg{width:32px;height:32px;border-radius:50%;background:var(--sg-yta-panel);stroke:none;fill:currentColor;box-shadow:0 0 0 2px var(--sg-text),2px 4px 3px rgb(0 0 0 / 40%)}
.sgam .flights i{position:absolute;top:40px;height:36px;width:4px;background:linear-gradient(white,transparent);border-inline:1px solid var(--sg-text);mask-image:linear-gradient(black,transparent);pointer-events:none}
.sgam .flights span{position:absolute;left:45px;padding:2px 5px;background:var(--sg-yta-panel);color:var(--sg-text);border-radius:4px;pointer-events:none;white-space:nowrap;max-width:12em;text-overflow:ellipsis;overflow:hidden}
.sgam .flight-info{position:absolute;z-index:4;inset:10px 10px auto auto;box-sizing:border-box;width:max-content;max-width:calc(100% - 20px);max-height:calc(100% - 20px);overflow:auto;background:linear-gradient(var(--sg-yta-panel) 0 0),var(--sg-bakgrund);color:var(--sg-text);padding:4px 4px 12px 14px;border:1px solid var(--sg-kant);border-radius:var(--sg-r-l);overflow-wrap:anywhere}
.sgam.narrow .flight-info{top:66px;max-height:calc(100% - 76px)}
.sgam .flight-info:focus-visible{outline:3px solid var(--sg-text);outline-offset:2px}
.sgam .flight-info button{position:static;flex:none;width:44px;height:44px;padding:0;border:0;background:none}
.sgam .flight-info header{display:flex;align-items:center;justify-content:space-between;gap:12px}.sgam .flight-info h3{margin:0;font-size:var(--sg-fs);font-weight:600}
.sgam .flight-info dl{display:grid;grid-template-columns:auto auto;gap:4px 16px;margin:0 10px 0 0}.sgam .flight-info dt{color:var(--sg-text-2)}.sgam .flight-info dd{margin:0;text-align:right}
.sgam .flights .west span{left:auto;right:45px}`;


export class AreaSky {
  attach(el, canvas, touch) {
    this.canvas = canvas; this.touch = touch;
    this.tracks = new Tracks(); this.buttons = new Map();
    const layer = this.layer = document.createElement("div");
    layer.className = "flights";
    canvas.after(layer);
    this.info = document.createElement("section");
    this.info.className = "flight-info"; this.info.hidden = true;
    this.info.setAttribute("role", "region"); this.info.setAttribute("aria-label", say("Aircraft"));
    this.info.tabIndex = -1;
    const head = document.createElement("header"); this.name = document.createElement("h3"); this.text = document.createElement("dl");
    const close = document.createElement("button");
    close.type = "button"; close.innerHTML = icon("x"); close.title = say("Close"); close.setAttribute("aria-label", close.title);
    close.onclick = () => this.closeFlight(true);
    head.append(this.name, close); this.info.append(head, this.text);
    el.append(styleEl(styles), this.info);
  }
  closeFlight(focus) {
    const b = this.buttons?.get(this.selected);
    b?.setAttribute("aria-expanded", "false");
    if (this.text) this.text.textContent = "";
    this.selected = null;
    if (this.info) this.info.hidden = true;
    if (focus) (b || this.canvas).focus({preventScroll:true});
  }
  details(key) {
    const b = this.buttons.get(key), o = b?.reading, h = this.k._hass;
    if (!o || !this.allowed(o)) return this.closeFlight(true);
    this.touch();
    if (this.selected === key) return this.closeFlight(true);
    this.closeFlight(false); this.selected = key;
    const home = homeAt(h, this.k._data);
    const rows = [[say("Flight"), o.flight || o.callsign], [say("From"), o.from], [say("To"), o.to],
      [say("Altitude"), height(h,o.up)], [say("Speed"), o.speed == null ? "" : speed(h,o.speed)],
      [say("Distance"), home && distance(h,seen(home,o).far)]];
    const near = nearest(home,o);
    if (near) rows.push([say("Closest pass"), hhmm(h, o.at + near.seconds*1000) + " · " + distance(h,near.distance)]);
    this.name.textContent = title(h,o);
    this.text.replaceChildren(...rows.filter(([,v])=>v).flatMap((pair)=>pair.map((s,i)=>{const e=document.createElement(i?"dd":"dt");e.textContent=s;return e;})));
    this.info.hidden = false; b.setAttribute("aria-expanded","true"); this.info.focus({preventScroll:true});
  }
  allowed(o) {
    const h = this.k._hass;
    return (h?.demo && o.source === "sensor.example_sky" || h?.states?.[o.source] && !hidden(h,o.source)) && !this.k._fn?.only?.() && !this.k._fn?.limited?.();
  }
  showFlights(v,w,h) {
    if (!this.layer || !this.on) return;
    this.lastView = [v,w,h];
    const now = Date.now(), still = this.k._withoutMotion();
    const rows = [...this.planes.known.values()].filter(o=>this.planes.strength(o,now)>0 && this.allowed(o));
    this.tracks.update(rows,now,still);
    const keep = new Set();
    let moving = false;
    for (const {p,trail,moving:active} of this.tracks.positions(now,still)) {
      const q = worldOf(p.lat,p.lon), x = (q.x+Math.round(v.x-q.x)-v.x)*v.s+w/2, y = (q.y-v.y)*v.s+h/2;
      moving ||= active;
      if (x<0 || y<0 || x>w || y>h) continue;
      keep.add(p.key);
      let b = this.buttons.get(p.key);
      if (!b) {
        b = document.createElement("button"); b.type = "button";
        b.innerHTML = '<i aria-hidden="true"></i><svg aria-hidden="true" viewBox="-16 -16 32 32"><path fill-rule="evenodd"/></svg><span aria-hidden="true"></span>';
        b.setAttribute("aria-expanded","false");
        const key = p.key;
        b.onclick = () => this.details(key);
        this.layer.append(b); this.buttons.set(key,b);
      }
      b.reading = p;
      const name = title(this.k._hass,p), turn = p.course || 0;
      if (b.at !== p.at || b.name !== name || b.dense !== (rows.length>12)) {
        b.name = name; b.at = p.at; b.dense = rows.length>12;
        b.setAttribute("aria-label",[name,p.flight,p.from,p.to].filter(Boolean).join(", "));
        b.querySelector("path").setAttribute("d",outlines[aircraftKind(p)]);
        b.lastChild.textContent = b.dense ? "" : name; b.lastChild.hidden = b.dense; b.wide = b.dense ? 0 : b.lastChild.offsetWidth + 25;
      }
      b.classList.toggle("west", x + b.wide > w - (w < 600 ? 4 : 64) && x > b.wide);   // the name goes to the other side near the edge, where the zoom buttons are on a wide map
      b.style.transform = "translate("+(x-24)+"px,"+(y-24)+"px)";
      b.querySelector("svg").style.transform = "rotate("+turn+"deg)";
      b.firstChild.style.transformOrigin = "50% -16px";
      b.firstChild.style.transform = "rotate("+turn+"deg)";
      b.firstChild.style.opacity = trail;
    }
    for (const [key,b] of this.buttons) if (!keep.has(key)) {
      const focus = this.selected === key || b.matches(":focus");
      if (this.selected === key) this.closeFlight(false);
      b.remove(); this.buttons.delete(key);
      if (focus) this.canvas.focus({preventScroll:true});
    }
    if (moving && !this.motion) this.motion = setTimeout(()=>{
      this.motion = null;
      if (this.on && !document.hidden) this.showFlights(...this.lastView);
    }, 66);
  }


  constructor(k, redraw) { this.k = k; this.redraw = redraw; this.flashes = []; this.source = null; this.planes = new Aircraft(); }
  start() { this.on = true; const ask = () => { if (this.on && !document.hidden) this.fetch(); }; this.timer = setInterval(ask, EVERY); this.tick = setInterval(() => { if (this.on && !document.hidden && (this.look() || this.planes.known.size || this.buttons?.size)) this.redraw(); }, TICK); this.look(); this.fetch(); }
  stop() { this.on = false; this.request = null;
    clearTimeout(this.motion); this.motion = null; this.closeFlight(false);
    this.text && (this.text.textContent = ""); this.planes = new Aircraft(); this.tracks?.rows.clear(); this.buttons?.clear(); this.layer?.replaceChildren(); clearInterval(this.timer); clearInterval(this.tick); this.flashes = []; }
  look() { const h = this.k._hass; if (h?.demo && h.areaFlights) return this.planes.read([h.areaFlights()]); return this.planes.read(Object.values(h?.states || {}).filter((s) => s && /^(sensor|switch)\./.test(s.entity_id) && listIn(s) && !hidden(h, s.entity_id))); }
  async fetch() {
    const request = this.request = {};
    const own = this.k._hass.demo ? [] : strikes(this.k._hass || {}); if (own.length) { this.source = "Blitzortung.org"; this.flashes = own.map((s) => [s.t, s.lat, s.lon]); return this.redraw(); }
    try { const r = await command(this.k._hass, "area_lightning"); if (!this.on || request !== this.request) return; this.source = r.source ? r.credit : null; this.flashes = r.flashes || []; } catch (e) { if (request !== this.request) return; this.flashes = []; }
    if (this.on) this.redraw();
  }
  /** How many aircraft there are to see, in words, or "" when the home has nothing that tells it. So an empty sky is not taken for a fault. */
  said() {
    if (!this.planes.lists.size) return ""; const now = Date.now(), n = [...this.planes.known.values()].filter((o) => (o.source ? this.allowed(o) : !this.k._fn?.only?.() && !this.k._fn?.limited?.()) && this.planes.strength(o, now) > 0).length;
    return n ? say(n === 1 ? "{n} aircraft nearby." : "{n} aircraft nearby now.", { n }) : say("No aircraft nearby right now.");
  }
  credit() { return this.flashes.length ? this.source : ""; }
  draw(c, v, w, h, dpr, C, font) {
    const now = Date.now() / 1000, spot = (lat, lon) => { const p = worldOf(lat, lon); return [((p.x + Math.round(v.x - p.x)) - v.x) * v.s + w / 2, (p.y - v.y) * v.s + h / 2]; }, inside = ([x, y]) => x > -12 && y > -12 && x < w + 12 && y < h + 12;
    this.bolt ||= shape(BOLT); c.lineJoin = "round";
    const cells = new Set();   // in a storm the flashes lie on top of each other: one is enough in every ten pixels, and the newest comes first
    for (const [t, lat, lon] of this.flashes) {
      const a = age(now, t), at = spot(lat, lon); if (!a || !inside(at)) continue; const key = `${Math.round(at[0] / 10)},${Math.round(at[1] / 10)}`; if (cells.has(key)) continue; cells.add(key);
      c.setTransform(dpr, 0, 0, dpr, at[0] * dpr, at[1] * dpr); c.globalAlpha = a; c.strokeStyle = "#1a1300"; c.lineWidth = 3; c.stroke(this.bolt); c.fillStyle = "#ffd84d"; c.fill(this.bolt);
    }
    c.globalAlpha = 1; this.showFlights(v,w,h);
  }
}
